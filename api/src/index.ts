import crypto from "node:crypto";
import express,{Request,Response,NextFunction} from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import {z} from "zod";
import {allowRoles,requireAuth,Role,signUser,verifyCredentials} from "./auth";
import {normalizeServiceUrl,sharedProxy} from "./proxy";

const app=express(),port=Number(process.env.API_PORT||process.env.PORT||4000);
if(process.env.NODE_ENV==="production"&&(process.env.JWT_SECRET||"").length<32)throw new Error("JWT_SECRET must be at least 32 characters");
app.disable("x-powered-by");app.use(helmet());
app.use(cors({origin:(process.env.CORS_ORIGIN||"http://localhost:3000").split(",").map(x=>x.trim())}));
app.use(express.json({limit:"1mb"}));
app.use((req,res,next)=>{req.requestId=req.header("x-request-id")?.slice(0,80)||crypto.randomUUID();res.setHeader("X-Request-ID",req.requestId);next();});
app.use("/api/",rateLimit({windowMs:60000,limit:120,standardHeaders:"draft-7",legacyHeaders:false}));
app.get("/healthz",(_req,res)=>res.json({status:"ok",service:"supplysphere-api"}));
app.get("/health/ready",async(_req,res)=>{
 if(!process.env.SECRETS_API_URL||!process.env.SUPPLYSPHERE_APP_KEY){res.status(503).json({status:"not_ready",dependency:"shared service configuration missing"});return;}
 try{const r=await fetch(new URL("/health/ready",normalizeServiceUrl(process.env.SECRETS_API_URL)),{signal:AbortSignal.timeout(5000)});if(!r.ok)throw new Error();res.json({status:"ready",sharedDataService:"ok"});}
 catch{res.status(503).json({status:"not_ready",sharedDataService:"unavailable"});}
});
app.post("/api/auth/login",async(req,res)=>{
 const input=z.object({email:z.string().email(),password:z.string().min(1).max(200)}).safeParse(req.body);
 if(!input.success){res.status(400).json({error:"Enter a valid email and password"});return;}
 const user=await verifyCredentials(input.data.email,input.data.password);
 if(!user){res.status(401).json({error:"Invalid email or password",requestId:req.requestId});return;}
 try{res.json({token:signUser(user),user});}catch{res.status(503).json({error:"Authentication is not configured"});}
});
app.get("/api/auth/me",requireAuth,(req,res)=>res.json({user:req.authUser}));

type Method="get"|"post";
function supply(method:Method,route:string,target:(req:Request)=>string,roles:Role[]){
 (app as any)[method]("/api/supply"+route,requireAuth,allowRoles(...roles),sharedProxy(target));
}
const ops:Role[]=["admin","procurement","warehouse","planner","quality","finance"];
const procurement:Role[]=["admin","procurement","finance"];
const warehouse:Role[]=["admin","warehouse","procurement"];
const planner:Role[]=["admin","planner"];
const quality:Role[]=["admin","quality"];
const dispatch:Role[]=["admin","warehouse","finance"];

