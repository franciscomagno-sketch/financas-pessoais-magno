import { afterEach, describe, expect, it, vi } from "vitest";
import { SupabaseAccountMutationApi } from "./supabase-account-mutation-api";
import type { AccountMutationPreview } from "./account-mutation";

const preview: AccountMutationPreview = {
  ownerId: "user-1",
  accountId: "account-1",
  action: "update",
  before: { name: "Conta principal", type: "checking", active: true },
  after: { name: "Conta diária", type: "savings" },
  key: "operation-1",
};

const session = {
  access_token: "user-access-token",
  user: { id: "user-1" },
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("SupabaseAccountMutationApi", () => {
  it("sends the approved preview to the authenticated RPC", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: "updated", account: { id: "account-1" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const api = new SupabaseAccountMutationApi(
      "https://example.supabase.co/",
      "public-anon-key",
      async () => session,
    );

    const result = await api.apply(preview, { ...preview });

    expect(result.status).toBe("updated");
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://example.supabase.co/rest/v1/rpc/mutate_finance_account");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("apikey")).toBe("public-anon-key");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer user-access-token");
    expect(JSON.parse(String(init.body))).toEqual({
      p_account_id: "account-1",
      p_action: "update",
      p_name: "Conta diária",
      p_account_type: "savings",
      p_idempotency_key: "operation-1",
    });
  });

  it("does not call the RPC when the exact preview was not approved", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const api = new SupabaseAccountMutationApi(
      "https://example.supabase.co",
      "public-anon-key",
      async () => session,
    );

    await expect(api.apply(preview, null)).rejects.toThrow("prévia exata");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a session that does not own the approved preview", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const api = new SupabaseAccountMutationApi(
      "https://example.supabase.co",
      "public-anon-key",
      async () => ({ ...session, user: { id: "other-user" } }),
    );

    await expect(api.apply(preview, preview)).rejects.toThrow("sessão autenticada");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("surfaces the RPC error message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ message: "A conta está inativa." }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
    const api = new SupabaseAccountMutationApi(
      "https://example.supabase.co",
      "public-anon-key",
      async () => session,
    );

    await expect(api.apply(preview, preview)).rejects.toThrow("A conta está inativa.");
  });
});
