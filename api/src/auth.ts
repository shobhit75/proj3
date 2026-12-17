import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import {NextFunction,Request,Response} from "express";
import {z} from "zod";

export const roles=["admin","procurement","supplier","warehouse","planner","quality","finance"] as const;
export type Role=typeof roles[number];
export type AuthUser={email:string;name:string;role:Role;supplierCode?:string};
declare global { namespace Express { interface Request { authUser?:AuthUser; requestId?:string } } }
const UserRecord=z.object({email:z.string().email(),name:z.string().min(1),role:z.enum(roles),passwordHash:z.string().min(20),supplierCode:z.string().optional()});
let bootstrapAdmin: z.infer<typeof UserRecord> | null = null;

export function getUsers(){
 let users: z.infer<typeof UserRecord>[] = [];
 try { users = z.array(UserRecord).parse(JSON.parse(process.env.SUPPLYSPHERE_USERS_JSON||"[]")); }
 catch { users = []; }

 const email=(process.env.SUPPLYSPHERE_INITIAL_ADMIN_EMAIL||"").trim();
 const password=process.env.SUPPLYSPHERE_INITIAL_ADMIN_PASSWORD||"";
 if(email && password) {
  if(!bootstrapAdmin) {
   bootstrapAdmin=UserRecord.parse({
    email,name:"SupplySphere Admin",role:"admin",passwordHash:bcrypt.hashSync(password,12)
   });
  }
  return [bootstrapAdmin,...users.filter(u=>u.email.toLowerCase()!==email.toLowerCase())];
 }
 return users;
}
export async function verifyCredentials(email:string,password:string):Promise<AuthUser|null>{
 const u=getUsers().find(x=>x.email.toLowerCase()===email.toLowerCase());
 if(!u||!(await bcrypt.compare(password,u.passwordHash)))return null;
 return {email:u.email,name:u.name,role:u.role,supplierCode:u.supplierCode};
}
export function signUser(user:AuthUser,secret=process.env.JWT_SECRET||""){
 if(secret.length<32)throw new Error("JWT_SECRET must contain at least 32 characters");
 return jwt.sign(user,secret,{expiresIn:"8h",issuer:"supplysphere-api",audience:"supplysphere-web"});
}
export function verifyToken(token:string,secret=process.env.JWT_SECRET||""):AuthUser|null{
 try{const p=jwt.verify(token,secret,{issuer:"supplysphere-api",audience:"supplysphere-web"}) as AuthUser;
  return p.email&&roles.includes(p.role)?{email:p.email,name:p.name,role:p.role,supplierCode:p.supplierCode}:null;
 }catch{return null;}
}
export function requireAuth(req:Request,res:Response,next:NextFunction){
 const h=req.header("authorization")||"",t=h.toLowerCase().startsWith("bearer ")?h.slice(7).trim():"";
 const user=t?verifyToken(t):null;
 if(!user){res.status(401).json({error:"Authentication required",requestId:req.requestId});return;}
 req.authUser=user;next();
}
export function allowRoles(...allowed:Role[]){
 return (req:Request,res:Response,next:NextFunction)=>{
  if(!req.authUser||!allowed.includes(req.authUser.role)){res.status(403).json({error:"Your role is not permitted",requestId:req.requestId});return;}
  next();
 };
}
