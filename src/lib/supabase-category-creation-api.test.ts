import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SupabaseCategoryCreationApi,
  type CategoryCreationPreview,
  type CategoryCreationSession,
} from "./supabase-category-creation-api";

const preview: CategoryCreationPreview = {
  ownerId: "user-1",
  name: "Mercado",
  type: "expense",
};
const session: CategoryCreationSession = {
  access_token: "user-access-token",
  user: { id: "user-1" },
};
const created = {
  status: "created",
  category: {
    id: "category-1",
    user_id: "user-1",
    name: "Mercado",
    category_type: "expense",
    is_active: true,
  },
};

function createApi(
  getSession: () => Promise<CategoryCreationSession | null> = async () => session,
) {
  return new SupabaseCategoryCreationApi(
    "https://example.supabase.co/",
    "public-anon-key",
    getSession,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("SupabaseCategoryCreationApi", () => {
  it("sends the approved category to the authenticated RPC and validates its response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(created), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(createApi().create(preview, { ...preview }, "operation-1")).resolves.toEqual({
      status: "created",
      category: {
        id: "category-1",
        userId: "user-1",
        name: "Mercado",
        type: "expense",
        active: true,
      },
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://example.supabase.co/rest/v1/rpc/create_finance_category");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("apikey")).toBe("public-anon-key");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer user-access-token");
    expect(JSON.parse(String(init.body))).toEqual({
      p_name: "Mercado",
      p_category_type: "expense",
      p_idempotency_key: "operation-1",
    });
  });

  it("does not call the RPC without an authenticated session", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(createApi(async () => null).create(preview, preview, "operation-1")).rejects.toThrow(
      "Entre na sua conta para criar uma categoria.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an approved preview belonging to another user before calling the RPC", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      createApi().create(preview, { ...preview, ownerId: "user-2" }, "operation-1"),
    ).rejects.toThrow("A prévia aprovada não corresponde aos dados atuais.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a session that does not own the category preview", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      createApi(async () => ({ ...session, user: { id: "user-2" } })).create(
        preview,
        preview,
        "operation-1",
      ),
    ).rejects.toThrow("A categoria não pertence à sessão autenticada.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("surfaces the RPC error message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ message: "Nome já utilizado." }), {
          status: 409,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
    await expect(createApi().create(preview, preview, "operation-1")).rejects.toThrow(
      "Nome já utilizado.",
    );
  });

  it("rejects a successful response containing another user's category", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            ...created,
            category: { ...created.category, user_id: "user-2" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );
    await expect(createApi().create(preview, preview, "operation-1")).rejects.toThrow(
      "A resposta contém uma categoria inválida ou de outro usuário.",
    );
  });
});
