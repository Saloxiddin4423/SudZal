"use client";
import { useEffect, useState } from "react";
import { ArrowLeft, Plus } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

type Row = { id:string; fullName?:string; username?:string; role?:string; name?:string; isActive:boolean };
type Log = { id:string; action:string; entityType:string; entityId:string; createdAt:string; user:{fullName:string}; oldValue:unknown; newValue:unknown };
type BookingRow = { id:string; date:string; startTime:string; endTime:string; status:string; judge:{fullName:string}; courtroom:{name:string}; user:{fullName:string} };
const tabs = [["overview","Dashboard"],["judges","Sudyalar"],["users","Foydalanuvchilar"],["rooms","Sud zallari"],["bookings","Bandliklar"],["audit","Harakatlar tarixi"]] as const;

export default function AdminPanel() {
  const [tab,setTab] = useState<string>("overview");
  const [rows,setRows] = useState<Row[]>([]);
  const [logs,setLogs] = useState<Log[]>([]);
  const [bookingRows,setBookingRows] = useState<BookingRow[]>([]);
  const [form,setForm] = useState({fullName:"",username:"",password:"",name:"",role:"ASSISTANT"});
  const [notice,setNotice] = useState("");

  async function load() {
    if (["judges","users","rooms"].includes(tab)) { const r=await apiFetch(`/api/admin/${tab}`); if(r.ok)setRows(await r.json()); }
    if (tab==="audit") { const r=await apiFetch("/api/admin/audit"); if(r.ok)setLogs(await r.json()); }
    if (tab==="bookings") { const r=await apiFetch("/api/admin/bookings"); if(r.ok)setBookingRows(await r.json()); }
  }
  useEffect(()=>{void load()},[tab]);
  async function create(e:React.FormEvent) {
    e.preventDefault(); const r=await apiFetch(`/api/admin/${tab}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(form)}); const d=await r.json();
    setNotice(r.ok?"Ma’lumot saqlandi.":d.error); if(r.ok){setForm({fullName:"",username:"",password:"",name:"",role:"ASSISTANT"});void load();}
  }
  async function update(row:Row,payload:Record<string,unknown>) {
    const r=await apiFetch(`/api/admin/${tab}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:row.id,...payload})}); const d=await r.json();
    setNotice(r.ok?"O‘zgarish saqlandi.":d.error); void load();
  }
  async function edit(row:Row) {
    if(tab==="rooms") { const name=prompt("Zal nomi:",row.name); if(name?.trim()) await update(row,{name:name.trim()}); return; }
    const fullName=prompt("F.I.Sh.:",row.fullName); if(!fullName?.trim())return;
    if(tab==="judges"){await update(row,{fullName:fullName.trim()});return;}
    const username=prompt("Login:",row.username); if(!username?.trim())return;
    const password=prompt("Parolni tiklash (o‘zgartirmaslik uchun bo‘sh qoldiring):");
    await update(row,{fullName:fullName.trim(),username:username.trim(),...(password?{password}:{})});
  }
  const th:React.CSSProperties={padding:13,textAlign:"left",borderBottom:"1px solid #e5ebf3"};
  const td:React.CSSProperties={padding:13,borderBottom:"1px solid #edf1f6"};

  return <main className="shell">
    <a href="/dashboard" style={{display:"inline-flex",gap:7,alignItems:"center",color:"#173b69",textDecoration:"none",marginBottom:16}}><ArrowLeft size={17}/>Kalendar</a>
    <h1 style={{margin:"0 0 20px"}}>Administrator paneli</h1>
    <nav style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:18}}>{tabs.map(([id,label])=><button key={id} className={`btn ${tab===id?"":"secondary"}`} onClick={()=>setTab(id)}>{label}</button>)}</nav>
    {notice&&<p>{notice}</p>}
    {tab==="overview"&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:14}}>{[["Sudyalar","/api/admin/judges"],["Foydalanuvchilar","/api/admin/users"],["Sud zallari","/api/admin/rooms"]].map(([label,url])=><div className="panel" key={url} style={{padding:22}}><div style={{color:"#64748b"}}>{label}</div><strong style={{fontSize:30}}><Count url={url}/></strong></div>)}</div>}
    {["judges","users","rooms"].includes(tab)&&<>
      <form onSubmit={create} className="panel" style={{padding:18,display:"flex",gap:10,flexWrap:"wrap",marginBottom:16,alignItems:"end"}}>
        {tab!=="rooms"&&<label style={{flex:"1 1 190px"}}>F.I.Sh.<input required className="field" value={form.fullName} onChange={e=>setForm({...form,fullName:e.target.value})}/></label>}
        {tab==="rooms"&&<label style={{flex:"1 1 190px"}}>Zal nomi<input required className="field" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>}
        {tab==="users"&&<><label>Login<input required className="field" value={form.username} onChange={e=>setForm({...form,username:e.target.value})}/></label><label>Parol (kamida 12)<input required type="password" minLength={12} className="field" value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></label><label>Rol<select className="field" value={form.role} onChange={e=>setForm({...form,role:e.target.value})}><option value="ASSISTANT">Yordamchi</option><option value="ADMIN">Administrator</option></select></label></>}
        <button className="btn" style={{display:"flex",gap:6}}><Plus size={16}/>Qo‘shish</button>
      </form>
      <div className="panel" style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",textAlign:"left"}}><thead><tr>{(tab==="rooms"?["Zal"]:["F.I.Sh."]).concat(tab==="users"?["Login","Rol"]:[]).concat(["Holat","Amal"]).map(x=><th key={x} style={th}>{x}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={row.id}><td style={td}>{row.name||row.fullName}</td>{tab==="users"&&<><td style={td}>{row.username}</td><td style={td}>{row.role==="ADMIN"?"Administrator":"Yordamchi"}</td></>}<td style={td}>{row.isActive?"Faol":"Faolsiz"}</td><td style={td}><div style={{display:"flex",gap:6}}><button className="btn secondary" onClick={()=>void edit(row)}>Tahrirlash</button><button className="btn secondary" onClick={()=>void update(row,{isActive:!row.isActive})}>{row.isActive?"Faolsizlantirish":"Faollashtirish"}</button></div></td></tr>)}</tbody></table></div>
    </>}
    {tab==="bookings"&&<div className="panel" style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",textAlign:"left"}}><thead><tr>{["Sana","Vaqt","Zal","Sudya","Yordamchi","Holat"].map(x=><th key={x} style={th}>{x}</th>)}</tr></thead><tbody>{bookingRows.map(b=><tr key={b.id}><td style={td}>{b.date.slice(0,10)}</td><td style={td}>{b.startTime}–{b.endTime}</td><td style={td}>{b.courtroom.name}</td><td style={td}>{b.judge.fullName}</td><td style={td}>{b.user.fullName}</td><td style={td}>{b.status==="ACTIVE"?"Faol":"Bekor qilingan"}</td></tr>)}</tbody></table></div>}
    {tab==="audit"&&<div className="panel" style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",textAlign:"left"}}><thead><tr>{["Vaqt","Foydalanuvchi","Harakat","Obyekt","O‘zgarish"].map(x=><th key={x} style={th}>{x}</th>)}</tr></thead><tbody>{logs.map(l=><tr key={l.id}><td style={td}>{new Date(l.createdAt).toLocaleString("uz-UZ")}</td><td style={td}>{l.user.fullName}</td><td style={td}>{l.action}</td><td style={td}>{l.entityType} · {l.entityId}</td><td style={td}><details><summary>Ko‘rish</summary><pre style={{whiteSpace:"pre-wrap",maxWidth:500}}>{JSON.stringify({old:l.oldValue,new:l.newValue},null,2)}</pre></details></td></tr>)}</tbody></table></div>}
  </main>;
}
function Count({url}:{url:string}){const[n,setN]=useState("—");useEffect(()=>{apiFetch(url).then(r=>r.json()).then(d=>setN(Array.isArray(d)?String(d.length):"0")).catch(()=>setN("0"))},[url]);return <>{n}</>;}
