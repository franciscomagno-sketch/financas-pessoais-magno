export type ProjectionAccount={accountId:string;balanceCents:number};
export type ProjectionEvent={id:string;date:string;amountCents:number;type:string;accountId?:string;fromAccountId?:string;toAccountId?:string;cardId?:string};
export function projectMonthlyBalances(accounts:ProjectionAccount[],events:ProjectionEvent[],startMonth:string,monthCount:number):any{
const bad=(error:string)=>({valid:false,error}),add=(a:number,b:number)=>Number.isSafeInteger(a+b)?a+b:null;
const validDate=(s:string)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||s.startsWith("0000"))return false;const d=new Date(s+"T00:00:00Z");return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===s};
if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(startMonth)||startMonth.startsWith("0000")||!Number.isSafeInteger(monthCount)||monthCount<1||monthCount>120)return bad("invalid_input");
const b=new Map<string,number>();for(const a of accounts){if(!a?.accountId?.trim()||b.has(a.accountId)||!Number.isSafeInteger(a.balanceCents)||a.balanceCents<0)return bad("invalid_account");b.set(a.accountId,a.balanceCents)}
const ids=new Set<string>();for(const e of events){if(!e?.id?.trim()||!validDate(e.date)||!Number.isSafeInteger(e.amountCents)||e.amountCents<=0)return bad("invalid_event");if(ids.has(e.id))return bad("duplicate_event_id");ids.add(e.id);if(["income","expense","invoice_payment"].includes(e.type)&&!b.has(e.accountId!))return bad("invalid_account");if(e.type==="transfer"&&(!b.has(e.fromAccountId!)||!b.has(e.toAccountId!)||e.fromAccountId===e.toAccountId))return bad("invalid_transfer");if(e.type==="card_installment"&&!e.cardId?.trim())return bad("invalid_event");if(!["income","expense","invoice_payment","transfer","card_installment"].includes(e.type))return bad("invalid_event")}
const [y,m]=startMonth.split("-").map(Number),first=y*12+m-1,out:any[]=[];
for(let i=0;i<monthCount;i++){const n=first+i,year=Math.floor(n/12);if(year>9999)return bad("invalid_input");const month=`${String(year).padStart(4,"0")}-${String(n%12+1).padStart(2,"0")}`;let incomeCents=0,accountExpenseCents=0,cardInstallmentCents=0,invoicePaymentCents=0;
const debit=(id:string,v:number)=>{const x=b.get(id)!;if(x<v)return false;b.set(id,x-v);return true},credit=(id:string,v:number)=>{const x=add(b.get(id)!,v);if(x===null)return false;b.set(id,x);return true};
const list=events.map((e,index)=>({e,index})).filter(x=>x.e.date.slice(0,7)===month).sort((a,c)=>a.e.date.localeCompare(c.e.date)||a.index-c.index);
for(const {e} of list){if(e.type==="income"){const x=add(incomeCents,e.amountCents);if(x===null||!credit(e.accountId!,e.amountCents))return bad("invalid_amount");incomeCents=x}
else if(e.type==="expense"){if(!debit(e.accountId!,e.amountCents))return bad("insufficient_funds");const x=add(accountExpenseCents,e.amountCents);if(x===null)return bad("invalid_amount");accountExpenseCents=x}
else if(e.type==="invoice_payment"){if(!debit(e.accountId!,e.amountCents))return bad("insufficient_funds");const x=add(invoicePaymentCents,e.amountCents);if(x===null)return bad("invalid_amount");invoicePaymentCents=x}
else if(e.type==="transfer"){if(!debit(e.fromAccountId!,e.amountCents))return bad("insufficient_funds");if(!credit(e.toAccountId!,e.amountCents))return bad("invalid_amount")}
else{const x=add(cardInstallmentCents,e.amountCents);if(x===null)return bad("invalid_amount");cardInstallmentCents=x}}
const totalExpenseCents=add(accountExpenseCents,cardInstallmentCents);if(totalExpenseCents===null)return bad("invalid_amount");out.push({month,balances:[...b].map(([accountId,balanceCents])=>({accountId,balanceCents})),incomeCents,accountExpenseCents,cardInstallmentCents,totalExpenseCents,invoicePaymentCents})}
return{valid:true,months:out}}
