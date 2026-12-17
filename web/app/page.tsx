"use client";
import {FormEvent,useCallback,useEffect,useState} from "react";
import {API_BASE,apiRequest} from "../lib/api";

type User={email:string;name:string;role:string};
type Supplier={code:string;name:string;contact_email:string;lead_time_days:number;status:string};
type Stock={item_sku:string;item_name:string;warehouse_code:string;batch_code:string;on_hand:string;reserved:string;available:string;quality_status:string};
type WorkOrder={work_order_no:string;product_sku:string;product_name:string;planned_quantity:string;produced_quantity:string;status:string;bom_version:number};
type Bom={product_sku:string;version:number;components:{component_sku:string;quantity_per_unit:string}[]};
type Batch={batch_code:string;item_sku:string;item_name:string;quantity:string;quality_status:string;supplier_code:string};
type Dashboard={suppliers:number;items:number;open_work_orders:number;batches_on_hold:number;inventory:{on_hand:string;reserved:string;depleted_lots:string;held_lots:string}};
const sections=["Overview","Suppliers","Purchasing","Inventory","Production","Quality","Dispatch","Planning","AI Insights"];
const starterMRP=JSON.stringify({
 demand:[{product_sku:"FG-1",quantity:"10"}],
 bom:[{product_sku:"FG-1",component_sku:"RM-1",quantity_per_unit:"2.5"}],
 inventory:{"RM-1":"12"},inbound:{"RM-1":"3"},reorder_points:{"RM-1":"10"},lead_time_days:{"RM-1":5}
},null,2);

