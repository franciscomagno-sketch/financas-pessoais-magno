import { mutationRpcArguments, previewMatches, type AccountMutationPreview } from "./account-mutation";

type RpcArgs = ReturnType<typeof mutationRpcArguments>;
type RpcResult = { status: "updated" | "deactivated" | "already_applied"; account: Record<string, unknown> };
export type AccountMutationTransport = {
  authenticatedUserId(): Promise<string | null>;
  mutateAccount(args: RpcArgs): Promise<unknown>;
};

export async function applyAccountMutation(
  transport: AccountMutationTransport,
  preview: AccountMutationPreview,
  approved: AccountMutationPreview | null,
): Promise<RpcResult> {
  if (!previewMatches(preview, approved)) throw new Error("A prévia exata precisa ser autorizada antes de salvar.");
  const userId = await transport.authenticatedUserId();
  if (!userId || userId !== preview.ownerId) throw new Error("A prévia não pertence à sessão autenticada.");
  const result = await transport.mutateAccount(mutationRpcArguments(preview)) as RpcResult;
  if (!result || !["updated", "deactivated", "already_applied"].includes(result.status) || !result.account || typeof result.account !== "object") {
    throw new Error("Resposta inesperada ao atualizar a conta.");
  }
  return result;
}
