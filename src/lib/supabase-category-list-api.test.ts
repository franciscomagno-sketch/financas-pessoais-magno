import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SupabaseCategoryListApi,
  type CategoryListSession,
} from "./supabase-category-list-api";

const session: CategoryListSession = {
  access_token: "user-access-token",
  user: { id: "user-1" },
};

function createApi(getSession: () => Promise<CategoryListSession> = async () => session) {
  return new SupabaseCategoryListApi(
    "https://example.supabase.co/",
    "public-anon-key",
    getSession,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SupabaseCategoryListApi", () => {
  it("lists categories with the authenticated user's session and validates the response", async () => {
    const rows = [
      {
        id: "category-1",
        user_id: "user-1",
        name: "Salário",
        category_type: "income",
        is_active: true,
      },
    ];
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(rows), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(createApi().list()).resolves.toEqual([
      {
        id: "category-1",
        userId: "user-1",
        name: "Salário",
        type: "income",
        active: true,
      },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://example.supabase.co/rest/v1/finance_categories?select=id,user_id,name,category_type,is_active&order=created_at.asc",
      {
        method: "GET",
        headers: {
          apikey: "public-anon-key",
          Authorization: "Bearer user-access-token",
        },
      },
    );
  });

  it("blocks requests without an authenticated session", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(createApi(async () => null).list()).rejects.toThrow(
      "Entre na sua conta para consultar as categorias.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects categories belonging to another user", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify([
            {
              id: "category-foreign",
              user_id: "user-2",
              name: "Categoria alheia",
              category_type: "expense",
              is_active: true,
            },
          ]),
          { status: 200 },
        ),
      ),
    );

    await expect(createApi().list()).rejects.toThrow(
      "A resposta contém uma categoria inválida ou de outro usuário.",
    );
  });

  it("rejects categories with an unsupported type", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify([
            {
              id: "category-1",
              user_id: "user-1",
              name: "Categoria inválida",
              category_type: "transfer",
              is_active: true,
            },
          ]),
          { status: 200 },
        ),
      ),
    );

    await expect(createApi().list()).rejects.toThrow(
      "A resposta contém uma categoria inválida ou de outro usuário.",
    );
  });

  it("surfaces Supabase API errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ message: "Acesso negado por RLS." }), {
          status: 403,
        }),
      ),
    );

    await expect(createApi().list()).rejects.toThrow("Acesso negado por RLS.");
  });
});