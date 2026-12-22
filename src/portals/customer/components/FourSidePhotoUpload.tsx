"use client";
import {useEffect,useRef,useState} from "react";
import type {PhotoSide} from "@/types";
import {PHOTO_ACCEPT,PHOTO_SIDES,checkPhoto,formatBytes} from "@/utils/applicationPhotos";
import {cn} from "@/utils/cn";

/* Palette — gold #E6B325 / #B8860B · dark #111111 / #292929 · neutral #D6D6D6 / #FAF9F6 */
export type PhotoFiles=Partial<Record<PhotoSide,File>>;
type Props={value:PhotoFiles;onChange:(next:PhotoFiles)=>void;showMissing?:boolean};

const svg={"aria-hidden":true,fill:"none",stroke:"currentColor",strokeWidth:1.8,strokeLinecap:"round" as const,strokeLinejoin:"round" as const};
const IcUpload=({className="h-5 w-5"}:{className?:string})=>(<svg {...svg} viewBox="0 0 24 24" className={className}><path d="M12 15V4m0 0L8 8m4-4 4 4"/><path d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15"/></svg>);
const IcSwap=({className="h-4 w-4"}:{className?:string})=>(<svg {...svg} viewBox="0 0 24 24" className={className}><path d="M4 9h13l-3.5-3.5M20 15H7l3.5 3.5"/></svg>);
const IcTrash=({className="h-4 w-4"}:{className?:string})=>(<svg {...svg} viewBox="0 0 24 24" className={className}><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg>);
const IcCheck=({className="h-3 w-3"}:{className?:string})=>(<svg {...svg} strokeWidth={2.6} viewBox="0 0 20 20" className={className}><path d="m4.5 10.5 3.5 3.5 7.5-8"/></svg>);
const IcImages=({className="h-4 w-4"}:{className?:string})=>(<svg {...svg} viewBox="0 0 24 24" className={className}><rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/><path d="m3 16 4-4 4 4 2-2 4 4"/></svg>);

/* Small pose guide so applicants know which way to stand. */
function Pose({side}:{side:PhotoSide}){
const flip=side==="left"?"scale(-1,1) translate(-48,0)":undefined;
return(<svg {...svg} strokeWidth={2} viewBox="0 0 48 64" className="h-14 w-11">
<g transform={flip}>
{side==="front"&&<><circle cx="24" cy="12" r="7"/><path d="M21.5 11.5h.01M26.5 11.5h.01"/><path d="M13 58V32a8 8 0 0 1 8-8h6a8 8 0 0 1 8 8v26M19 58V42M29 58V42"/></>}
{(side==="right"||side==="left")&&<><circle cx="23" cy="12" r="7"/><path d="M30 11.5l3 2-3 1"/><path d="M18 58V32a7 7 0 0 1 7-8 7 7 0 0 1 7 8v26M25 58V42"/></>}
{side==="back"&&<><circle cx="24" cy="12" r="7"/><path d="M18.5 9.5q5.5-4 11 0"/><path d="M13 58V32a8 8 0 0 1 8-8h6a8 8 0 0 1 8 8v26M24 30v12"/></>}
</g></svg>);}

function Slot({side,label,short,hint,index,file,missing,onPick,onRemove}:{side:PhotoSide;label:string;short:string;hint:string;index:number;file?:File;missing?:boolean;onPick:(f:File)=>void;onRemove:()=>void}){
const ref=useRef<HTMLInputElement>(null);const [url,setUrl]=useState<string|null>(null);const [drag,setDrag]=useState(false);const [err,setErr]=useState("");
useEffect(()=>{if(!file){setUrl(null);return}const u=URL.createObjectURL(file);setUrl(u);return()=>URL.revokeObjectURL(u)},[file]);
const take=(f?:File|null)=>{if(ref.current)ref.current.value="";if(!f)return;const e=checkPhoto(f);if(e){setErr(e);return}setErr("");onPick(f)};
const id=`photo-${side}`;const done=!!file&&!!url;
const dragProps={onDragOver:(e:React.DragEvent)=>{e.preventDefault();setDrag(true)},onDragLeave:()=>setDrag(false),onDrop:(e:React.DragEvent)=>{e.preventDefault();setDrag(false);take(e.dataTransfer.files?.[0])}};

return(<div className={cn("flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition [container-type:inline-size] focus-within:ring-4 focus-within:ring-[#E6B325]/30",
done?"border-[#E6B325]":missing?"border-[#B8860B] ring-2 ring-[#E6B325]/40":"border-[#D6D6D6]")}>
<div className="flex items-center justify-between gap-1.5 px-2 py-2.5 sm:px-2.5">
<div className="flex shrink-0 items-center gap-2"><span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full font-display text-xs",done?"bg-[#E6B325] text-[#111111]":"bg-[#111111] text-[#E6B325]")}>{done?<IcCheck/>:index+1}</span>
<span id={`${id}-label`} title={label} className="whitespace-nowrap text-sm font-bold leading-none text-[#111111]">{short}</span></div>
<span className={cn("hidden shrink-0 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase leading-4 tracking-wide [@container(min-width:160px)]:inline-block",done?"bg-[#111111] text-[#E6B325]":"bg-[#FAF9F6] text-[#292929]/70")}>{done?"Added":"Required"}</span>
</div>
<input ref={ref} id={id} type="file" accept={PHOTO_ACCEPT} onChange={e=>take(e.target.files?.[0])} aria-label={label} aria-describedby={`${id}-help`} className="sr-only"/>

{done?(
<div {...dragProps} className={cn("group relative aspect-[3/4] bg-[#111111]",drag&&"ring-4 ring-inset ring-[#E6B325]")}>
{/* eslint-disable-next-line @next/next/no-img-element */}
<img src={url!} alt={`${label} preview`} className="h-full w-full object-cover"/>
<div className="absolute inset-x-0 bottom-0 flex gap-1.5 bg-gradient-to-t from-[#111111]/90 via-[#111111]/50 to-transparent p-2 pt-8">
<label htmlFor={id} className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg bg-[#E6B325] px-2 py-1.5 text-xs font-bold text-[#111111] transition hover:bg-[#B8860B]"><IcSwap className="h-3.5 w-3.5"/>Replace</label>
<button type="button" onClick={()=>{setErr("");onRemove()}} aria-label={`Remove ${label}`} className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#FAF9F6]/40 bg-[#111111]/60 px-2 py-1.5 text-xs font-bold text-[#FAF9F6] transition hover:bg-[#FAF9F6] hover:text-[#111111] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B325]"><IcTrash className="h-3.5 w-3.5"/><span className="hidden sm:inline">Remove</span></button>
</div></div>
):(
<label htmlFor={id} {...dragProps} className={cn("relative flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-2 border-y-2 border-dashed px-3 text-center transition hover:bg-[#E6B325]/10",
drag?"border-[#B8860B] bg-[#E6B325]/15":"border-[#D6D6D6] bg-[#FAF9F6]")}>
<span className="text-[#292929]/45"><Pose side={side}/></span>
<span className="inline-flex items-center gap-1.5 rounded-lg bg-[#111111] px-3 py-1.5 text-xs font-bold text-[#E6B325]"><IcUpload className="h-3.5 w-3.5"/>Browse</span>
<span className="hidden text-[11px] leading-tight text-[#292929]/60 sm:block">or drag &amp; drop here</span>
</label>)}

<div id={`${id}-help`} className="min-h-[2.75rem] px-3 py-2 text-xs leading-snug">
{err?<p role="alert" className="font-semibold text-[#111111]"><span className="mr-1 inline-grid h-4 w-4 place-items-center rounded-full bg-[#111111] align-middle text-[10px] text-[#E6B325]">!</span>{err}</p>
:done?<p className="truncate text-[#292929]/75"><span className="font-semibold text-[#111111]">{file!.name}</span> · {formatBytes(file!.size)}</p>
:missing?<p className="font-semibold text-[#B8860B]">Please add this photo</p>
:<p className="text-[#292929]/65">{hint}</p>}
</div></div>);}

export default function FourSidePhotoUpload({value,onChange,showMissing}:Props){
const bulkRef=useRef<HTMLInputElement>(null);const [bulkMsg,setBulkMsg]=useState("");
const added=PHOTO_SIDES.filter(p=>value[p.side]).length;
const set=(side:PhotoSide,f:File|null)=>{const next={...value};if(f)next[side]=f;else delete next[side];onChange(next)};

/* Pick several photos at once — fills the empty slots in order (Front, Right, Left, Back). */
const bulk=(list:FileList|null)=>{if(bulkRef.current)bulkRef.current.value="";if(!list?.length)return;
const next={...value};const empty=PHOTO_SIDES.map(p=>p.side).filter(s=>!next[s]);let placed=0,skipped=0;
Array.from(list).forEach(f=>{if(checkPhoto(f)){skipped++;return}const s=empty.shift();if(!s){skipped++;return}next[s]=f;placed++});
onChange(next);setBulkMsg(`${placed} photo${placed===1?"":"s"} added${skipped?` · ${skipped} skipped (wrong format, over 5 MB or no empty slot)`:""}.`)};

return(<div>
<div className="mb-4 flex flex-col gap-3 rounded-2xl bg-[#111111] p-4 sm:flex-row sm:items-center sm:justify-between">
<div className="min-w-0 flex-1">
<div className="flex items-center justify-between gap-3 text-sm"><span className="font-semibold text-[#FAF9F6]">{added} of 4 photos added</span><span className="text-xs text-[#D6D6D6]">JPG, JPEG or PNG · up to 5 MB each</span></div>
<div className="mt-2 grid grid-cols-4 gap-1.5" aria-hidden="true">{PHOTO_SIDES.map(p=>(<span key={p.side} className={cn("h-1.5 rounded-full transition",value[p.side]?"bg-[#E6B325]":"bg-[#292929]")}/>))}</div>
</div>
<input ref={bulkRef} id="photo-bulk" type="file" multiple accept={PHOTO_ACCEPT} onChange={e=>bulk(e.target.files)} className="sr-only"/>
{added<4&&<label htmlFor="photo-bulk" className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E6B325]/60 px-4 py-2 text-sm font-bold text-[#E6B325] transition hover:bg-[#E6B325] hover:text-[#111111]"><IcImages/>Select several at once</label>}
</div>
{bulkMsg&&<p role="status" className="-mt-2 mb-3 text-xs text-[#292929]/75">{bulkMsg}</p>}

<div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
{PHOTO_SIDES.map((p,i)=>(<Slot key={p.side} side={p.side} label={p.label} short={p.short} hint={p.hint} index={i} file={value[p.side]} missing={showMissing&&!value[p.side]} onPick={f=>set(p.side,f)} onRemove={()=>set(p.side,null)}/>))}
</div>
<p className="mt-3 text-xs leading-relaxed text-[#292929]/65">Use a plain background and good light. Stand at full height so your build is clearly visible — these photos help us match you to the right role.</p>
</div>);}