supply("get","/dashboard",()=>"/dashboard",ops);
supply("get","/suppliers",()=>"/suppliers",ops);
supply("post","/suppliers",()=>"/suppliers",["admin","procurement"]);
supply("get","/items",()=>"/items",ops);supply("post","/items",()=>"/items",["admin","warehouse","planner"]);
supply("get","/warehouses",()=>"/warehouses",ops);supply("post","/warehouses",()=>"/warehouses",["admin","warehouse"]);
supply("get","/inventory",()=>"/inventory",ops);supply("get","/ledger",()=>"/ledger",["admin","warehouse","finance","quality"]);
supply("get","/purchase-orders",()=>"/purchase-orders",procurement);supply("post","/purchase-orders",()=>"/purchase-orders",["admin","procurement"]);
supply("post","/receipts",()=>"/receipts",warehouse);
supply("get","/boms",()=>"/boms",ops);supply("post","/boms",()=>"/boms",planner);
supply("get","/work-orders",()=>"/work-orders",ops);supply("post","/work-orders",()=>"/work-orders",planner);
supply("get","/batches",()=>"/batches",ops);
supply("post","/work-orders/:workOrderNo/reserve",r=>"/work-orders/"+encodeURIComponent(r.params.workOrderNo)+"/reserve",planner);
supply("post","/work-orders/:workOrderNo/release",r=>"/work-orders/"+encodeURIComponent(r.params.workOrderNo)+"/release",planner);
supply("post","/work-orders/:workOrderNo/complete",r=>"/work-orders/"+encodeURIComponent(r.params.workOrderNo)+"/complete",planner);
supply("post","/batches/:batchCode/quality",r=>"/batches/"+encodeURIComponent(r.params.batchCode)+"/quality",quality);
supply("get","/traceability/:batchCode",r=>"/traceability/"+encodeURIComponent(r.params.batchCode),["admin","quality","warehouse","finance"]);
supply("post","/dispatches",()=>"/dispatches",dispatch);

app.post("/api/planning/mrp",requireAuth,allowRoles(...ops),async(req,res)=>{
 const base=process.env.PLANNING_API_URL;if(!base){res.status(503).json({error:"Planning service is not configured"});return;}
 try{const upstream=await fetch(new URL("/v1/mrp/plan",normalizeServiceUrl(base)),{method:"POST",headers:{"Content-Type":"application/json","X-Planning-Key":process.env.PLANNING_SERVICE_KEY||""},body:JSON.stringify(req.body),signal:AbortSignal.timeout(10000)});res.status(upstream.status).json(await upstream.json());}
 catch{res.status(502).json({error:"Planning service is unavailable",requestId:req.requestId});}
});
app.post("/api/ai/insights",requireAuth,allowRoles(...ops),async(req,res)=>{
 const gateway=process.env.AI_GATEWAY_URL,key=process.env.SUPPLYSPHERE_APP_KEY;
 const prompt=z.string().min(8).max(4000).safeParse(req.body?.prompt);
 if(!gateway||!key){res.status(503).json({error:"Central AI gateway is not configured"});return;}
 if(!prompt.success){res.status(400).json({error:"Prompt must contain between 8 and 4000 characters"});return;}
 try{
  const ctx=await fetch(new URL("/v1/supply/dashboard",normalizeServiceUrl(process.env.SECRETS_API_URL||"")),{headers:{"X-App-Key":key},signal:AbortSignal.timeout(7000)});
  if(!ctx.ok)throw new Error("context unavailable");const context=await ctx.json();
  const upstream=await fetch(new URL("/v1/chat/completions",normalizeServiceUrl(gateway)),{
   method:"POST",headers:{"Content-Type":"application/json","X-App-Key":key},
   body:JSON.stringify({model:process.env.AI_MODEL||"openai/gpt-4o-mini",messages:[
    {role:"system",content:"You are the SupplySphere operations analyst. Use only supplied synthetic context. State assumptions, distinguish evidence from hypotheses, and never claim to execute transactions."},
    {role:"user",content:"Operational context: "+JSON.stringify(context)+"\nQuestion: "+prompt.data}
   ],temperature:0.2,max_tokens:700}),signal:AbortSignal.timeout(25000)});
  if(!upstream.ok)throw new Error("AI gateway error");const result:any=await upstream.json();
  res.json({answer:result.choices?.[0]?.message?.content||"No answer returned."});
 }catch{res.status(502).json({error:"AI insight request failed; check gateway and provider configuration",requestId:req.requestId});}
});
app.use((err:unknown,req:Request,res:Response,_next:NextFunction)=>{
 console.error(JSON.stringify({level:"error",requestId:req.requestId,message:err instanceof Error?err.message:"unexpected"}));
 res.status(500).json({error:"Internal server error",requestId:req.requestId});
});
app.listen(port,"0.0.0.0",()=>console.log(JSON.stringify({level:"info",service:"supplysphere-api",port})));
export {app};
