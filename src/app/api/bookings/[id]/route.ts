import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { bookingSchema, exceedsWeeklyLimit, getWorkWeekRange, isWorkday, remainingWeeklyMinutes, validateSlot } from "@/lib/booking";
import { toJsonValue } from "@/lib/json-value";
type Context = { params: Promise<{ id: string }> };

function formatMinutes(value: number) { return `${Math.floor(value / 60)} soat ${value % 60} daqiqa`; }

export async function PATCH(req: Request, { params }: Context) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const input = bookingSchema.parse(await req.json());
    if (!isWorkday(input.date)) return NextResponse.json({ error: "Bandlik faqat Dushanbadan Jumagacha belgilanadi." }, { status: 400 });
    const slotError = validateSlot(input.startTime, input.endTime);
    if (slotError) return NextResponse.json({ error: slotError }, { status: 400 });
    const week = getWorkWeekRange(input.date);

    const updated = await db.$transaction(async tx => {
      const old = await tx.booking.findUnique({ where: { id } });
      if (!old || old.status !== "ACTIVE") throw new Error("NOT_FOUND");
      if (user.role !== "ADMIN") throw new Error("FORBIDDEN");

      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`room:${input.courtroomId}`}), hashtext(${input.date}))`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`judge:${input.judgeId}`}), hashtext(${week.start}))`;

      const date = new Date(`${input.date}T00:00:00.000Z`);
      const conflict = await tx.booking.findFirst({
        where: { id: { not: id }, courtroomId: input.courtroomId, date, status: "ACTIVE", startTime: { lt: input.endTime }, endTime: { gt: input.startTime } },
      });
      if (conflict) throw new Error("CONFLICT");

      const [judge, room] = await Promise.all([
        tx.judge.findFirst({ where: { id: input.judgeId, isActive: true } }),
        tx.courtroom.findFirst({ where: { id: input.courtroomId, isActive: true } }),
      ]);
      if (!judge || !room) throw new Error("INVALID_REFERENCE");

      const weeklyBookings = await tx.booking.findMany({
        where: { id: { not: id }, judgeId: input.judgeId, date: { gte: new Date(`${week.start}T00:00:00.000Z`), lte: new Date(`${week.end}T00:00:00.000Z`) }, status: "ACTIVE" },
        select: { startTime: true, endTime: true },
      });
      if (exceedsWeeklyLimit(weeklyBookings, input.startTime, input.endTime)) throw new Error(`WEEKLY_LIMIT:${remainingWeeklyMinutes(weeklyBookings)}`);

      const booking = await tx.booking.update({
        where: { id }, data: { ...input, note: input.note || null, date },
        include: { judge: true, courtroom: true, user: { select: { id: true, fullName: true } } },
      });
      await tx.auditLog.create({ data: { userId: user.id, action: "UPDATE", entityType: "Booking", entityId: id, oldValue: toJsonValue(old), newValue: toJsonValue(booking) } });
      return booking;
    });
    return NextResponse.json(updated);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "CONFLICT") return NextResponse.json({ error: "Tanlangan zal bu vaqtda band." }, { status: 409 });
    if (message.startsWith("WEEKLY_LIMIT:")) {
      const remaining = Number(message.split(":")[1]);
      return NextResponse.json({ error: `Sudya haftasiga ko‘pi bilan 22 soat band qilinadi. Bu ish haftasida yana ${formatMinutes(remaining)} mavjud.` }, { status: 409 });
    }
    if (message === "FORBIDDEN") return NextResponse.json({ error: "Faqat o‘zingiz yaratgan bandlikni o‘zgartira olasiz." }, { status: 403 });
    if (message === "NOT_FOUND") return NextResponse.json({ error: "Bandlik topilmadi." }, { status: 404 });
    if (message === "INVALID_REFERENCE") return NextResponse.json({ error: "Sudya yoki zal faol emas." }, { status: 400 });
    if (message === "UNAUTHORIZED") return NextResponse.json({ error: "Avval tizimga kiring." }, { status: 401 });
    return NextResponse.json({ error: "Bandlikni yangilab bo‘lmadi." }, { status: 400 });
  }
}

export async function DELETE(req: Request, { params }: Context) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const reason = body?.reason;
    if (typeof reason !== "string" || !reason.trim() || reason.length > 500) return NextResponse.json({ error: "Bekor qilish sababini kiriting (500 belgigacha)." }, { status: 400 });

    await db.$transaction(async tx => {
      const old = await tx.booking.findUnique({ where: { id } });
      if (!old || old.status !== "ACTIVE") throw new Error("NOT_FOUND");
      if (user.role !== "ADMIN") throw new Error("FORBIDDEN");
      const dateString = old.date.toISOString().slice(0, 10);
      const week = getWorkWeekRange(dateString);
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`room:${old.courtroomId}`}), hashtext(${dateString}))`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`judge:${old.judgeId}`}), hashtext(${week.start}))`;
      const cancelled = await tx.booking.update({ where: { id }, data: { status: "CANCELLED", cancelledAt: new Date() } });
      await tx.auditLog.create({ data: { userId: user.id, action: "CANCEL", entityType: "Booking", entityId: id, oldValue: toJsonValue(old), newValue: toJsonValue({ ...cancelled, cancellationReason: reason.trim() }) } });
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "FORBIDDEN") return NextResponse.json({ error: "Faqat o‘zingiz yaratgan bandlikni bekor qila olasiz." }, { status: 403 });
    if (message === "NOT_FOUND") return NextResponse.json({ error: "Faol bandlik topilmadi." }, { status: 404 });
    if (message === "UNAUTHORIZED") return NextResponse.json({ error: "Avval tizimga kiring." }, { status: 401 });
    return NextResponse.json({ error: "Bandlikni bekor qilib bo‘lmadi." }, { status: 400 });
  }
}
