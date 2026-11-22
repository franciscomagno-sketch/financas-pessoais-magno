export interface BudgetEntry { categoryId: string; month: string; amountCents: number; accountId?: string }
export interface BudgetPlan extends BudgetEntry { id: string }
export type BudgetActual = BudgetEntry;
export interface BudgetFilters { fromMonth: string; toMonth: string; categoryId?: string; accountId?: string }
export interface BudgetSummary extends Omit<BudgetEntry, "amountCents"> {
  plannedCents: number; actualCents: number; remainingCents: number; exceededCents: number;
}
export type BudgetError = "invalid_data" | "invalid_month_range" | "duplicate_plan_id" | "unsafe_total";
export type BudgetResult = { valid: true; items: BudgetSummary[] } | { valid: false; error: BudgetError };
const monthOK = (v: unknown): v is string => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) && !v.startsWith("0000");
const idOK = (v: unknown): v is string => typeof v === "string" && !!v.trim();
const rowsOK = (rows: readonly BudgetEntry[]) => Array.isArray(rows) && rows.every(r => !!r && idOK(r.categoryId) && monthOK(r.month) && Number.isSafeInteger(r.amountCents) && r.amountCents >= 0 && (r.accountId === undefined || idOK(r.accountId)));
const add = (a: number, b: number) => Number.isSafeInteger(a + b) ? a + b : undefined;

/** Compares monthly planned and actual expenses by category, with optional month, account and category filters. */
export function calculateBudgetReport(plans: readonly BudgetPlan[], actuals: readonly BudgetActual[], filters: BudgetFilters): BudgetResult {
  if (!rowsOK(plans) || !rowsOK(actuals) || !filters || (filters.categoryId !== undefined && !idOK(filters.categoryId)) || (filters.accountId !== undefined && !idOK(filters.accountId))) return { valid: false, error: "invalid_data" };
  if (!monthOK(filters.fromMonth) || !monthOK(filters.toMonth) || filters.fromMonth > filters.toMonth) return { valid: false, error: "invalid_month_range" };
  const ids = new Set<string>();
  for (const p of plans) { if (!idOK(p.id)) return { valid: false, error: "invalid_data" }; if (ids.has(p.id)) return { valid: false, error: "duplicate_plan_id" }; ids.add(p.id); }
  const out = new Map<string, BudgetSummary>();
  const addRows = (rows: readonly BudgetEntry[], field: "plannedCents" | "actualCents") => {
    for (const r of rows) {
      if (r.month < filters.fromMonth || r.month > filters.toMonth || (filters.categoryId !== undefined && r.categoryId !== filters.categoryId) || (filters.accountId !== undefined && r.accountId !== filters.accountId)) continue;
      const key = JSON.stringify([r.month, r.categoryId, r.accountId ?? null]);
      const item = out.get(key) ?? { month: r.month, categoryId: r.categoryId, accountId: r.accountId, plannedCents: 0, actualCents: 0, remainingCents: 0, exceededCents: 0 };
      const total = add(item[field], r.amountCents); if (total === undefined) return false;
      item[field] = total; out.set(key, item);
    }
    return true;
  };
  if (!addRows(plans, "plannedCents") || !addRows(actuals, "actualCents")) return { valid: false, error: "unsafe_total" };
  const items = [...out.values()].map(r => ({ ...r, remainingCents: r.plannedCents - r.actualCents, exceededCents: Math.max(0, r.actualCents - r.plannedCents) })).sort((a,b) => a.month.localeCompare(b.month) || a.categoryId.localeCompare(b.categoryId) || (a.accountId ?? "").localeCompare(b.accountId ?? ""));
  return { valid: true, items };
}
