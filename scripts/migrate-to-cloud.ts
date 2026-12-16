
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { Prisma, PrismaClient } from "@prisma/client";

const sourceUrl = process.env.LOCAL_DATABASE_URL || process.env.DATABASE_URL;
const targetUrl = process.env.TARGET_DATABASE_URL;

if (!sourceUrl || !targetUrl) {
  console.error(
    ".env faylida DATABASE_URL (lokal manba) va TARGET_DATABASE_URL (Supabase) bo‘lishi kerak."
  );
  process.exit(1);
}

if (sourceUrl === targetUrl) {
  console.error("Manba va nishon bazalar bir xil. Ko‘chirish to‘xtatildi.");
  process.exit(1);
}

// Supabase bazasiga Prisma migratsiyalarini qo‘llash
const migration = spawnSync(
  process.execPath,
  [
    resolve("node_modules/prisma/build/index.js"),
    "migrate",
    "deploy",
  ],
  {
    cwd: process.cwd(),
    env: {
      ...process.env,
      DATABASE_URL: targetUrl,
    },
    stdio: "inherit",
  }
);

if (migration.error || migration.status !== 0) {
  console.error(
    "Supabase bazasiga schema migration bajarilmadi; ma’lumotlar ko‘chirilmadi."
  );
  process.exit(migration.status ?? 1);
}

const source = new PrismaClient({
  datasources: {
    db: { url: sourceUrl },
  },
});

const target = new PrismaClient({
  datasources: {
    db: { url: targetUrl },
  },
});

try {
  console.log("Lokal bazadan ma’lumotlar olinmoqda...");

  const [
    users,
    judges,
    courtrooms,
    bookings,
    auditLogs,
  ] = await Promise.all([
    source.user.findMany(),
    source.judge.findMany(),
    source.courtroom.findMany(),
    source.booking.findMany(),
    source.auditLog.findMany(),
  ]);

  console.log("Lokal bazadagi yozuvlar:");
  console.log({
    users: users.length,
    judges: judges.length,
    courtrooms: courtrooms.length,
    bookings: bookings.length,
    auditLogs: auditLogs.length,
  });

  console.log("Supabase bazasiga ko‘chirish boshlandi...");

  await target.$transaction(
    async (tx) => {
      // 1. Foydalanuvchilar
      for (const row of users) {
        await tx.user.upsert({
          where: { id: row.id },
          create: row,
          update: {
            fullName: row.fullName,
            username: row.username,
            passwordHash: row.passwordHash,
            role: row.role,
            isActive: row.isActive,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
          },
        });
      }

      // 2. Sudyalar
      for (const row of judges) {
        await tx.judge.upsert({
          where: { id: row.id },
          create: row,
          update: {
            fullName: row.fullName,
            isActive: row.isActive,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
          },
        });
      }

      // 3. Sud zallari
      for (const row of courtrooms) {
        await tx.courtroom.upsert({
          where: { id: row.id },
          create: row,
          update: {
            name: row.name,
            isActive: row.isActive,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
          },
        });
      }

      // 4. Bandlovlar
      for (const row of bookings) {
        await tx.booking.upsert({
          where: { id: row.id },
          create: row,
          update: {
            judgeId: row.judgeId,
            courtroomId: row.courtroomId,
            userId: row.userId,
            date: row.date,
            startTime: row.startTime,
            endTime: row.endTime,
            note: row.note,
            status: row.status,
            cancelledAt: row.cancelledAt,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
          },
        });
      }

      // 5. Audit yozuvlari
      for (const row of auditLogs) {
        await tx.auditLog.upsert({
          where: { id: row.id },
          create: {
            ...row,
            oldValue:
              row.oldValue === null
                ? Prisma.DbNull
                : (row.oldValue as Prisma.InputJsonValue),
            newValue:
              row.newValue === null
                ? Prisma.DbNull
                : (row.newValue as Prisma.InputJsonValue),
          },
          update: {
            userId: row.userId,
            action: row.action,
            entityType: row.entityType,
            entityId: row.entityId,
            oldValue:
              row.oldValue === null
                ? Prisma.DbNull
                : (row.oldValue as Prisma.InputJsonValue),
            newValue:
              row.newValue === null
                ? Prisma.DbNull
                : (row.newValue as Prisma.InputJsonValue),
            createdAt: row.createdAt,
          },
        });
      }
    },
    {
      maxWait: 20000,
      timeout: 120000,
    }
  );

  console.log("Ma’lumotlar ko‘chirildi. Natija tekshirilmoqda...");

  const [
    userCount,
    judgeCount,
    courtroomCount,
    bookingCount,
    auditCount,
  ] = await Promise.all([
    target.user.count(),
    target.judge.count(),
    target.courtroom.count(),
    target.booking.count(),
    target.auditLog.count(),
  ]);

  console.log("-----------------------------------");
  console.log("SUPABASE BAZASI NATIJASI");
  console.log("-----------------------------------");

  console.log({
    users: userCount,
    judges: judgeCount,
    courtrooms: courtroomCount,
    bookings: bookingCount,
    auditLogs: auditCount,
  });

  const success =
    userCount >= users.length &&
    judgeCount >= judges.length &&
    courtroomCount >= courtrooms.length &&
    bookingCount >= bookings.length &&
    auditCount >= auditLogs.length;

  if (!success) {
    throw new Error(
      "Supabase bazasidagi yozuvlar soni lokal bazadagi yozuvlar soniga mos kelmadi."
    );
  }

  console.log("-----------------------------------");
  console.log("MUVAFFAQIYATLI: MA’LUMOTLAR KO‘CHIRILDI!");
  console.log("-----------------------------------");

} catch (error) {
  const message =
    error instanceof Error
      ? error.message.replace(
          /postgres(?:ql)?:\/\/[^\s"']+/gi,
          "[DATABASE_URL]"
        )
      : "Noma’lum xato";

  console.error(`Ko‘chirish yakunlanmadi: ${message}`);
  process.exitCode = 1;

} finally {
  await Promise.all([
    source.$disconnect(),
    target.$disconnect(),
  ]);
}
