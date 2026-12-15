import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { bookingActor } from "@/lib/auth";
import { bookingSchema, exceedsWeeklyLimit, getWorkWeekRange, isWorkday, remainingWeeklyMinutes, validateSlot } from "@/lib/booking";
import { toJsonValue } from "@/lib/json-value";

function formatMinutes(value: number) {
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  return `${hours} soat ${minutes} daqiqa`;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    if (!from || !to) return NextResponse.json({ error: "Sana oralig‘ini tanlang." }, { status: 400 });
    const bookings = await db.booking.findMany({
      where: { date: { gte: new Date(`${from}T00:00:00.000Z`), lte: new Date(`${to}T00:00:00.000Z`) }, status: "ACTIVE" },
      include: { judge: { select: { id: true, fullName: true } }, courtroom: { select: { id: true, name: true } }, user: { select: { id: true, fullName: true } } },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    });
    return NextResponse.json(bookings);
  } catch { return NextResponse.json({ error: "Ruxsat yo‘q." }, { status: 401 }); }
}

export async function POST(req: Request) {
  try {
    const user = await bookingActor();
    const input = bookingSchema.parse(await req.json());
    if (!isWorkday(input.date)) return NextResponse.json({ error: "Bandlik faqat Dushanbadan Jumagacha belgilanadi." }, { status: 400 });
    const slotError = validateSlot(input.startTime, input.endTime);
    if (slotError) return NextResponse.json({ error: slotError }, { status: 400 });
    const date = new Date(`${input.date}T00:00:00.000Z`);
    const week = getWorkWeekRange(input.date);

    const saved = await db.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`room:${input.courtroomId}`}), hashtext(${input.date}))`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`judge:${input.judgeId}`}), hashtext(${week.start}))`;

      const conflict = await tx.booking.findFirst({
        where: { courtroomId: input.courtroomId, date, status: "ACTIVE", startTime: { lt: input.endTime }, endTime: { gt: input.startTime } },
      });
      if (conflict) throw new Error("CONFLICT");

      const [judge, room] = await Promise.all([
        tx.judge.findFirst({ where: { id: input.judgeId, isActive: true } }),
        tx.courtroom.findFirst({ where: { id: input.courtroomId, isActive: true } }),
      ]);
      if (!judge || !room) throw new Error("INVALID_REFERENCE");

      const weeklyBookings = await tx.booking.findMany({
        where: { judgeId: input.judgeId, date: { gte: new Date(`${week.start}T00:00:00.000Z`), lte: new Date(`${week.end}T00:00:00.000Z`) }, status: "ACTIVE" },
        select: { startTime: true, endTime: true },
      });
      if (exceedsWeeklyLimit(weeklyBookings, input.startTime, input.endTime)) throw new Error(`WEEKLY_LIMIT:${remainingWeeklyMinutes(weeklyBookings)}`);

      const booking = await tx.booking.create({
        data: { ...input, note: input.note || null, date, userId: user.id },
        include: { judge: true, courtroom: true, user: { select: { id: true, fullName: true } } },
      });
      await tx.auditLog.create({ data: { userId: user.id, action: "CREATE", entityType: "Booking", entityId: booking.id, newValue: toJsonValue(booking) as Prisma.InputJsonValue } });
      return booking;
    });
    return NextResponse.json(saved, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "CONFLICT") return NextResponse.json({ error: "Tanlangan zal bu vaqtda band. Boshqa vaqt yoki zalni tanlang." }, { status: 409 });
    if (error instanceof Error && error.message.startsWith("WEEKLY_LIMIT:")) {
      const remaining = Number(error.message.split(":")[1]);
      return NextResponse.json({ error: `Sudya haftasiga ko‘pi bilan 22 soat band qilinadi. Bu ish haftasida yana ${formatMinutes(remaining)} mavjud.` }, { status: 409 });
    }
    if (error instanceof Error && error.message === "INVALID_REFERENCE") return NextResponse.json({ error: "Sudya yoki zal faol emas." }, { status: 400 });
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Avval tizimga kiring." }, { status: 401 });
    if (process.env.NODE_ENV !== "production") console.error("Bandlik yaratishda xato:", error);
    return NextResponse.json({ error: "Bandlik ma’lumotlarini tekshirib, qayta urinib ko‘ring." }, { status: 400 });
  }
}
