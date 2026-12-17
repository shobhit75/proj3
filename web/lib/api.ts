// Empty means the hosted frontend has not yet been wired to the private API.
// Never silently send a visitor's browser to localhost.
const configuredApiBase=(process.env.NEXT_PUBLIC_API_BASE_URL||"").trim();
export const API_BASE=configuredApiBase.endsWith("/")?configuredApiBase.slice(0,-1):configuredApiBase;
export async function apiRequest<T>(path:string,token:string|null,init:RequestInit={}):Promise<T>{
 if(!API_BASE) throw new Error("SupplySphere is in frontend-preview mode. The private shared API has not been connected yet.");
 const headers=new Headers(init.headers);headers.set("Accept","application/json");
 if(init.body)headers.set("Content-Type","application/json");
 if(token)headers.set("Authorization","Bearer "+token);
 const response=await fetch(API_BASE+path,{...init,headers,cache:"no-store"});
 const body=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(body.error||body.detail||"Request failed ("+response.status+")");
 return body as T;
}
