export type CategoryMutationSession = {
  access_token: string;
  user?: { id?: string } | null;
} | null;

export type CategoryMutationPreview = {
  ownerId: string;
  categoryId: string;
  name: string;
  type: "income" | "expense";
  active: boolean;
};

export type MutatedCategory = {
  id: string;
  userId: string;
  name: string;
  type: "income" | "expense";
  active: boolean;
};

export type CategoryMutationResponse = {
  status: "updated" | "already_applied";
  category: MutatedCategory;
};

type CategoryRow = {
  id?: unknown;
  user_id?: unknown;
  name?: unknown;
  category_type?: unknown;
  is_active?: unknown;
};

type RpcPayload = {
  status?: unknown;
  category?: unknown;
};

type ApiError = {
  message?: string;
  error_description?: string;
  error?: string;
};

export function categoryMutationPreviewMatches(
  preview: CategoryMutationPreview,
  approved: CategoryMutationPreview,
): boolean {
  return (
    preview.ownerId === approved.ownerId &&
    preview.categoryId === approved.categoryId &&
    preview.name === approved.name &&
    preview.type === approved.type &&
    preview.active === approved.active
  );
}

export class SupabaseCategoryMutationApi {
  private readonly url: string;

  constructor(
    url: string,
    private readonly anonKey: string,
    private readonly getSession: () => Promise<CategoryMutationSession>,
    private readonly fetcher: typeof fetch = fetch,
  ) {
    this.url = url.trim().replace(/\/+$/, "");
    if (!this.url || !anonKey.trim()) {
      throw new Error("Configure a URL e a chave pública do Supabase.");
    }
  }

  async mutate(
    preview: CategoryMutationPreview,
    approved: CategoryMutationPreview,
    idempotencyKey: string,
  ): Promise<CategoryMutationResponse> {
    if (!categoryMutationPreviewMatches(preview, approved)) {
      throw new Error("A prévia aprovada não corresponde aos dados atuais.");
    }
    if (!idempotencyKey.trim()) {
      throw new Error("A chave de idempotência é obrigatória.");
    }

    const session = await this.getSession();
    const userId = session?.user?.id;
    if (!session?.access_token || !userId) {
      throw new Error("Entre na sua conta para alterar uma categoria.");
    }
    if (preview.ownerId !== userId) {
      throw new Error("A categoria não pertence à sessão autenticada.");
    }

    const response = await this.fetcher(
      `${this.url}/rest/v1/rpc/mutate_finance_category`,
      {
        method: "POST",
        headers: {
          apkey: this.anonKey,
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          p_category_id: preview.categoryId,
          p_name: preview.name,
          p_category_type: preview.type,
          p_is_active: preview.active,
          p_idempotency_key: idempotencyKey,
        }),
      },
    );

    const text = await response.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {      data = text;
    }

    if (!response.ok) {
      const error = data as ApiError | null;
      throw new Error(
        error?.message ||
          error?.error_description ||
          error?.error ||
          `Falha ao alterar categoria (HTTP ${response.status}).`,
      );
    }

    const payload = data as RpcPayload | null;
    if (
      !payload ||
      (payload.status !== "updated" && payload.status !== "already_applied") ||
      !payload.category ||
      typeof payload.category !== "object"
    ) {
      throw new Error("Resposta inesperada ao alterar a categoria.");
    }

    const row = payload.category as CategoryRow;
    if (
      typeof row.id !== "string" ||
      row.id !== preview.categoryId ||
      typeof row.user_id !== "string" ||
      row.user_id !== userId ||
      typeof row.name !== "string" ||
      row.name !== preview.name.trim() ||
      (row.category_type !== "income" && row.category_type !== "expense") ||
      row.category_type !== preview.type ||
      typeof row.is_active !== "boolean" ||
      row.is_active !== preview.active
    ) {
      throw new Error("A resposta contém uma categoria inválida ou de outro usuorio.");
    }

    return {
      status: payload.status,
      category: {
        id: row.id,
        userId: row.user_id,
        name: row.name,
        type: row.category_type,
        active: row.is_active,
      },
    };
  }
}
