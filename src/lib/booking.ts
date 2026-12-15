import { z } from "zod";
export const WEEKLY_BOOKING_LIMIT_MINUTES = 22 * 60;
export const bookingSchema = z.object({ judgeId: z.string().min(1), courtroomId: z.string().min(1), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => { const date=new Date(`${value}T00:00:00.000Z`); return !Number.isNaN(date.getTime()) && date.toISOString().slice(0,10)===value; }), startTime: z.string().regex(/^\d{2}:\d{2}$/), endTime: z.string().regex(/^\d{2}:\d{2}$/), note: z.string().max(1000).optional().or(z.literal("")) });
export function validateSlot(start: string, end: string) {
  const toMin = (s: string) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
  const a = toMin(start), b = toMin(end);
  if (a < 540 || b > 1080 || b <= a) return "Vaqt 09:00–18:00 oralig‘ida bo‘lishi va kamida 1 daqiqa davom etishi kerak.";
  if (a < 840 && b > 780) return "Bandlik tushlik vaqtiga (13:00–14:00) to‘g‘ri kelmasligi kerak.";
  return null;
}
export function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string) { return aStart < bEnd && aEnd > bStart; }
export function isWorkday(dateValue: string) {
  const date = new Date(`${dateValue}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0,10) === dateValue && date.getUTCDay() >= 1 && date.getUTCDay() <= 5;
}
export function getWorkWeekRange(dateValue: string) {
  const date = new Date(`${dateValue}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0,10) !== dateValue) throw new Error("Sana noto‘g‘ri.");
  const day = date.getUTCDay();
  const monday = new Date(date);
  monday.setUTCDate(date.getUTCDate() - ((day + 6) % 7));
  const friday = new Date(monday);
  friday.setUTCDate(monday.getUTCDate() + 4);
  return { start: monday.toISOString().slice(0,10), end: friday.toISOString().slice(0,10) };
}
export function durationMinutes(start: string, end: string) {
  const minutes = (value: string) => { const [hours, mins] = value.split(":").map(Number); return hours * 60 + mins; };
  return minutes(end) - minutes(start);
}
export function weeklyMinutes(bookings: Array<{startTime:string;endTime:string}>) {
  return bookings.reduce((total, booking) => total + durationMinutes(booking.startTime, booking.endTime), 0);
}
export function exceedsWeeklyLimit(bookings: Array<{startTime:string;endTime:string}>, start: string, end: string) {
  return weeklyMinutes(bookings) + durationMinutes(start, end) > WEEKLY_BOOKING_LIMIT_MINUTES;
}
export function remainingWeeklyMinutes(bookings: Array<{startTime:string;endTime:string}>) {
  return Math.max(0, WEEKLY_BOOKING_LIMIT_MINUTES - weeklyMinutes(bookings));
}
