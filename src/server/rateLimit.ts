import "server-only";
import {tooMany} from "@/server/http";

/* Small fixed-window rate limiter kept in process memory.
   Good for a single Node.js server (e.g. one PM2 process). For several instances,
   replace with a shared store such as Redis. */
type Bucket={count:number;resetAt:number};
const buckets=new Map<string,Bucket>();

export function rateLimit(key:string,limit:number,windowMs:number,message:string){
const now=Date.now();
if(buckets.size>5000)buckets.forEach((b,k)=>{if(b.resetAt<=now)buckets.delete(k)});
const b=buckets.get(key);
if(!b||b.resetAt<=now){buckets.set(key,{count:1,resetAt:now+windowMs});return}
b.count++;
if(b.count>limit)throw tooMany(message,Math.ceil((b.resetAt-now)/1000));}

export function resetRateLimit(key:string){buckets.delete(key)}
