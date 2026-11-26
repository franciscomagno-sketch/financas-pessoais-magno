import { ACCOUNT_TYPES, type AccountType } from "./account-creation";

export type AccountListSession = {
  access_token: string;
  user?: { id?: string } | null;
} | null;

export type ListedAccount = {
  id: string;
  userId: string;
  name: string;
  type: AccountType;
  active: boolean;
};

type AccountRow = {
  id?: unknown;
  user_id?: unknown;
  name?: unknown;
  account_type?: unknown;
  is_active?: unknown;
};

type ApiError = { message?: string; error_description?: string; error?: string };

export class SupabaseAccountListApi {
  private readonly url: string;

  constructor(
    url: string,
    private readonly anonKey: string,
    private readonly getSession: () => Promise<AccountListSession>,
  ) {
    this.url = url.trim().replace(/\/+$/, "");
    if (!this.url || !anonKey.trim()) {
      throw new Error("Configure a URL e a chave pública do Supabase.");
    }
  }

  async list(): Promise<ListedAccount[]> {
    const session = await this.getSession();
    const userId = session?.user?.id;
    if (!session?.access_token || !userId) {
      throw new Error("Entre na sua conta para consultar as contas.");
    }

    const response = await fetch(
      `${this.url}/rest/v1/finance_accounts?select=id,user_id,name,account_type,is_active&order=created_at.asc`,
      {
        method: "GET",
        headers: {
          apikey: this.anonKey,
          Authorization: `Bearer ${session.access_token}`,
        },
      },
    );
    const text = await response.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    if (!response.ok) {
      const error = data as ApiError | null;
      throw new Error(
        error?.message || error?.error_description || error?.error ||
          `Falha ao consultar contas (HTTP ${response.status}).`,
      );
    }
    if (!Array.isArray(data)) throw new Error("Resposta inesperada ao consultar contas.");

    return data.map((value: AccountRow) => {
      if (
        typeof value.id !== "string" ||
        typeof value.user_id !== "string" ||
        value.user_id !== userId ||
        typeof value.name !== "string" ||
        typeof value.is_active !== "boolean" ||
        typeof value.account_type !== "string" ||
        !ACCOUNT_TYPES.includes(value.account_type as AccountType)
      ) {
        throw new Error("A resposta contém uma conta inválida ou de outro usuário.");
      }
      return {
        id: value.id,
        userId: value.user_id,
        name: value.name,
        type: value.account_type as AccountType,
        active: value.is_active,
      };
    });
  }
}
