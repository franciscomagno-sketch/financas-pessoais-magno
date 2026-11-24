import { preview as buildPreview, type Account, type AccountType, type Preview } from "./account-creation";

type User = { id: string; email?: string };
type Session = { access_token: string; refresh_token: string; expires_at?: number; user: User };
type ApiResult = { status: "created" | "already_created"; account: Account };
const KEY = "finance.supabase.session.v1";

export class SupabaseFinanceError extends Error {}

export class SupabaseFinanceApi {
  private readonly url: string;
  private readonly storage: Storage | null;

  constructor(url: string, private readonly anonKey: string, storage?: Storage | null) {
    if (!url.trim() || !anonKey.trim()) throw new SupabaseFinanceError("Configure a URL e a chave pública do Supabase.");
    this.url = url.replace(/\\/+$/, "");
    try { this.storage = storage === undefined ? window.sessionStorage : storage; }
    catch { this.storage = null; }
  }

  private async request(path: string, body?: unknown, token?: string): Promise<any> {
    const response = await fetch(`${this.url}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { apkey: this.anonKey, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    let data: any = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!response.ok) throw new SupabaseFinanceError(data?.message || data?.error_description || data?.error || `Supabase: HTTP ${response.status}
);
    return data;
  }

  private session(): Session | null {
    try {
      const value = this.storage?.getItem(KEY);
      if (!value) return null;
      const session = JSON.parse(value) as Session;
      return session.access_token && session.refresh_token && session.user?.id ? session : null;
    } catch { return null; }
  }

  private save(session: Session): void {
    try { this.storage?.setItem(KEY, JSON.stringify(session)); }
    catch { throw new SupabaseFinanceError("Não foi possível guardar a sessão neste navegador."); }
  }

  async signInWithPassword(email: string, password: string): Promise<User> {
    const session = await this.request("/auth/v1/token?grant_type=password", { email: email.trim(), password }) as Session;
    if (!session?.access_token || !session?.refresh_token || !session.user?.id) throw new SupabaseFinanceError("Resposta de autenticação inválida.");
    this.save(session);
    return session.user;
  }

  async signOut(): Promise<void> {
    const session = this.session();
    if (!session) return;
    try { await this.request("/auth/v1/logout", {}, session.access_token); }
    finally { this.storage?.removeItem(KEY); }
  }

  async currentUser(): Promise<User | null> {
    let session = this.session();
    if (!session) return null;
    if (session.expires_at && session.expires_at * 1000 <= Date.now()) {
      session = await this.request("/auth/v1/token?grant_type=refresh_token", { refresh_token: session.refresh_token }) as Session;
      if (!session?.access_token || !session?.refresh_token || !session.user?.id) throw new SupabaseFinanceError("Não foi possível renovar a sessão.");
      this.save(session);
    }
    return session.user;
  }

  async prepareAccountPreview(name: string, type: AccountType): Promise<Preview> {
    const user = await this.currentUser();
    if (!user) throw new SupabaseFinanceError("Entre na sua conta antes de preparar o cadastro.");
    const result = buildPreview(user.id, { name, type, key: crypto.randomUUID() });
    if (!result) throw new SupabaseFinanceError("Confira o nome e o tipo da conta.");
    return result;
  }

  async createAccount(preview: Preview, approved: Preview | null): Promise<ApiResult> {
    if (!approved || JSON.stringify(preview) !== JSON.stringify(approved)) throw new SupabaseFinanceError("Confirme a prévia sem alterações antes de salvar.");
    const session = this.session();
    if (!session) throw new SupabaseFinanceError("Entre na sua conta antes de cadastrar.");
    if (preview.ownerId !== session.user.id) throw new SupabaseFinanceError("A prévia não corresponde à sessão autenticada.");
    const result = await this.request("/rest/v1/rpc/create_finance_account", {
      p_name: preview.name, p_account_type: preview.type, p_idempotency_key: preview.key,
    }, session.access_token) as ApiResult;
    if (!result || !["created", "already_created"].includes(result.status) || !result.account?.id) throw new SupabaseFinanceError("Resposta inesperada ao cadastrar a conta.");
    return result;
  }
}
