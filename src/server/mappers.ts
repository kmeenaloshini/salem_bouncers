import "server-only";
import type {Application,ApplicationPhoto,Staff} from "@prisma/client";
import {referenceNo,type ApiApplication,type ApiPhoto,type ApiStaff,type ApiSubmittedApplication} from "@/lib/api/types";

/* Database rows → API JSON. Photos are exposed only as admin-protected URLs, never as file paths. */
const ORDER={FRONT:0,RIGHT:1,LEFT:2,BACK:3} as const;
const gender=(g:"MALE"|"FEMALE")=>g==="MALE"?"Male" as const:"Female" as const;

export const toApiPhoto=(p:ApplicationPhoto):ApiPhoto=>({id:p.id,viewType:p.viewType,url:`/api/admin/photos/${p.id}`,mimeType:p.mimeType,sizeBytes:p.sizeBytes,originalName:p.originalName,createdAt:p.createdAt.toISOString()});
const photos=(ps:ApplicationPhoto[]=[])=>[...ps].sort((a,b)=>ORDER[a.viewType]-ORDER[b.viewType]).map(toApiPhoto);

export type ApplicationRow=Application&{photos?:ApplicationPhoto[];staff?:Pick<Staff,"id">|null};
export const toApiApplication=(a:ApplicationRow):ApiApplication=>({
id:a.id,referenceNo:referenceNo(a.applicationNo),fullName:a.fullName,gender:gender(a.gender),mobileNumber:a.mobileNumber,email:a.email,age:a.age,
address:a.address,preferredCategory:a.preferredCategory,experience:a.experience,experienceYears:a.experienceYears,heightCm:a.heightCm,weightKg:a.weightKg,
additionalDetails:a.additionalDetails,status:a.status,createdAt:a.createdAt.toISOString(),updatedAt:a.updatedAt.toISOString(),
reviewedAt:a.reviewedAt?.toISOString()??null,staffId:a.staff?.id??null,photos:photos(a.photos)});

export type StaffRow=Staff&{application:Application&{photos?:ApplicationPhoto[]}};
export const toApiStaff=(s:StaffRow):ApiStaff=>({
id:s.id,applicationId:s.applicationId,referenceNo:referenceNo(s.application.applicationNo),fullName:s.fullName,gender:gender(s.gender),mobileNumber:s.mobileNumber,
email:s.email,category:s.category,experience:s.experience,experienceYears:s.experienceYears,heightCm:s.heightCm,weightKg:s.weightKg,address:s.address,
dailyRate:s.dailyRate,status:s.status,joinedAt:s.joinedAt.toISOString(),createdAt:s.createdAt.toISOString(),updatedAt:s.updatedAt.toISOString(),photos:photos(s.application.photos)});

export const toSubmitted=(a:Application):ApiSubmittedApplication=>({referenceNo:referenceNo(a.applicationNo),fullName:a.fullName,preferredCategory:a.preferredCategory,
mobileNumber:a.mobileNumber,email:a.email,status:a.status,createdAt:a.createdAt.toISOString()});
