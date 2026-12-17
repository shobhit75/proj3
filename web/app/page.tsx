"use client";
import {FormEvent,useCallback,useEffect,useState} from "react";
import {apiRequest} from "../lib/api";

type User={email:string;name:string;role:string};
type Supplier={code:string;name:string;contact_email:string;lead_time_days:number;status:string};
type Stock={item_sku:string;item_name:string;warehouse_code:string;batch_code:string;on_hand:string;reserved:string;available:string;quality_status:string};
type Dashboard={suppliers:number;items:number;open_work_orders:number;batches_on_hold:number;inventory:{on_hand:string;reserved:string;depleted_lots:string;held_lots:string}};
const sections=["Overview","Suppliers","Purchasing","Inventory","Production","Quality","Dispatch","AI Insights"];

export default function Home(){
 const [token,setToken]=useState<string|null>(null),[user,setUser]=useState<User|null>(null);
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[active,setActive]=useState("Overview");
 const [notice,setNotice]=useState(""),[busy,setBusy]=useState(false),[dashboard,setDashboard]=useState<Dashboard|null>(null);
 const [suppliers,setSuppliers]=useState<Supplier[]>([]),[stock,setStock]=useState<Stock[]>([]);
 const [supplier,setSupplier]=useState({code:"",name:"",contact_email:"",lead_time_days:"5"});
 const [item,setItem]=useState({sku:"",name:"",unit:"kg",item_type:"raw",reorder_point:"10"});
 const [warehouse,setWarehouse]=useState({code:"",name:""});
 const [receipt,setReceipt]=useState({supplier_code:"",sku:"",batch_code:"",warehouse_code:"",quantity:"10"});
 const [aiPrompt,setAiPrompt]=useState("Summarize the highest operational risks in this dashboard."),[aiAnswer,setAiAnswer]=useState("");

 const load=useCallback(async(t:string)=>{
  const [d,s,i]=await Promise.all([
   apiRequest<Dashboard>("/api/supply/dashboard",t),
   apiRequest<{items:Supplier[]}>("/api/supply/suppliers",t),
   apiRequest<{items:Stock[]}>("/api/supply/inventory",t)
  ]);
  setDashboard(d);setSuppliers(s.items||[]);setStock(i.items||[]);
 },[]);
 useEffect(()=>{
  const t=localStorage.getItem("ss_token"),u=localStorage.getItem("ss_user");
  if(t){setToken(t);if(u)setUser(JSON.parse(u) as User);load(t).catch(e=>setNotice(e instanceof Error?e.message:"Unable to load data"));}
 },[load]);
 async function login(e:FormEvent){
  e.preventDefault();setBusy(true);setNotice("");
  try{const r=await apiRequest<{token:string;user:User}>("/api/auth/login",null,{method:"POST",body:JSON.stringify({email,password})});
   localStorage.setItem("ss_token",r.token);localStorage.setItem("ss_user",JSON.stringify(r.user));
   setToken(r.token);setUser(r.user);setPassword("");await load(r.token);
  }catch(err){setNotice(err instanceof Error?err.message:"Sign-in failed");}finally{setBusy(false);}
 }
 function logout(){localStorage.removeItem("ss_token");localStorage.removeItem("ss_user");setToken(null);setUser(null);setDashboard(null);setSuppliers([]);setStock([]);}
 async function submit(path:string,body:unknown,message:string){
  if(!token)return;setBusy(true);setNotice("");
  try{await apiRequest(path,token,{method:"POST",body:JSON.stringify(body)});await load(token);setNotice(message);}
  catch(err){setNotice(err instanceof Error?err.message:"Operation failed");}finally{setBusy(false);}
 }
 async function addSupplier(e:FormEvent){e.preventDefault();await submit("/api/supply/suppliers",{...supplier,lead_time_days:Number(supplier.lead_time_days)},"Supplier created.");setSupplier({code:"",name:"",contact_email:"",lead_time_days:"5"});}
 async function addItem(e:FormEvent){e.preventDefault();await submit("/api/supply/items",{...item,reorder_point:Number(item.reorder_point)},"Item created.");setItem({sku:"",name:"",unit:"kg",item_type:"raw",reorder_point:"10"});}
 async function addWarehouse(e:FormEvent){e.preventDefault();await submit("/api/supply/warehouses",warehouse,"Warehouse created.");setWarehouse({code:"",name:""});}
 async function addReceipt(e:FormEvent){e.preventDefault();await submit("/api/supply/receipts",{idempotency_key:"ui-"+crypto.randomUUID(),supplier_code:receipt.supplier_code,reference:"SupplySphere UI goods receipt",lines:[{sku:receipt.sku,batch_code:receipt.batch_code,warehouse_code:receipt.warehouse_code,quantity:Number(receipt.quantity)}]},"Receipt recorded. The lot is pending quality inspection.");}
 async function askAI(e:FormEvent){e.preventDefault();if(!token)return;setBusy(true);setAiAnswer("");try{const r=await apiRequest<{answer:string}>("/api/ai/insights",token,{method:"POST",body:JSON.stringify({prompt:aiPrompt})});setAiAnswer(r.answer);}catch(err){setNotice(err instanceof Error?err.message:"AI request failed");}finally{setBusy(false);}}
 if(!token)return <main className="login-screen"><form className="login-card" onSubmit={login}><div className="logo">S</div><p className="kicker">MANUFACTURING OPERATIONS PLATFORM</p><h1>SupplySphere</h1><p className="subtle">One view from supplier receipt to finished-goods dispatch.</p><label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@company.com"/></label><label>Password<input type="password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Your account password"/></label><button className="primary" disabled={busy}>{busy?"Signing in…":"Sign in"}</button><small>Accounts are provisioned through the server configuration. Shared app keys never enter this browser.</small>{notice&&<p className="notice">{notice}</p>}</form></main>;
 return <main className="layout">
  <aside className="sidebar"><div className="brand"><div className="logo mini">S</div><div><b>SupplySphere</b><small>Operations Suite</small></div></div><p className="label">WORKSPACE</p>
   {sections.map(s=><button key={s} className={s===active?"nav active":"nav"} onClick={()=>setActive(s)}><span>{({"Overview":"◫","Suppliers":"◎","Purchasing":"▤","Inventory":"▦","Production":"⚙","Quality":"◇","Dispatch":"↗","AI Insights":"✳"} as Record<string,string>)[s]}</span>{s}</button>)}
   <div className="profile"><div className="avatar">{user?.name.slice(0,1)}</div><div><b>{user?.name}</b><small>{user?.role}</small></div><button onClick={logout}>↪</button></div>
  </aside>
  <section className="content"><header><div><p className="kicker">SUPPLY CHAIN / OPERATIONS</p><h1>{active}</h1></div><div className="live">● Shared data service</div></header>
   {notice&&<div className="notice">{notice}<button onClick={()=>setNotice("")}>×</button></div>}
   {active==="Overview"&&<><div className="welcome"><div><h2>Good work, {user?.name.split(" ")[0]}.</h2><p>Current operational picture across suppliers, stock and production.</p></div><button className="secondary" onClick={()=>token&&load(token)}>Refresh ↻</button></div>
    <div className="cards"><article><small>Suppliers</small><strong>{dashboard?.suppliers??"—"}</strong><span>Registered partners</span></article><article><small>Catalog items</small><strong>{dashboard?.items??"—"}</strong><span>Raw and finished SKUs</span></article><article><small>Open work orders</small><strong>{dashboard?.open_work_orders??"—"}</strong><span>Not yet completed</span></article><article className="amber"><small>Quality holds</small><strong>{dashboard?.batches_on_hold??"—"}</strong><span>Held or rejected batches</span></article></div>
    <section className="panel"><h3>Inventory position</h3><div className="stats"><div><small>On hand</small><b>{dashboard?.inventory.on_hand??"0"}</b></div><div><small>Reserved</small><b>{dashboard?.inventory.reserved??"0"}</b></div><div><small>Lots visible</small><b>{stock.length}</b></div></div><p className="subtle">Available = on hand − reserved. Quality-held lots cannot be reserved or dispatched.</p></section>
   </>}
   {active==="Suppliers"&&<section className="panel"><h3>Supplier directory</h3><form className="form-grid" onSubmit={addSupplier}><label>Code<input required value={supplier.code} onChange={e=>setSupplier({...supplier,code:e.target.value})}/></label><label>Supplier name<input required value={supplier.name} onChange={e=>setSupplier({...supplier,name:e.target.value})}/></label><label>Contact email<input type="email" value={supplier.contact_email} onChange={e=>setSupplier({...supplier,contact_email:e.target.value})}/></label><label>Lead time (days)<input type="number" min="0" value={supplier.lead_time_days} onChange={e=>setSupplier({...supplier,lead_time_days:e.target.value})}/></label><button className="primary" disabled={busy}>Add supplier</button></form><DataTable headers={["Code","Supplier","Email","Lead time","Status"]} rows={suppliers.map(s=>[s.code,s.name,s.contact_email||"—",s.lead_time_days+" days",s.status])}/></section>}
   {active==="Inventory"&&<><section className="panel"><h3>Item master</h3><form className="form-grid" onSubmit={addItem}><label>SKU<input required value={item.sku} onChange={e=>setItem({...item,sku:e.target.value})}/></label><label>Item name<input required value={item.name} onChange={e=>setItem({...item,name:e.target.value})}/></label><label>Type<select value={item.item_type} onChange={e=>setItem({...item,item_type:e.target.value})}><option value="raw">Raw material</option><option value="finished">Finished good</option></select></label><label>Unit<input value={item.unit} onChange={e=>setItem({...item,unit:e.target.value})}/></label><label>Reorder point<input type="number" min="0" value={item.reorder_point} onChange={e=>setItem({...item,reorder_point:e.target.value})}/></label><button className="primary" disabled={busy}>Add item</button></form></section>
    <section className="panel"><h3>Warehouse setup</h3><form className="form-grid" onSubmit={addWarehouse}><label>Code<input required value={warehouse.code} onChange={e=>setWarehouse({...warehouse,code:e.target.value})}/></label><label>Name<input required value={warehouse.name} onChange={e=>setWarehouse({...warehouse,name:e.target.value})}/></label><button className="primary" disabled={busy}>Add warehouse</button></form></section>
    <section className="panel"><h3>Stock by batch</h3><DataTable headers={["SKU","Item","Warehouse","Batch","On hand","Reserved","Available","Quality"]} rows={stock.map(s=>[s.item_sku,s.item_name,s.warehouse_code,s.batch_code,s.on_hand,s.reserved,s.available,s.quality_status])}/></section></>}
   {active==="Purchasing"&&<section className="panel"><h3>Goods receipt</h3><p className="subtle">Record a receipt against a registered supplier, item and warehouse. A unique idempotency key prevents replay from adding stock twice.</p><form className="form-grid" onSubmit={addReceipt}><label>Supplier code<input required value={receipt.supplier_code} onChange={e=>setReceipt({...receipt,supplier_code:e.target.value})}/></label><label>Item SKU<input required value={receipt.sku} onChange={e=>setReceipt({...receipt,sku:e.target.value})}/></label><label>Batch code<input required value={receipt.batch_code} onChange={e=>setReceipt({...receipt,batch_code:e.target.value})}/></label><label>Warehouse code<input required value={receipt.warehouse_code} onChange={e=>setReceipt({...receipt,warehouse_code:e.target.value})}/></label><label>Quantity<input required type="number" min="0.0001" step="0.0001" value={receipt.quantity} onChange={e=>setReceipt({...receipt,quantity:e.target.value})}/></label><button className="primary" disabled={busy}>Record receipt</button></form></section>}
   {active==="Production"&&<section className="panel"><h3>Production workflow</h3><p className="subtle">The shared API exposes BOM creation, work-order creation, atomic material reservation, release and completion. Interactive planner controls and the work-order list remain to be built.</p><div className="callout">Reservation locks eligible stock rows, checks every BOM component and writes allocations in one PostgreSQL transaction. Any shortage rolls back the complete reservation.</div><p className="subtle">Sequence: create BOM → create work order → reserve → release → complete.</p></section>}
   {active==="Quality"&&<section className="panel"><h3>Quality and traceability</h3><p className="subtle">Batch inspections support passed, hold and rejected outcomes. A released quality status is required before dispatch.</p><div className="callout">Traceability endpoint: GET /api/supply/traceability/:batchCode</div></section>}
   {active==="Dispatch"&&<section className="panel"><h3>Dispatch</h3><p className="subtle">Dispatch validates quality release and unreserved finished stock in a transaction, then appends a stock-ledger movement.</p><div className="callout">POST /api/supply/dispatches — send an idempotency key, batch, warehouse, quantity and destination.</div></section>}
   {active==="AI Insights"&&<section className="panel"><h3>Central AI operations analyst</h3><p className="subtle">Express retrieves a dashboard snapshot and calls ai_combined server-side. Credentials are not exposed to this browser.</p><form className="ai-form" onSubmit={askAI}><label>Question<textarea rows={3} value={aiPrompt} onChange={e=>setAiPrompt(e.target.value)}/></label><button className="primary" disabled={busy}>Analyze operations</button></form>{aiAnswer&&<pre className="answer">{aiAnswer}</pre>}</section>}
   <footer>SupplySphere · staged assessment build <span>Private database by design</span></footer>
  </section>
 </main>;
}
function DataTable({headers,rows}:{headers:string[];rows:string[][]}){return <div className="table-wrap"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody></table>{rows.length===0&&<p className="empty">No records yet.</p>}</div>}
