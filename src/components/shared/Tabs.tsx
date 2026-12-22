"use client";
import {cn} from "@/utils/cn";
export default function Tabs({tabs,active,onChange}:{tabs:string[];active:number;onChange:(i:number)=>void}){
return(<div className="flex flex-wrap gap-2" role="tablist">{tabs.map((t,i)=>(<button key={t} role="tab" aria-selected={i===active} onClick={()=>onChange(i)} className={cn("rounded-full border px-4 py-1.5 text-sm transition",i===active?"border-brand bg-brand font-bold text-neutral-900":"bg-white hover:border-brand")}>{t}</button>))}</div>);}
