import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
export async function GET(){
  try {
    await requireAdmin();
    const rows = await db.auditLog.findMany({take:250,orderBy:{createdAt:"desc"},include:{user:{select:{fullName:true,username:true}}}});
    return NextResponse.json(rows);
  } catch { return NextResponse.json({error:"Faqat administrator uchun."},{status:403}); }
}
