import { describe, expect, it } from "vitest";
import {
  mutationRpcArguments,
  previewAccountDeactivation,
  previewAccountUpdate,
  previewMatches,
  type ManagedAccount,
} from "./account-mutation";

const account = (overrides: Partial<ManagedAccount> = {}): ManagedAccount => ({
  id: "a1",
  userId: "u1",
  name: "Conta principal",
  type: "checking",
  active: true,
  ...overrides,
});

describe("account mutations", () => {
  it("creates a normalized update preview with before and after snapshots", () => {
    expect(
      previewAccountUpdate("u1", account(), { name: "  Conta diária  ", type: "savings" }, "k1"),
    ).toEqual({
      ownerId: "u1",
      accountId: "a1",
      action: "update",
      before: { name: "Conta principal", type: "checking", active: true },
      after: { name: "Conta diária", type: "savings" },
      key: "k1",
    });
  });

  it("rejects updates for another owner, inactive or invalid accounts, and invalid changes", () => {
    expect(previewAccountUpdate("u2", account(), { name: "Outra", type: "checking" }, "k1")).toBeNull();
    expect(previewAccountUpdate("u1", account({ active: false }), { name: "Outra", type: "checking" }, "k1")).toBeNull();
    expect(previewAccountUpdate("u1", account({ id: " " }), { name: "Outra", type: "checking" }, "k1")).toBeNull();
    expect(previewAccountUpdate("u1", account(), { name: "  ", type: "checking" }, "k1")).toBeNull();
    expect(previewAccountUpdate("u1", account(), { name: "x".repeat(81), type: "checking" }, "k1")).toBeNull();
    expect(previewAccountUpdate("u1", account(), { name: "Outra", type: "invalid" as never }, "k1")).toBeNull();
    expect(previewAccountUpdate("u1", account(), { name: "Outra", type: "checking" }, " ")).toBeNull();
  });

  it("creates a deactivation preview that preserves account details in the before snapshot", () => {
    expect(previewAccountDeactivation("u1", account(), "k2")).toEqual({
      ownerId: "u1",
      accountId: "a1",
      action: "deactivate",
      before: { name: "Conta principal", type: "checking", active: true },
      after: { active: false },
      key: "k2",
    });
  });

  it("rejects deactivation for another owner, an inactive account, or a blank key", () => {
    expect(previewAccountDeactivation("u2", account(), "k1")).toBeNull();
    expect(previewAccountDeactivation("u1", account({ active: false }), "k1")).toBeNull();
    expect(previewAccountDeactivation("u1", account(), " ")).toBeNull();
  });

  it("accepts only the exact preview the user approved", () => {
    const preview = previewAccountUpdate("u1", account(), { name: "Nova", type: "cash" }, "k1");
    expect(preview).not.toBeNull();
    expect(previewMatches(preview!, preview)).toBe(true);
    expect(previewMatches(preview!, null)).toBe(false);
    expect(previewMatches(preview!, { ...preview!, ownerId: "u2" })).toBe(false);
    expect(previewMatches(preview!, { ...preview!, key: "k2" })).toBe(false);
  });

  it("maps update previews to RPC arguments", () => {
    const preview = previewAccountUpdate("u1", account(), { name: "Nova", type: "cash" }, "k1");
    expect(mutationRpcArguments(preview!)).toEqual({
      p_account_id: "a1",
      p_action: "update",
      p_name: "Nova",
      p_account_type: "cash",
      p_idempotency_key: "k1",
    });
  });

  it("maps deactivation previews to RPC arguments with unused fields set to null", () => {
    const preview = previewAccountDeactivation("u1", account(), "k2");
    expect(mutationRpcArguments(preview!)).toEqual({
      p_account_id: "a1",
      p_action: "deactivate",
      p_name: null,
      p_account_type: null,
      p_idempotency_key: "k2",
    });
  });
});
