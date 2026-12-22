"use client";
import type {ApiApplication,ApiErrorBody,ApiPhotoView,ApiStaff} from "@/lib/api/types";
import type {AdminStaffItem} from "@/types/booking-api";
import type {Application,ApplicationPhotos,PhotoSide,Staff} from "@/types";

/* Browser helpers for the Salem Bouncers API + mapping from API JSON to the existing UI types,
   so the existing screens keep rendering exactly the same fields. */
export class ApiRequestError extends Error{constructor(public status:number,message:string,public code?:string,public fields?:Record<string,string>){super(message)}}

export async function api<T>(url:string,init?:RequestInit):Promise<T>{
let res:Response;
try{res=await fetch(url,{credentials:"same-origin",cache:"no-store",...init})}
catch{throw new ApiRequestError(0,"Could not reach the server. Check your internet connection and try again.")}
const body=await res.json().catch(()=>null) as (T&Partial<ApiErrorBody>&{success?:boolean;data?:T;error?:{message?:string;code?:string;fields?:Record<string,string>;fieldErrors?:Record<string,string>}})|null;
if(!res.ok||body?.success===false){const e=body?.error;throw new ApiRequestError(res.status,e?.message||`Request failed (${res.status}).`,e?.code,e?.fieldErrors??e?.fields)}
if(body&&typeof body==="object"&&body.success===true&&"data"in body){return body.data as T}
return body as T;}

export const ADMIN_CACHE_KEYS = {
  STAFF: "/api/admin/staff",
  PACKAGES: "/api/admin/packages",
  SERVICES: "/api/admin/services",
} as const;

const ADMIN_CACHE_TTL_MS = 60_000;
const ADMIN_CACHE_STALE_MAX_MS = 10 * 60_000;
const adminMemoryCache = new Map<string, { data: unknown; expiresAt: number; storedAt: number }>();
const adminInFlight = new Map<string, Promise<unknown>>();

export function peekAdminCache<T>(key: string): { data: T; isStale: boolean } | null {
  const entry = adminMemoryCache.get(key);
  if (!entry) return null;
  const now = Date.now();
  if (now - entry.storedAt > ADMIN_CACHE_STALE_MAX_MS) {
    adminMemoryCache.delete(key);
    return null;
  }
  return { data: entry.data as T, isStale: entry.expiresAt <= now };
}

export async function fetchAdminCached<T>(
  key: string,
  options?: { signal?: AbortSignal; forceRefresh?: boolean; ttlMs?: number },
): Promise<T> {
  if (options?.signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }
  const ttlMs = options?.ttlMs ?? ADMIN_CACHE_TTL_MS;
  if (!options?.forceRefresh) {
    const peeked = peekAdminCache<T>(key);
    if (peeked && !peeked.isStale) {
      return peeked.data;
    }
  }

  let promise = adminInFlight.get(key) as Promise<T> | undefined;
  if (!promise) {
    promise = api<T>(key)
      .then((data) => {
        const storedAt = Date.now();
        adminMemoryCache.set(key, { data, expiresAt: storedAt + ttlMs, storedAt });
        return data;
      })
      .finally(() => {
        adminInFlight.delete(key);
      });
    adminInFlight.set(key, promise);
  }

  if (!options?.signal) return promise;
  const signal = options.signal;
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException("Aborted", "AbortError"));
    signal.addEventListener("abort", onAbort, { once: true });
    promise!.then(
      (val) => {
        signal.removeEventListener("abort", onAbort);
        resolve(val);
      },
      (err) => {
        signal.removeEventListener("abort", onAbort);
        reject(err);
      },
    );
  });
}

export function invalidateAdminCache(...keys: string[]): void {
  if (keys.length === 0) {
    adminMemoryCache.clear();
    adminInFlight.clear();
    return;
  }
  for (const key of keys) {
    adminMemoryCache.delete(key);
  }
}

const SIDE:Record<ApiPhotoView,PhotoSide>={FRONT:"front",RIGHT:"right",LEFT:"left",BACK:"back"};
export const formatDate=(iso:string)=>new Date(iso).toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"});
const STATUS={PENDING:"Pending",ACCEPTED:"Accepted",REJECTED:"Rejected"} as const;

function photoMap(ps:ApiApplication["photos"]):ApplicationPhotos|undefined{
if(!ps.length)return undefined;const m:ApplicationPhotos={};ps.forEach(p=>{m[SIDE[p.viewType]]=p.url});return m;}

/** API application → existing UI `Application` (id = SB-APP-xxxx reference, uuid = database id). */
export const toUiApplication=(a:ApiApplication):Application=>({
id:a.referenceNo,uuid:a.id,fullName:a.fullName,gender:a.gender,mobile:a.mobileNumber,email:a.email,age:a.age,address:a.address,
category:a.preferredCategory,experience:a.experience,expYears:a.experienceYears,height:a.heightCm,weight:a.weightKg??0,details:a.additionalDetails??"",
date:formatDate(a.createdAt),createdAt:a.createdAt,status:STATUS[a.status],photos:photoMap(a.photos),staffId:a.staffId});

/** API staff → existing UI `Staff` row (tagged as a new hire, like before). */
export const toUiStaff=(s:ApiStaff):Staff=>({
id:s.id,name:s.fullName,image:s.photos[0]?.url??null,service:s.category,gender:s.gender,height:s.heightCm,weight:s.weightKg??0,exp:s.experienceYears,spec:"New hire",
lang:"—",loc:s.address,price:s.dailyRate??0,model:"Not set",hired:true,mobile:s.mobileNumber,email:s.email,
active:s.status==="ACTIVE",applicationRef:s.referenceNo,photos:photoMap(s.photos)});

/** Existing StaffProfile (`AdminStaffItem` from `/api/admin/staff`) → UI `Staff` row. */
export const adminStaffToUiStaff=(s:AdminStaffItem):Staff=>({
id:s.id,name:s.displayName,image:s.photoUrl,service:s.serviceCategory,gender:s.gender==="Female"?"Female":"Male",height:s.heightCm,weight:s.weightKg,exp:s.experienceYears,spec:s.specialization,
lang:s.languages,loc:s.location,price:s.consultancyPriceInr??0,model:s.isAvailableForConsultancy?"Consultancy":"Package only",
active:s.isActive});