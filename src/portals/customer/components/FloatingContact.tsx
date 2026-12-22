"use client";
 
import { FaWhatsapp, FaPhoneAlt } from "react-icons/fa";
 
export default function FloatingContact() {
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-3">
 
      {/* Original WhatsApp Icon */}
      <a
        href="https://wa.me/910000000000"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with us on WhatsApp"
        className="grid h-14 w-14 place-items-center rounded-full bg-[#25D366] text-white shadow-[0_5px_20px_rgba(37,211,102,0.4)] transition-all duration-300 hover:scale-110 hover:shadow-[0_5px_30px_rgba(37,211,102,0.65)]"
      >
        <FaWhatsapp size={30} />
      </a>
 
      {/* Original Phone Icon */}
      <a
        href="tel:+910000000000"
        aria-label="Call us"
        className="grid h-14 w-14 place-items-center rounded-full bg-[#D6A62C] text-black shadow-[0_5px_20px_rgba(214,166,44,0.4)] transition-all duration-300 hover:scale-110 hover:bg-[#F5D477] hover:shadow-[0_5px_30px_rgba(214,166,44,0.6)]"
      >
        <FaPhoneAlt size={23} />
      </a>
 
    </div>
  );
}