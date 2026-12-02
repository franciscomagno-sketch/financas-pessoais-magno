import { describe, expect, it, vi } from "vitest";
import { SupabaseAuthorizedAccountExpenseApi } from "./supabase-authorized-account-expense-api";

const session = { access_token: "access-token-test", user: { id: "user-1" } };
const payload = {
  transaction_type: "expense" as const,
  amount_cents: 1250,
  description: "Teste de despesa",
  occurred_on: "2026-12-02",
  category_id: null,
  parts: [{ account_id: "account-1", amount_cents: 1250 }],
};

function response(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

describe("SupabaseAuthorizedAccountExpenseApi", () => {
  it("sends authenticated authorization and expense RPC requests with their expected arguments", async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(response({ status: "authorized", authorization_id: "auth-1", authorized_at: "2026-12-02T12:00:00Z" }))
      .mockResolvedValueOnce(response({ status: "created", transaction_id: "transaction-1" }));
    const api = new SupabaseAuthorizedAccountExpenseApi(
      "https://project.supabase.co/",
      "public-anon-key",
      async () => session,
      fetcher,
    );

    const authorization = await api.authorizeExpense("auth-1", payload);
    const result = await api.createAuthorizedExpense(authorization.authorization_id, "request-1", payload);

    expect(authorization.status).toBe("authorized");
    expect(result).toEqual({ status: "created", transaction_id: "transaction-1" });
    expect(fetcher).toHaveBeenCalledTimes(2);

    const [authorizationUrl, authorizationInit] = fetcher.mock.calls[0];
    expect(authorizationUrl).toBe("https://project.supabase.co/rest/v1/rpc/authorize_finance_transaction");
    expect(new Headers(authorizationInit?.headers).get("Authorization")).toBe("Bearer access-token-test");
    expect(new Headers(authorizationInit?.headers).get("apikey")).toBe("public-anon-key");
    expect(JSON.parse(String(authorizationInit?.body))).toEqual({
      p_authorization_id: "auth-1",
      p_action: "create",
      p_transaction_id: null,
      p_request_payload: payload,
    });

    const [expenseUrl, expenseInit] = fetcher.mock.calls[1];
    expect(expenseUrl).toBe("https://project.supabase.co/rest/v1/rpc/create_authorized_account_expense");
    expect(new Headers(expenseInit?.headers).get("Authorization")).toBe("Bearer access-token-test");
    expect(JSON.parse(String(expenseInit?.body))).toEqual({
      p_authorization_id: "auth-1",
      p_idempotency_key: "request-1",
      p_payload: payload,
    });
  });

  it("does not call Supabase when there is no authenticated session", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const api = new SupabaseAuthorizedAccountExpenseApi(
      "https://project.supabase.co",
      "public-anon-key",
      async () => null,
      fetcher,
    );

    await expect(api.createAuthorizedExpense("auth-1", "request-1", payload)).rejects.toThrow(
      "Entre na sua conta antes de continuar.",
    );
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects a blank authorization id without making a request", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const api = new SupabaseAuthorizedAccountExpenseApi(
      "https://project.supabase.co",
      "public-anon-key",
      async () => session,
      fetcher,
    );

    await expect(api.createAuthorizedExpense("  ", "request-1", payload)).rejects.toThrow(
      "Autorização e chave de idempotência são obrigatórias.",
    );
    expect(fetcher).not.toHaveBeenCalled();
  });
});
