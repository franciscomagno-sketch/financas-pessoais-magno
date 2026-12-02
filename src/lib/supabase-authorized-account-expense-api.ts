export type AuthorizedExpensePart = {
  account_id: string;
  amount_cents: number;
};

export type AuthorizedAccountExpensePayload = {
  transaction_type: "expense";
  amount_cents: number;
  description: string;
  occurred_on: string;
  category_id: string | null;
  parts: AuthorizedExpensePart[];
};

type AuthSession = {
  access_token: string;
  user?: { id?: string } | null;
} | null;

type RpcError = {
  message?: string;
  error_description?: string;
  error?: string;
};

export type ExpenseAuthorizationResult = {
  status: "authorized";
  authorization_id: string;
  authorized_at: string;
};

export type AuthorizedExpenseResult = {
  status: "created" | "already_created";
  transaction_id: string;
};

export class SupabaseAuthorizedAccountExpenseApi {
  private readonly url: string;

  constructor(
    url: string,
    private readonly anonKey: string,
    private readonly getSession: () => Promise<AuthSession>,
    private readonly fetcher: typeof fetch = fetch,
  ) {
    this.url = url.trim().replace(/\/+$/, "");
    if (!this.url || !anonKey.trim()) {
      throw new Error("Configure a URL e a chave pública do Supabase.");
    }
  }

  async authorizeExpense(
    authorizationId: string,
    payload: AuthorizedAccountExpensePayload,
  ): Promise<ExpenseAuthorizationResult> {
    if (!authorizationId.trim()) throw new Error("A authorizaçção é obrigatória.");
    const result = await this.rpc<ExpenseAuthorizationResult>(
      "authorize_finance_transaction",
      {
        p_authorization_id: authorizationId,
        p_action: "create",
        p_transaction_id: null,
        p_request_payload: payload,
      },
    );
    if (
      !result ||
      result.status !== "authorized" ||
      result.authorization_id !== authorizationId ||
      typeof result.authorized_at !== "string"
    ) {
      throw new Error("Resposta inesperada ao registrar a autorização.");
    }
    return result;
  }

  async createAuthorizedExpense(
    authorizationId: string,
    idempotencyKey: string,
    payload: AuthorizedAccountExpensePayload,
  ): Promise<AuthorizedExpenseResult> {
    if (!authorizationId.trim() || !idempotencyKey.trim()) {
      throw new Error("Autorização e chave de idempotência são obrigatórias.");
    }
    const result = await this.rpc<AuthorizedExpenseResult>(
      "create_authorized_account_expense",
      {
        p_authorization_id: authorizationId,
        p_idempotency_key: idempotencyKey,
        p_payload: payload,
      },
    );
    if (
      !result ||
      !["created", "already_created"].includes(result.status) ||
      typeof result.transaction_id !== "string"
    ) {
      throw new Error("Resposta inesperada ao registrar a despesa.");
    }
    return result;
  }

  private async rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
    const session = await this.getSession();
    if (!session?.access_token || !session.user?.id) {
      throw new Error("Entre na sua conta antes de continuar.");
    }
    const response = await this.fetcher(`${this.url}/rest/v1/rpc/${name}`, {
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
          `Falha na operação financeira (HTTP ${response.status}).`,
      );
    }
    return data as T;
  }
}
