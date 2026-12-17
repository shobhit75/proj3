const configuredApiBase=(process.env.NEXT_PUBLIC_API_BASE_URL||"https://supplysphere-shared-data.onrender.com").trim();
export const API_BASE=configuredApiBase.endsWith("/")?configuredApiBase.slice(0,-1):configuredApiBase;

function resolveApiPath(path:string):string{
 if(path==="/api/auth/login") return "/v1/auth/login";
 if(path==="/api/auth/me") return "/v1/auth/me";
 if(path==="/api/planning/mrp") return "/v1/planning/mrp";
 if(path==="/api/ai/insights") return "/v1/ai/insights";
 if(path.startsWith("/api/supply/")) return path.replace(/^\/api\/supply/, "/v1/supply");
 return path;
}

export async function apiRequest<T>(path:string,token:string|null,init:RequestInit={}):Promise<T>{
 const headers=new Headers(init.headers);headers.set("Accept","application/json");
 if(init.body)headers.set("Content-Type","application/json");
 if(token)headers.set("Authorization","Bearer "+token);
 const response=await fetch(API_BASE+resolveApiPath(path),{...init,headers,cache:"no-store"});
 const body=await response.json().catch(()=>({}));
 if(!response.ok){
  const detail=typeof body.detail==="string"?body.detail:
   typeof body.error==="string"?body.error:"Request failed ("+response.status+")";
  throw new Error(detail);
 }
 return body as T;
}
