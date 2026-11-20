import React from "react";
import { createRoot } from "react-dom/client";

function App() {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", maxWidth: 960, margin: "48px auto", padding: 24, color: "#15352d" }}>
      <p style={{ color: "#52766b", fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase" }}>Ambiente de demonstração</p>
      <h1>Finanças do Magno</h1>
      <p>Base inicial do sistema. Nenhuma conta financeira ou serviço externo está conectado.</p>
      <section aria-label="Resumo financeiro" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16, marginTop: 28 }}>
        {["Saldo total", "Receitas do mês", "Despesas do mês"].map((label) => (
          <article key={label} style={{ border: "1px solid #d9e6e0", borderRadius: 16, padding: 20, background: "#f7faf8" }}>
            <h2 style={{ fontSize: 15, margin: 0, color: "#52766b" }}>{label}</h2>
            <p style={{ fontSize: 28, fontWeight: 700, margin: "12px 0 0" }}>R$ 0,00</p>
          </article>
        ))}
      </section>
    </main>
  );
}

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Elemento raiz #root não encontrado");

createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
