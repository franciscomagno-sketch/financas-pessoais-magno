import { ACCOUNT_TYPES, type AccountType } from "./account-creation";

export interface ManagedAccount {
  id: string;
  userId: string;
  name: string;
  type: AccountType;
  active: boolean;
}

export type AccountMutationPreview =
  | {
      ownerId: string;
      accountId: string;
      action: "update";
      before: { name: string; type: AccountType; active: true };
      after: { name: string; type: AccountType };
      key: string;
    }
  | {
      ownerId: string;
      accountId: string;
      action: "deactivate";
      before: { name: string; type: AccountType; active: true };
      after: { active: false };
      key: string;
    };

export function previewAccountUpdate(
  ownerId: string,
  account: ManagedAccount,
  changes: { name: string; type: AccountType },
  key: string,
): AccountMutationPreview | null {
  const name = changes.name.trim();
  if (
    !ownerId.trim() || account.userId !== ownerId || !account.active ||
    !account.id.trim() || !key.trim() || !name || name.length > 80 ||
    !ACCOUNT_TYPES.includes(changes.type)
  ) return null;
  return {
    ownerId,
    accountId: account.id,
    action: "update",
    before: { name: account.name, type: account.type, active: true },
    after: { name, type: changes.type },
    key,
  };
}

export function previewAccountDeactivation(
  ownerId: string,
  account: ManagedAccount,
  key: string,
): AccountMutationPreview | null {
  if (
    !ownerId.trim() || account.userId !== ownerId || !account.active ||
    !account.id.trim() || !key.trim()
  ) return null;
  return {
    ownerId,
    accountId: account.id,
    action: "deactivate",
    before: { name: account.name, type: account.type, active: true },
    after: { active: false },
    key,
  };
}

export function previewMatches(
  preview: AccountMutationPreview,
  approved: AccountMutationPreview | null,
): boolean {
  return Boolean(approved) && JSON.stringify(preview) === JSON.stringify(approved);
}

export function mutationRpcArguments(preview: AccountMutationPreview) {
  return {
    p_account_id: preview.accountId,
    p_action: preview.action,
    p_name: preview.action === "update" ? preview.after.name : null,
    p_account_type: preview.action === "update" ? preview.after.type : null,
    p_idempotency_key: preview.key,
  };
}
