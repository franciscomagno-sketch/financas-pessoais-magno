import { useState, type CSSProperties, type FormEvent } from "react";
import { ACCOUNT_TYPES, type AccountType } from "./lib/account-creation";

type Preview = { name: string; type: AccountType };
const labels: Record<AccountType, string> = {
  checking: "Conta corrente",
  savings: "Poupança",
  cash: "Carteira",
  meal_voucher: "Vale-refeição",
};
const panel: CSSProperties = {
  background: "#fff", border: "1px solid #dce7e1", borderRadius: 14,
  padding: 20, maxWidth: 560, boxShadow: "0 8px 24px #102a2310",
};
const field: CSSProperties = { display: "grid", gap: 6, margin: "16px 0", fontWeight: 600 };
const input: CSSProperties = {
  border: "1px solid #bccbc3", borderRadius: 8, padding: "11px 12px",
  font: "inherit", background: "#fff", color: "#18352d",
};
const button: CSSProperties = {
  border: 0, borderRadius: 8, padding: "10px 14px", font: "inherit", fontWeight: 700, cursor: "pointer",
};

export function AccountCreationFlow() {
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("checking");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedName = name.trim();
    if (!normalizedName || !ACCOUNT_TYPES.includes(type)) {
      setError("Informe um nome para a conta.");
      return;
    }
    setError("");
    setPreview({ name: normalizedName, type });
    setConfirmed(false);
  }

  function cancel() {
    setPreview(null);
    setConfirmed(false);
    setName("");
    setType("checking");
    setError("");
  }

  return (
    <section aria-labelledby="account-flow-title" style={panel}>
      <small style={{ color: "#537065", fontWeight: 700 }}>CONTAS</small>
      <h2 id="account-flow-title" style={{ margin: "6px 0" }}>Adicionar conta</h2>
      <p style={{ color: "#52645d", lineHeight: 1.5, marginTop: 0 }}>
        Confira os dados na prévia antes de confirmar.
      </p>
      {!preview ? (
        <form onSubmit={review}>
          <label style={field}>
            Nome da conta
            <input autoComplete="off" maxLength={80} onChange={(event) => setName(event.target.value)}
              placeholder="Ex.: Banco ou carteira" style={input} value={name} />
          </label>
          <label style={field}>
            Tipo de conta
            <select onChange={(event) => setType(event.target.value as AccountType)} style={input} value={type}>
              {ACCOUNT_TYPES.map((item) => <option key={item} value={item}>{labels[item]}</option>)}
            </select>
          </label>
          {error && <p role="alert" style={{ color: "#a12d2d" }}>{error}</p>}
          <button style={{ ...button, background: "#174c3b", color: "#fff" }} type="submit">Revisar prévia</button>
        </form>
      ) : (
        <div>
          <div style={{ background: "#f3f7f4", borderRadius: 10, padding: 16, margin: "18px 0" }}>
            <strong>Prévia da conta</strong>
            <p style={{ marginBottom: 4 }}>Nome: {preview.name}</p>
            <p style={{ marginTop: 4 }}>Tipo: {labels[preview.type]}</p>
            <small>Esta etapa ainda não grava dados.</small>
          </div>
          {confirmed ? (
            <p role="status" style={{ color: "#174c3b", fontWeight: 700 }}>
              Prévia confirmada. Nenhuma conta foi salva; a conexão com o banco ainda não foi implementada.
            </p>
          ) : (
            <button onClick={() => setConfirmed(true)}
              style={{ ...button, background: "#174c3b", color: "#fff", marginRight: 8 }} type="button">
              Confirmar prévia
            </button>
          )}
          {!confirmed && <button onClick={() => setPreview(null)} style={{ ...button, background: "#e8efeb" }} type="button">Voltar e editar</button>}
          <button onClick={cancel} style={{ ...button, background: "transparent", color: "#52645d" }} type="button">Cancelar</button>
        </div>
      )}
    </section>
  );
}
