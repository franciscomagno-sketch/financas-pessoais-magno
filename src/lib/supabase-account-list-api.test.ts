import { afterEach, describe, expect, it, vi } from "vitest";
import { SupabaseAccountListApi, type AccountListSession } from "./supabase-account-list-api";

const session: AccountListSession = {
  access_token: "user-access-token",
  user: { id: "user-1" },
};

function createApi(getSession: () => Promise<AccountListSession> = async () => session) {
  return new SupabaseAccountListApi(
    "https://example.supabase.co/",
    "public-anon-key",
    getSession,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SupabaseAccountListApi", () => {
  it("lists authenticated user's accounts and validates the response", async () => {
    const rows = [
      {
        id: "account-1",
        user_id: "user-1",
        name: "Carteira",
        account_type: "cash",
        is_active: true,
      },
    ];
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(rows), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const accounts = await createApi().list();

    expect(fetchMock).toHaveBeenCalledWith(
      "https://example.supabase.co/rest/v1/finance_accounts?select=id,user_id,name,account_type,is_active&order=created_at.asc",
      {
        method: "GET",
        headers: {
          apikey: "public-anon-key",
          Authorization: "Bearer user-access-token",
        },
      },
    );
    expect(accounts).toEqual([
      {
        id: "account-1",
        userId: "user-1",
        name: "Carteira",
        type: "cash",
        active: true,
      },
    ]);
  });

  it("blocks requests without an authenticated session", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(createApi(async () => null).list()).rejects.toThrow(
      "Entre na sua conta para consultar as contas.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects rows owned by another user", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify([
            {
              id: "foreign-account",
              user_id: "user-2",
              name: "Conta alheia",
              account_type: "checking",
              is_active: true,
            },
          ]),
          { status: 200 },
        ),
      ),
    );

    await expect(createApi().list()).rejects.toThrow(
      "A resposta contém uma conta inválida ou de outro usuário.",
    );
  });
});
