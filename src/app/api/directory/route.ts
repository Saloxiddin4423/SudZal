import { NextResponse } from "next/server";
import { db } from "@/lib/db";
export async function GET(){const [judges,rooms]=await Promise.all([db.judge.findMany({where:{isActive:true},select:{id:true,fullName:true},orderBy:{fullName:"asc"}}),db.courtroom.findMany({where:{isActive:true},select:{id:true,name:true},orderBy:{name:"asc"}})]);return NextResponse.json({judges,rooms})}
