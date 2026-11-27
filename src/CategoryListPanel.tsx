import { useEffect, useState } from "react";
import {
  SupabaseCategoryListApi,
  type CategoryListSession,
  type ListedCategory,
} from "./lib/supabase-category-list-api";

function readSession(): Promise<CategoryListSession> {
  try {
    const raw = window.sessionStorage.getItem("finance.supabase.session.v1");
    if (!raw) return Promise.resolve(null);
    const value = JSON.parse(raw) as CategoryListSession;
    if (!value?.access_token || !value.user?.id) return Promise.resolve(null);
    return Promise.resolve(value);
  } catch {
    return Promise.resolve(null);
  }
}

export function CategoryListPanel() {
  const [api] = useState(() => {
    const url = import.meta.env.VITE_SUPABASE_URL;
    const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
    return url && key ? new SupabaseCategoryListApi(url, key, readSession) : null;
  });
  const [categories, setCategories] = useState<ListedCategory[]>([]);
  const [message, setMessage] = useState("Carregando categorias...");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let current = true;
    if (!api) {
      setMessage("Configure a conexão local do Supabase para consultar as categorias.");
      return () => { current = false; };
    }
    setMessage("Carregando categorias...");
    api.list().then((result) => {
      if (!current) return;
      setCategories(result);
      setMessage(result.length ? "" : "Nenhuma categoria cadastrada.");
    }).catch((error: unknown) => {
      if (!current) return;
      setCategories([]);
      setMessage(error instanceof Error ? error.message : "Não foi possível consultar as categorias.");
    });
    return () => { current = false; };
  }, [api, refreshKey]);

  return (
    <section aria-label="Categorias cadastradas">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <h2>Categorias cadastradas</h2>
        <button type="button" onClick={() => setRefreshKey((value) => value + 1)}>Atualizar</button>
      </div>
      {message && <p role="status">{message}</p>}
      {categories.map((category) => (
        <article key={category.id}>
          <strong>{category.name}</strong>
          <p>{category.type === "income" ? "Receita" : "Despesa"} · {category.active ? "Ativa" : "Inativa"}</p>
        </article>
      ))}
    </section>
  );
}
