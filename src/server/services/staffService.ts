import "server-only";
import { prisma } from "@/server/db/prisma";
import { notFound } from "@/server/lib/errors";
import {toApiStaff} from "@/server/mappers";
import type {z} from "zod";
import type {staffUpdateSchema} from "@/server/validation/application";

const include={application:{include:{photos:true}}} as const;

/** Hired bouncers. Only ACCEPTED applications ever have a staff row, so rejected applicants can never appear here. */
export async function listStaff(){
const rows=await prisma.staff.findMany({where:{application:{status:"ACCEPTED"}},include,orderBy:{joinedAt:"desc"}});
return rows.map(toApiStaff);}

export async function getStaff(id:string){
const s=await prisma.staff.findUnique({where:{id},include});
if(!s)throw notFound("Staff member not found.");
return toApiStaff(s);}

export async function updateStaff(id:string,p:z.infer<typeof staffUpdateSchema>){
const exists=await prisma.staff.findUnique({where:{id},select:{id:true}});
if(!exists)throw notFound("Staff member not found.");
const s=await prisma.staff.update({where:{id},include,data:{
...(p.name!==undefined?{fullName:p.name}:{}),...(p.service!==undefined?{category:p.service}:{}),
...(p.height!==undefined?{heightCm:p.height}:{}),...(p.weight!==undefined?{weightKg:p.weight}:{}),
...(p.price!==undefined?{dailyRate:p.price||null}:{}),...(p.active!==undefined?{status:p.active?"ACTIVE":"INACTIVE"}:{})}});
return toApiStaff(s);}
