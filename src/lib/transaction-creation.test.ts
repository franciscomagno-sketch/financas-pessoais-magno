import { describe, expect, it, vi } from "vitest";
import { commitTransaction, type TransactionPreview, type TransactionStore } from "./transaction-creation";
type Draft = {};
const preview: TransactionPreview<Draft> = { kind: "expense", idempotencyKey: "k1", fingerprint: "f1", draft: {}, impact: { cents: -100 } };
const approved = { confirmed: true, approved: true };
function setup() {
  const save = vi.fn(async () => "created" as const);
  return { save, store: { commitWithAudit: save } as TransactionStore<Draft> };
}
describe("transaction creation", () => {
  it("requires approval before writing", async () => {
    const { store, save } = setup();
    await expect(commitTransaction(store, preview, { confirmed: false, approved: true })).rejects.toThrow("authorization_required");
    expect(save).not.toHaveBeenCalled();
  });
  it("rejects unsafe cent values", async () => {
    const { store, save } = setup();
    await expect(commitTransaction(store, { ...preview, impact: { cents: Number.MAX_SAFE_INTEGER + 1 } }, approved)).rejects.toThrow("invalid_impact");
    expect(save).not.toHaveBeenCalled();
  });
  it("saves the approved preview with audit exactly once", async () => {
    const { store, save } = setup();
    await expect(commitTransaction(store, preview, approved)).resolves.toBe("created");
    expect(save).toHaveBeenCalledWith({ preview, authorizedByUser: true });
    expect(save).toHaveBeenCalledTimes(1);
  });
});
