"use client";
import Link from "next/link";
import {useState} from "react";
import Modal from "@/components/shared/Modal";
import ApplicantDetails from "@/portals/admin/components/ApplicantDetails";
import {useApplications} from "@/context/ApplicationsContext";
import type {Application} from "@/types";
import {PHOTO_SIDES} from "@/utils/applicationPhotos";
import {cn} from "@/utils/cn";

/* Palette — gold #E6B325 / #B8860B · dark #111111 / #292929 · neutral #D6D6D6 / #FAF9F6 */
const TABS=["All","Pending","Accepted","Rejected"];
type Msg={kind:"ok"|"warn"|"reject";text:string;staff?:boolean};

const BANNER:Record<Msg["kind"],string>={
ok:"border-[#111111] bg-[#111111] text-[#FAF9F6]",
warn:"border-[#E6B325] bg-[#E6B325]/20 text-[#111111]",
reject:"border-[#D6D6D6] bg-white text-[#292929]"};
const BANNER_ICON:Record<Msg["kind"],string>={ok:"text-[#E6B325]",warn:"text-[#B8860B]",reject:"text-[#292929]"};

const BTN="inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B325] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40";
const BTN_HIRE=`${BTN} bg-[#E6B325] text-[#111111] shadow-sm hover:bg-[#B8860B] disabled:hover:bg-[#E6B325]`;
const BTN_REJECT=`${BTN} border border-[#292929] bg-transparent text-[#292929] hover:bg-[#111111] hover:text-[#FAF9F6] disabled:hover:bg-transparent disabled:hover:text-[#292929]`;
const BTN_VIEW=`${BTN} border border-[#D6D6D6] bg-white text-[#292929] hover:border-[#B8860B] hover:text-[#111111]`;
const FIELD="w-full rounded-xl border border-[#D6D6D6] bg-white px-3.5 py-2.5 text-sm text-[#111111] outline-none transition placeholder:text-[#292929]/45 focus:border-[#B8860B] focus:ring-4 focus:ring-[#E6B325]/25";

type IconProps={className?:string};
const svg={"aria-hidden":true,fill:"none",stroke:"currentColor",strokeWidth:2.2,strokeLinecap:"round" as const,strokeLinejoin:"round" as const};
const IcCheck=({className="h-4 w-4"}:IconProps)=>(<svg {...svg} viewBox="0 0 20 20" className={className}><path d="m4.5 10.5 3.5 3.5 7.5-8"/></svg>);
const IcX=({className="h-4 w-4"}:IconProps)=>(<svg {...svg} viewBox="0 0 20 20" className={className}><path d="m5.5 5.5 9 9m0-9-9 9"/></svg>);
const IcClock=({className="h-4 w-4"}:IconProps)=>(<svg {...svg} viewBox="0 0 20 20" className={className}><circle cx="10" cy="10" r="7"/><path d="M10 6v4l2.5 1.5"/></svg>);
const IcEye=({className="h-4 w-4"}:IconProps)=>(<svg {...svg} viewBox="0 0 20 20" className={className}><path d="M1.5 10S4.5 4.5 10 4.5 18.5 10 18.5 10 15.5 15.5 10 15.5 1.5 10 1.5 10Z"/><circle cx="10" cy="10" r="2.5"/></svg>);
const IcStack=({className="h-4 w-4"}:IconProps)=>(<svg {...svg} viewBox="0 0 20 20" className={className}><path d="m10 3 7.5 4L10 11 2.5 7 10 3Z"/><path d="m2.5 10.5 7.5 4 7.5-4"/><path d="m2.5 14 7.5 4 7.5-4"/></svg>);
const IcSearch=({className="h-4 w-4"}:IconProps)=>(<svg {...svg} viewBox="0 0 20 20" className={className}><circle cx="9" cy="9" r="5.5"/><path d="m13.5 13.5 3.5 3.5"/></svg>);
const IcInfo=({className="h-4 w-4"}:IconProps)=>(<svg {...svg} viewBox="0 0 20 20" className={className}><circle cx="10" cy="10" r="7.5"/><path d="M10 9v5M10 6.2v.1"/></svg>);

