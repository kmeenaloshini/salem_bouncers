"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { FaWhatsapp } from "react-icons/fa";
import { FiPhone } from "react-icons/fi";

const LINKS = [
  ["/customer", "Home"],
  ["/customer/services", "Services"],
  ["/customer/team", "Our Team"],
  ["/customer/applications", "Applications"],
  ["/customer/gallery", "Gallery"],
  ["/customer/about", "About"],
  ["/customer/contact", "Contact"],
  ["/customer/track", "Track Booking"],
];

const PHONE_NUMBER = "91YOURNUMBER";

export default function Header() {
  const p = usePathname();
  const [o, setO] = useState(false);

  return (
    <header className="sticky top-0 z-50 bg-[#75602F] text-white shadow-lg">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">

        {/* SALEM BOUNCERS LOGO */}
        <Link
          href="/customer"
          onClick={() => setO(false)}
          className="relative z-10 flex shrink-0 items-center gap-2"
        >
          <div className="relative flex h-[48px] w-[48px] shrink-0 items-center justify-center">
            <Image
              src="/videos/images/salem-bouncers-logo.png"
              alt="Salem Bouncers Logo"
              width={200}
              height={200}
              priority
              className="h-full w-full scale-[1.8] object-contain drop-shadow-[0_0_12px_rgba(212,160,23,0.35)]"
            />
          </div>

          <span className="font-display text-base font-bold uppercase tracking-wider text-white sm:text-lg">
            Salem <span className="text-[#F3C66D]">Bouncers</span>
          </span>
        </Link>

        {/* MOBILE MENU BUTTON */}
        <button
          type="button"
          className="rounded-lg border border-[#E9A12A]/60 bg-[#263B3C]/20 px-3 py-1.5 text-lg text-white transition hover:bg-[#E9A12A] hover:text-[#252525] lg:hidden"
          onClick={() => setO(!o)}
          aria-label="Toggle navigation menu"
          aria-expanded={o}
        >
          {o ? "✕" : "☰"}
        </button>

        {/* NAVIGATION */}
        <nav
          className={`${
            o ? "flex" : "hidden"
          } absolute left-0 right-0 top-16 flex-col gap-1 border-t border-[#E9A12A]/30 bg-[#75602F] p-3 shadow-xl lg:static lg:flex lg:flex-row lg:items-center lg:gap-1 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none`}
        >
          {LINKS.map(([h, t]) => (
            <Link
              key={h}
              href={h}
              onClick={() => setO(false)}
              className={`rounded-lg px-2.5 py-1.5 text-sm font-semibold transition-all duration-300 hover:bg-[#E9A12A]/20 hover:text-[#FFE1A0] ${
                p === h
                  ? "bg-[#E9A12A] text-[#252525] shadow-md"
                  : "text-white/90"
              }`}
            >
              {t}
            </Link>
          ))}

          {/* WHATSAPP AND PHONE */}
          <div className="mt-2 flex items-center gap-2 lg:ml-2 lg:mt-0">
            <a
              href={`https://wa.me/${PHONE_NUMBER}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Chat with Salem Bouncers on WhatsApp"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-green-400/70 bg-[#263B3C]/20 text-green-300 transition hover:bg-green-500 hover:text-white"
            >
              <FaWhatsapp size={21} />
            </a>

            <a
              href={`tel:+${PHONE_NUMBER}`}
              aria-label="Call Salem Bouncers"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E9A12A] bg-[#263B3C]/20 text-[#FFE1A0] transition hover:bg-[#E9A12A] hover:text-[#252525]"
            >
              <FiPhone size={18} />
            </a>
          </div>

          {/* BOOK NOW */}
          <Link
            href="/customer/booking"
            onClick={() => setO(false)}
            className="mt-2 flex items-center justify-center rounded-lg border border-[#F3C66D] bg-[#E9A12A] px-4 py-1.5 text-sm font-bold text-[#252525] shadow-md transition-all duration-300 hover:bg-[#F3C66D] lg:ml-2 lg:mt-0"
          >
            Book Now
          </Link>
        </nav>
      </div>
    </header>
  );
}