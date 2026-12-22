"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {APPLICATION_CATEGORIES,EXPERIENCE_OPTIONS} from "@/data/mock";
import Modal from "@/components/shared/Modal";
import {useApplications} from "@/context/ApplicationsContext";
import FourSidePhotoUpload,{type PhotoFiles} from "@/portals/customer/components/FourSidePhotoUpload";
import type {Application} from "@/types";
import {PHOTO_SIDES} from "@/utils/applicationPhotos";
import ApplicationImageSlider from "@/portals/customer/components/ApplicationImageSlider";
import {ApiRequestError} from "@/lib/api/client";
import {cn} from "@/utils/cn";

/* Palette — gold #E6B325 / #B8860B · dark #111111 / #292929 · neutral #D6D6D6 / #FAF9F6 */
type G="Male"|"Female";

const FIELD="w-full rounded-xl border border-[#D6D6D6] bg-[#FAF9F6]/60 px-3.5 py-3 text-[15px] text-[#111111] outline-none transition placeholder:text-[#292929]/40 hover:border-[#292929]/40 focus:border-[#B8860B] focus:bg-white focus:ring-4 focus:ring-[#E6B325]/25";
const BTN_GOLD="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E6B325] px-6 py-3 text-center font-bold text-[#111111] shadow-sm shadow-[#B8860B]/30 transition hover:bg-[#B8860B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] focus-visible:ring-offset-2";
const BTN_LINE="inline-flex items-center justify-center gap-2 rounded-xl border border-[#292929] bg-transparent px-6 py-3 text-center font-bold text-[#292929] transition hover:bg-[#111111] hover:text-[#FAF9F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B325] focus-visible:ring-offset-2";

