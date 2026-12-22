export interface Service{slug:string;icon:string;name:string;text:string}
/* id is a number for the built-in demo profiles and the database UUID (string) for bouncers hired through the Hire screen. */
export interface Staff {
  id: number|string;
  name: string;
  image: string | null;
  service: string;
  gender: string;
  height: number;
  weight: number | null;
  exp: number;
  spec: string | null;
  lang: string | null;
  loc: string | null;
  price: number;
  model: string;
  
  hired?: boolean;
  mobile?: string;
  email?: string;
  active?:boolean;
  applicationRef?:string;
  photos?:ApplicationPhotos
}
export interface Booking{id:string;customer:string;service:string;date:string;status:string}
export interface Customer{name:string;phone:string;enquiries:number;bookings:number}
/* id = display reference (SB-APP-1001); uuid = PostgreSQL primary key used by the API. */
export interface Application{id:string;uuid?:string;fullName:string;gender:"Male"|"Female";mobile:string;email:string;age:number;address:string;category:string;experience:string;expYears:number;height:number;weight:number;details:string;date:string;createdAt?:string;status:"Pending"|"Accepted"|"Rejected";photos?:ApplicationPhotos;staffId?:string|null}

/* Four-side applicant photographs. Values are image URLs: admin-protected API URLs for saved
   applications, or browser object URLs for files the applicant has just picked. */
export type PhotoSide="front"|"right"|"left"|"back";
export type ApplicationPhotos=Partial<Record<PhotoSide,string>>;
