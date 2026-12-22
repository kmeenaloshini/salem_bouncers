/* JSON shapes returned by the Salem Bouncers API (shared by server and browser code). */
export type ApiApplicationStatus="PENDING"|"ACCEPTED"|"REJECTED";
export type ApiPhotoView="FRONT"|"RIGHT"|"LEFT"|"BACK";
export type ApiGender="Male"|"Female";

export interface ApiPhoto{id:string;viewType:ApiPhotoView;url:string;mimeType:string;sizeBytes:number;originalName:string|null;createdAt:string}

export interface ApiApplication{
id:string;referenceNo:string;fullName:string;gender:ApiGender;mobileNumber:string;email:string;age:number;address:string;
preferredCategory:string;experience:string;experienceYears:number;heightCm:number;weightKg:number|null;additionalDetails:string|null;
status:ApiApplicationStatus;createdAt:string;updatedAt:string;reviewedAt:string|null;staffId:string|null;photos:ApiPhoto[]}

export interface ApiStaff{
id:string;applicationId:string;referenceNo:string;fullName:string;gender:ApiGender;mobileNumber:string;email:string;category:string;
experience:string;experienceYears:number;heightCm:number;weightKg:number|null;address:string;dailyRate:number|null;
status:"ACTIVE"|"INACTIVE";joinedAt:string;createdAt:string;updatedAt:string;photos:ApiPhoto[]}

/** Public (customer-facing) receipt after a successful submission — no admin data. */
export interface ApiSubmittedApplication{referenceNo:string;fullName:string;preferredCategory:string;mobileNumber:string;email:string;status:ApiApplicationStatus;createdAt:string}

export interface ApiErrorBody{error:{code:string;message:string;fields?:Record<string,string>}}

export const referenceNo=(applicationNo:number)=>`SB-APP-${1000+applicationNo}`;