export default function Home(){
 const [token,setToken]=useState<string|null>(null),[user,setUser]=useState<User|null>(null);
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[active,setActive]=useState("Overview");
 const [notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 const [dashboard,setDashboard]=useState<Dashboard|null>(null),[suppliers,setSuppliers]=useState<Supplier[]>([]);
 const [stock,setStock]=useState<Stock[]>([]),[workOrders,setWorkOrders]=useState<WorkOrder[]>([]);
 const [boms,setBoms]=useState<Bom[]>([]),[batches,setBatches]=useState<Batch[]>([]);
 const [supplier,setSupplier]=useState({code:"",name:"",contact_email:"",lead_time_days:"5"});
 const [po,setPO]=useState({po_number:"",supplier_code:"",sku:"",quantity:"10"});
 const [receipt,setReceipt]=useState({supplier_code:"",po_number:"",sku:"",batch_code:"",warehouse_code:"",quantity:"10"});
 const [item,setItem]=useState({sku:"",name:"",unit:"kg",item_type:"raw",reorder_point:"10"});
 const [warehouse,setWarehouse]=useState({code:"",name:""});
 const [bom,setBom]=useState({product_sku:"",version:"1",component_sku:"",quantity_per_unit:"1"});
 const [workOrder,setWorkOrder]=useState({work_order_no:"",product_sku:"",bom_version:"1",planned_quantity:"10"});
 const [quality,setQuality]=useState({batch_code:"",outcome:"passed",notes:""});
 const [dispatch,setDispatch]=useState({batch_code:"",warehouse_code:"FINISHED",quantity:"1",destination:"Customer"});
 const [traceCode,setTraceCode]=useState(""),[traceResult,setTraceResult]=useState<unknown>(null);
 const [mrpInput,setMRPInput]=useState(starterMRP),[mrpResult,setMRPResult]=useState<unknown>(null);
 const [aiPrompt,setAiPrompt]=useState("Summarize the highest operational risks in this dashboard."),[aiAnswer,setAiAnswer]=useState("");

 const load=useCallback(async(t:string)=>{
  const [d,s,i,w,b,ba]=await Promise.all([
   apiRequest<Dashboard>("/api/supply/dashboard",t),
   apiRequest<{items:Supplier[]}>("/api/supply/suppliers",t),
   apiRequest<{items:Stock[]}>("/api/supply/inventory",t),
   apiRequest<{items:WorkOrder[]}>("/api/supply/work-orders",t),
   apiRequest<{items:Bom[]}>("/api/supply/boms",t),
   apiRequest<{items:Batch[]}>("/api/supply/batches",t)
  ]);
  setDashboard(d);setSuppliers(s.items||[]);setStock(i.items||[]);setWorkOrders(w.items||[]);setBoms(b.items||[]);setBatches(ba.items||[]);
 },[]);
 useEffect(()=>{
  const t=localStorage.getItem("ss_token"),u=localStorage.getItem("ss_user");
  if(t){setToken(t);if(u)setUser(JSON.parse(u) as User);load(t).catch(e=>setNotice(e instanceof Error?e.message:"Unable to load operational data"));}
 },[load]);
 async function login(e:FormEvent){
  e.preventDefault();setBusy(true);setNotice("");
  try{
   const r=await apiRequest<{token:string;user:User}>("/api/auth/login",null,{method:"POST",body:JSON.stringify({email,password})});
   localStorage.setItem("ss_token",r.token);localStorage.setItem("ss_user",JSON.stringify(r.user));
   setToken(r.token);setUser(r.user);setPassword("");await load(r.token);
  }catch(err){setNotice(err instanceof Error?err.message:"Sign-in failed");}finally{setBusy(false);}
 }
 function logout(){
  localStorage.removeItem("ss_token");localStorage.removeItem("ss_user");
  setToken(null);setUser(null);setDashboard(null);setSuppliers([]);setStock([]);setWorkOrders([]);setBoms([]);setBatches([]);
 }
 async function mutate(path:string,body:unknown,message:string){
  if(!token)return;setBusy(true);setNotice("");
  try{await apiRequest(path,token,{method:"POST",body:JSON.stringify(body)});await load(token);setNotice(message);return true;}
  catch(err){setNotice(err instanceof Error?err.message:"Operation failed");return false;}
  finally{setBusy(false);}
 }
 async function addSupplier(e:FormEvent){e.preventDefault();if(await mutate("/api/supply/suppliers",{...supplier,lead_time_days:Number(supplier.lead_time_days)},"Supplier created."))setSupplier({code:"",name:"",contact_email:"",lead_time_days:"5"});}
 async function createPO(e:FormEvent){e.preventDefault();if(await mutate("/api/supply/purchase-orders",{po_number:po.po_number,supplier_code:po.supplier_code,lines:[{sku:po.sku,quantity:Number(po.quantity)}]},"Purchase order created."))setPO({po_number:"",supplier_code:"",sku:"",quantity:"10"});}
 async function receiveGoods(e:FormEvent){e.preventDefault();if(await mutate("/api/supply/receipts",{idempotency_key:"ui-"+crypto.randomUUID(),supplier_code:receipt.supplier_code,po_number:receipt.po_number,reference:"SupplySphere UI goods receipt",lines:[{sku:receipt.sku,batch_code:receipt.batch_code,warehouse_code:receipt.warehouse_code,quantity:Number(receipt.quantity)}]},"Receipt recorded. The lot is pending quality inspection."))setReceipt({supplier_code:"",po_number:"",sku:"",batch_code:"",warehouse_code:"",quantity:"10"});}
 async function addItem(e:FormEvent){e.preventDefault();if(await mutate("/api/supply/items",{...item,reorder_point:Number(item.reorder_point)},"Item created."))setItem({sku:"",name:"",unit:"kg",item_type:"raw",reorder_point:"10"});}
 async function addWarehouse(e:FormEvent){e.preventDefault();if(await mutate("/api/supply/warehouses",warehouse,"Warehouse created."))setWarehouse({code:"",name:""});}
 async function createBOM(e:FormEvent){e.preventDefault();if(await mutate("/api/supply/boms",{product_sku:bom.product_sku,version:Number(bom.version),lines:[{component_sku:bom.component_sku,quantity_per_unit:Number(bom.quantity_per_unit)}]},"BOM version created."))setBom({product_sku:"",version:"1",component_sku:"",quantity_per_unit:"1"});}
 async function createWorkOrder(e:FormEvent){e.preventDefault();if(await mutate("/api/supply/work-orders",{...workOrder,bom_version:Number(workOrder.bom_version),planned_quantity:Number(workOrder.planned_quantity)},"Work order created."))setWorkOrder({work_order_no:"",product_sku:"",bom_version:"1",planned_quantity:"10"});}
 async function workAction(no:string,action:"reserve"|"release"|"complete",quantity?:string){
  const body=action==="complete"?{quantity:Number(quantity)}:{};
  await mutate("/api/supply/work-orders/"+encodeURIComponent(no)+"/"+action,body,action==="reserve"?"Materials reserved.":action==="release"?"Work order released.":"Work order completed and output batch created.");
 }
 async function inspectBatch(e:FormEvent){e.preventDefault();if(await mutate("/api/supply/batches/"+encodeURIComponent(quality.batch_code)+"/quality",{idempotency_key:"qc-"+crypto.randomUUID(),outcome:quality.outcome,notes:quality.notes},"Quality inspection recorded."))setQuality({...quality,notes:""});}
 async function dispatchBatch(e:FormEvent){e.preventDefault();if(await mutate("/api/supply/dispatches",{idempotency_key:"dispatch-"+crypto.randomUUID(),...dispatch,quantity:Number(dispatch.quantity)},"Dispatch recorded in the stock ledger."))setDispatch({batch_code:"",warehouse_code:"FINISHED",quantity:"1",destination:"Customer"});}
 async function traceBatch(e:FormEvent){e.preventDefault();if(!token)return;setBusy(true);setTraceResult(null);try{setTraceResult(await apiRequest("/api/supply/traceability/"+encodeURIComponent(traceCode),token));}catch(err){setNotice(err instanceof Error?err.message:"Traceability lookup failed");}finally{setBusy(false);}}
 async function runMRP(e:FormEvent){e.preventDefault();if(!token)return;setBusy(true);setMRPResult(null);try{setMRPResult(await apiRequest("/api/planning/mrp",token,{method:"POST",body:mrpInput}));}catch(err){setNotice(err instanceof Error?err.message:"Planning request failed");}finally{setBusy(false);}}
 async function askAI(e:FormEvent){e.preventDefault();if(!token)return;setBusy(true);setAiAnswer("");try{const r=await apiRequest<{answer:string}>("/api/ai/insights",token,{method:"POST",body:JSON.stringify({prompt:aiPrompt})});setAiAnswer(r.answer);}catch(err){setNotice(err instanceof Error?err.message:"AI request failed");}finally{setBusy(false);}}

 if(!token)return <main className="login-screen"><form className="login-card" onSubmit={login}><div className="logo">S</div><p className="kicker">MANUFACTURING OPERATIONS PLATFORM</p><h1>SupplySphere</h1><p className="subtle">One operational view from supplier receipt to finished-goods dispatch.</p><label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@company.com"/></label><label>Password<input type="password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Your account password"/></label><button className="primary" disabled={busy||!API_BASE}>{!API_BASE?"Backend not connected":busy?"Signing in…":"Sign in"}</button><small>{API_BASE?"Accounts are provisioned server-side. Shared app keys and database credentials never enter this browser.":"Frontend preview is live. Login and live records will activate once the private shared API is deployed and connected."}</small>{notice&&<p className="notice">{notice}</p>}</form></main>;

 return <main className="layout">
  <aside className="sidebar"><div className="brand"><div className="logo mini">S</div><div><b>SupplySphere</b><small>Operations Suite</small></div></div><p className="label">WORKSPACE</p>
   {sections.map(s=><button key={s} className={s===active?"nav active":"nav"} onClick={()=>setActive(s)}><span>{({"Overview":"◫","Suppliers":"◎","Purchasing":"▤","Inventory":"▦","Production":"⚙","Quality":"◇","Dispatch":"↗","Planning":"⌁","AI Insights":"✳"} as Record<string,string>)[s]}</span>{s}</button>)}
   <div className="profile"><div className="avatar">{user?.name.slice(0,1)}</div><div><b>{user?.name}</b><small>{user?.role}</small></div><button onClick={logout}>↪</button></div>
  </aside>
  <section className="content"><header><div><p className="kicker">SUPPLY CHAIN / OPERATIONS</p><h1>{active}</h1></div><div className="live">{API_BASE?"● API configured":"○ Frontend preview · API pending"}</div></header>
   {notice&&<div className="notice">{notice}<button onClick={()=>setNotice("")}>×</button></div>}
   {active==="Overview"&&<><div className="welcome"><div><h2>Good work, {user?.name.split(" ")[0]}.</h2><p>Current operational picture across suppliers, stock and production.</p></div><button className="secondary" onClick={()=>token&&load(token)}>Refresh ↻</button></div>
    <div className="cards"><article><small>Suppliers</small><strong>{dashboard?.suppliers??"—"}</strong><span>Registered partners</span></article><article><small>Catalog items</small><strong>{dashboard?.items??"—"}</strong><span>Raw and finished SKUs</span></article><article><small>Open work orders</small><strong>{dashboard?.open_work_orders??"—"}</strong><span>Not completed/cancelled</span></article><article className="amber"><small>Quality holds</small><strong>{dashboard?.batches_on_hold??"—"}</strong><span>Held or rejected batches</span></article></div>
    <section className="panel"><h3>Inventory position</h3><div className="stats"><div><small>On hand</small><b>{dashboard?.inventory.on_hand??"0"}</b></div><div><small>Reserved</small><b>{dashboard?.inventory.reserved??"0"}</b></div><div><small>Visible lots</small><b>{stock.length}</b></div><div><small>Traceable batches</small><b>{batches.length}</b></div></div><p className="subtle">Available = on hand − reserved. Only released lots are eligible for production allocation.</p></section>
   </>}
   {active==="Suppliers"&&<section className="panel"><h3>Supplier directory</h3><form className="form-grid" onSubmit={addSupplier}><label>Supplier code<input required value={supplier.code} onChange={e=>setSupplier({...supplier,code:e.target.value})}/></label><label>Supplier name<input required value={supplier.name} onChange={e=>setSupplier({...supplier,name:e.target.value})}/></label><label>Contact email<input type="email" value={supplier.contact_email} onChange={e=>setSupplier({...supplier,contact_email:e.target.value})}/></label><label>Lead time (days)<input type="number" min="0" value={supplier.lead_time_days} onChange={e=>setSupplier({...supplier,lead_time_days:e.target.value})}/></label><button className="primary" disabled={busy}>Add supplier</button></form><DataTable headers={["Code","Supplier","Email","Lead time","Status"]} rows={suppliers.map(s=>[s.code,s.name,s.contact_email||"—",s.lead_time_days+" days",s.status])}/></section>}
   {active==="Purchasing"&&<div className="two-col"><section className="panel"><h3>Create purchase order</h3><p className="subtle">One SKU line per order for this first workflow slice. Receipt quantities are checked against ordered quantities.</p><form className="form-stack" onSubmit={createPO}><label>PO number<input required value={po.po_number} onChange={e=>setPO({...po,po_number:e.target.value})}/></label><label>Supplier code<input required value={po.supplier_code} onChange={e=>setPO({...po,supplier_code:e.target.value})}/></label><label>Item SKU<input required value={po.sku} onChange={e=>setPO({...po,sku:e.target.value})}/></label><label>Quantity<input type="number" min="0.0001" step="0.0001" value={po.quantity} onChange={e=>setPO({...po,quantity:e.target.value})}/></label><button className="primary" disabled={busy}>Create PO</button></form></section>
    <section className="panel"><h3>Goods receipt</h3><p className="subtle">Creates a pending-quality inventory lot. The same idempotency key cannot add stock twice.</p><form className="form-stack" onSubmit={receiveGoods}><label>Supplier code<input required value={receipt.supplier_code} onChange={e=>setReceipt({...receipt,supplier_code:e.target.value})}/></label><label>PO number (optional)<input value={receipt.po_number} onChange={e=>setReceipt({...receipt,po_number:e.target.value})}/></label><label>Item SKU<input required value={receipt.sku} onChange={e=>setReceipt({...receipt,sku:e.target.value})}/></label><label>Batch code<input required value={receipt.batch_code} onChange={e=>setReceipt({...receipt,batch_code:e.target.value})}/></label><label>Warehouse code<input required value={receipt.warehouse_code} onChange={e=>setReceipt({...receipt,warehouse_code:e.target.value})}/></label><label>Quantity<input required type="number" min="0.0001" step="0.0001" value={receipt.quantity} onChange={e=>setReceipt({...receipt,quantity:e.target.value})}/></label><button className="primary" disabled={busy}>Record receipt</button></form></section></div>}
   {active==="Inventory"&&<><section className="panel"><h3>Item master</h3><form className="form-grid" onSubmit={addItem}><label>SKU<input required value={item.sku} onChange={e=>setItem({...item,sku:e.target.value})}/></label><label>Item name<input required value={item.name} onChange={e=>setItem({...item,name:e.target.value})}/></label><label>Type<select value={item.item_type} onChange={e=>setItem({...item,item_type:e.target.value})}><option value="raw">Raw material</option><option value="finished">Finished good</option></select></label><label>Unit<input value={item.unit} onChange={e=>setItem({...item,unit:e.target.value})}/></label><label>Reorder point<input type="number" min="0" value={item.reorder_point} onChange={e=>setItem({...item,reorder_point:e.target.value})}/></label><button className="primary" disabled={busy}>Add item</button></form></section>
    <section className="panel"><h3>Warehouse master</h3><form className="form-grid" onSubmit={addWarehouse}><label>Code<input required value={warehouse.code} onChange={e=>setWarehouse({...warehouse,code:e.target.value})}/></label><label>Name<input required value={warehouse.name} onChange={e=>setWarehouse({...warehouse,name:e.target.value})}/></label><button className="primary" disabled={busy}>Add warehouse</button></form></section>
    <section className="panel"><h3>Stock by batch</h3><DataTable headers={["SKU","Item","Warehouse","Batch","On hand","Reserved","Available","Quality"]} rows={stock.map(s=>[s.item_sku,s.item_name,s.warehouse_code,s.batch_code,s.on_hand,s.reserved,s.available,s.quality_status])}/></section></>}
   {active==="Production"&&<><div className="two-col"><section className="panel"><h3>Bill of materials</h3><p className="subtle">Create one component line per BOM version in this first slice.</p><form className="form-stack" onSubmit={createBOM}><label>Finished SKU<input required value={bom.product_sku} onChange={e=>setBom({...bom,product_sku:e.target.value})}/></label><label>BOM version<input type="number" min="1" value={bom.version} onChange={e=>setBom({...bom,version:e.target.value})}/></label><label>Raw component SKU<input required value={bom.component_sku} onChange={e=>setBom({...bom,component_sku:e.target.value})}/></label><label>Quantity per finished unit<input type="number" min="0.0001" step="0.0001" value={bom.quantity_per_unit} onChange={e=>setBom({...bom,quantity_per_unit:e.target.value})}/></label><button className="primary" disabled={busy}>Create BOM version</button></form></section>
    <section className="panel"><h3>Create work order</h3><form className="form-stack" onSubmit={createWorkOrder}><label>Work order number<input required value={workOrder.work_order_no} onChange={e=>setWorkOrder({...workOrder,work_order_no:e.target.value})}/></label><label>Finished SKU<input required value={workOrder.product_sku} onChange={e=>setWorkOrder({...workOrder,product_sku:e.target.value})}/></label><label>BOM version<input type="number" min="1" value={workOrder.bom_version} onChange={e=>setWorkOrder({...workOrder,bom_version:e.target.value})}/></label><label>Planned quantity<input type="number" min="0.0001" step="0.0001" value={workOrder.planned_quantity} onChange={e=>setWorkOrder({...workOrder,planned_quantity:e.target.value})}/></label><button className="primary" disabled={busy}>Create work order</button></form></section></div>
    <section className="panel"><h3>Work-order queue</h3><div className="table-wrap"><table><thead><tr><th>Work order</th><th>Finished item</th><th>Plan</th><th>Produced</th><th>Status</th><th>Actions</th></tr></thead><tbody>{workOrders.map(w=><tr key={w.work_order_no}><td>{w.work_order_no}</td><td>{w.product_sku} · {w.product_name}</td><td>{w.planned_quantity}</td><td>{w.produced_quantity}</td><td><span className="pill">{w.status}</span></td><td className="actions">{w.status==="draft"&&<button onClick={()=>workAction(w.work_order_no,"reserve")}>Reserve</button>}{w.status==="reserved"&&<button onClick={()=>workAction(w.work_order_no,"release")}>Release</button>}{w.status==="released"&&<button onClick={()=>workAction(w.work_order_no,"complete",w.planned_quantity)}>Complete</button>}</td></tr>)}</tbody></table>{workOrders.length===0&&<p className="empty">No work orders created yet.</p>}</div></section>
    <section className="panel"><h3>Active BOM versions</h3><DataTable headers={["Finished SKU","Version","Components"]} rows={boms.map(b=>[b.product_sku,String(b.version),b.components.map(x=>x.component_sku+" × "+x.quantity_per_unit).join(", ")])}/></section></>}
   {active==="Quality"&&<><section className="panel"><h3>Batch inspection</h3><p className="subtle">Passed releases a batch; hold or rejected blocks production allocation/dispatch.</p><form className="form-grid" onSubmit={inspectBatch}><label>Batch code<input required value={quality.batch_code} onChange={e=>setQuality({...quality,batch_code:e.target.value})}/></label><label>Outcome<select value={quality.outcome} onChange={e=>setQuality({...quality,outcome:e.target.value})}><option value="passed">Passed</option><option value="hold">Hold</option><option value="rejected">Rejected</option></select></label><label>Inspection notes<input value={quality.notes} onChange={e=>setQuality({...quality,notes:e.target.value})}/></label><button className="primary" disabled={busy}>Record inspection</button></form></section>
    <section className="panel"><h3>Batch register</h3><DataTable headers={["Batch","SKU","Item","Quantity","Quality","Supplier"]} rows={batches.map(b=>[b.batch_code,b.item_sku,b.item_name,b.quantity,b.quality_status,b.supplier_code||"Production"] )}/></section>
    <section className="panel"><h3>Forward / backward traceability</h3><form className="inline-form" onSubmit={traceBatch}><label>Batch code<input required value={traceCode} onChange={e=>setTraceCode(e.target.value)}/></label><button className="primary" disabled={busy}>Trace batch</button></form>{traceResult!==null&&<pre className="answer">{JSON.stringify(traceResult,null,2)}</pre>}</section></>}
   {active==="Dispatch"&&<section className="panel"><h3>Finished-goods dispatch</h3><p className="subtle">Only quality-released lots with sufficient unreserved stock can ship. The request is idempotent.</p><form className="form-grid" onSubmit={dispatchBatch}><label>Batch code<input required value={dispatch.batch_code} onChange={e=>setDispatch({...dispatch,batch_code:e.target.value})}/></label><label>Warehouse code<input required value={dispatch.warehouse_code} onChange={e=>setDispatch({...dispatch,warehouse_code:e.target.value})}/></label><label>Quantity<input required type="number" min="0.0001" step="0.0001" value={dispatch.quantity} onChange={e=>setDispatch({...dispatch,quantity:e.target.value})}/></label><label>Destination<input required value={dispatch.destination} onChange={e=>setDispatch({...dispatch,destination:e.target.value})}/></label><button className="primary" disabled={busy}>Dispatch goods</button></form></section>}
   {active==="Planning"&&<section className="panel"><h3>Material requirements planning</h3><p className="subtle">Supply snapshot in JSON: demand, BOM, on-hand stock, confirmed inbound quantity, reorder points and lead times. This calculator does not mutate stock or create a PO.</p><form className="form-stack" onSubmit={runMRP}><label>Planning input<textarea className="json-input" rows={15} value={mrpInput} onChange={e=>setMRPInput(e.target.value)}/></label><button className="primary" disabled={busy}>Calculate material requirements</button></form>{mrpResult!==null&&<pre className="answer">{JSON.stringify(mrpResult,null,2)}</pre>}</section>}
   {active==="AI Insights"&&<section className="panel"><h3>Central AI operations analyst</h3><p className="subtle">Express retrieves a dashboard snapshot and calls ai_combined server-side. Model-provider credentials are never sent to this browser.</p><form className="form-stack" onSubmit={askAI}><label>Question<textarea rows={3} value={aiPrompt} onChange={e=>setAiPrompt(e.target.value)}/></label><button className="primary" disabled={busy}>Analyze operations</button></form>{aiAnswer&&<pre className="answer">{aiAnswer}</pre>}</section>}
   <footer>SupplySphere · staged assessment build <span>Shared PostgreSQL remains private</span></footer>
  </section>
 </main>;
}
function DataTable({headers,rows}:{headers:string[];rows:string[][]}){return <div className="table-wrap"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody></table>{rows.length===0&&<p className="empty">No records yet.</p>}</div>}
