export type CategoryCreationSession = {
  access_token: string;
  user?: { id?: string } | null;
} | null;

export type CategoryCreationPreview = {
  ownerId: string;
  name: string;
  type: "income" | "expense";
};

export type CreatedCategory = {
  id: string;
  userId: string;
  name: string;
  type: "income" | "expense";
  active: boolean;
};

export type CategoryCreationResponse = {
  status: "created" | "already_created";
  category: CreatedCategory;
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

export function categoryCreationPreviewMatches(
  preview: CategoryCreationPreview,
  approved: CategoryCreationPreview,
): boolean {
  return (
    preview.ownerId === approved.ownerId &&
    preview.name === approved.name &&
    preview.type === approved.type
  );
}

export class SupabaseCategoryCreationApi {
  private readonly url: string;

  constructor(
    url: string,
    private readonly anonKey: string,
    private readonly getSession: () => Promise<CategoryCreationSession>,
    private readonly fetcher: typeof fetch = fetch,
  ) {
    let normalizedUrl = url.trim();
    while (normalizedUrl.endsWith("/")) {
      normalizedUrl = normalizedUrl.slice(0, -1);
    }
    this.url = normalizedUrl;
    if (!this.url || !anonKey.trim()) {
      throw new Error("Configure a URL e a chave pública do Supabase.");
    }
  }

  async create(
    preview: CategoryCreationPreview,
    approved: CategoryCreationPreview,
    idempotencyKey: string,
  ): Promise<CategoryCreationResponse> {
    if (!categoryCreationPreviewMatches(preview, approved)) {
      throw new Error("A prévia aprovada não corresponde aos dados atuais.");
    }
    if (!idempotencyKey.trim()) {
      throw new Error("A chave de idempotência é obrigatória.");
    }

    const session = await this.getSession();
    const userId = session?.user?.id;
    if (!session?.access_token || !userId) {
      throw new Error("Entre na sua conta para criar uma categoria.");
    }
    if (preview.ownerId !== userId) {
      throw new Error("A categoria não pertence à sessão autenticada.");
    }

    const response = await this.fetcher(
      `${this.url}/rest/v1/rpc/create_finance_category`,
      {
        method: "POST",
        headers: {
          apikey: this.anonKey,
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          p_name: preview.name,
          p_category_type: preview.type,
          p_idempotency_key: idempotencyKey,
        }),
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
        error?.message ||
          error?.error_description ||
          error?.error ||
          `Falha ao criar categoria (HTTP ${response.status}).`,
      );
    }

    const payload = data as RpcPayload | null;
    if (
      !payload ||
      (payload.status !== "created" && payload.status !== "already_created") ||
      !payload.category ||
      typeof payload.category !== "object"
    ) {
      throw new Error("Resposta inesperada ao criar categoria.");
    }

    const row = payload.category as CategoryRow;
    if (
      typeof row.id !== "string" ||
      typeof row.user_id !== "string" ||
      row.user_id !== userId ||
      typeof row.name !== "string" ||
      (row.category_type !== "income" && row.category_type !== "expense") ||
      typeof row.is_active !== "boolean"
    ) {
      throw new Error("A resposta contém uma categoria inválida ou de outro usuário.");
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
