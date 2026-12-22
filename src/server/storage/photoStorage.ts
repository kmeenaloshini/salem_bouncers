import "server-only";
import {randomUUID} from "node:crypto";
import {mkdir,readFile,rm,writeFile,stat} from "node:fs/promises";
import path from "node:path";
import {badRequest,tooLarge} from "@/server/http";

/* Secure storage for applicant photographs.
   • Files live OUTSIDE /public (UPLOAD_DIR, default ./storage/uploads) so they are never
     publicly reachable — they are streamed only through the admin-authenticated
     GET /api/admin/photos/[photoId] route.
   • Type is checked from the file's real bytes (magic number), not the browser-supplied name/MIME.
   • File names are generated on the server (UUID); the original name is kept only as metadata.
   • PostgreSQL stores the relative storage path, never the image bytes / Base64. */

export const PHOTO_MAX_BYTES=5*1024*1024; // 5 MB — same limit the form shows
export const PHOTO_MIN_BYTES=1024;        // anything smaller is not a real photo

type Kind={mime:"image/jpeg"|"image/png";ext:"jpg"|"png"};

export function uploadRoot():string{return path.resolve(process.cwd(),process.env.UPLOAD_DIR||"./storage/uploads")}

/** Detect JPEG/PNG from the first bytes. Returns null for anything else (GIF, WebP, SVG, PDF, scripts…). */
export function sniffImage(buf:Uint8Array):Kind|null{
if(buf.length>=3&&buf[0]===0xff&&buf[1]===0xd8&&buf[2]===0xff)return{mime:"image/jpeg",ext:"jpg"};
const png=[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a];
if(buf.length>=8&&png.every((b,i)=>buf[i]===b))return{mime:"image/png",ext:"png"};
return null;}

export type CheckedPhoto={bytes:Buffer;mime:Kind["mime"];ext:Kind["ext"];size:number;originalName:string};

/** Validates one uploaded File. `label` is used in error messages (e.g. "Front View"). */
export async function checkPhotoFile(file:unknown,label:string,field:string):Promise<CheckedPhoto>{
if(!(file instanceof File)||file.size===0)throw badRequest(`Please upload the ${label} photo.`,{[field]:`${label} photo is required.`});
if(file.size>PHOTO_MAX_BYTES)throw tooLarge(`The ${label} photo is larger than 5 MB. Please choose a smaller image.`);
if(file.size<PHOTO_MIN_BYTES)throw badRequest(`The ${label} photo looks empty or damaged.`,{[field]:"File is too small to be a photo."});
const bytes=Buffer.from(await file.arrayBuffer());
const kind=sniffImage(bytes);
if(!kind)throw badRequest(`The ${label} photo must be a JPG, JPEG or PNG image.`,{[field]:"Only JPG, JPEG or PNG images are allowed."});
const originalName=(file.name||"photo").replace(/[^\w.\- ]+/g,"_").slice(0,200);
return{bytes,mime:kind.mime,ext:kind.ext,size:bytes.length,originalName};}

/** Writes a checked photo under applications/<applicationId>/ and returns its relative storage path. */
export async function savePhoto(applicationId:string,view:string,p:CheckedPhoto):Promise<string>{
const rel=path.posix.join("applications",applicationId,`${view.toLowerCase()}-${randomUUID()}.${p.ext}`);
const abs=resolveInside(rel);
await mkdir(path.dirname(abs),{recursive:true});
await writeFile(abs,p.bytes,{flag:"wx",mode:0o640});
return rel;}

export async function readPhoto(rel:string):Promise<Buffer>{return readFile(resolveInside(rel))}
export async function photoExists(rel:string):Promise<boolean>{try{return(await stat(resolveInside(rel))).isFile()}catch{return false}}

/** Best-effort cleanup (used when the database transaction fails after files were written). */
export async function removeApplicationFolder(applicationId:string){
try{await rm(resolveInside(path.posix.join("applications",applicationId)),{recursive:true,force:true})}catch(e){console.error("[storage] cleanup failed",e)}}

/** Resolves a stored relative path and refuses anything that would escape UPLOAD_DIR. */
function resolveInside(rel:string):string{
const root=uploadRoot();const abs=path.resolve(root,rel);
if(abs!==root&&!abs.startsWith(root+path.sep))throw new Error("Invalid storage path");
return abs;}
