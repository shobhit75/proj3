import bcrypt from "bcryptjs";
async function main(){const p=process.argv[2];if(!p||p.length<12)throw new Error("Password must be at least 12 characters");console.log(await bcrypt.hash(p,12));}
main().catch(e=>{console.error(e instanceof Error?e.message:"Hashing failed");process.exitCode=1;});
