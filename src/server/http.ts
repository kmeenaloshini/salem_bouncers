import "server-only";
import {NextResponse} from "next/server";
import {ZodError} from "zod";
import {Prisma} from "@prisma/client";
import {AppError} from "@/server/lib/errors";

/* Consistent JSON error shape for every API route:
   { error: { code, message, fields? } } */
export class ApiError extends Error{
constructor(public status:number,public code:string,message:string,public fields?:Record<string,string>){super(message)}}

export const badRequest=(m:string,fields?:Record<string,string>)=>new ApiError(400,"BAD_REQUEST",m,fields);
export const unauthorized=(m="Please sign in to continue.")=>new ApiError(401,"UNAUTHORIZED",m);
export const forbidden=(m="You do not have permission to do this.")=>new ApiError(403,"FORBIDDEN",m);
export const notFound=(m="Not found.")=>new ApiError(404,"NOT_FOUND",m);
export const conflict=(m:string)=>new ApiError(409,"CONFLICT",m);
export const tooLarge=(m:string)=>new ApiError(413,"PAYLOAD_TOO_LARGE",m);
export const tooMany=(m:string,retryAfterSec:number)=>Object.assign(new ApiError(429,"RATE_LIMITED",m),{retryAfterSec});
export const unprocessable=(m:string,fields?:Record<string,string>)=>new ApiError(422,"VALIDATION_ERROR",m,fields);

export function zodFields(e:ZodError):Record<string,string>{
const out:Record<string,string>={};for(const i of e.issues){const k=i.path.join(".")||"_";if(!out[k])out[k]=i.message}return out;}

export function errorResponse(err:unknown):NextResponse{
if(err instanceof AppError){
const headers=new Headers(err.headers);
if(err.retryAfterSeconds!==undefined){headers.set("Retry-After",String(Math.max(1,Math.ceil(err.retryAfterSeconds))));}
return NextResponse.json({error:{code:err.code,message:err.message,...(err.fieldErrors?{fields:err.fieldErrors}:{})}},{status:err.status,headers});}
if(err instanceof ApiError){
const res=NextResponse.json({error:{code:err.code,message:err.message,...(err.fields?{fields:err.fields}:{})}},{status:err.status});
const ra=(err as ApiError&{retryAfterSec?:number}).retryAfterSec;if(ra)res.headers.set("Retry-After",String(ra));return res;}
if(err instanceof ZodError){const fields=zodFields(err);
return NextResponse.json({error:{code:"VALIDATION_ERROR",message:Object.values(fields)[0]||"Some details are not valid.",fields}},{status:422});}
if(err instanceof Prisma.PrismaClientKnownRequestError){
if(err.code==="P2002")return NextResponse.json({error:{code:"CONFLICT",message:"This record already exists."}},{status:409});
if(err.code==="P2025")return NextResponse.json({error:{code:"NOT_FOUND",message:"Record not found."}},{status:404});}
console.error("[api] unexpected error:", {
  message: err instanceof Error ? err.message : String(err),
  stack: err instanceof Error ? err.stack : undefined,
  cause: err instanceof Error ? err.cause : undefined,
});

return NextResponse.json(
  {
    error: {
      code: "INTERNAL_ERROR",
      message: "Something went wrong on our side. Please try again.",
    },
  },
  { status: 500 }
);}

/** Wraps a route handler so every thrown error becomes a JSON response. */
export function route<A extends unknown[]>(fn:(...args:A)=>Promise<Response>){
return async(...args:A):Promise<Response>=>{try{return await fn(...args)}catch(e){return errorResponse(e)}};}

export const ok=<T>(data:T,init?:number|ResponseInit)=>NextResponse.json(data,typeof init==="number"?{status:init}:init);

/** Client IP for rate limiting (first X-Forwarded-For hop when behind a proxy such as Nginx). */
export function clientIp(req:Request):string{
const xf=req.headers.get("x-forwarded-for");if(xf)return xf.split(",")[0].trim();
return req.headers.get("x-real-ip")||"local";}
