import { describe, expect, it, vi } from "vitest";
import { commit, preview, type Account, type Preview, type Store, type Tx } from "./account-creation";

const p = (): Preview => preview("u1", { name: " Conta ", type: "checking", key: "k1" })!;
function setup(found: Awaited<ReturnType<Tx["find"]>> = null) {
  const tx: Tx = {
    find: vi.fn().mockResolvedValue(found),
    create: vi.fn(async (input: Omit<Account, "id">): Promise<Account> => ({ ...input, id: "a1" })),
    authorize: vi.fn().mockResolvedValue(undefined), audit: vi.fn().mockResolvedValue(undefined),
    save: vi.fn().mockResolvedValue(undefined),
  };
  let calls = 0;
  const store: Store = { transaction: <T>(work: (tx: Tx) => Promise<T>) => { calls++; return work(tx); } };
  return { store, tx, calls: () => calls };
}

describe("account creation", () => {
  it("validates and normalizes the preview", () => {
    expect(p().name).toBe("Conta");
    expect(preview(" ", { name: "x", type: "checking", key: "k" })).toBeNull();
    expect(preview("u1", { name: " ", type: "checking", key: "k" })).toBeNull();
    expect(preview("u1", { name: "x", type: "checking", key: " " })).toBeNull();
    expect(preview("u1", { name: "x", type: "bad" as never, key: "k" })).toBeNull();
  });

  it("requires confirmation of the unchanged preview before a transaction", async () => {
    const { store, calls } = setup(); const approved = p();
    expect(await commit(store, approved, false, approved)).toEqual({ ok: false, error: "authorization_required" });
    expect(await commit(store, { ...approved, name: "Changed" }, true, approved)).toEqual({ ok: false, error: "preview_mismatch" });
    expect(calls()).toBe(0);
  });

  it("creates once and records authorization, audit, and idempotency", async () => {
    const { store, tx, calls } = setup(); const approved = p();
    expect(await commit(store, approved, true, approved)).toMatchObject({ ok: true, status: "created", account: { id: "a1" } });
    expect(calls()).toBe(1);
    expect(tx.authorize).toHaveBeenCalledOnce(); expect(tx.audit).toHaveBeenCalledOnce(); expect(tx.save).toHaveBeenCalledOnce();
  });

  it("returns the previous result for an identical retry, without duplicate writes", async () => {
    const approved = p(); const account: Account = { ...approved, id: "a1", active: true };
    const { store, tx } = setup({ fingerprint: JSON.stringify([approved.name, approved.type]), account });
    expect(await commit(store, approved, true, approved)).toEqual({ ok: true, status: "already_created", account });
    expect(tx.create).not.toHaveBeenCalled(); expect(tx.authorize).not.toHaveBeenCalled();
    expect(tx.audit).not.toHaveBeenCalled(); expect(tx.save).not.toHaveBeenCalled();
  });

  it("rejects an idempotency key reused for different account details", async () => {
    const approved = p(); const account: Account = { ...approved, id: "a1", active: true };
    const { store, tx } = setup({ fingerprint: JSON.stringify(["Different", approved.type]), account });
    expect(await commit(store, approved, true, approved)).toEqual({ ok: false, error: "idempotency_conflict" });
    expect(tx.create).not.toHaveBeenCalled();
  });
});
