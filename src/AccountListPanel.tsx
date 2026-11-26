import { useEffect, useState } from "react";
import {
  SupabaseAccountListApi,
  type AccountListSession,
  type ListedAccount,
} from "./lib/supabase-account-list-api";

const labels = {
  checking: "Conta corrente",
  savings: "Poupança",
  cash: "Carteira",
  meal_voucher: "Vale-refeição",
} as const;

function readSession(): Promise<AccountListSession> {
  try {
    const raw = window.sessionStorage.getItem("finance.supabase.session.v1");
    if (!raw) return Promise.resolve(null);
    const value = JSON.parse(raw) as AccountListSession;
    if (!value?.access_token || !value.user?.id) return Promise.resolve(null);
    return Promise.resolve(value);
  } catch {
    return Promise.resolve(null);
  }
}

export function AccountListPanel() {
  const [api] = useState(() => {
    const url = import.meta.env.VITE_SUPABASE_URL;
    const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
    return url && key ? new SupabaseAccountListApi(url, key, readSession) : null;
  });
  const [accounts, setAccounts] = useState<ListedAccount[]>([]);
  const [message, setMessage] = useState("Carregando contas...");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let current = true;
    if (!api) {
      setMessage("Configure a conexão local do Supabase para consultar as contas.");
      return () => { current = false; };
    }
    setMessage("Carregando contas...");
    api.list().then((result) => {
      if (!current) return;
      setAccounts(result);
      setMessage(result.length ? "" : "Nenhuma conta cadastrada.");
    }).catch((error: unknown) => {
      if (!current) return;
      setAccounts([]);
      setMessage(error instanceof Error ? error.message : "Não foi possível consultar as contas.");
    });
    return () => { current = false; };
  }, [api, refreshKey]);

  return (
    <section aria-label="Contas cadastradas">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <h2>Contas cadastradas</h2>
        <button type="button" onClick={() => setRefreshKey((value) => value + 1)}>Atualizar</button>
      </div>
      {message && <p role="status">{message}</p>}
      {accounts.map((account) => (
        <article key={account.id}>
          <strong>{account.name}</strong>
          <p>{labels[account.type]} · {account.active ? "Ativa" : "Inativa"}</p>
        </article>
      ))}
    </section>
  );
}
