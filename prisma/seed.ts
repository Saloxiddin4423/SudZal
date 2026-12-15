import { PrismaClient } from "@prisma/client";
const db=new PrismaClient();
async function main(){for(let i=1;i<=4;i++)await db.courtroom.upsert({where:{name:`${i}-zal`},update:{},create:{name:`${i}-zal`}});console.log("4 ta sud zali tayyor. Sudyalar va foydalanuvchilarni administrator panelida qo‘shing.")}
main().finally(()=>db.$disconnect());
