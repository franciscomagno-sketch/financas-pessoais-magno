export type TransactionKind = "income" | "expense";

export interface TransactionPreview<TDraft = unknown> {
  kind: TransactionKind;
  idempotencyKey: string;
  fingerprint: string;
  draft: TDraft;
  impact: Readonly<Record<string, number>>;
}

export interface TransactionStore<TDraft> {
  /** Atomically saves the transaction, authorization, history, and idempotency key. */
  commitWithAudit(input: {
    preview: TransactionPreview<TDraft>;
    authorizedByUser: true;
  }): Promise<"created" | "already_created">;
}

export async function commitTransaction<TDraft>(
  store: TransactionStore<TDraft>,
  preview: TransactionPreview<TDraft>,
  authorization: { confirmed: boolean; approved: boolean },
): Promise<"created" | "already_created"> {
  if (!authorization.confirmed || !authorization.approved) {
    throw new Error("authorization_required");
  }
  if (
    !preview.idempotencyKey.trim() ||
    !preview.fingerprint.trim() ||
    !preview.impact ||
    typeof preview.impact !== "object" ||
    Array.isArray(preview.impact)
  ) {
    throw new Error("invalid_preview");
  }
  for (const amount of Object.values(preview.impact)) {
    if (!Number.isSafeInteger(amount)) throw new Error("invalid_impact");
  }
  return store.commitWithAudit({ preview, authorizedByUser: true });
}
