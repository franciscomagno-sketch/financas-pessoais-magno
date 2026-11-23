import React, { useState } from "react";
import { createRoot } from "react-dom/client";

type Page = "Início" | "Contas" | "Cartões" | "Lançamentos" | "Recorrências" | "Categorias" | "Orçamentos e relatórios" | "Histórico";
const pages: Page[] = ["Início", "Contas", "Cartões", "Lançamentos", "Recorrências", "Categorias", "Orçamentos e relatórios", "Histórico"];

function App() {
  const [active, setActive] = useState<Page>("Início");
  const empty = (title: string, text: string) => <section className="empty"><h2>{title}</h2><p>{text}</p></section>;
  const stats = (labels: string[]) => <section className="grid" aria-label="Resumo demonstrativo">{labels.map((label) => <article className="card" key={label}><span>{label}</span><b>R$ 0,00</b></article>)}</section>;
  let content: React.ReactNode;

  if (active === "Início") {
    content = stats(["Saldo total", "Receitas do mês", "Despesas do mês"]);
  } else if (active === "Contas") {
    content = empty("Nenhuma conta cadastrada", "Contas e saldos aparecerão aqui após implementação.");
  } else if (active === "Cartões") {
    content = <>{stats(["Limite total", "Limite disponível", "Faturas em aberto"])}{empty("Nenhum cartão cadastrado", "Cartões, limites e faturas serão exibidos aqui.")}</>;
  } else if (active === "Categorias") {
    content = <><section className="grid" aria-label="Categorias de receita e despesa">{empty("Receitas", "Nenhuma categoria de receita cadastrada.")}{empty("Despesas", "Nenhuma categoria de despesa cadastrada.")}</section>{empty("Área demonstrativa", "Cadastro e persistência serão implementados em etapa própria. Nenhum dado real foi carregado.")}</>;
  } else if (active === "Lançamentos") {
    content = <><section className="grid" aria-label="Tipos de lançamento">{["Receitas", "Despesas", "Transferências", "Pagamentos de fatura"].map((kind) => <article className="card" key={kind}><b>{kind}</b><p>Opção prevista para lançamentos.</p></article>)}</section>{empty("Nenhum lançamento", "Os lançamentos aparecerão aqui quando o fluxo de cadastro for implementado.")}</>;
  } else if (active === "Recorrências") {
    content = <><section className="grid" aria-label="Visão geral de recorrências">{["Cobranças automáticas", "Cobranças manuais", "Pendências", "Próximos vencimentos"].map((label) => <article className="card" key={label}><span>{label}</span><b>0</b></article>)}</section>{empty("Nenhuma recorrência cadastrada", "As cobranças recorrentes, pendências e próximos vencimentos aparecerão aqui quando o cadastro for implementado.")}</>;
  } else {
    content = empty("Tela preparada para a próxima etapa", "Nenhum dado real ou operação financeira está habilitado.");
  }

  return <><style>{`
    *{box-sizing:border-box}body{margin:0;font:15px system-ui,sans-serif;background:#f3f6f4;color:#18352d}
    .app{display:grid;grid-template-columns:210px 1fr;min-height:100vh}.side{background:#102a23;color:#eff8f3;padding:20px 12px}
    nav{display:grid;gap:5px}button{background:none;border:0;color:inherit;text-align:left;padding:10px;border-radius:8px;font:inherit;cursor:pointer}
    button[aria-current="page"]{background:#24483c}.main{padding:24px;max-width:1100px;width:100%}.top{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px}
    .badge{background:#e3eee8;padding:8px 12px;border-radius:20px;font-size:12px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
    .card,.empty{background:#fff;border:1px solid #dce7e1;border-radius:14px;padding:18px}.card{display:grid;gap:10px}.card b{display:block;font-size:22px}.card p{margin:0;color:#71877f}
    .empty{margin-top:14px}.empty h2{font-size:18px;margin:0 0 8px}.empty p{margin:0;color:#52675f}.note{color:#71877f;font-size:12px;margin-top:20px}
    @media(max-width:700px){.app{grid-template-columns:1fr}.side{padding:12px}.side p{display:none}nav{display:flex;overflow:auto}button{white-space:nowrap}.grid{grid-template-columns:1fr}.main{padding:18px 12px}.top{align-items:flex-start;flex-direction:column;gap:8px}}
  `}</style><div className="app"><aside className="side"><b>Finanças do Magno</b><p>Controle pessoal</p><nav aria-label="Navegação principal">{pages.map((page) => <button key={page} aria-current={active === page ? "page" : undefined} onClick={() => setActive(page)}>{page}</button>)}</nav></aside><main className="main"><header className="top"><div><small>Protótipo • dados fictícios</small><h1>{active}</h1></div><span className="badge">Sem conexão com serviços</span></header>{content}<p className="note">Demonstração local • sem Supabase, dados reais ou operações financeiras</p></main></div></>;
}

const root = document.getElementById("root");
if (!root) throw new Error("Elemento raiz não encontrado");
createRoot(root).render(<React.StrictMode><App /></React.StrictMode>);
