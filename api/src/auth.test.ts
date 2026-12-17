import {describe,expect,it} from "vitest";
import {signUser,verifyToken} from "./auth";
describe("session tokens",()=>{
 const secret="test-secret-with-more-than-thirty-two-characters";
 const user={email:"planner@example.test",name:"Planner",role:"planner" as const};
 it("preserves identity and role",()=>expect(verifyToken(signUser(user,secret),secret)).toMatchObject(user));
 it("rejects a token signed with another key",()=>expect(verifyToken(signUser(user,secret),"other-test-secret-with-more-than-32-characters")).toBeNull());
 it("rejects weak secrets",()=>expect(()=>signUser(user,"short")).toThrow(/32 characters/));
});