const STAT_ICON: Record<string, (p: IconProps) => React.JSX.Element> = {
  All: IcStack,
  Pending: IcClock,
  Accepted: IcCheck,
  Rejected: IcX,
};

/* Status pill — Pending = gold, Accepted = dark + gold, Rejected = neutral. Icon + text, never colour alone. */
function Pill({status}:{status:string}){
const t=status==="Pending"?{c:"border-[#E6B325] bg-[#E6B325]/20 text-[#111111]",i:<IcClock className="h-3.5 w-3.5 text-[#B8860B]"/>}
:status==="Accepted"?{c:"border-[#111111] bg-[#111111] text-[#E6B325]",i:<IcCheck className="h-3.5 w-3.5"/>}
:{c:"border-[#D6D6D6] bg-[#D6D6D6]/40 text-[#292929]",i:<IcX className="h-3.5 w-3.5"/>};
return(<span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold",t.c)}>{t.i}{status}</span>);}

const initials=(n:string)=>n.split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join("").toUpperCase();
function Avatar({name,src,className}:{name:string;src?:string;className?:string}){
/* eslint-disable-next-line @next/next/no-img-element */
if(src)return(<img src={src} alt="" className={cn("shrink-0 rounded-full object-cover ring-2 ring-[#E6B325]/60",className||"h-10 w-10")}/>);
return(<span aria-hidden="true" className={cn("grid shrink-0 place-items-center rounded-full bg-[#111111] font-display tracking-wide text-[#E6B325] ring-2 ring-[#E6B325]/40",className||"h-10 w-10 text-sm")}>{initials(name)}</span>);}

const photoCount=(a:Application)=>PHOTO_SIDES.filter(p=>a.photos?.[p.side]).length;
const IcCam=({className="h-3 w-3"}:IconProps)=>(<svg {...svg} strokeWidth={2} viewBox="0 0 20 20" className={className}><path d="M3 7a1 1 0 0 1 1-1h2l1-1.5h6L14 6h2a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7Z"/><circle cx="10" cy="11" r="2.5"/></svg>);
function PhotoChip({a}:{a:Application}){const n=photoCount(a);return(<span title={`${n} of 4 photos`} className={cn("inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold",n===4?"bg-[#111111] text-[#E6B325]":n?"bg-[#E6B325]/25 text-[#111111]":"bg-[#D6D6D6]/50 text-[#292929]/70")}><IcCam/>{n}/4</span>);}


export default function Hire(){
const {applications,accept,reject,loading,error,refresh}=useApplications();const [busy,setBusy]=useState<string|null>(null);
const [tab,setTab]=useState(0);const [q,setQ]=useState("");const [g,setG]=useState("");const [view,setView]=useState<Application|null>(null);const [confirm,setConfirm]=useState<Application|null>(null);const [msg,setMsg]=useState<Msg|null>(null);
const current=view?applications.find(a=>a.id===view.id)??view:null;
const count=(s:string)=>s==="All"?applications.length:applications.filter(a=>a.status===s).length;
const ql=q.trim().toLowerCase();
const list=applications.filter(a=>(tab===0||a.status===TABS[tab])&&(!g||a.gender===g)&&(!ql||[a.fullName,a.mobile,a.email,a.category,a.id].some(v=>v.toLowerCase().includes(ql))));
/* Hire / Reject are saved in PostgreSQL; buttons stay disabled while a request is running (no double submits). */
const doAccept=async(a:Application)=>{if(busy)return;setBusy(a.id);try{const r=await accept(a.id);setMsg({kind:r.ok?"ok":"warn",text:r.message,staff:r.ok});setView(null)}finally{setBusy(null)}};
const doReject=async(a:Application)=>{if(busy)return;setBusy(a.id);try{const r=await reject(a.id);setMsg({kind:r.ok?"reject":"warn",text:r.message});setConfirm(null);setView(null)}finally{setBusy(null)}};
const actions=(a:Application,compact?:boolean)=>{const p=a.status==="Pending";return(<div className={cn("flex gap-2",compact?"flex-nowrap gap-1.5 [&>button]:px-2.5":"flex-wrap")}>
<button className={BTN_VIEW} onClick={()=>setView(a)} aria-label={`View ${a.fullName}`}><IcEye/>View</button>
<button className={BTN_HIRE} disabled={!p||!!busy} onClick={()=>doAccept(a)} aria-label={`Hire ${a.fullName}`}><IcCheck/>{busy===a.id?"Saving…":"Hire"}</button>
<button className={BTN_REJECT} disabled={!p||!!busy} onClick={()=>setConfirm(a)} aria-label={`Reject ${a.fullName}`}><IcX/>Reject</button></div>)};

return(<div className="rounded-2xl border border-[#D6D6D6] bg-[#FAF9F6] p-3 sm:p-5 lg:p-6">

{/* Page header */}
<div className="relative overflow-hidden rounded-2xl bg-[#111111] px-5 py-6 sm:px-7 sm:py-7">
<div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full border border-[#E6B325]/25"/>
<div aria-hidden="true" className="pointer-events-none absolute -right-2 -top-8 h-32 w-32 rounded-full border border-[#E6B325]/35"/>
<div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
<div><h1 className="text-2xl text-[#FAF9F6] sm:text-3xl">Hire · Bouncer Applications</h1><p className="mt-1.5 max-w-xl text-sm text-[#D6D6D6]">Review applicants, hire the right people and they join your Staff list automatically.</p></div>
<span className="inline-flex shrink-0 items-center gap-2 self-start rounded-full bg-[#E6B325] px-4 py-2 text-sm font-bold text-[#111111] sm:self-auto"><IcClock className="h-4 w-4"/>{count("Pending")} awaiting review</span>
</div>
<div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-[#B8860B] via-[#E6B325] to-[#B8860B]"/>
</div>

{/* Stats */}
<div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{TABS.map(t=>{const Ic=STAT_ICON[t];const hot=t==="Pending";return(
<div key={t} className={cn("flex items-center justify-between gap-3 rounded-2xl border p-4 sm:p-5",hot?"border-[#B8860B] bg-[#E6B325]":"border-[#D6D6D6] bg-white")}>
<div><p className={cn("text-sm font-medium",hot?"text-[#111111]":"text-[#292929]/75")}>{t==="All"?"Total applications":t}</p><p className="mt-1 font-display text-4xl leading-none text-[#111111]">{count(t)}</p></div>
<span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-xl",t==="Rejected"?"bg-[#D6D6D6]/60 text-[#292929]":"bg-[#111111] text-[#E6B325]")}><Ic className="h-5 w-5"/></span></div>)})}</div>

{/* Status banner */}
{msg&&<div role="status" className={cn("mt-4 flex items-start justify-between gap-3 rounded-xl border p-3.5 text-sm",BANNER[msg.kind])}>
<div className="flex items-start gap-3"><span className={cn("mt-0.5 shrink-0",BANNER_ICON[msg.kind])}>{msg.kind==="ok"?<IcCheck/>:msg.kind==="reject"?<IcX/>:<IcInfo/>}</span><p>{msg.text}{msg.staff&&<Link href="/admin/staff" className="ml-2 font-bold text-[#E6B325] underline underline-offset-2 hover:text-[#FAF9F6]">View in Staff →</Link>}</p></div>
<button onClick={()=>setMsg(null)} aria-label="Dismiss" className="shrink-0 rounded p-0.5 opacity-70 transition hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B325]"><IcX className="h-4 w-4"/></button></div>}

{/* Server / connection problem */}
{error&&<div role="alert" className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-[#E6B325] bg-[#E6B325]/20 p-3.5 text-sm text-[#111111]"><div className="flex items-start gap-3"><IcInfo className="mt-0.5 h-4 w-4 shrink-0 text-[#B8860B]"/><p>{error}</p></div><button onClick={()=>refresh()} className="shrink-0 font-bold underline underline-offset-2 hover:text-[#B8860B]">Retry</button></div>}

{/* Toolbar: status tabs, search, filter */}
<div className="mt-4 flex flex-col gap-3 rounded-2xl border border-[#D6D6D6] bg-white p-3 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
<div role="tablist" aria-label="Application status" className="flex max-w-full gap-1 self-start overflow-x-auto rounded-full border border-[#D6D6D6] bg-[#FAF9F6] p-1">
{TABS.map((t,i)=>(<button key={t} role="tab" aria-selected={i===tab} onClick={()=>setTab(i)} className={cn("inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B325]",i===tab?"bg-[#111111] text-[#E6B325] shadow":"text-[#292929] hover:text-[#B8860B]")}>{t}<span className={cn("rounded-full px-1.5 text-xs",i===tab?"bg-[#E6B325] text-[#111111]":"bg-[#D6D6D6]/60 text-[#292929]")}>{count(t)}</span></button>))}</div>
<div className="flex flex-col gap-2 sm:flex-row lg:flex-1 lg:justify-end">
<div className="relative sm:flex-1 lg:max-w-md"><IcSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#292929]/60"/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search name, mobile, email, category or ID" className={cn(FIELD,"pl-10")} aria-label="Search applications"/></div>
<select value={g} onChange={e=>setG(e.target.value)} className={cn(FIELD,"sm:!w-auto")} aria-label="Filter by gender"><option value="">All genders</option><option>Male</option><option>Female</option></select></div>
</div>

<p className="mb-2 mt-4 px-1 text-sm text-[#292929]/70" aria-live="polite">Showing <b className="text-[#111111]">{list.length}</b> of {applications.length} applications</p>

{/* Desktop table */}
<div className="hidden overflow-hidden rounded-2xl border border-[#D6D6D6] bg-white xl:block"><div className="overflow-x-auto"><table className="w-full">
<thead><tr className="bg-[#FAF9F6]">{["Applicant","Contact","Role","Applied on","Status","Actions"].map(h=><th key={h} scope="col" className="border-b border-[#D6D6D6] px-4 py-3 text-left text-xs font-bold tracking-wide text-[#292929]/80">{h}</th>)}</tr></thead>
<tbody>{list.map(a=>(<tr key={a.id} className="transition hover:bg-[#FAF9F6]">
<td className="border-b border-[#D6D6D6]/70 px-4 py-3.5"><div className="flex items-center gap-3"><Avatar name={a.fullName} src={a.photos?.front}/><div><p className="whitespace-nowrap font-bold text-[#111111]">{a.fullName}</p><p className="flex items-center gap-1.5 text-xs text-[#292929]/70">{a.id} · {a.gender}<PhotoChip a={a}/></p></div></div></td>
<td className="border-b border-[#D6D6D6]/70 px-4 py-3.5 text-sm"><p className="font-medium text-[#111111]">{a.mobile}</p><p className="text-xs text-[#292929]/70">{a.email}</p></td>
<td className="border-b border-[#D6D6D6]/70 px-4 py-3.5 text-sm"><p className="font-medium text-[#111111]">{a.category}</p><p className="text-xs text-[#292929]/70">{a.experience}</p></td>
<td className="whitespace-nowrap border-b border-[#D6D6D6]/70 px-4 py-3.5 text-sm text-[#292929]">{a.date}</td>
<td className="border-b border-[#D6D6D6]/70 px-4 py-3.5"><Pill status={a.status}/></td>
<td className="whitespace-nowrap border-b border-[#D6D6D6]/70 px-4 py-3.5">{actions(a,true)}</td></tr>))}</tbody></table></div></div>

{/* Tablet / mobile cards */}
<div className="grid gap-3 sm:grid-cols-2 xl:hidden">{list.map(a=>(<div key={a.id} className={cn("flex flex-col rounded-2xl border border-[#D6D6D6] border-l-4 bg-white p-4",a.status==="Pending"?"border-l-[#E6B325]":a.status==="Accepted"?"border-l-[#111111]":"border-l-[#D6D6D6]")}>
<div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><Avatar name={a.fullName} src={a.photos?.front}/><div className="min-w-0"><h3 className="truncate text-lg text-[#111111]">{a.fullName}</h3><p className="flex flex-wrap items-center gap-1.5 text-xs text-[#292929]/70">{a.id} · {a.date}<PhotoChip a={a}/></p></div></div><Pill status={a.status}/></div>
<dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-[#D6D6D6]/70 pt-3 text-sm">
<div className="col-span-2"><dt className="text-xs text-[#292929]/70">Category</dt><dd className="font-semibold text-[#111111]">{a.category} · {a.gender}</dd></div>
<div><dt className="text-xs text-[#292929]/70">Experience</dt><dd className="text-[#111111]">{a.experience}</dd></div>
<div><dt className="text-xs text-[#292929]/70">Mobile</dt><dd className="text-[#111111]">{a.mobile}</dd></div>
<div className="col-span-2 min-w-0"><dt className="text-xs text-[#292929]/70">Email</dt><dd className="truncate text-[#111111]">{a.email}</dd></div></dl>
<div className="mt-4 border-t border-[#D6D6D6]/70 pt-3">{actions(a)}</div></div>))}</div>

{loading&&!applications.length&&<div className="rounded-2xl border border-[#D6D6D6] bg-white px-6 py-12 text-center" aria-live="polite"><span aria-hidden="true" className="mx-auto block h-8 w-8 animate-spin rounded-full border-4 border-[#D6D6D6] border-t-[#E6B325]"/><p className="mt-3 font-semibold text-[#111111]">Loading applications…</p></div>}

{!list.length&&!(loading&&!applications.length)&&<div className="rounded-2xl border border-dashed border-[#D6D6D6] bg-white px-6 py-12 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#111111] text-[#E6B325]"><IcSearch className="h-5 w-5"/></span><p className="mt-3 font-semibold text-[#111111]">No applications match your filters.</p><p className="mt-1 text-sm text-[#292929]/70">Try a different status tab, clear the search or reset the gender filter.</p></div>}

<p className="mt-4 flex items-start gap-2 px-1 text-xs leading-relaxed text-[#292929]/75"><IcInfo className="mt-0.5 h-4 w-4 shrink-0 text-[#B8860B]"/>Accepting an application hires the applicant and adds them to Staff automatically. Rejected applicants are never added to Staff.</p>

{/* Application details — full info + four-side photo gallery */}
<ApplicantDetails app={current} onClose={()=>setView(null)} onHire={doAccept} onReject={a=>setConfirm(a)} paused={!!confirm} busy={!!busy} badge={current&&<Pill status={current.status}/>}/>

{/* Reject confirmation */}
<Modal open={!!confirm} onClose={()=>setConfirm(null)} title="Reject application?">{confirm&&(<>
<p className="text-[#292929]">Reject <b className="text-[#111111]">{confirm.fullName}</b>&apos;s application for <b className="text-[#111111]">{confirm.category}</b>? The applicant will be marked as Rejected and will not be added to Staff.</p>
<div className="mt-5 flex flex-col gap-2 sm:flex-row"><button className={cn(BTN,"bg-[#111111] py-2.5 text-[#FAF9F6] hover:bg-[#292929]")} disabled={!!busy} onClick={()=>doReject(confirm)}>{busy===confirm.id?"Rejecting…":"Yes, reject"}</button><button className={cn(BTN_VIEW,"py-2.5")} onClick={()=>setConfirm(null)}>Cancel</button></div></>)}</Modal>
</div>);}