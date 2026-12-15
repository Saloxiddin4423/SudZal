import { NextResponse } from "next/server";
import { z } from "zod";
import { compare } from "bcryptjs";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth";
const bodySchema=z.object({username:z.string().min(1).max(80),password:z.string().min(1).max(200),adminOnly:z.boolean().optional()});
const attempts=new Map<string,{count:number;start:number}>();
export async function POST(req:Request){const ip=req.headers.get("x-forwarded-for")?.split(",")[0]??"unknown";const now=Date.now();let entry=attempts.get(ip);if(!entry||now-entry.start>15*60_000){entry={count:0,start:now};attempts.set(ip,entry)}if(entry.count>=10)return NextResponse.json({error:"Urinishlar ko‘payib ketdi. 15 daqiqadan keyin qayta urinib ko‘ring."},{status:429});let body;try{body=bodySchema.parse(await req.json())}catch{return NextResponse.json({error:"Login yoki parol noto‘g‘ri kiritildi."},{status:400})}const user=await db.user.findUnique({where:{username:body.username}});if(!user||!user.isActive||(body.adminOnly&&user.role!=="ADMIN")||!(await compare(body.password,user.passwordHash))){entry.count++;return NextResponse.json({error:"Login yoki parol noto‘g‘ri."},{status:401})}attempts.delete(ip);await createSession(user);return NextResponse.json({ok:true})}
