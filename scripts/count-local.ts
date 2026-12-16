
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const result = {
    users: await prisma.user.count(),
    judges: await prisma.judge.count(),
    courtrooms: await prisma.courtroom.count(),
    bookings: await prisma.booking.count(),
    auditLogs: await prisma.auditLog.count(),
  };

  console.log("Lokal baza ma'lumotlari:");
  console.log(result);
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
