import "server-only";
import {z} from "zod";
import {APPLICATION_CATEGORIES,EXPERIENCE_OPTIONS} from "@/data/mock";

/* Server-side validation for the Customer Applications form.
   Mirrors the rules already enforced in the browser (required fields, ranges, 10-digit mobile,
   gender-specific categories, experience options) — the server never trusts the client. */

const text=(max:number)=>z.string().trim().max(max,`Must be ${max} characters or fewer.`);
const intIn = (min: number, max: number, label: string) =>
  z.coerce.number({
    error: `${label} must be a number.`,
  })
    .int(`${label} must be a whole number.`)
    .min(min, `${label} must be between ${min} and ${max}.`)
    .max(max, `${label} must be between ${min} and ${max}.`);

export const applicationSchema=z.object({
fullName:text(120).min(2,"Please enter your full name.").regex(/^[\p{L}][\p{L} .'-]*$/u,"Name can contain letters, spaces, dots, apostrophes and hyphens only."),
gender: z.enum(["Male", "Female"], {
  error: "Please choose Male or Female.",
}),
mobile:z.string().trim().regex(/^[0-9]{10}$/,"Enter a 10-digit mobile number."),
email:z.string().trim().toLowerCase().max(254).email("Enter a valid email address."),
age:intIn(18,60,"Age"),
address:text(500).min(5,"Please enter your address."),
category:text(80).min(1,"Please choose a bouncer category."),
experience:text(40).min(1,"Please choose your experience."),
height:intIn(120,230,"Height"),
weight:z.union([z.literal("").transform(()=>null),intIn(35,200,"Weight")]).optional().transform(v=>v??null),
details:text(2000).optional().transform(v=>v?v:null),
}).superRefine((d,ctx)=>{
if(!APPLICATION_CATEGORIES[d.gender].some(c=>c.name===d.category))
ctx.addIssue({code:"custom",path:["category"],message:`"${d.category}" is not a valid category for ${d.gender==="Male"?"Men":"Women"}.`});
if(!EXPERIENCE_OPTIONS.some(o=>o.label===d.experience))
ctx.addIssue({code:"custom",path:["experience"],message:"Please choose a valid experience option."});});

export type ApplicationInput=z.infer<typeof applicationSchema>;
export const experienceYears=(label:string)=>EXPERIENCE_OPTIONS.find(o=>o.label===label)?.years??0;

export const uuidSchema=z.string().uuid();

/* Admin Staff screen edits (only fields that exist on the Staff screen). */
export const staffUpdateSchema=z.object({
name:text(120).min(2,"Please enter a name.").optional(),
service:text(80).min(1).optional(),
height:intIn(120,230,"Height").optional(),
weight:intIn(35,200,"Weight").optional(),
price:z.coerce.number().int().min(0,"Price cannot be negative.").max(10_000_000).optional(),
active:z.boolean().optional(),
}).strict();
