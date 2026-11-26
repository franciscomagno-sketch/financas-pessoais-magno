import { useState } from "react";
import { createRoot } from "react-dom/client";
import { AccountCreationFlow } from "./AccountCreationFlow";
import { AccountListPanel } from "./AccountListPanel";
import { AccountManagementPanel } from "./AccountManagementPanel";

const pages = ["Início", "Contas", "Cartões", "Lançamentos", "Recorrências", "Categorias", "Orçamentos e relatórios", "Histórico"] as const;
type Page = (typeof pages)[number];
const nums: Partial<Record<Page, string[]>> = {
  "Início": ["Saldo total", "Receitas do mês", "Despesas do mês"],
  "Cartões": ["Limite total", "Limite disponível", "Faturas em aberto"],
  "Recorrências": ["Cobranças automáticas", "Cobranças manuais", "Pendências", "Próximos vencimentos"],
  "Orçamentos e relatórios": ["Orçamento mensal", "Realizado no mês", "Saldo do orçamento"],
};
const empty: Partial<Record<Page, string>> = {
  "Cartões": "Nenhum cartão cadastrado. Cartões, limites e faturas serão exibidos aqui.",
  "Lançamentos": "Nenhum lançamento. Os lançamentos aparecerão aqui quando o cadastro for implementado.",
  "Recorrências": "Nenhuma recorrência cadastrada. Pendências e vencimentos aparecerão aqui após a implementação.",
  "Categorias": "Nenhuma categoria cadastrada.",
};
function App() {
  const [page, setPage] = useState<Page>("Início");
  const history = page === "Histórico";
  const categories = page === "Categorias";
  const budgets = page === "Orçamentos e relatórios";
  const transactions = page === "Lançamentos";
  return <>
    <style>{`*{box-sizing:border-box}body{margin:0;font:15px system-ui;background:#f3f6f4;color:#18352d}.app{display:grid;grid-template-columns:190px 1fr;min-height:100vh}.side{background:#102a23;color:white;padding:16px}.main{padding:24px}.nav{display:grid;gap:4px;margin-top:18px}button{border:0;background:none;color:inherit;padding:9px;text-align:left;font:inherit;cursor:pointer}button[aria-current=page]{background:#24483c}.top{display:flex;justify-content:space-between;margin-bottom:20px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.two{grid-template-columns:repeat(2,1fr)}article,section{background:white;padding:14px;border:1px solid #dce7e1;border-radius:10px;margin:10px 0}h1{margin:6px 0}h2{font-size:20px;margin:8px 0}p{line-height:1.5}@media(max-width:700px){.app{grid-template-columns:1fr}.nav{display:flex;overflow:auto}.nav button{white-space:nowrap}.grid,.two{grid-template-columns:1fr}.top{display:block}}`}</style>
    <div className="app"><aside className="side"><b>Finanças do Magno</b><p>Controle pessoal</p><nav className="nav">{pages.map((item) => <button key={item} aria-current={page === item ? "page" : undefined} onClick={() => setPage(item)}>{item}</button>)}</nav></aside>
      <main className="main"><header className="top"><div><small>Protótipo • dados fictícios</small><h1>{page}</h1></div><span>Sem conexão com serviços</span></header>
        {page === "Contas" && <><AccountCreationFlow /><AccountListPanel /><AccountManagementPanel /></>}
        {nums[page] && <div className="grid">{nums[page]!.map((item) => <article key={item}><small>{item}</small><h2>R$ 0,00</h2></article>)}</div>}
        {history && <><div className="grid two">{["Inclusões", "Alterações", "Cancelamentos", "Autorizações"].map((item) => <article key={item}><small>{item}</small><h2>0</h2></article>)}</div><div className="grid two"><article><b>Atividade recente</b><p>Inclusões, edições e cancelamentos serão listados após a implementação.</p></article><article><b>Autorizações</b><p>Prévias autorizadas e resultados aparecerão aqui. Nenhuma nesta demonstração.</p></article></div><p>Histórico demonstrativo vazio; nenhum dado real ou ação financeira está sendo registrado.</p></>}
        {transactions && <div className="grid two">{["Receitas", "Despesas", "Transferências", "Pagamentos de fatura"].map((item) => <article key={item}><b>{item}</b><p>Opção prevista para lançamentos.</p></article>)}</div>}
        {categories && <div className="grid two"><article><b>Receitas</b><p>Nenhuma categoria de receita cadastrada.</p></article><article><b>Despesas</b><p>Nenhuma categoria de despesa cadastrada.</p></article></div>}
        {budgets && <div className="grid two"><article><b>Orçamentos</b><p>Planejado versus realizado por período, conta e categoria.</p></article><article><b>Relatórios</b><p>Relatórios financeiros serão exibidos após a implementação dos dados.</p></article></div>}
        {empty[page] && <section>{empty[page]}</section>}
        <p><small>Demonstração local • sem Supabase, dados reais ou operações financeiras.</small></p>
      </main>
    </div>
  </>;
}
createRoot(document.getElementById("root")!).render(<App />);
