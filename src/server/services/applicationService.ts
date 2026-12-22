import "server-only";
import {randomUUID} from "node:crypto";
import {prisma} from "@/server/db";
import {Prisma,type ApplicationStatus,type PhotoViewType} from "@prisma/client";
import {conflict,notFound} from "@/server/http";
import {experienceYears,type ApplicationInput} from "@/server/validation/application";
import {removeApplicationFolder,savePhoto,type CheckedPhoto} from "@/server/storage/photoStorage";
import {toApiApplication,toApiStaff,toSubmitted} from "@/server/mappers";
import {generateStaffCode} from "@/server/modules/staff/staff.repository";
import {referenceNo} from "@/lib/api/types";

const withPhotos={photos:true,staff:{select:{id:true}}} as const;
const STATUS_LABEL:Record<ApplicationStatus,string>={PENDING:"Pending",ACCEPTED:"Accepted",REJECTED:"Rejected"};
const isUnique=(e:unknown)=>e instanceof Prisma.PrismaClientKnownRequestError&&e.code==="P2002";

/* ── Customer: submit an application with its four photos ─────────────────── */
export async function createApplication(input:ApplicationInput,photos:Record<PhotoViewType,CheckedPhoto>){
const id=randomUUID();
// 1. Write the four files first (outside the DB), remembering their storage paths.
const stored:{viewType:PhotoViewType;storagePath:string;mimeType:string;sizeBytes:number;originalName:string}[]=[];
try{
for(const view of ["FRONT","RIGHT","LEFT","BACK"] as PhotoViewType[]){const p=photos[view];
stored.push({viewType:view,storagePath:await savePhoto(id,view,p),mimeType:p.mime,sizeBytes:p.size,originalName:p.originalName});}

// 2. One transaction: duplicate check + application row + four photo rows (all or nothing).
const app=await prisma.$transaction(async tx=>{
// Serialise concurrent submissions for the same mobile / email so the duplicate check is reliable.
// Lock by mobile number
await tx.$queryRaw`
  WITH lock_result AS MATERIALIZED (
    SELECT pg_advisory_xact_lock(
      hashtext(${"app:m:" + input.mobile})::bigint
    )
  )
  SELECT 1 AS locked FROM lock_result
`;

// Lock by email
await tx.$queryRaw`
  WITH lock_result AS MATERIALIZED (
    SELECT pg_advisory_xact_lock(
      hashtext(${"app:e:" + input.email})::bigint
    )
  )
  SELECT 1 AS locked FROM lock_result
`;
const hired=await tx.staff.findFirst({where:{OR:[{mobileNumber:input.mobile},{email:input.email}]},select:{id:true}});
const hiredProfile=hired?null:await tx.staffProfile.findFirst({where:{OR:[{mobileNumber:input.mobile},{email:input.email}]},select:{id:true}});
if(hired||hiredProfile)throw conflict("You are already part of the Salem Bouncers team with this mobile number or email.");
const pending=await tx.application.findFirst({where:{status:"PENDING",OR:[{mobileNumber:input.mobile},{email:input.email}]},select:{applicationNo:true}});
if(pending)throw conflict(`You already have an application under review (${referenceNo(pending.applicationNo)}). Our team will contact you soon.`);
return tx.application.create({data:{
id,fullName:input.fullName,gender:input.gender==="Male"?"MALE":"FEMALE",mobileNumber:input.mobile,email:input.email,age:input.age,
address:input.address,preferredCategory:input.category,experience:input.experience,experienceYears:experienceYears(input.experience),
heightCm:input.height,weightKg:input.weight,additionalDetails:input.details,status:"PENDING",
photos:{create:stored}}});
});
return toSubmitted(app);
}catch(e){await removeApplicationFolder(id);throw e}}

/* ── Admin: list / detail ─────────────────────────────────────────────────── */
export async function listApplications(f:{status?:ApplicationStatus;gender?:"MALE"|"FEMALE";q?:string}={}){
const q=f.q?.trim();
const rows=await prisma.application.findMany({
where:{...(f.status?{status:f.status}:{}),...(f.gender?{gender:f.gender}:{}),
...(q?{OR:[{fullName:{contains:q,mode:"insensitive"}},{mobileNumber:{contains:q}},{email:{contains:q,mode:"insensitive"}},{preferredCategory:{contains:q,mode:"insensitive"}}]}:{})},
include:withPhotos,orderBy:{createdAt:"desc"},take:1000});
return rows.map(toApiApplication);}

