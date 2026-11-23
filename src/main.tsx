import React, { useState } from "react";
import { createRoot } from "react-dom/client";

type Page = "Início" | "Contas" | "Cartões" | "Lançamentos" | "Recorrências" | "Categorias" | "Orçamentos e relatórios" | "Histórico";
const pages: Page[] = ["Início", "Contas", "Cartões", "Lançamentos", "Recorrências", "Categorias", "Orçamentos e relatórios", "Histórico"];

function App() {
  const [active, setActive] = useState<Page>("Início");
  return <><style>{`
    *{box-sizing:border-box}body{margin:0;background:#f3f6f4;color:#18352d;font:15px system-ui,sans-serif}
    .app{display:grid;grid-template-columns:240px 1fr;min-height:100vh}.side{background:#102a23;color:#eff8f3;padding:28px 16px}
    .brand{font-size:20px;font-weight:750;margin:0 10px 8px}.sub{color:#abc2b8;margin:0 10px 28px;font-size:12px}
    nav{display:grid;gap:6px}button{border:0;background:transparent;color:#d2e2db;text-align:left;padding:12px;border-radius:10px;font:inherit;cursor:pointer}
    button:hover,button[aria-current=page]{background:#24483c;color:white}.main{padding:32px;max-width:1240px;width:100%;margin:auto}
    .top{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:24px}.eyebrow{color:#52766b;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}h1{font-size:30px;margin:5px 0}
    .badge{background:#e3eee8;color:#32604e;border-radius:999px;padding:8px 12px;font-size:12px;font-weight:700}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
    .card,.empty{background:white;border:1px solid #dce7e1;border-radius:16px;padding:22px}.card span{color:#52766b;font-size:14px}.value{font-size:28px;font-weight:750;margin:14px 0 0}
    .empty{margin-top:18px;color:#526b62;line-height:1.6}.empty h2{color:#18352d;font-size:18px;margin:0 0 8px}.note{margin-top:24px;color:#71877f;font-size:12px}
    @media(max-width:760px){.app{grid-template-columns:1fr}.side{padding:18px}.sub{margin-bottom:16px}nav{display:flex;overflow:auto}nav button{white-space:nowrap}.main{padding:22px 16px}.grid{grid-template-columns:1fr}.top{align-items:flex-start;flex-direction:column}}
  `}</style><div className="app"><aside className="side"><p className="brand">Finanças do Magno</p><p className="sub">Controle pessoal</p><nav aria-label="Navegação principal">{pages.map(page => <button key={page} aria-current={active === page ? "page" : undefined} onClick={() => setActive(page)}>{page}</button>)}</nav></aside>
    <main className="main"><header className="top"><div><span className="eyebrow">Protótipo · dados fictícios</span><h1>{active}</h1></div><span className="badge">Sem conexão com serviços</span></header>
      {active === "Início" ? <><section className="grid" aria-label="Resumo financeiro"><article className="card"><span>Saldo total</span><p className="value">R$ 0,00</p></article><article className="card"><span>Receitas do mês</span><p className="value">R$ 0,00</p></article><article className="card"><span>Despesas do mês</span><p className="value">R$ 0,00</p></article></section><section className="empty"><h2>Ambiente de demonstração</h2>Os valores exibidos são demonstrativos. Nenhum dado financeiro real foi carregado.</section></>
      : active === "Contas" ? <section className="empty"><h2>Nenhuma conta cadastrada</h2><p>Aqui ficará a lista das contas bancárias e da carteira, com saldo e situação. O cadastro e a persistência serão implementados em etapa própria, após validação local.</p></section>
      : active === "Cartões" ? <><section className="grid" aria-label="Resumo dos cartões"><article className="card"><span>Limite total</span><p className="value">R$ 0,00</p></article><article className="card"><span>Limite disponível</span><p className="value">R$ 0,00</p></article><article className="card"><span>Faturas em aberto</span><p className="value">R$ 0,00</p></article></section><section className="empty"><h2>Nenhum cartão cadastrado</h2><p>Quando implementada, esta área mostrará os cartões, limites, datas de fechamento e vencimento, além das faturas. Nenhum cartão ou dado financeiro real foi carregado.</p></section></>
      : <section className="empty"><h2>Tela preparada para a próxima etapa</h2><p>Esta seção ainda não foi implementada. Nenhum dado real ou operação financeira está habilitado.</p></section>}
      <p className="note">Demonstração local · sem Supabase, sem dados reais e sem operações financeiras</p>
    </main></div></>;
}

const root = document.getElementById("root");
if (!root) throw new Error("Elemento raiz #root não encontrado");
createRoot(root).render(<React.StrictMode><App /></React.StrictMode>);
