import {Request,Response} from "express";

export function normalizeServiceUrl(raw:string){return raw.includes("://")?raw:"http://"+raw;}
export function sharedProxy(path:(req:Request)=>string){
 return async(req:Request,res:Response)=>{
  const base=process.env.SECRETS_API_URL,key=process.env.SUPPLYSPHERE_APP_KEY;
  if(!base||!key){res.status(503).json({error:"Shared data service is not configured",requestId:req.requestId});return;}
  try{
   const url=new URL("/v1/supply"+path(req),normalizeServiceUrl(base));url.search=new URL(req.originalUrl,"http://localhost").search;
   const headers:Record<string,string>={"X-App-Key":key,"X-Request-ID":req.requestId||"","Accept":"application/json"};
   const init:RequestInit={method:req.method,headers,signal:AbortSignal.timeout(12000)};
   if(req.method!=="GET"){headers["Content-Type"]="application/json";init.body=JSON.stringify(req.body??{});}
   const upstream=await fetch(url,init),body=await upstream.text();
   res.status(upstream.status).type("application/json").send(body||"{}");
  }catch(e){const timeout=e instanceof Error&&e.name==="TimeoutError";res.status(timeout?504:502).json({error:timeout?"Shared service timed out":"Shared service is unavailable",requestId:req.requestId});}
 };
}
