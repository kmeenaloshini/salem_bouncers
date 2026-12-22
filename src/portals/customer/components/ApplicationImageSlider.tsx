"use client";
import {useEffect,useState} from "react";

/* Palette — gold #E6B325 / #B8860B · dark #111111 / #292929 · neutral #D6D6D6 / #FAF9F6 */

/** Images live in /public/images/application-slider. Add or remove entries here to change the slides. */
const SLIDES=[
{src:"/images/application-slider/slide-1.jpg",alt:"Salem Bouncers event security team, including women and men bouncers, guarding the entrance of an evening wedding venue"},
{src:"/images/application-slider/slide-2.jpg",alt:"Eight Salem Bouncers team members in black uniforms standing together with their arms crossed"},
{src:"/images/application-slider/slide-3.jpg",alt:"Four smiling Salem Bouncers welcome staff in black formal suits at a hotel entrance"},
];

const INTERVAL_MS=2000; /* a new image every 2 seconds */
const TRANSITION_MS=700; /* length of the scroll animation */

type State={i:number;anim:boolean};

/**
 * Automatic, infinitely looping image slider. The track holds every slide plus a copy of the first one,
 * so after the last image it keeps scrolling the same direction, then silently snaps back to the start.
 * Each image is shown whole (object-contain) over a blurred copy of itself, so photos of any shape
 * are never stretched or cropped.
 */
export default function ApplicationImageSlider(){
const total=SLIDES.length;
const [s,setS]=useState<State>({i:0,anim:true});
const [reduced,setReduced]=useState(false);

/* Respect "reduce motion": the images still change every 2 seconds, without the scrolling animation. */
useEffect(()=>{const mq=window.matchMedia("(prefers-reduced-motion: reduce)");const update=()=>setReduced(mq.matches);update();mq.addEventListener("change",update);return()=>mq.removeEventListener("change",update)},[]);

/* Advance every 2 seconds. */
useEffect(()=>{const id=window.setInterval(()=>{
setS(p=>reduced?{i:(p.i%total+1)%total,anim:false}:p.i>=total?{i:0,anim:false}:{i:p.i+1,anim:true})},INTERVAL_MS);
return()=>window.clearInterval(id)},[total,reduced]);

/* After the invisible snap back to the first slide, switch the animation on again. */
useEffect(()=>{if(s.anim)return;let r2=0;const r1=requestAnimationFrame(()=>{r2=requestAnimationFrame(()=>setS(p=>({...p,anim:true})))});return()=>{cancelAnimationFrame(r1);cancelAnimationFrame(r2)}},[s.anim]);

const active=s.i%total;
const slides=[...SLIDES,SLIDES[0]];

return(<div className="relative w-full">
<div aria-hidden="true" className="pointer-events-none absolute -inset-2 rounded-[2rem] bg-gradient-to-br from-[#E6B325]/40 via-[#B8860B]/10 to-transparent blur-xl"/>
<div role="region" aria-roledescription="carousel" aria-label="Salem Bouncers team photos" className="relative isolate aspect-[16/10] w-full overflow-hidden rounded-3xl bg-[#111111] shadow-2xl shadow-black/40 ring-2 ring-[#E6B325]/60">
<div className="flex h-full will-change-transform" style={{transform:`translate3d(-${s.i*100}%,0,0)`,transition:s.anim&&!reduced?`transform ${TRANSITION_MS}ms cubic-bezier(0.65,0,0.35,1)`:"none"}}
onTransitionEnd={e=>{if(e.target===e.currentTarget)setS(p=>p.i>=total?{i:0,anim:false}:p)}}>
{slides.map((sl,k)=>{const clone=k>=total;return(<div key={clone?"first-copy":sl.src} className="relative h-full w-full shrink-0 grow-0 basis-full" role="group" aria-roledescription="slide" aria-label={`${(k%total)+1} of ${total}`} aria-hidden={clone||k!==active}>
{/* eslint-disable @next/next/no-img-element */}
<img src={sl.src} alt="" aria-hidden="true" draggable={false} decoding="async" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-70 blur-2xl"/>
<img src={sl.src} alt={clone?"":sl.alt} draggable={false} decoding="async" className="relative h-full w-full select-none object-contain"/>
{/* eslint-enable @next/next/no-img-element */}
</div>)})}
</div>
<div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-[#111111]/70 to-transparent"/>
<div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-2">
{SLIDES.map((sl,k)=>(<span key={sl.src} className={"h-2 rounded-full transition-all duration-500 "+(k===active?"w-7 bg-[#E6B325]":"w-2 bg-[#FAF9F6]/60")}/>))}
</div>
</div>
</div>);}
