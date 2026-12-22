import type {PhotoSide} from "@/types";

/* Four-side applicant photos — shared config used by the form and the Admin screens.
   Photos are uploaded to the server (POST /api/applications) and stored on disk outside /public;
   PostgreSQL keeps one application_photos row per side with the file's storage path. */

export const PHOTO_SIDES:{side:PhotoSide;label:string;short:string;hint:string}[]=[
{side:"front",label:"Front View",short:"Front",hint:"Face the camera, arms relaxed"},
{side:"right",label:"Right Side View",short:"Right",hint:"Right shoulder towards the camera"},
{side:"left",label:"Left Side View",short:"Left",hint:"Left shoulder towards the camera"},
{side:"back",label:"Back View",short:"Back",hint:"Back fully towards the camera"}];

/** multipart field name the API expects for each side. */
export const PHOTO_FIELD:Record<PhotoSide,string>={front:"photoFront",right:"photoRight",left:"photoLeft",back:"photoBack"};

export const PHOTO_ACCEPT="image/jpeg,image/png,.jpg,.jpeg,.png";
export const PHOTO_MAX_BYTES=5*1024*1024;
export type PhotoBlobs=Partial<Record<PhotoSide,Blob>>;

export const formatBytes=(b:number)=>b>=1024*1024?`${(b/1024/1024).toFixed(1)} MB`:`${Math.max(1,Math.round(b/1024))} KB`;

/** Returns an error message, or null when the file is an acceptable photo. (The server checks again.) */
export function checkPhoto(f:File):string|null{
const okType=["image/jpeg","image/png"].includes(f.type)||/\.(jpe?g|png)$/i.test(f.name);
if(!okType)return"Please choose a JPG, JPEG or PNG image.";
if(f.size>PHOTO_MAX_BYTES)return`That photo is ${formatBytes(f.size)}. Please choose one under 5 MB.`;
return null;}