const Check=({className="h-4 w-4"}:{className?:string})=>(<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m4.5 10.5 3.5 3.5 7.5-8"/></svg>);
const Chevron=()=>(<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#292929]"><path d="m5 8 5 5 5-5"/></svg>);
const ic={"aria-hidden":true,fill:"none",stroke:"currentColor",strokeWidth:1.8,strokeLinecap:"round" as const,strokeLinejoin:"round" as const,viewBox:"0 0 24 24",className:"h-5 w-5"};
const IcUser=()=>(<svg {...ic}><circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg>);
const IcShield=()=>(<svg {...ic}><path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg>);
const IcCamera=()=>(<svg {...ic}><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.1-1.6A1.5 1.5 0 0 1 10 4.8h4a1.5 1.5 0 0 1 1.2.6L16.3 7h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-9Z"/><circle cx="12" cy="12.5" r="3.2"/></svg>);
const IcPin=()=>(<svg {...ic}><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/></svg>);

function Field({id,label,required,optional,className,children}:{id:string;label:string;required?:boolean;optional?:boolean;className?:string;children:React.ReactNode}){
return(<div className={className}><label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-[#292929]">{label}{required&&<span aria-hidden="true" className="ml-0.5 text-[#B8860B]">*</span>}{optional&&<span className="ml-1.5 text-xs font-normal text-[#292929]/60">optional</span>}</label>{children}</div>);}

/* Form section card with an icon, number and hint. */
function Section({n,icon,title,hint,id,children}:{n:number;icon:React.ReactNode;title:string;hint?:string;id?:string;children:React.ReactNode}){
return(<section id={id} aria-labelledby={`sec-${n}`} className="scroll-mt-24 rounded-2xl border border-[#D6D6D6] bg-white p-5 shadow-sm sm:p-7">
<div className="mb-5 flex items-start gap-3.5 border-b border-[#D6D6D6]/70 pb-4">
<span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#111111] text-[#E6B325]">{icon}<span className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-[#E6B325] font-display text-[11px] text-[#111111] ring-2 ring-white">{n}</span></span>
<div><h3 id={`sec-${n}`} className="text-lg text-[#111111]">{title}</h3>{hint&&<p className="mt-0.5 text-sm text-[#292929]/65">{hint}</p>}</div></div>
{children}</section>);}

/* Readable names for field errors returned by the server. */
const FIELD_LABEL:Record<string,string>={fullName:"Full name",gender:"Gender",mobile:"Mobile number",email:"Email address",age:"Age",address:"Address",category:"Preferred bouncer category",experience:"Experience",height:"Height",weight:"Weight",details:"Additional details",photoFront:"Front View photo",photoRight:"Right Side View photo",photoLeft:"Left Side View photo",photoBack:"Back View photo"};
type SubmitError={message:string;fields?:Record<string,string>};

const REQUIREMENTS=["Age between 18 and 60","Height between 120 and 230 cm","10-digit mobile number","A valid email address","Four photos: front, right, left and back"];

export default function Applications(){
const {submit}=useApplications();const [gender,setGender]=useState<G>("Male");const [category,setCategory]=useState("");const [done,setDone]=useState<Application|null>(null);
const [photos,setPhotos]=useState<PhotoFiles>({});const [photoMissing,setPhotoMissing]=useState(false);const photoSecRef=useRef<HTMLDivElement>(null);
const photoCount=PHOTO_SIDES.filter(p=>photos[p.side]).length;
const clearPhotos=()=>{setPhotos({});setPhotoMissing(false)};
const [sending,setSending]=useState(false);const [submitError,setSubmitError]=useState<SubmitError|null>(null);const errRef=useRef<HTMLDivElement>(null);
/* Free the preview URLs used in the confirmation dialog once it closes. */
useEffect(()=>{const urls=Object.values(done?.photos||{});return()=>urls.forEach(u=>u&&URL.revokeObjectURL(u))},[done]);
const cats=APPLICATION_CATEGORIES[gender];
const pickGender=(g:G)=>{setGender(g);if(!APPLICATION_CATEGORIES[g].some(c=>c.name===category))setCategory("")};
const onSubmit=async(e:React.FormEvent<HTMLFormElement>)=>{e.preventDefault();if(sending)return;
if(photoCount<4){setPhotoMissing(true);photoSecRef.current?.scrollIntoView({behavior:"smooth",block:"start"});return}
const form=e.currentTarget;const d=new FormData(form);const s=(k:string)=>String(d.get(k)||"").trim();
const exp=EXPERIENCE_OPTIONS.find(x=>x.label===s("experience"));
setSending(true);setSubmitError(null);
try{
/* Saved in PostgreSQL with the four photos; the dialog previews the files the applicant just picked. */
const app=await submit({fullName:s("fullName"),gender,mobile:s("mobile"),email:s("email"),age:+s("age"),address:s("address"),category,experience:s("experience"),expYears:exp?exp.years:0,height:+s("height"),weight:+s("weight")||0,details:s("details")},{...photos});
const previews:Application["photos"]={};PHOTO_SIDES.forEach(p=>{const f=photos[p.side];if(f)previews[p.side]=URL.createObjectURL(f)});
setDone({...app,photos:previews});form.reset();setGender("Male");setCategory("");clearPhotos()}
catch(err){setSubmitError(err instanceof ApiRequestError?{message:err.message,fields:err.fields}:{message:"Your application could not be submitted. Please try again."});
requestAnimationFrame(()=>errRef.current?.scrollIntoView({behavior:"smooth",block:"center"}))}
finally{setSending(false)}};
const groupLabel=gender==="Male"?"Men":"Women";

return(<div className="bg-[#FAF9F6]">

{/* ── Hero ───────────────────────────────────────────── */}
<div className="relative overflow-hidden bg-[#111111]">
<div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full border border-[#E6B325]/20"/>
<div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 h-48 w-48 rounded-full border border-[#E6B325]/30"/>
<div aria-hidden="true" className="pointer-events-none absolute -bottom-32 left-1/3 h-64 w-64 rounded-full bg-[#E6B325]/5 blur-2xl"/>
<div className="relative mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 sm:py-14 lg:grid-cols-2 lg:gap-12">
<div className="min-w-0">
<p className="inline-flex items-center gap-2 rounded-full border border-[#E6B325]/40 px-3 py-1 text-xs font-semibold text-[#E6B325]"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#E6B325]"/>Careers at Salem Bouncers</p>
<h1 className="mt-4 text-4xl text-[#FAF9F6] sm:text-5xl">Apply as a <span className="text-[#E6B325]">Bouncer</span></h1>
<p className="mt-3 max-w-2xl leading-relaxed text-[#D6D6D6]">Join the Salem Bouncers team. Choose a category, fill in your details, add four photos and submit. Our team will review your application and contact you.</p>
<ol className="mt-7 grid max-w-3xl grid-cols-2 gap-2.5 text-sm sm:grid-cols-4 lg:grid-cols-2">{["Choose a category","Your details","Four-side photos","Submit"].map((t,i)=>(<li key={t} className="flex items-center gap-2.5 rounded-xl border border-[#292929] bg-[#292929]/60 px-3 py-2.5 text-[#FAF9F6]"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#E6B325] font-display text-xs text-[#111111]">{i+1}</span><span className="leading-tight">{t}</span></li>))}</ol>
</div>
<ApplicationImageSlider/>
</div>
<div aria-hidden="true" className="h-1 bg-gradient-to-r from-[#B8860B] via-[#E6B325] to-[#B8860B]"/>
</div>

{/* ── Body ───────────────────────────────────────────── */}
<section className="mx-auto max-w-6xl px-4 py-10 sm:py-12">
<div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
<div className="min-w-0">

{/* Step 1 */}
<div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
<div className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#111111] font-display text-[#E6B325] ring-4 ring-[#E6B325]/20">1</span><div><h2 className="text-xl text-[#111111] sm:text-2xl">Choose a category</h2><p className="text-sm text-[#292929]/70">Showing roles for {groupLabel}</p></div></div>
<div role="tablist" aria-label="Applicant group" className="inline-flex self-start rounded-full border border-[#D6D6D6] bg-white p-1 shadow-sm">
{([["Male","Men"],["Female","Women"]] as [G,string][]).map(([g,t])=>(<button key={g} type="button" role="tab" aria-selected={gender===g} onClick={()=>pickGender(g)} className={cn("rounded-full px-6 py-2 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B325]",gender===g?"bg-[#111111] text-[#E6B325] shadow":"text-[#292929] hover:text-[#B8860B]")}>{t}</button>))}</div>
</div>

<div className="mt-5 grid gap-3 sm:grid-cols-2">{cats.map(c=>{const on=category===c.name;return(
<button type="button" key={c.name} onClick={()=>setCategory(c.name)} aria-pressed={on} className={cn("group relative flex gap-4 rounded-2xl border bg-white p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B325] focus-visible:ring-offset-2 hover:-translate-y-0.5 hover:border-[#B8860B] hover:shadow-md",on?"border-[#E6B325] bg-[#E6B325]/10 shadow-md ring-2 ring-[#E6B325]":"border-[#D6D6D6]")}>
<span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-xl text-2xl transition",on?"bg-[#E6B325]":"bg-[#111111]")}>{c.icon}</span>
<span className="min-w-0 flex-1"><span className="block font-display text-base uppercase tracking-wide text-[#111111]">{c.name}</span><span className="mt-1 block text-sm leading-snug text-[#292929]/75">{c.text}</span>
{on&&<span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#111111]"><span className="grid h-4 w-4 place-items-center rounded-full bg-[#111111] text-[#E6B325]"><Check className="h-3 w-3"/></span>Selected</span>}</span>
</button>)})}</div>

{/* Step 2 */}
<div className="mb-5 mt-12 flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#111111] font-display text-[#E6B325] ring-4 ring-[#E6B325]/20">2</span><div><h2 className="text-xl text-[#111111] sm:text-2xl">Application form</h2><p className="text-sm text-[#292929]/70">Fields marked <span className="font-bold text-[#B8860B]">*</span> are required</p></div></div>

<form className="space-y-5" onSubmit={onSubmit} onReset={()=>{setGender("Male");setCategory("");clearPhotos();setSubmitError(null)}} aria-busy={sending}>

<Section n={1} icon={<IcUser/>} title="Personal details" hint="Enter your name exactly as it appears on your ID proof.">
<div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
<Field id="fullName" label="Full name" required><input id="fullName" name="fullName" required className={FIELD} placeholder="As per ID proof" autoComplete="name"/></Field>
<Field id="age" label="Age" required><input id="age" name="age" required type="number" min={18} max={60} className={FIELD} placeholder="18 – 60"/></Field>
<Field id="mobile" label="Mobile number" required><input id="mobile" name="mobile" required type="tel" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} title="Enter a 10-digit mobile number" className={FIELD} placeholder="10-digit number" autoComplete="tel-national"/></Field>
<Field id="email" label="Email address" required><input id="email" name="email" required type="email" className={FIELD} placeholder="you@example.com" autoComplete="email"/></Field>
<div className="sm:col-span-2"><span className="mb-1.5 block text-sm font-semibold text-[#292929]">Gender</span>
<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{(["Male","Female"] as G[]).map(g=>(<label key={g} className={cn("flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-3 text-sm font-medium text-[#111111] transition focus-within:ring-4 focus-within:ring-[#E6B325]/25 hover:border-[#B8860B]",gender===g?"border-[#B8860B] bg-[#E6B325]/15":"border-[#D6D6D6] bg-white")}><input type="radio" name="gender" checked={gender===g} onChange={()=>pickGender(g)} className="h-4 w-4 accent-[#B8860B]"/>{g==="Male"?"Male (Men)":"Female (Women)"}</label>))}</div></div>
</div></Section>

<Section n={2} icon={<IcShield/>} title="Role and physical details" hint="Pick the role you want to be considered for.">
<div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
<Field id="category" label="Preferred bouncer category" required><div className="relative"><select id="category" required value={category} onChange={e=>setCategory(e.target.value)} className={cn(FIELD,"appearance-none pr-10")}><option value="">Select a category</option>{cats.map(c=><option key={c.name}>{c.name}</option>)}</select><Chevron/></div></Field>
<Field id="experience" label="Experience" required><div className="relative"><select id="experience" name="experience" required defaultValue="" className={cn(FIELD,"appearance-none pr-10")}><option value="" disabled>Select experience</option>{EXPERIENCE_OPTIONS.map(o=><option key={o.label}>{o.label}</option>)}</select><Chevron/></div></Field>
<Field id="height" label="Height (cm)" required><input id="height" name="height" required type="number" min={120} max={230} className={FIELD} placeholder="120 – 230"/></Field>
<Field id="weight" label="Weight (kg)" optional><input id="weight" name="weight" type="number" min={35} max={200} className={FIELD} placeholder="35 – 200"/></Field>
</div></Section>

<div ref={photoSecRef}>
<Section n={3} id="photos" icon={<IcCamera/>} title="Four-side photographs" hint="Add one full-length photo for each side: front, right, left and back.">
<FourSidePhotoUpload value={photos} onChange={p=>{setPhotos(p);if(PHOTO_SIDES.every(s=>p[s.side]))setPhotoMissing(false)}} showMissing={photoMissing}/>
{photoMissing&&photoCount<4&&<p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-[#E6B325] bg-[#E6B325]/15 p-3 text-sm font-semibold text-[#111111]"><span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#111111] text-xs text-[#E6B325]">!</span>Please add all four photos before submitting — {4-photoCount} still missing.</p>}
</Section></div>

<Section n={4} icon={<IcPin/>} title="Address and more" hint="Tell us where you live and anything that supports your application.">
<div className="grid gap-4">
<Field id="address" label="Address" required><textarea id="address" name="address" required rows={2} className={cn(FIELD,"resize-y")} autoComplete="street-address"/></Field>
<Field id="details" label="Additional details"><textarea id="details" name="details" rows={3} className={cn(FIELD,"resize-y")} placeholder="Previous employers, licences, availability, languages…"/></Field>
</div></Section>

{submitError&&<div ref={errRef} role="alert" className="flex items-start gap-3 rounded-2xl border border-[#E6B325] bg-[#E6B325]/15 p-4 text-sm text-[#111111] sm:px-7">
<span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#111111] text-xs font-bold text-[#E6B325]">!</span>
<div className="min-w-0"><p className="font-semibold">{submitError.message}</p>
{submitError.fields&&Object.keys(submitError.fields).length>1&&<ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[#292929]">{Object.entries(submitError.fields).map(([k,v])=><li key={k}><b>{FIELD_LABEL[k]||k}:</b> {v}</li>)}</ul>}</div></div>}

<div className="flex flex-col gap-4 rounded-2xl border border-[#D6D6D6] bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-7">
<div className="flex items-center gap-3"><span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-full font-display text-sm",photoCount===4?"bg-[#E6B325] text-[#111111]":"bg-[#FAF9F6] text-[#292929] ring-1 ring-[#D6D6D6]")}>{photoCount}/4</span><p className="text-sm text-[#292929]/75">{photoCount===4?"All photos added. Our team will review your application and contact you.":"Add all four photos, then submit your application."}</p></div>
<div className="flex flex-col-reverse gap-3 sm:flex-row"><button type="reset" className={BTN_LINE} disabled={sending}>Reset</button><button type="submit" className={cn(BTN_GOLD,"disabled:cursor-wait disabled:opacity-70")} disabled={sending}>{sending&&<span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-[#111111]/30 border-t-[#111111]"/>}{sending?"Submitting…":"Submit Application"}</button></div>
</div>
</form>
</div>

{/* Summary aside */}
<aside className="lg:sticky lg:top-24" aria-label="Application summary">
<div className="overflow-hidden rounded-2xl bg-[#111111] text-[#FAF9F6] shadow-lg">
<div aria-hidden="true" className="h-1 bg-gradient-to-r from-[#B8860B] via-[#E6B325] to-[#B8860B]"/>
<div className="p-5 sm:p-6">
<h2 className="text-lg text-[#E6B325]">Your selection</h2>
<dl className="mt-4 space-y-3 text-sm">
<div className="flex items-center justify-between gap-3 border-b border-[#292929] pb-3"><dt className="text-[#D6D6D6]">Group</dt><dd className="font-semibold">{groupLabel}</dd></div>
<div className="flex items-start justify-between gap-3 border-b border-[#292929] pb-3"><dt className="text-[#D6D6D6]">Category</dt><dd className={cn("text-right font-semibold",category?"text-[#E6B325]":"text-[#D6D6D6]/70")}>{category||"Not selected yet"}</dd></div>
<div className="border-b border-[#292929] pb-3"><div className="flex items-center justify-between gap-3"><dt className="text-[#D6D6D6]">Photos</dt><dd className={cn("font-semibold",photoCount===4?"text-[#E6B325]":"")}>{photoCount} of 4</dd></div>
<ul className="mt-2.5 grid grid-cols-4 gap-1.5">{PHOTO_SIDES.map(p=>{const ok=!!photos[p.side];return(<li key={p.side} className={cn("flex flex-col items-center gap-1 rounded-lg border py-1.5 text-[11px]",ok?"border-[#E6B325]/60 bg-[#E6B325]/10 text-[#E6B325]":"border-[#292929] text-[#D6D6D6]/70")}><span className={cn("grid h-4 w-4 place-items-center rounded-full",ok?"bg-[#E6B325] text-[#111111]":"border border-[#D6D6D6]/40")}>{ok&&<Check className="h-2.5 w-2.5"/>}</span>{p.short}</li>)})}</ul></div>
</dl>
<h2 className="mt-6 text-lg text-[#E6B325]">Before you apply</h2>
<ul className="mt-3 space-y-2.5 text-sm text-[#D6D6D6]">{REQUIREMENTS.map(r=>(<li key={r} className="flex items-start gap-2.5"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#E6B325] text-[#111111]"><Check className="h-3 w-3"/></span>{r}</li>))}</ul>
<p className="mt-5 rounded-xl border border-[#292929] bg-[#292929]/60 p-3 text-xs leading-relaxed text-[#D6D6D6]">Weight and additional details are optional. Every other field, and all four photos, are needed to submit.</p>
</div></div>
</aside>
</div>

<Modal open={!!done} onClose={()=>setDone(null)} title="Application submitted ✔">{done&&(<>
<p className="text-[#292929]">Thank you, <b className="text-[#111111]">{done.fullName}</b>. Your application has been received and is now <b className="rounded-full bg-[#E6B325]/25 px-2 py-0.5 text-[#111111]">Pending</b> review.</p>
<div className="my-4 grid gap-3 text-sm sm:grid-cols-2"><div className="rounded-xl border border-[#D6D6D6] border-l-4 border-l-[#E6B325] bg-[#FAF9F6] p-3"><span className="block text-xs text-[#292929]/70">Reference</span><span className="font-semibold text-[#111111]">{done.id}</span></div><div className="rounded-xl border border-[#D6D6D6] bg-[#FAF9F6] p-3"><span className="block text-xs text-[#292929]/70">Category</span><span className="font-semibold text-[#111111]">{done.category}</span></div></div>
{done.photos&&<div className="mb-4 grid grid-cols-4 gap-2">{PHOTO_SIDES.map(p=>{const u=done.photos?.[p.side];return(<figure key={p.side} className="overflow-hidden rounded-lg border border-[#D6D6D6] bg-[#111111]">{u?/* eslint-disable-next-line @next/next/no-img-element */<img src={u} alt={p.label} className="aspect-[3/4] w-full object-cover"/>:<div className="aspect-[3/4]"/>}<figcaption className="bg-[#FAF9F6] py-1 text-center text-[10px] font-semibold text-[#292929]">{p.short}</figcaption></figure>)})}</div>}
<p className="text-sm text-[#292929]/75">Our team will contact you on {done.mobile} or {done.email}.</p>
<div className="mt-5 flex flex-col gap-3 sm:flex-row"><Link href="/customer" className={BTN_GOLD}>Back to home</Link><button type="button" className={BTN_LINE} onClick={()=>setDone(null)}>Submit another</button></div></>)}</Modal>
</section>
</div>);}