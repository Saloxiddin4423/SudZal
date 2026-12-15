"use client";
import { useEffect,useState } from "react";
import { apiFetch } from "@/lib/api-client";
type Profile={fullName:string;username:string;role:string};
export default function Page(){const[user,setUser]=useState<Profile|null>(null);useEffect(()=>{void apiFetch("/api/auth/session").then(async r=>{if(r.ok)setUser(await r.json());else location.href="/login?next=%2Fadmin"})},[]);return <main className="shell"><a href="/dashboard">← Kalendar</a><section className="panel" style={{maxWidth:560,margin:"32px auto",padding:28}}><h1>Foydalanuvchi profili</h1>{user?<><p><b>F.I.Sh.:</b> {user.fullName}</p><p><b>Login:</b> {user.username}</p><p><b>Rol:</b> {user.role==="ADMIN"?"Administrator":"Sudya yordamchisi"}</p><a className="btn" href="/change-password">Parolni almashtirish</a></>:<p>Yuklanmoqda…</p>}</section></main>}
