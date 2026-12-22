"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import type {Application,PhotoSide} from "@/types";
import {PHOTO_SIDES} from "@/utils/applicationPhotos";
import {cn} from "@/utils/cn";

/* Palette — gold #E6B325 / #B8860B · dark #111111 / #292929 · neutral #D6D6D6 / #FAF9F6
   Wide details panel for one application: all submitted fields + the four uploaded photos with a full-size viewer. */
type Props={app:Application|null;onClose:()=>void;onHire:(a:Application)=>void;onReject:(a:Application)=>void;
/** Status pill rendered by the Hire page, so both views stay identical. */badge?:React.ReactNode;
/** True while another dialog (e.g. reject confirmation) is on top — keyboard shortcuts pause. */paused?:boolean;
/** True while a Hire / Reject request is being saved — action buttons are disabled. */busy?:boolean};

const svg={"aria-hidden":true,fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round" as const,strokeLinejoin:"round" as const};
type IP={className?:string};
const IcX=({className="h-5 w-5"}:IP)=>(<svg {...svg} viewBox="0 0 20 20" className={className}><path d="m5.5 5.5 9 9m0-9-9 9"/></svg>);
const IcCheck=({className="h-4 w-4"}:IP)=>(<svg {...svg} strokeWidth={2.4} viewBox="0 0 20 20" className={className}><path d="m4.5 10.5 3.5 3.5 7.5-8"/></svg>);
const IcZoom=({className="h-4 w-4"}:IP)=>(<svg {...svg} viewBox="0 0 20 20" className={className}><circle cx="9" cy="9" r="5.5"/><path d="m13.5 13.5 3.5 3.5M9 6.5v5M6.5 9h5"/></svg>);
const IcLeft=({className="h-5 w-5"}:IP)=>(<svg {...svg} viewBox="0 0 20 20" className={className}><path d="m12 4-6 6 6 6"/></svg>);
const IcRight=({className="h-5 w-5"}:IP)=>(<svg {...svg} viewBox="0 0 20 20" className={className}><path d="m8 4 6 6-6 6"/></svg>);
const IcNoPhoto=({className="h-6 w-6"}:IP)=>(<svg {...svg} strokeWidth={1.6} viewBox="0 0 24 24" className={className}><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.1-1.6A1.5 1.5 0 0 1 10 4.8h4a1.5 1.5 0 0 1 1.2.6L16.3 7h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-9Z"/><path d="M3 3l18 18"/></svg>);
const IcPhone=({className="h-4 w-4"}:IP)=>(<svg {...svg} viewBox="0 0 20 20" className={className}><path d="M4 3.5h3l1.5 4-2 1.2a9 9 0 0 0 4.8 4.8l1.2-2 4 1.5v3a1.5 1.5 0 0 1-1.6 1.5A14 14 0 0 1 2.5 5.1 1.5 1.5 0 0 1 4 3.5Z"/></svg>);
const IcMail=({className="h-4 w-4"}:IP)=>(<svg {...svg} viewBox="0 0 20 20" className={className}><rect x="2.5" y="4.5" width="15" height="11" rx="1.5"/><path d="m3 5.5 7 5.5 7-5.5"/></svg>);
const IcExternal=({className="h-4 w-4"}:IP)=>(<svg {...svg} viewBox="0 0 20 20" className={className}><path d="M11 3.5h5.5V9M16.5 3.5 9 11M14 11.5v4a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4"/></svg>);

const initials=(n:string)=>n.split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join("").toUpperCase();

function Card({title,aside,children,className}:{title:string;aside?:React.ReactNode;children:React.ReactNode;className?:string}){
return(<section className={cn("rounded-2xl border border-[#D6D6D6] bg-white p-4 sm:p-5",className)}>
<div className="mb-3 flex items-center justify-between gap-3"><h3 className="flex items-center gap-2 text-sm text-[#111111]"><span aria-hidden="true" className="h-4 w-1 rounded-full bg-[#E6B325]"/>{title}</h3>{aside}</div>
{children}</section>);}

const Row=({k,v}:{k:string;v:React.ReactNode})=>(<div className="flex items-start justify-between gap-4 border-b border-[#D6D6D6]/60 py-2.5 last:border-0 last:pb-0 first:pt-0"><dt className="shrink-0 text-sm text-[#292929]/70">{k}</dt><dd className="min-w-0 break-words text-right text-sm font-semibold text-[#111111]">{v||"—"}</dd></div>);

export default function ApplicantDetails({app,onClose,onHire,onReject,badge,paused,busy}:Props){
const [zoom,setZoom]=useState<PhotoSide|null>(null);
const photos=app?.photos||{};
const available=PHOTO_SIDES.filter(p=>photos[p.side]);
const zi=zoom?available.findIndex(p=>p.side===zoom):-1;
const step=(d:number)=>{if(zi<0||!available.length)return;setZoom(available[(zi+d+available.length)%available.length].side)};

useEffect(()=>{setZoom(null)},[app?.id]);
useEffect(()=>{if(!app)return;const prev=document.body.style.overflow;document.body.style.overflow="hidden";return()=>{document.body.style.overflow=prev}},[app]);
useEffect(()=>{if(!app||paused)return;
const h=(e:KeyboardEvent)=>{if(e.key==="Escape"){if(zoom)setZoom(null);else onClose()}
else if(zoom&&e.key==="ArrowRight")step(1);else if(zoom&&e.key==="ArrowLeft")step(-1)};
document.addEventListener("keydown",h);return()=>document.removeEventListener("keydown",h)});

if(!app)return null;
const front=photos.front;const pending=app.status==="Pending";const zoomed=zi>=0?available[zi]:null;

return(<div className="fixed inset-0 z-40 flex items-end justify-center bg-[#111111]/75 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="applicant-title" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}>
<div className="flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl bg-[#FAF9F6] shadow-2xl sm:max-h-[92vh] sm:rounded-3xl">

{/* Header */}
<div className="relative shrink-0 bg-[#111111] px-4 py-4 sm:px-6 sm:py-5">
<div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full border border-[#E6B325]/25"/>
<div className="relative flex items-start gap-3 sm:items-center sm:gap-4">
{front?/* eslint-disable-next-line @next/next/no-img-element */<img src={front} alt="" className="h-14 w-14 shrink-0 rounded-2xl object-cover ring-2 ring-[#E6B325] sm:h-16 sm:w-16"/>
:<span aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#292929] font-display text-lg text-[#E6B325] ring-2 ring-[#E6B325]/50 sm:h-16 sm:w-16">{initials(app.fullName)}</span>}
<div className="min-w-0 flex-1">
<p className="text-xs font-semibold tracking-wide text-[#E6B325]">{app.id} · Applied {app.date}</p>
<h2 id="applicant-title" className="mt-0.5 truncate text-xl text-[#FAF9F6] sm:text-2xl">{app.fullName}</h2>
<div className="mt-1.5 flex flex-wrap items-center gap-2"><span className="text-sm text-[#D6D6D6]">{app.category}</span>{badge}</div>
</div>
<button onClick={onClose} aria-label="Close details" className="shrink-0 rounded-full p-2 text-[#D6D6D6] transition hover:bg-[#292929] hover:text-[#FAF9F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B325]"><IcX/></button>
</div>
<div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-[#B8860B] via-[#E6B325] to-[#B8860B]"/>
</div>

{/* Body */}
<div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
<div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">

<Card title="Four-side photographs" aside={<span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold",available.length===4?"bg-[#111111] text-[#E6B325]":"bg-[#D6D6D6]/60 text-[#292929]")}>{available.length} of 4</span>}>
<div className="grid grid-cols-2 gap-2.5 sm:gap-3">
{PHOTO_SIDES.map(p=>{const u=photos[p.side];return u?(
<button key={p.side} type="button" onClick={()=>setZoom(p.side)} aria-label={`Open ${p.label} full size`} className="group relative overflow-hidden rounded-xl bg-[#111111] text-left ring-1 ring-[#D6D6D6] transition hover:ring-2 hover:ring-[#E6B325] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B325] focus-visible:ring-offset-2">
{/* eslint-disable-next-line @next/next/no-img-element */}
<img src={u} alt={`${app.fullName} — ${p.label}`} className="aspect-[3/4] w-full object-contain transition duration-300 group-hover:scale-[1.03]"/>
<span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-[#111111] via-[#111111]/70 to-transparent px-2.5 pb-2 pt-6">
<span className="text-xs font-bold text-[#FAF9F6] sm:text-sm">{p.label}</span>
<span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#E6B325] text-[#111111] opacity-90 transition group-hover:opacity-100"><IcZoom className="h-3.5 w-3.5"/></span></span>
</button>):(
<div key={p.side} className="flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#D6D6D6] bg-[#FAF9F6] p-3 text-center">
<span className="grid h-11 w-11 place-items-center rounded-full bg-[#D6D6D6]/50 text-[#292929]/60"><IcNoPhoto/></span>
<span className="text-xs font-bold text-[#292929] sm:text-sm">{p.label}</span>
<span className="text-[11px] text-[#292929]/60">Photo not available</span></div>)})}
</div>
<p className="mt-3 text-xs text-[#292929]/65">{available.length?"Click a photo to view it full size. Photos are shown uncropped, exactly as uploaded.":"This application was submitted without photographs."}</p>
</Card>

<div className="grid content-start gap-4">
<Card title="Contact">
<div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
<a href={`tel:${app.mobile}`} className="flex min-w-0 items-center gap-3 rounded-xl border border-[#D6D6D6] bg-[#FAF9F6] p-3 transition hover:border-[#B8860B]"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#111111] text-[#E6B325]"><IcPhone/></span><span className="min-w-0"><span className="block text-xs text-[#292929]/70">Mobile</span><span className="block truncate text-sm font-semibold text-[#111111]">{app.mobile}</span></span></a>
<a href={`mailto:${app.email}`} className="flex min-w-0 items-center gap-3 rounded-xl border border-[#D6D6D6] bg-[#FAF9F6] p-3 transition hover:border-[#B8860B]"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#111111] text-[#E6B325]"><IcMail/></span><span className="min-w-0"><span className="block text-xs text-[#292929]/70">Email</span><span className="block truncate text-sm font-semibold text-[#111111]">{app.email}</span></span></a>
</div></Card>

<Card title="Profile">
<div className="mb-3 grid grid-cols-3 gap-2">{[["Age",app.age?`${app.age}`:"—","yrs"],["Height",app.height?`${app.height}`:"—","cm"],["Weight",app.weight?`${app.weight}`:"—","kg"]].map(([k,v,u])=>(
<div key={k} className="rounded-xl bg-[#111111] px-2 py-3 text-center"><span className="block font-display text-2xl leading-none text-[#E6B325]">{v}</span><span className="mt-1 block text-[11px] text-[#D6D6D6]">{k}{v!=="—"&&` · ${u}`}</span></div>))}</div>
<dl><Row k="Full name" v={app.fullName}/><Row k="Gender" v={app.gender}/><Row k="Category" v={app.category}/><Row k="Experience" v={app.experience}/><Row k="Applied on" v={app.date}/></dl>
</Card>

<Card title="Address and notes">
<dl><div className="border-b border-[#D6D6D6]/60 pb-3"><dt className="text-xs text-[#292929]/70">Address</dt><dd className="mt-0.5 break-words text-sm font-medium text-[#111111]">{app.address||"—"}</dd></div>
<div className="pt-3"><dt className="text-xs text-[#292929]/70">Additional details</dt><dd className="mt-0.5 whitespace-pre-line break-words text-sm font-medium text-[#111111]">{app.details||"—"}</dd></div></dl>
</Card>
</div>
</div></div>

{/* Footer actions */}
<div className="shrink-0 border-t border-[#D6D6D6] bg-white px-3 py-3 sm:px-5">
{pending?<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
<p className="mr-auto hidden text-sm text-[#292929]/70 md:block">Hiring adds {app.fullName.split(" ")[0]} to Staff automatically.</p>
<button onClick={()=>onReject(app)} disabled={busy} className="disabled:cursor-not-allowed disabled:opacity-50 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#292929] px-5 py-2.5 text-sm font-bold text-[#292929] transition hover:bg-[#111111] hover:text-[#FAF9F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B325] focus-visible:ring-offset-2"><IcX className="h-4 w-4"/>Reject</button>
<button onClick={()=>onHire(app)} disabled={busy} className="disabled:cursor-wait disabled:opacity-60 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#E6B325] px-6 py-2.5 text-sm font-bold text-[#111111] shadow-sm transition hover:bg-[#B8860B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] focus-visible:ring-offset-2"><IcCheck/>{busy?"Saving…":"Hire / Accept"}</button></div>
:app.status==="Accepted"?<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-[#292929]/75">This applicant has been hired and is on the Staff list.</p><Link href="/admin/staff" className="inline-flex items-center justify-center rounded-xl bg-[#E6B325] px-6 py-2.5 text-sm font-bold text-[#111111] transition hover:bg-[#B8860B]">View in Staff →</Link></div>
:<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-[#292929]/75">This application was rejected. The applicant was not added to Staff.</p><button onClick={onClose} className="inline-flex items-center justify-center rounded-xl border border-[#D6D6D6] px-6 py-2.5 text-sm font-bold text-[#292929] transition hover:border-[#B8860B]">Close</button></div>}
</div>
</div>

{/* Full-size photo viewer */}
{zoomed&&<div className="fixed inset-0 z-[60] flex flex-col bg-[#111111]/95" role="dialog" aria-modal="true" aria-label={`${zoomed.label} — full size`} onMouseDown={e=>{if(e.target===e.currentTarget)setZoom(null)}}>
<div className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-6">
<div className="min-w-0"><p className="truncate font-display text-lg uppercase tracking-wide text-[#E6B325]">{zoomed.label}</p><p className="truncate text-xs text-[#D6D6D6]">{app.fullName} · {zi+1} of {available.length}</p></div>
<div className="flex shrink-0 items-center gap-1.5">
<a href={photos[zoomed.side]} target="_blank" rel="noopener noreferrer" className="hidden items-center gap-1.5 rounded-full border border-[#292929] px-3 py-1.5 text-xs font-bold text-[#D6D6D6] transition hover:border-[#E6B325] hover:text-[#E6B325] sm:inline-flex"><IcExternal className="h-3.5 w-3.5"/>Open original</a>
<button onClick={()=>setZoom(null)} aria-label="Close photo" className="rounded-full p-2 text-[#D6D6D6] transition hover:bg-[#292929] hover:text-[#FAF9F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B325]"><IcX className="h-6 w-6"/></button></div>
</div>
<div className="relative flex min-h-0 flex-1 items-center justify-center px-2 sm:px-16" onMouseDown={e=>{if(e.target===e.currentTarget)setZoom(null)}}>
{/* eslint-disable-next-line @next/next/no-img-element */}
<img src={photos[zoomed.side]} alt={`${app.fullName} — ${zoomed.label}`} className="max-h-full max-w-full rounded-lg object-contain shadow-2xl"/>
{available.length>1&&<>
<button onClick={()=>step(-1)} aria-label="Previous photo" className="absolute left-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-[#292929]/90 text-[#FAF9F6] transition hover:bg-[#E6B325] hover:text-[#111111] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B325] sm:left-4"><IcLeft/></button>
<button onClick={()=>step(1)} aria-label="Next photo" className="absolute right-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-[#292929]/90 text-[#FAF9F6] transition hover:bg-[#E6B325] hover:text-[#111111] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B325] sm:right-4"><IcRight/></button></>}
</div>
<div className="flex shrink-0 justify-center gap-2 overflow-x-auto px-4 py-3">{available.map(p=>(
<button key={p.side} onClick={()=>setZoom(p.side)} aria-label={p.label} aria-current={p.side===zoomed.side} className={cn("shrink-0 overflow-hidden rounded-lg ring-2 transition focus-visible:outline-none",p.side===zoomed.side?"ring-[#E6B325]":"opacity-60 ring-transparent hover:opacity-100")}>
{/* eslint-disable-next-line @next/next/no-img-element */}
<img src={photos[p.side]} alt="" className="h-14 w-11 bg-[#292929] object-cover sm:h-16 sm:w-12"/>
<span className="block bg-[#292929] py-0.5 text-center text-[10px] font-semibold text-[#D6D6D6]">{p.short}</span></button>))}</div>
</div>}
</div>);}