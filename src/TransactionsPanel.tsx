import { useEffect, useState } from "react";
import { AccountExpenseFlow } from "./AccountExpenseFlow";
import {
  SupabaseAccountListApi,
  type AccountListSession,
  type ListedAccount,
} from "./lib/supabase-account-list-api";
import { SupabaseAuthorizedAccountExpenseApi } from "./lib/supabase-authorized-account-expense-api";
import {
  SupabaseCategoryListApi,
  type ListedCategory,
} from "./lib/supabase-category-list-api";

function readSession(): Promise<AccountListSession> {
  try {
    const raw = window.sessionStorage.getItem("finance.supabase.session.v1");
    if (!raw) return Promise.resolve(null);
    const session = JSON.parse(raw) as AccountListSession;
    return Promise.resolve(session?.access_token && session.user?.id ? session : null);
  } catch {
    return Promise.resolve(null);
  }
}

export function TransactionsPanel() {
  const [clients] = useState(() => {
    const url = import.meta.env.VITE_SUPABASE_URL;
    const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
    return url && key
      ? {
          accounts: new SupabaseAccountListApi(url, key, readSession),
          categories: new SupabaseCategoryListApi(url, key, readSession),
          expenses: new SupabaseAuthorizedAccountExpenseApi(url, key, readSession),
        }
      : null;
  });
  const [accounts, setAccounts] = useState<ListedAccount[]>([]);
  const [categories, setCategories] = useState<ListedCategory[]>([]);
  const [message, setMessage] = useState("Carregando contas...");

  useEffect(() => {
    let current = true;
    if (!clients) {
      setMessage("Configure a conexão pública do Supabase para consultar as contas autenticadas.");
      return () => {
        current = false;
      };
    }
    clients.accounts
      .list()
      .then((result) => {
        if (!current) return;
        setAccounts(result);
        setMessage(result.length ? "" : "Nenhuma conta cadastrada para esta sessão.");
      })
      .catch((error: unknown) => {
        if (!current) return;
        setAccounts([]);
        setMessage(error instanceof Error ? error.message : "Não foi possível consultar as contas.");
      });
    clients.categories
      .list()
      .then((result) => {
        if (!current) return;
        setCategories(result.filter((c) => c.type === "expense" && c.active));
      })
      .catch(() => {
        if (!current) return;
        setCategories([]);
      });
    return () => {
      current = false;
    };
  }, [clients]);

  return (
    <section aria-label="Lançamentos">
      <h2>Nova despesa paga por contas</h2>
      <p>Revise a prévia e confirme explicitamente antes de registrar. Sem sessão autenticada, nada será gravado.</p>
      {message && <p role="status">{message}</p>}
      {clients && (
        <AccountExpenseFlow
          api={clients.expenses}
          accounts={accounts.map(({ id, name, active }) => ({ id, name, active }))}
          categories={categories.map(({ id, name }) => ({ id, name }))}
        />
      )}
    </section>
  );
}
