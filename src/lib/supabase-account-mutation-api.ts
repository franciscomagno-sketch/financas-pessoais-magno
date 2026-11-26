import {
  applyAccountMutation,
  type AccountMutationTransport,
} from "./account-mutation-transport";
import type { AccountMutationPreview } from "./account-mutation";

type AuthSession = {
  access_token: string;
  user?: { id?: string } | null;
} | null;

type rpcError = { message?: string; error_description?: string; error?: string };

export class SupabaseAccountMutationApi {
  private readonly url: string;

  constructor(
    url: string,
    private readonly anonKey: string,
    private readonly getSession: () => Promise<AuthSession>,
  ) {
    const normalizedUrl = url.trim().replace(/\/+$/, "");
    if (!normalizedUrl || !anonKey.trim()) {
      throw new Error("Configure a URL e a chave pública do Supabase.");
    }
    this.url = normalizedUrl;
  }

  async apply(
    preview: AccountMutationPreview,
    approved: AccountMutationPreview | null,
  ) {
    const transport: AccountMutationTransport = {
      authenticatedUserId: async () => {
        const session = await this.getSession();
        return session?.user?.id ?? null;
      },
      mutateAccount: async (args) => {
        const session = await this.getSession();
        if (!session?.access_token || session.user?.id !== preview.ownerId) {
          throw new Error("A sessão autenticada não corresponde à conta autorizada.");
        }

        const response = await fetch(`${this.url}/rest/v1/rpc/mutate_finance_account`, {
          method: "POST",
          headers: {
            apikey: this.anonKey,
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(args),
        });
        const text = await response.text();
        let data: unknown = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch {
          data = text;
        }
        if (!response.ok) {
          const error = data as RpcError | null;
          throw new Error(
            error?.message || error?.error_description || error?.error ||
              `Falha ao atualizar a conta (HTTP ${response.status}).`,
          );
        }
        return data;
      },
    };

    return applyAccountMutation(transport, preview, approved);
  }
}
