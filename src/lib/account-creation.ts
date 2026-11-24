export const ACCOUNT_TYPES = ["checking", "savings", "cash", "meal_voucher"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];
export interface Draft { name: string; type: AccountType; key: string }
export interface Preview { ownerId: string; name: string; type: AccountType; key: string }
export interface Account extends Preview { id: string; active: true }

export function preview(ownerId: string, draft: Draft): Preview | null {
  if (!ownerId.trim() || !draft.name.trim() || !draft.key.trim() || !ACCOUNT_TYPES.includes(draft.type)) return null;
  return { ownerId, name: draft.name.trim(), type: draft.type, key: draft.key };
}

export interface Tx {
  find(ownerId: string, key: string): Promise<{ fingerprint: string; account: Account } | null>;
  create(input: Omit<Account, "id">): Promise<Account>;
  authorize(entry: { ownerId: string; key: string; name: string; type: AccountType }): Promise<void>;
  audit(entry: { ownerId: string; key: string; before: null; after: Account }): Promise<void>;
  save(entry: { ownerId: string; key: string; fingerprint: string; account: Account }): Promise<void>;
}
export interface Store { transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> }
export type Result =
  | { ok: true; status: "created" | "already_created"; account: Account }
  | { ok: false; error: "authorization_required" | "preview_mismatch" | "idempotency_conflict" };
const fingerprint = (p: Preview) => JSON.stringify([p.name, p.type]);
const same = (a: Preview, b: Preview) => a.ownerId === b.ownerId && a.name === b.name && a.type === b.type && a.key === b.key;

/** Store adapter must use one atomic transaction, serialize owner/key, and retain records indefinitely. */
export async function commit(store: Store, p: Preview, confirmed: boolean, approved: Preview | null): Promise<Result> {
  if (!confirmed) return { ok: false, error: "authorization_required" };
  if (!approved || !same(p, approved)) return { ok: false, error: "preview_mismatch" };
  return store.transaction(async (tx) => {
    const prior = await tx.find(p.ownerId, p.key);
    if (prior) return prior.fingerprint === fingerprint(p)
      ? { ok: true, status: "already_created", account: prior.account } as const
      : { ok: false, error: "idempotency_conflict" } as const;
    const account = await tx.create({ ...p, active: true });
    await tx.authorize({ ownerId: p.ownerId, key: p.key, name: p.name, type: p.type });
    await tx.audit({ ownerId: p.ownerId, key: p.key, before: null, after: account });
    await tx.save({ ownerId: p.ownerId, key: p.key, fingerprint: fingerprint(p), account });
    return { ok: true, status: "created", account } as const;
  });
}
