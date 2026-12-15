"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import AdminPanel from "@/components/admin-panel";
export default function AdminGate(){
  const [authorized,setAuthorized]=useState(false);
  const [checking,setChecking]=useState(true);
  const router=useRouter();
  useEffect(()=>{void apiFetch("/api/auth/session").then(async response=>{
    if(!response.ok){router.replace("/login?next=%2Fadmin");return;}
    const user=await response.json();
    if(user.role!=="ADMIN"){router.replace("/dashboard");return;}
    setAuthorized(true);
  }).catch(()=>router.replace("/login?next=%2Fadmin")).finally(()=>setChecking(false));},[router]);
  if(checking)return <main className="shell">Tekshirilmoqda…</main>;
  return authorized?<AdminPanel/>:null;
}
