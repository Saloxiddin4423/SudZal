import {createRequire} from "node:module";
import {PrismaClient} from "@prisma/client";
import {hash} from "bcryptjs";
import {z} from "zod";
import {createInterface} from "node:readline/promises";
import {stdin as input,stdout as output} from "node:process";

const require=createRequire(import.meta.url);
const {loadEnvConfig}=require("@next/env") as typeof import("@next/env");
loadEnvConfig(process.cwd());
const schema=z.object({fullName:z.string().trim().min(2),username:z.string().trim().min(3),password:z.string().min(12).max(200)});

async function readHiddenPassword(){
  if(!input.isTTY||!input.setRawMode){const prompt=createInterface({input,output});try{return await prompt.question("Yangi kuchli parol (kamida 12 belgi): ")}finally{prompt.close()}}
  output.write("Yangi kuchli parol (kamida 12 belgi): ");
  input.setRawMode(true);input.resume();
  return await new Promise<string>((resolve,reject)=>{
    let value="";
    const finish=(error?:Error)=>{input.off("data",onData);input.setRawMode(false);input.pause();output.write("\n");error?reject(error):resolve(value)};
    const onData=(chunk:Buffer)=>{for(const char of chunk.toString("utf8")){if(char==="\u0003"){finish(new Error("Bekor qilindi."));return}if(char==="\r"||char==="\n"){finish();return}if(char==="\u007f"||char==="\b"){value=value.slice(0,-1);continue}if(value.length<200)value+=char;}};
    input.on("data",onData);
  });
}

async function main(){
  const rl=createInterface({input,output});let fullName:string,username:string;
  try{fullName=await rl.question("Administrator F.I.Sh.: ");username=await rl.question("Login: ");}finally{rl.close();}
  const details=schema.parse({fullName,username,password:await readHiddenPassword()});
  const db=new PrismaClient();
  try{await db.user.create({data:{fullName:details.fullName,username:details.username,passwordHash:await hash(details.password,12),role:"ADMIN"},select:{id:true}});console.log("Administrator yaratildi.");}
  finally{await db.$disconnect();}
}
main().catch(e=>{console.error("Administrator yaratilmagan:",e instanceof Error?e.message:e);process.exitCode=1});
