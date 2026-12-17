import {describe,expect,it} from "vitest";
import {getUsers,roles} from "./auth";

describe("role contract",()=>{
 it("defines the handbook's manufacturing roles",()=>expect(roles).toEqual(["admin","procurement","supplier","warehouse","planner","quality","finance"]));
 it("does not invent demo users when the deployment has no user records",()=>{
  const old=process.env.SUPPLYSPHERE_USERS_JSON;delete process.env.SUPPLYSPHERE_USERS_JSON;
  expect(getUsers()).toEqual([]);
  if(old!==undefined)process.env.SUPPLYSPHERE_USERS_JSON=old;
 });
});
