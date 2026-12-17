export const API_BASE=process.env.NEXT_PUBLIC_API_BASE_URL||"http://localhost:4000";
export async function apiRequest<T>(path:string,token:string|null,init:RequestInit={}):Promise<T>{
 const headers=new Headers(init.headers);headers.set("Accept","application/json");
 if(init.body)headers.set("Content-Type","application/json");
 if(token)headers.set("Authorization","Bearer "+token);
 const response=await fetch(API_BASE+path,{...init,headers,cache:"no-store"});
 const body=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(body.error||body.detail||"Request failed ("+response.status+")");
 return body as T;
}
