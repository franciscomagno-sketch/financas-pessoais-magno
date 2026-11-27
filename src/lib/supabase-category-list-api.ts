export type CategoryListSession = {
  access_token: string;
  user?: { id?: string } | null;
} | null;

export type CategoryType = "income" | "expense";

export type ListedCategory = {
  id: string;
  userId: string;
  name: string;
  type: CategoryType;
  active: boolean;
};

type CategoryRow = {
  id?: unknown;
  user_id?: unknown;
  name?: unknown;
  category_type?: unknown;
  is_active?: unknown;
};

type ApiError = {
  message?: string;
  error_description?: string;
  error?: string;
};

export class SupabaseCategoryListApi {
  private readonly url: string;

  constructor(
    url: string,
    private readonly anonKey: string,
    private readonly getSession: () => Promise<CategoryListSession>,
  ) {
    this.url = url.trim().replace(/\/+$/, "");
    if (!this.url || !anonKey.trim()) {
      throw new Error("Configure a URL e a chave pública do Supabase.");
    }
  }

  async list(): Promise<ListedCategory[]> {
    const session = await this.getSession();
    const userId = session?.user?.id;
    if (!session?.access_token || !userId) {
      throw new Error("Entre na sua conta para consultar as categorias.");
    }

    const response = await fetch(
      `${this.url}/rest/v1/finance_categories?select=id,user_id,name,category_type,is_active&order=created_at.asc`,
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
        error?.message ||
          error?.error_description ||
          error?.error ||
          `Falha ao consultar categorias (HTTP ${response.status}).`,
      );
    }
    if (!Array.isArray(data)) {
      throw new Error("Resposta inesperada ao consultar categorias.");
    }

    return data.map((value: CategoryRow) => {
      if (
        typeof value.id !== "string" ||
        typeof value.user_id !== "string" ||
        value.user_id !== userId ||
        typeof value.name !== "string" ||
        (value.category_type !== "income" && value.category_type !== "expense") ||
        typeof value.is_active !== "boolean"
      ) {
        throw new Error("A resposta contém uma categoria inválida ou de outro usuário.");
      }
      return {
        id: value.id,
        userId: value.user_id,
        name: value.name,
        type: value.category_type,
        active: value.is_active,
      };
    });
  }
}
