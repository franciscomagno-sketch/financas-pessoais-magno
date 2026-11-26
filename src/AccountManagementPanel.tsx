import { useEffect,useState } from "react";
import { ACCOUNT_TYPES,type AccountType } from "./lib/account-creation";
import { previewAccountUpdate,previewAccountDeactivation,type AccountMutationPreview } from "./lib/account-mutation";
import { SupabaseAccountListApi,type AccountListSession,type ListedAccount } from "./lib/supabase-account-list-api";
import { SupabaseAccountMutationApi } from "./lib/supabase-account-mutation-api";
const labels:Record<AccountType,string>={checking:"Corrente",savings:"Poupança",cash:"Carteira",meal_voucher:"Vale-refeição"};
async function session():Promise<AccountListSession>{try{const x=sessionStorage.getItem("finance.supabase.session.v1");const s=x?JSON.parse(x) as AccountListSession:null;return s?.access_token&&s.user?.id?s:null}catch{return null}}
export function AccountManagementPanel(){
 const [api]=useState(()=>{const u=import.meta.env.VITE_SUPABASE_URL,k=import.meta.env.VITE_SUPABASE_ANON_KEY;return u&&k?{list:new SupabaseAccountListApi(u,k,session),save:new SupabaseAccountMutationApi(u,k,session)}:null});
 const [rows,R]=useState<ListedAccount[]>([]),[id,I]=useState(""),[name,N]=useState(""),[type,T]=useState<AccountType>("checking"),[p,P]=useState<AccountMutationPreview|null>(null),[msg,M]=useState(""),[busy,B]=useState(false);
 const a=rows.find(x=>x.id===id);
 async function load(){if(!api){M("Configure a conexão local do Supabase.");return}try{const x=await api.list.list();R(x);I(old=>x.some(y=>y.id===old)?old:x[0]?.id??"");M(x.length?"":"Nenhuma conta cadastrada.")}catch(e){M(e instanceof Error?e.message:"Falha ao consultar contas.")}}
 useEffect(()=>{void load()},[api]);useEffect(()=>{if(a){N(a.name);T(a.type)}},[id,a?.name,a?.type]);
 async function confirm(){if(!p||!api||busy)return;B(true);try{await api.save.apply(p,p);P(null);M("Operação concluída.");await load()}catch(e){M(e instanceof Error?e.message:"Falha ao salvar.")}finally{B(false)}}
 return <section><h2>Editar ou desativar conta</h2><button type="button" onClick={()=>void load()}>Atualizar</button><p role="status">{msg}</p><label>Conta<select value={id} onChange={e=>{I(e.target.value);P(null)}}>{rows.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
 {a?.active&&!p&&<><label>Nome<input value={name} onChange={e=>N(e.target.value)} maxLength={80}/></label><label>Tipo<select value={type} onChange={e=>T(e.target.value as AccountType)}>{ACCOUNT_TYPES.map(x=><option key={x} value={x}>{labels[x]}</option>)}</select></label><button type="button" onClick={()=>P(previewAccountUpdate(a.userId,a,{name,type},crypto.randomUUID()))}>Revisar edição</button><button type="button" onClick={()=>P(previewAccountDeactivation(a.userId,a,crypto.randomUUID()))}>Revisar desativação</button></>}
 {p&&<div><h3>Prévia: {p.action==="update"?"edição":"desativação"}</h3><p>{p.before.name} → {p.action==="update"?p.after.name:"inativa; histórico preservado"}</p><button type="button" disabled={busy} onClick={()=>void confirm()}>Autorizar e salvar</button><button type="button" onClick={()=>P(null)}>Cancelar</button></div>}</section>
}
