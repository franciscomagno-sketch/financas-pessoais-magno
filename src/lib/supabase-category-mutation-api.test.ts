import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SupabaseCategoryMutationApi,
  type CategoryMutationSession,
} from "./supabase-category-mutation-api";

const preview = { ownerId: "user-1", categoryId: "cat-1", name: "Mercado", type: "expense" as const, active: false };
const session = { access_token: "token-1", user: { id: "user-1" } };
const row = { id: "cat-1", user_id: "user-1", name: "Mercado", category_type: "expense", is_active: false };
const ok = { status: "updated", category: row };
const api = (getSession: () => Promise<CategoryMutationSession> = async () => session) => new SupabaseCategoryMutationApi("https://example.supabase.co", "anon-key", getSession);
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("SupabaseCategoryMutationApi", () => {
  it("sends the approved update with the authenticated session", async () => {
    const f = vi.fn().mockResolvedValue(json(ok)); vi.stubGlobal("fetch", f);
    await expect(api().mutate(preview, { ...preview }, "key-1")).resolves.toEqual({ status: "updated", category: { id: "cat-1", userId: "user-1", name: "Mercado", type: "expense", active: false } });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://example.supabase.co/rest/v1/rpc/mutate_finance_category");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer token-1");
    expect(JSON.parse(String(init.body))).toEqual({ p_category_id: "cat-1", p_name: "Mercado", p_category_type: "expense", p_is_active: false, p_idempotency_key: "key-1" });
  });
  it("rejects an approval that differs from the current preview before the RPC", async () => {
    const f = vi.fn(); vi.stubGlobal("fetch", f);
    await expect(api().mutate(preview, { ...preview, active: true }, "key-1")).rejects.toThrow("A prévia aprovada não corresponde aos dados atuais.");
    expect(f).not.toHaveBeenCalled();
  });
  it("does not call the RPC without a session", async () => {
    const f = vi.fn(); vi.stubGlobal("fetch", f);
    await expect(api(async () => null).mutate(preview, preview, "key-1")).rejects.toThrow("Entre na sua conta para alterar uma categoria.");
    expect(f).not.toHaveBeenCalled();
  });
  it("rejects a preview owned by a different authenticated user", async () => {
    const f = vi.fn(); vi.stubGlobal("fetch", f);
    await expect(api(async () => ({ ...session, user: { id: "user-2" } })).mutate(preview, preview, "key-1")).rejects.toThrow("A categoria não pertence à sessão autenticada.");
    expect(f).not.toHaveBeenCalled();
  });
  it("surfaces RPC errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ message: "Nome já utilizado." }, 409)));
    await expect(api().mutate(preview, preview, "key-1")).rejects.toThrow("Nome já utilizado.");
  });
  it("rejects a response containing another user's category", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ ...ok, category: { ...row, user_id: "user-2" } })));
    await expect(api().mutate(preview, preview, "key-1")).rejects.toThrow();
  });
});
