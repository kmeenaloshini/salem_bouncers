import {requireAdmin} from "@/server/auth/requireAdmin";
import {listApplications} from "@/server/services/applicationService";
import {ok,route} from "@/server/http";
import {z} from "zod";

export const runtime="nodejs";
export const dynamic="force-dynamic";

const query=z.object({status:z.enum(["PENDING","ACCEPTED","REJECTED"]).optional(),gender:z.enum(["MALE","FEMALE"]).optional(),q:z.string().max(100).optional()});

/** GET /api/admin/applications?status=&gender=&q= — applications for the Admin Hire screen (newest first, with photos). */
export const GET=route(async(req:Request)=>{
await requireAdmin();
const sp=new URL(req.url).searchParams;
const f=query.parse({status:sp.get("status")?.toUpperCase()||undefined,gender:sp.get("gender")?.toUpperCase()||undefined,q:sp.get("q")||undefined});
return ok({applications:await listApplications(f)});});
