import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";
import { hash } from "bcryptjs";
import { randomBytes } from "node:crypto";
const cookieName = "court_session";
function secret() { const value = process.env.SESSION_SECRET; if (!value || value.length < 32) throw new Error("SESSION_SECRET kamida 32 belgidan iborat bo‘lishi kerak"); return new TextEncoder().encode(value); }
export async function createSession(user: { id: string; role: Role }) {
  const token = await new SignJWT({ role: user.role }).setProtectedHeader({ alg: "HS256" }).setSubject(user.id).setIssuedAt().setExpirationTime("8h").sign(secret());
  const crossOrigin = Boolean(process.env.FRONTEND_ORIGIN || process.env.FRONTEND_ORIGINS);
  (await cookies()).set(cookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === "production" || crossOrigin, sameSite: crossOrigin ? "none" : "lax", path: "/", maxAge: 8 * 60 * 60 });
}
export async function clearSession() { (await cookies()).delete(cookieName); }
export async function currentUser() {
  const token = (await cookies()).get(cookieName)?.value; if (!token) return null;
  try { const { payload } = await jwtVerify(token, secret()); if (!payload.sub) return null; return await db.user.findUnique({ where: { id: payload.sub }, select: { id: true, fullName: true, username: true, role: true, isActive: true } }).then(user => user?.isActive ? user : null); } catch { return null; }
}
export async function requireUser() { const user = await currentUser(); if (!user) throw new Error("UNAUTHORIZED"); return user; }
export async function requireAdmin() { const user = await requireUser(); if (user.role !== "ADMIN") throw new Error("FORBIDDEN"); return user; }
export async function bookingActor() {
  const signedIn = await currentUser();
  if (signedIn) return signedIn;
  const username = "__public_booking__";
  const existing = await db.user.findUnique({ where: { username }, select: { id: true, fullName: true, username: true, role: true, isActive: true } });
  if (existing?.isActive) return existing;
  try {
    return await db.user.create({
      data: { username, fullName: "Ochiq foydalanuvchi", role: "ASSISTANT", passwordHash: await hash(randomBytes(32).toString("hex"), 12) },
      select: { id: true, fullName: true, username: true, role: true, isActive: true },
    });
  } catch {
    const createdByAnotherRequest = await db.user.findUnique({ where: { username }, select: { id: true, fullName: true, username: true, role: true, isActive: true } });
    if (createdByAnotherRequest?.isActive) return createdByAnotherRequest;
    throw new Error("PUBLIC_ACTOR_UNAVAILABLE");
  }
}
