import { useState, type FormEvent } from "react";
import type { AuthorizedAccountExpensePayload, SupabaseAuthorizedAccountExpenseApi } from "./supabase-authorized-account-expense-api";

type Account = { id: string; name: string; active: boolean };
type Part = { account_id: string; amount: string };
type Props = { api: SupabaseAuthorizedAccountExpenseApi; accounts: Account[]; categories?: { id: string; name: string }[]; onSaved?: (id: string) => void };
function cents(value: string): number | null { const v = value.trim().replace(",", "."); if (!/^\d+(?:\.\d{1,2})?$/.test(v)) return null; const [a, b = ""] = v.split("."); const n = Number(a) * 100 + Number(b.padEnd(2, "0")); return Number.isSafeInteger(n) && n > 0 ? n : null; }
const money = (n: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n / 100);

export function AccountExpenseFlow({ api, accounts, categories = [], onSaved }: Props) {
  const active = accounts.filter((a) => a.active);
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [total, setTotal] = useState("");
  const [parts, setParts] = useState<Part[]>([{ account_id: "", amount: "" }]);
  const [preview, setPreview] = useState<AuthorizedAccountExpensePayload | null>(null);
  const [busy, setBusy] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const [message, setMessage] = useState("");
  function review(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const totalCents = cents(total); const values = parts.map((p) => cents(p.amount));
    if (!description.trim() || !date || !totalCents || parts.some((p) => !p.account_id) || values.some((n) => n === null) || values.reduce<number>((s, n) => s + (n ?? 0), 0) !== totalCents) { setMessage("Confira descrição, data e valores. As partes devem somar o total."); return; }
    setMessage(""); setPreview({ transaction_type: "expense", amount_cents: totalCents, description: description.trim(), occurred_on: date, category_id: categoryId || null, parts: parts.map((p, i) => ({ account_id: p.account_id, amount_cents: values[i] as number })) });
  }
  async function confirm() {
    if (!preview || busy) return; setBusy(true);
    try { const auth = await api.authorizeExpense(crypto.randomUUID(), preview); const result = await api.createAuthorizedExpense(auth.authorization_id, crypto.randomUUID(), preview); setPreview(null); setDescription(""); setTotal(""); setParts([{ account_id: "", amount: "" }]); setCategoryId(""); setMessage(result.status === "already_created" ? "Lançamento já registrado." : "Despesa registrada."); onSaved?.(result.transaction_id); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível registrar a despesa."); } finally { setBusy(false); }
  }
  return <section aria-labelledby="expense-title"><h2 id="expense-title">Nova despesa paga por contas</h2>
    {preview ? <div role="dialog" aria-modal="true"><h3>Revise antes de confirmar</h3><p>{preview.description} · {preview.occurred_on}</p>{preview.category_id && <p>Categoria: {categories.find((c) => c.id === preview.category_id)?.name ?? "Selecionada"}</p>}<p>Total: <strong>{money(preview.amount_cents)}</strong></p><ul>{preview.parts.map((p, i) => <li key={i}>{active.find((a) => a.id === p.account_id)?.name}: {money(p.amount_cents)}</li>)}</ul><button type="button" disabled={busy} onClick={() => setPreview(null)}>Voltar</button><button type="button" disabled={busy} onClick={confirm}>{busy ? "Registrando…" : "Confirmar e registrar"}</button></div> :
    <form onSubmit={review}><label>Descrição <input required value={description} onChange={(e) => setDescription(e.target.value)} /></label><label>Data <input required type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label><label>Total (R$) <input required inputMode="decimal" placeholder="0,00" value={total} onChange={(e) => setTotal(e.target.value)} /></label><label>Categoria (opcional) <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}><option value="">Sem categoria</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><fieldset><legend>Divisão (até 5 contas)</legend>{parts.map((p, i) => <div key={i}><label>Conta <select required value={p.account_id} onChange={(e) => setParts((old) => old.map((x, j) => j === i ? { ...x, account_id: e.target.value } : x))}><option value="">Selecione</option>{active.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label>Parte (R$) <input required inputMode="decimal" placeholder="0,00" value={p.amount} onChange={(e) => setParts((old) => old.map((x, j) => j === i ? { ...x, amount: e.target.value } : x))} /></label>{parts.length > 1 && <button type="button" onClick={() => setParts((old) => old.filter((_, j) => j !== i))}>Remover</button>}</div>)}{parts.length < 5 && <button type="button" onClick={() => setParts((old) => [...old, { account_id: "", amount: "" }])}>Adicionar conta</button>}</fieldset><button type="submit" disabled={!active.length}>Revisar lançamento</button></form>}
    {message && <p role="status">{message}</p>}{!active.length && <p>Cadastre ou reative uma conta antes de lançar.</p>}
  </section>;
}
