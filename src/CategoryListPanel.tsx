import { useEffect, useState } from "react";
import { SupabaseCategoryCreationApi, type CategoryCreationPreview } from "./lib/supabase-category-creation-api";
import { SupabaseCategoryListApi, type CategoryListSession, type ListedCategory } from "./lib/supabase-category-list-api";

function readSession(): Promise<CategoryListSession> {
  try { const raw = window.sessionStorage.getItem("finance.supabase.session.v1"); const s = raw ? JSON.parse(raw) as CategoryListSession : null; return Promise.resolve(s?.access_token && s.user?.id ? s : null); }
  catch { return Promise.resolve(null); }
}

export function CategoryListPanel() {
  const [api] = useState(() => {
    const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_ANON_KEY;
    return url && key ? { list: new SupabaseCategoryListApi(url, key, readSession), create: new SupabaseCategoryCreationApi(url, key, readSession) } : null;
  });
  const [categories, setCategories] = useState<ListedCategory[]>([]), [listMessage, setListMessage] = useState("Carregando categorias...");
  const [notice, setNotice] = useState(""), [refresh, setRefresh] = useState(0), [name, setName] = useState("");
  const [type, setType] = useState<CategoryCreationPreview["type"]>("expense");
  const [preview, setPreview] = useState<CategoryCreationPreview | null>(null), [saving, setSaving] = useState(false);

  useEffect(() => {
    let live = true;
    if (!api) { setListMessage("Configure a conexão local do Supabase para consultar as categorias."); return () => { live = false; }; }
    api.list.list().then((rows) => { if (live) { setCategories(rows); setListMessage(rows.length ? "" : "Nenhuma categoria cadastrada."); } })
      .catch((e: unknown) => { if (live) { setCategories([]); setListMessage(e instanceof Error ? e.message : "Falha ao consultar categorias."); } });
    return () => { live = false; };
  }, [api, refresh]);

  async function review() {
    const s = await readSession();
    if (!name.trim() || !s?.access_token || !s.user?.id) { setNotice("Informe um nome e entre na sua conta para revisar."); setPreview(null); return; }
    setPreview({ ownerId: s.user.id, name: name.trim(), type }); setNotice("");
  }
  async function authorize() {
    if (!api || !preview || saving) return;
    setSaving(true);
    try {
      const result = await api.create.create(preview, preview, crypto.randomUUID());
      setName(""); setPreview(null); setNotice(result.status === "created" ? "Categoria criada e registrada no histórico." : "A categoria já havia sido criada; não houve duplicação.");
      setRefresh((v) => v + 1);
    } catch (e) { setNotice(e instanceof Error ? e.message : "Não foi possível criar a categoria."); }
    finally { setSaving(false); }
  }

  return <section aria-label="Categorias cadastradas">
    <h2>Categorias cadastradas</h2><button type="button" onClick={() => setRefresh((v) => v + 1)}>Atualizar</button>
    <form onSubmit={(e) => { e.preventDefault(); void review(); }}>
      <h3>Cadastrar categoria</h3><label htmlFor="category-name">Nome</label>
      <input id="category-name" value={name} maxLength={100} required onChange={(e) => { setName(e.target.value); setPreview(null); }} />
      <label htmlFor="category-type">Tipo</label>
      <select id="category-type" value={type} onChange={(e) => { setType(e.target.value as CategoryCreationPreview["type"]); setPreview(null); }}>
        <option value="expense">Despesa</option><option value="income">Receita</option>
      </select><button type="submit" disabled={!api || saving}>Revisar criação</button>
    </form>
    {preview && <section aria-label="Prévia da categoria"><h3>Confira antes de autorizar</h3>
      <p><strong>Nome:</strong> {preview.name}</p><p><strong>Tipo:</strong> {preview.type === "income" ? "Receita" : "Despesa"}</p>
      <button type="button" onClick={() => setPreview(null)} disabled={saving}>Editar</button>
      <button type="button" onClick={() => void authorize()} disabled={saving}>{saving ? "Aguarde..." : "Autorizar e criar"}</button>
    </section>}
    {notice && <p role="status">{notice}</p>}{listMessage && <p role="status">{listMessage}</p>}
    {categories.map((c) => <article key={c.id}><strong>{c.name}</strong><p>{c.type === "income" ? "Receita" : "Despesa"} · {c.active ? "Ativa" : "Inativa"}</p></article>)}
  </section>;
}