export async function getApplication(id:string){
const a=await prisma.application.findUnique({where:{id},include:withPhotos});
if(!a)throw notFound("Application not found.");
return toApiApplication(a);}

export async function getApplicationPhotos(id:string){
const a=await prisma.application.findUnique({where:{id},select:{id:true}});
if(!a)throw notFound("Application not found.");
return (await getApplication(id)).photos;}

/* ── Admin: Accept / Hire ─────────────────────────────────────────────────────
   One transaction: PENDING → ACCEPTED and the Staff row are written together or not at all.
   Duplicate protection (repeated clicks, two admins at once, same person twice):
   • conditional update `WHERE status = 'PENDING'` — only the first request can move the row;
   • staff.application_id / mobile_number / email are UNIQUE in PostgreSQL. */
export async function acceptApplication(id:string,adminId:string){
try{
return await prisma.$transaction(async tx=>{
const a=await tx.application.findUnique({where:{id},include:{staff:{select:{id:true}},staffProfile:{select:{id:true}}}});
if(!a)throw notFound("Application not found.");
if(a.staff||a.staffProfile||a.status!=="PENDING")throw conflict(`${a.fullName}'s application is already ${STATUS_LABEL[a.status]}.`);
const normalizedEmail=a.email.trim().toLowerCase();
const [dupStaff,dupProfile]=await Promise.all([
tx.staff.findFirst({where:{OR:[{mobileNumber:a.mobileNumber},{email:normalizedEmail}]},select:{id:true}}),
tx.staffProfile.findFirst({where:{OR:[{applicationId:a.id},{mobileNumber:a.mobileNumber},{email:normalizedEmail}]},select:{id:true}}),
]);
if(dupStaff||dupProfile)throw conflict(`${a.fullName} is already on the Staff list (same application, mobile, or email). Duplicate not added.`);

const moved=await tx.application.updateMany({where:{id,status:"PENDING"},data:{status:"ACCEPTED",reviewedAt:new Date(),reviewedById:adminId}});
if(moved.count!==1)throw conflict(`${a.fullName}'s application was just updated by another admin. Please refresh.`);

const staff=await tx.staff.create({data:{
applicationId:a.id,fullName:a.fullName,gender:a.gender,mobileNumber:a.mobileNumber,email:normalizedEmail,category:a.preferredCategory,
experience:a.experience,experienceYears:a.experienceYears,heightCm:a.heightCm,weightKg:a.weightKg,address:a.address,status:"ACTIVE"},
include:{application:{include:{photos:true}}}});

const staffProfile=await tx.staffProfile.create({data:{
applicationId:a.id,
code:generateStaffCode(a.fullName),
displayName:a.fullName,
serviceCategory:a.preferredCategory,
gender:a.gender==="MALE"?"Male":"Female",
heightCm:a.heightCm,
weightKg:a.weightKg??null,
experienceYears:a.experienceYears,
specialization:null,
languages:null,
location:null,
description:a.additionalDetails??null,
mobileNumber:a.mobileNumber,
email:normalizedEmail,
consultancyPriceInr:null,
isAvailableForConsultancy:false,
isActive:false}});

const app=await tx.application.findUniqueOrThrow({where:{id},include:withPhotos});
return{application:toApiApplication(app),staff:toApiStaff(staff),staffProfileId:staffProfile.id,
message:`${a.fullName} accepted. Draft Staff profile created (inactive until completed in Staff).`};});
}catch(e){if(isUnique(e))throw conflict("This applicant is already on the Staff list. Duplicate not added.");throw e}}

/* ── Admin: Reject ─────────────────────────────────────────────────────────── */
export async function rejectApplication(id:string,adminId:string){
return prisma.$transaction(async tx=>{
const a=await tx.application.findUnique({where:{id},include:{staff:{select:{id:true}}}});
if(!a)throw notFound("Application not found.");
if(a.staff||a.status!=="PENDING")throw conflict(`${a.fullName}'s application is already ${STATUS_LABEL[a.status]}.`);
const moved=await tx.application.updateMany({where:{id,status:"PENDING"},data:{status:"REJECTED",reviewedAt:new Date(),reviewedById:adminId}});
if(moved.count!==1)throw conflict(`${a.fullName}'s application was just updated by another admin. Please refresh.`);
const app=await tx.application.findUniqueOrThrow({where:{id},include:withPhotos});
return{application:toApiApplication(app),message:`${a.fullName}'s application was rejected. The applicant was not added to Staff.`};});}
