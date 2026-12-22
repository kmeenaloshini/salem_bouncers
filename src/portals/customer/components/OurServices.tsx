
"use client";

import Link from "next/link";
import Image from "next/image";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { fetchBookingCatalog, peekBookingCatalogCache } from "@/lib/api/booking-client";
import type { PublicServiceItem } from "@/types/booking-api";

const serviceImages: Record<string, string> = {
  "celebrity-vip-bouncers": "/videos/images/bouncers.png",
  "wedding-events": "/videos/images/wedding events.png",
  "stage-decoration": "/videos/images/stage decoration.png",
  "welcome-girls": "/videos/images/welcome girls.png",
  "lady-bouncers": "/videos/images/ladybouncer.png",
  pso: "/videos/images/pso.png",
};

const serviceLabels: Record<string, string> = {
  "celebrity-vip-bouncers": "EXCLUSIVE PROTECTION",
  "wedding-events": "SPECIAL OCCASIONS",
  "stage-decoration": "CREATIVE EXPERIENCES",
  "welcome-girls": "GUEST EXPERIENCE",
  "lady-bouncers": "PROFESSIONAL SECURITY",
  pso: "PERSONAL PROTECTION",
};

/* ==========================================
   REUSABLE ECHO TEXT
   Automatically plays once when visible
========================================== */

function EchoText({
  children,
  className = "",
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const text = String(children);

  const textRef = useRef<HTMLSpanElement | null>(null);
  const hasPlayed = useRef(false);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const element = textRef.current;

    if (!element || hasPlayed.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !hasPlayed.current) {
            hasPlayed.current = true;
            setIsVisible(true);
            observer.disconnect();
          }
        });
      },
      {
        threshold: 0.35,
        rootMargin: "0px 0px -30px 0px",
      }
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return (
    <span
      ref={textRef}
      className={`echo-text ${isVisible ? "is-visible" : ""} ${className}`}
      data-text={text}
      style={{ animationDelay: `${delay}ms` }}
    >
      {children}
    </span>
  );
}

/* ==========================================
   LUXURY CLICK-TO-SHATTER WORD
   Automatically plays once when visible
   Click still replays the animation
========================================== */

type ShatterPhase = "idle" | "shattered" | "reassembling";

function ShatterWord({
  word,
  gold = false,
}: {
  word: string;
  gold?: boolean;
}) {
  const [phase, setPhase] = useState<ShatterPhase>("idle");

  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const hasAutoPlayed = useRef(false);

  const restoreTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const joinTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleClick = () => {
    if (phase !== "idle") return;

    if (restoreTimer.current) {
      clearTimeout(restoreTimer.current);
    }

    if (joinTimer.current) {
      clearTimeout(joinTimer.current);
    }

    // 1. Break the word into glass pieces.
    setPhase("shattered");

    // 2. Start bringing the pieces back.
    restoreTimer.current = setTimeout(() => {
      setPhase("reassembling");

      // 3. Wait until all glass pieces have joined.
      joinTimer.current = setTimeout(() => {
        setPhase("idle");
        joinTimer.current = null;
        restoreTimer.current = null;
      }, 950);
    }, 1050);
  };

  // Automatically trigger the glass animation once on scroll.
  useEffect(() => {
    const element = buttonRef.current;

    if (!element || hasAutoPlayed.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !hasAutoPlayed.current) {
            hasAutoPlayed.current = true;
            handleClick();
            observer.disconnect();
          }
        });
      },
      {
        threshold: 0.5,
        rootMargin: "0px 0px -30px 0px",
      }
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (restoreTimer.current) {
        clearTimeout(restoreTimer.current);
      }

      if (joinTimer.current) {
        clearTimeout(joinTimer.current);
      }
    };
  }, []);

  return (
    <button
      ref={buttonRef}
      type="button"
      className={`shatter-word ${gold ? "gold-word" : "dark-word"} ${
        phase === "shattered" ? "is-shattered" : ""
      } ${phase === "reassembling" ? "is-reassembling" : ""}`}
      onClick={handleClick}
      aria-label={`Shatter ${word}`}
      title={`Click ${word} to shatter`}
      disabled={phase !== "idle"}
    >
      {word.split("").map((char, index) => {
        const fragmentStyle = {
          "--delay": `${index * 18}ms`,
        } as CSSProperties;

        return (
          <span className="shatter-letter" key={`${char}-${index}`}>
            <span className="letter-original">{char}</span>

            <span
              className="glass-fragment fragment-one"
              style={fragmentStyle}
            >
              {char}
            </span>

            <span
              className="glass-fragment fragment-two"
              style={fragmentStyle}
            >
              {char}
            </span>

            <span
              className="glass-fragment fragment-three"
              style={fragmentStyle}
            >
              {char}
            </span>

            <span
              className="glass-fragment fragment-four"
              style={fragmentStyle}
            >
              {char}
            </span>
          </span>
        );
      })}
    </button>
  );
}

/* ==========================================
   SERVICE CARD
========================================== */

function ElectricServiceCard({
  service,
  index,
}: {
  service: PublicServiceItem;
  index: number;
}) {
  return (
    <Link
      href={`/customer/services#${service.slug}`}
      className="electric-card group relative isolate overflow-hidden rounded-2xl border border-white/10 bg-[#151515] transition-all duration-500 hover:-translate-y-3 hover:border-[#FF5A1F] hover:shadow-[0_0_15px_#FF1E1E,0_0_35px_rgba(255,90,31,0.65),0_0_65px_rgba(255,176,0,0.4)]"
    >
      <div className="relative h-64 overflow-hidden">
        <Image
          src={serviceImages[service.slug] || "/videos/images/bouncers.png"}
          alt={service.name}
          fill
          priority={index === 0}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-cover transition-transform duration-700 group-hover:scale-110"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />

        <span className="absolute left-5 top-5 rounded-full border border-[#E6B325]/50 bg-black/60 px-4 py-2 text-xs font-bold tracking-widest text-[#E6B325] backdrop-blur-md">
          SERVICE {String(index + 1).padStart(2, "0")}
        </span>

        <div className="absolute bottom-5 left-5 grid h-14 w-14 place-items-center rounded-xl border border-[#E6B325]/50 bg-black/70 text-3xl backdrop-blur-md transition-all duration-500 group-hover:scale-110 group-hover:bg-[#E6B325]">
          <span className="transition-all group-hover:scale-110">
            {service.icon}
          </span>
        </div>

        <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/10 to-transparent transition-transform duration-1000 group-hover:translate-x-full" />
      </div>

      <div className="relative p-6">
        <p className="mb-3 text-[10px] font-bold tracking-[0.2em] text-[#D6A62C]">
          {serviceLabels[service.slug] || "OUR SERVICES"}
        </p>

        <h3 className="text-xl font-bold text-white transition-colors duration-300 group-hover:text-[#FFB000]">
          <EchoText delay={index * 100}>{service.name}</EchoText>
        </h3>

        <p className="mt-3 min-h-[60px] text-sm leading-6 text-stone-400">
          {service.description}
        </p>

        <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-5">
          <span className="text-sm font-semibold text-[#FFB000]">
            Explore Service
          </span>

          <span className="grid h-9 w-9 place-items-center rounded-full border border-[#FF5A1F]/50 text-[#FF5A1F] transition-all duration-300 group-hover:translate-x-1 group-hover:bg-[#FF5A1F] group-hover:text-black">
            →
          </span>
        </div>

        <div className="absolute bottom-0 left-0 h-[2px] w-0 bg-gradient-to-r from-[#FF1E1E] via-[#FF5A1F] to-[#FFB000] transition-all duration-500 group-hover:w-full" />
      </div>

      <div className="electric-border pointer-events-none absolute inset-0 z-20 rounded-2xl" />
    </Link>
  );
}

/* ==========================================
   OUR SERVICES SECTION
========================================== */

export default function OurServices() {
  const [services, setServices] = useState<PublicServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadServices = useCallback(async (signal?: AbortSignal) => {
    const cached = peekBookingCatalogCache({ servicesOnly: true });
    if (cached) {
      setServices(cached.data.services);
      setError(null);
      setLoading(false);
      if (!cached.isStale) return;
    } else {
      setLoading(true);
      setError(null);
    }

    try {
      const catalog = await fetchBookingCatalog(
        signal,
        { servicesOnly: true },
        { forceRefresh: Boolean(cached?.isStale) },
      );
      if (signal?.aborted) return;
      setServices(catalog.services);
      setError(null);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      if (!cached) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not load services.",
        );
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadServices(controller.signal);
    return () => controller.abort();
  }, [loadServices]);

  return (
    <section className="relative overflow-hidden bg-[#E8DDCE] px-4 py-20 text-black sm:px-6 lg:py-28">
      {/* Background glow */}
      <div className="pointer-events-none absolute -left-40 top-20 h-80 w-80 rounded-full bg-yellow-600/10 blur-[120px]" />
      <div className="pointer-events-none absolute -right-40 bottom-10 h-80 w-80 rounded-full bg-amber-500/10 blur-[120px]" />

      <div className="relative mx-auto max-w-7xl">
        {/* SECTION HEADING */}
        <div className="mx-auto mb-14 max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-3 rounded-full border border-[#C99A32]/40 bg-[#C99A32]/10 px-5 py-2">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#E6B325]" />

            <span className="text-xs font-semibold tracking-[0.25em] text-[#9B741D]">
              WHAT WE OFFER
            </span>
          </div>

          {/* AUTO GLASS SHATTER + CLICK TO REPLAY */}
          <h2 className="shatter-heading text-4xl font-bold sm:text-5xl lg:text-6xl">
            <ShatterWord word="Our" />
            <ShatterWord word="Services" gold />
          </h2>

          <p className="mt-5 text-sm leading-7 text-stone-600 sm:text-base">
            From elite personal protection to unforgettable event experiences,
            we deliver professionalism, elegance and security at every occasion.
          </p>

          <div className="mx-auto mt-7 h-[2px] w-24 bg-gradient-to-r from-transparent via-[#E6B325] to-transparent" />
        </div>

        {/* SERVICE CARDS */}
        {loading ? (
          <div className="py-12 text-center text-sm font-medium text-stone-700">
            Loading services…
          </div>
        ) : error ? (
          <div className="py-12 text-center">
            <p className="text-sm text-stone-700">{error}</p>
            <button
              type="button"
              onClick={() => void loadServices()}
              className="mt-4 rounded-full bg-[#E6B325] px-6 py-2.5 text-xs font-bold uppercase text-black"
            >
              Retry
            </button>
          </div>
        ) : services.length === 0 ? (
          <div className="py-12 text-center text-sm text-stone-700">
            No active services available right now.
          </div>
        ) : (
          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service, index) => (
              <ElectricServiceCard
                key={service.id}
                service={service}
                index={index}
              />
            ))}
          </div>
        )}

        {/* ENQUIRY BUTTON */}
        <div className="mt-16 text-center">
          <p className="mb-5 text-sm text-stone-600">
            Need professional security or event management services?
          </p>

          <Link
            href="/customer/booking"
            className="inline-flex items-center gap-3 rounded-full bg-[#E6B325] px-9 py-4 text-sm font-bold text-black transition-all duration-300 hover:-translate-y-1 hover:bg-[#F5CD62] hover:shadow-[0_10px_35px_rgba(230,179,37,0.25)]"
          >
            Enquire Now <span>→</span>
          </Link>
        </div>
      </div>

      <style jsx global>{`
        @property --electric-angle {
          syntax: "<angle>";
          initial-value: 0deg;
          inherits: false;
        }

        /* =================================
           LUXURY GLASS SHATTER HEADING
        ================================= */

        .shatter-heading {
          display: flex;
          align-items: center;
          justify-content: center;
          flex-wrap: wrap;
          gap: 0.2em;
        }

        .shatter-word {
          position: relative;
          display: inline-flex;
          padding: 0;
          border: 0;
          background: transparent;
          font: inherit;
          line-height: 1.2;
          cursor: pointer;
          user-select: none;
          -webkit-tap-highlight-color: transparent;
        }

        .shatter-word:focus-visible {
          outline: 2px solid #c99a32;
          outline-offset: 7px;
          border-radius: 4px;
        }

        .dark-word {
          color: #171717;
        }

        .gold-word {
          color: #b8860b;
        }

        .shatter-letter {
          position: relative;
          display: inline-block;
          white-space: pre;
          transform-style: preserve-3d;
        }

        .letter-original {
          display: inline-block;
          transition: opacity 120ms ease;
        }

        /* Reflective champagne glass */
        .glass-fragment {
          position: absolute;
          inset: 0;
          display: inline-block;
          opacity: 0;
          pointer-events: none;
          color: transparent;

          background: linear-gradient(
            135deg,
            #ffffff 0%,
            #fff8df 12%,
            #d8b65c 25%,
            #ffffff 38%,
            #b8860b 52%,
            #fff0c2 67%,
            #6e4810 82%,
            #ffffff 100%
          );

          background-size: 220% 220%;
          background-position: center;

          background-clip: text;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;

          filter:
            drop-shadow(0 0 2px #ffffff)
            drop-shadow(0 0 5px rgba(201, 154, 50, 0.95))
            drop-shadow(0 2px 5px rgba(65, 43, 10, 0.7));

          will-change: transform, opacity, filter;
        }

        /* Four different glass shapes */
        .fragment-one {
          clip-path: polygon(0 0, 100% 0, 48% 48%, 0 65%);
        }

        .fragment-two {
          clip-path: polygon(100% 0, 100% 100%, 48% 48%);
        }

        .fragment-three {
          clip-path: polygon(0 65%, 48% 48%, 55% 100%, 0 100%);
        }

        .fragment-four {
          clip-path: polygon(48% 48%, 100% 100%, 55% 100%);
        }

        /* Golden impact flash */
        .shatter-word::after {
          content: "";
          position: absolute;
          inset: -18px -12px;
          border-radius: 50%;
          pointer-events: none;
          opacity: 0;

          background: radial-gradient(
            ellipse,
            rgba(255, 248, 215, 0.95) 0%,
            rgba(230, 179, 37, 0.5) 25%,
            rgba(201, 154, 50, 0.16) 48%,
            transparent 72%
          );

          transform: scale(0.3);
        }

        .shatter-word.is-shattered::after {
          animation: glass-impact-flash 650ms ease-out forwards;
        }

        .shatter-word.is-reassembling::after {
          opacity: 0;
          animation: glass-joining-shine 850ms ease-out forwards;
        }

        @keyframes glass-impact-flash {
          0% {
            opacity: 0;
            transform: scale(0.3);
          }
          25% {
            opacity: 1;
            transform: scale(1.2);
          }
          100% {
            opacity: 0;
            transform: scale(2);
          }
        }

        /* Original letters stay hidden during both phases */
        .shatter-word.is-shattered .letter-original,
        .shatter-word.is-reassembling .letter-original {
          opacity: 0;
        }

        /* =================================
           PHASE 1: GLASS EXPLOSION
        ================================= */

        .shatter-word.is-shattered .glass-fragment {
          opacity: 1;
        }

        .shatter-word.is-shattered .fragment-one {
          animation: luxury-shard-one 900ms
            cubic-bezier(0.12, 0.75, 0.2, 1) forwards;
          animation-delay: var(--delay);
        }

        .shatter-word.is-shattered .fragment-two {
          animation: luxury-shard-two 900ms
            cubic-bezier(0.12, 0.75, 0.2, 1) forwards;
          animation-delay: var(--delay);
        }

        .shatter-word.is-shattered .fragment-three {
          animation: luxury-shard-three 900ms
            cubic-bezier(0.12, 0.75, 0.2, 1) forwards;
          animation-delay: var(--delay);
        }

        .shatter-word.is-shattered .fragment-four {
          animation: luxury-shard-four 900ms
            cubic-bezier(0.12, 0.75, 0.2, 1) forwards;
          animation-delay: var(--delay);
        }

        @keyframes luxury-shard-one {
          0% {
            opacity: 0;
            transform: translate(0, 0) rotate(0) scale(1);
          }
          12% {
            opacity: 1;
            filter: drop-shadow(0 0 10px #fff)
              drop-shadow(0 0 15px #c99a32);
          }
          45% {
            opacity: 1;
            transform: translate(-35px, -45px) rotate(-55deg) scale(1.35);
          }
          75% {
            opacity: 0.9;
          }
          100% {
            opacity: 0.12;
            transform: translate(-95px, -105px) rotate(-155deg) scale(0.3);
          }
        }

        @keyframes luxury-shard-two {
          0% {
            opacity: 0;
            transform: translate(0, 0) rotate(0) scale(1);
          }
          12% {
            opacity: 1;
          }
          45% {
            opacity: 1;
            transform: translate(40px, -40px) rotate(65deg) scale(1.3);
          }
          75% {
            opacity: 0.9;
          }
          100% {
            opacity: 0.12;
            transform: translate(105px, -90px) rotate(160deg) scale(0.3);
          }
        }

        @keyframes luxury-shard-three {
          0% {
            opacity: 0;
            transform: translate(0, 0) rotate(0) scale(1);
          }
          12% {
            opacity: 1;
          }
          45% {
            opacity: 1;
            transform: translate(-40px, 40px) rotate(70deg) scale(1.35);
          }
          75% {
            opacity: 0.9;
          }
          100% {
            opacity: 0.12;
            transform: translate(-100px, 105px) rotate(170deg) scale(0.25);
          }
        }

        @keyframes luxury-shard-four {
          0% {
            opacity: 0;
            transform: translate(0, 0) rotate(0) scale(1);
          }
          12% {
            opacity: 1;
          }
          45% {
            opacity: 1;
            transform: translate(40px, 45px) rotate(-65deg) scale(1.3);
          }
          75% {
            opacity: 0.9;
          }
          100% {
            opacity: 0.12;
            transform: translate(105px, 110px) rotate(-170deg) scale(0.3);
          }
        }

        /* =================================
           PHASE 2: GLASS REASSEMBLY
        ================================= */

        .shatter-word.is-reassembling .glass-fragment {
          opacity: 1;
        }

        .shatter-word.is-reassembling .fragment-one {
          animation: glass-join-one 760ms
            cubic-bezier(0.18, 0.85, 0.25, 1) forwards;
          animation-delay: var(--delay);
        }

        .shatter-word.is-reassembling .fragment-two {
          animation: glass-join-two 760ms
            cubic-bezier(0.18, 0.85, 0.25, 1) forwards;
          animation-delay: var(--delay);
        }

        .shatter-word.is-reassembling .fragment-three {
          animation: glass-join-three 760ms
            cubic-bezier(0.18, 0.85, 0.25, 1) forwards;
          animation-delay: var(--delay);
        }

        .shatter-word.is-reassembling .fragment-four {
          animation: glass-join-four 760ms
            cubic-bezier(0.18, 0.85, 0.25, 1) forwards;
          animation-delay: var(--delay);
        }

        /* Top-left shard flies back */
        @keyframes glass-join-one {
          0% {
            opacity: 0.12;
            transform: translate(-95px, -105px) rotate(-155deg) scale(0.3);
          }
          35% {
            opacity: 1;
            transform: translate(-45px, -50px) rotate(-90deg) scale(0.85);
          }
          70% {
            opacity: 1;
            filter: drop-shadow(0 0 12px #ffffff)
              drop-shadow(0 0 16px #d8b65c);
            transform: translate(-5px, -5px) rotate(-8deg) scale(1.12);
          }
          88% {
            opacity: 1;
            transform: translate(1px, 0) rotate(2deg) scale(0.98);
          }
          100% {
            opacity: 0;
            transform: translate(0, 0) rotate(0deg) scale(1);
          }
        }

        /* Top-right shard flies back */
        @keyframes glass-join-two {
          0% {
            opacity: 0.12;
            transform: translate(105px, -90px) rotate(160deg) scale(0.3);
          }
          35% {
            opacity: 1;
            transform: translate(48px, -42px) rotate(90deg) scale(0.85);
          }
          70% {
            opacity: 1;
            filter: drop-shadow(0 0 12px #ffffff)
              drop-shadow(0 0 16px #d8b65c);
            transform: translate(5px, -4px) rotate(8deg) scale(1.12);
          }
          88% {
            opacity: 1;
            transform: translate(-1px, 0) rotate(-2deg) scale(0.98);
          }
          100% {
            opacity: 0;
            transform: translate(0, 0) rotate(0deg) scale(1);
          }
        }

        /* Bottom-left shard flies back */
        @keyframes glass-join-three {
          0% {
            opacity: 0.12;
            transform: translate(-100px, 105px) rotate(170deg) scale(0.25);
          }
          35% {
            opacity: 1;
            transform: translate(-45px, 48px) rotate(95deg) scale(0.85);
          }
          70% {
            opacity: 1;
            filter: drop-shadow(0 0 12px #ffffff)
              drop-shadow(0 0 16px #d8b65c);
            transform: translate(-4px, 5px) rotate(-8deg) scale(1.12);
          }
          88% {
            opacity: 1;
            transform: translate(1px, -1px) rotate(2deg) scale(0.98);
          }
          100% {
            opacity: 0;
            transform: translate(0, 0) rotate(0deg) scale(1);
          }
        }

        /* Bottom-right shard flies back */
        @keyframes glass-join-four {
          0% {
            opacity: 0.12;
            transform: translate(105px, 110px) rotate(-170deg) scale(0.3);
          }
          35% {
            opacity: 1;
            transform: translate(48px, 50px) rotate(-95deg) scale(0.85);
          }
          70% {
            opacity: 1;
            filter: drop-shadow(0 0 12px #ffffff)
              drop-shadow(0 0 16px #d8b65c);
            transform: translate(5px, 4px) rotate(8deg) scale(1.12);
          }
          88% {
            opacity: 1;
            transform: translate(-1px, 1px) rotate(-2deg) scale(0.98);
          }
          100% {
            opacity: 0;
            transform: translate(0, 0) rotate(0deg) scale(1);
          }
        }

        /* Golden-white shine when the glass locks together */
        .shatter-word.is-reassembling::after {
          background: linear-gradient(
            110deg,
            transparent 10%,
            rgba(255, 255, 255, 0.95) 43%,
            rgba(255, 226, 145, 0.95) 50%,
            rgba(255, 255, 255, 0.85) 57%,
            transparent 90%
          );

          border-radius: 0;
          inset: -10px -15px;
          transform: translateX(-120%);
        }

        @keyframes glass-joining-shine {
          0% {
            opacity: 0;
            transform: translateX(-120%);
          }
          25% {
            opacity: 1;
          }
          75% {
            opacity: 0.9;
          }
          100% {
            opacity: 0;
            transform: translateX(120%);
          }
        }

        /* =================================
           ECHO TEXT
           Starts when each title enters view
        ================================= */

        .echo-text {
          position: relative;
          display: inline-block;
          isolation: isolate;
        }

        .echo-text.is-visible {
          animation: echo-main-in 1.1s
            cubic-bezier(0.16, 1, 0.3, 1) both;
        }

        .echo-text::before,
        .echo-text::after {
          content: attr(data-text);
          position: absolute;
          inset: 0;
          pointer-events: none;
          white-space: nowrap;
          z-index: -1;
          opacity: 0;
        }

        .echo-text::before {
          color: #b8860b;
        }

        .echo-text::after {
          color: #ffffff;
        }

        .echo-text.is-visible::before {
          animation: echo-trail-left 1.25s
            cubic-bezier(0.16, 1, 0.3, 1) both;
          animation-delay: inherit;
        }

        .echo-text.is-visible::after {
          animation: echo-trail-right 1.25s
            cubic-bezier(0.16, 1, 0.3, 1) both;
          animation-delay: inherit;
        }

        @keyframes echo-main-in {
          0% {
            opacity: 0;
            filter: blur(5px);
            transform: translateY(8px);
          }
          45% {
            opacity: 0.75;
            filter: blur(1px);
          }
          100% {
            opacity: 1;
            filter: blur(0);
            transform: translateY(0);
          }
        }

        @keyframes echo-trail-left {
          0% {
            opacity: 0;
            transform: translate(-24px, 0);
            filter: blur(5px);
          }
          25% {
            opacity: 0.7;
            transform: translate(-15px, 0);
            filter: blur(2px);
          }
          65% {
            opacity: 0.35;
            transform: translate(-6px, 0);
            filter: blur(1px);
          }
          100% {
            opacity: 0;
            transform: translate(0, 0);
            filter: blur(0);
          }
        }

        @keyframes echo-trail-right {
          0% {
            opacity: 0;
            transform: translate(24px, 0);
            filter: blur(5px);
          }
          25% {
            opacity: 0.65;
            transform: translate(15px, 0);
            filter: blur(2px);
          }
          65% {
            opacity: 0.3;
            transform: translate(6px, 0);
            filter: blur(1px);
          }
          100% {
            opacity: 0;
            transform: translate(0, 0);
            filter: blur(0);
          }
        }

        /* Keep the original hover replay effect */
        .electric-card:hover .echo-text::before {
          animation: echo-trail-left 0.85s
            cubic-bezier(0.16, 1, 0.3, 1) both;
        }

        .electric-card:hover .echo-text::after {
          animation: echo-trail-right 0.85s
            cubic-bezier(0.16, 1, 0.3, 1) both;
        }

        .electric-card:hover .echo-text {
          animation: echo-main-in 0.85s
            cubic-bezier(0.16, 1, 0.3, 1) both;
        }

        /* =================================
           RED + GOLD ELECTRIC BORDER
        ================================= */

        .electric-card {
          isolation: isolate;
        }

        .electric-border {
          padding: 2px;
          opacity: 0.85;

          background: conic-gradient(
            from var(--electric-angle),
            transparent 0deg,
            #ff1e1e 25deg,
            #ff3b1f 50deg,
            #ff5a1f 75deg,
            #ff8c00 100deg,
            #ffb000 125deg,
            #ffe08a 145deg,
            #ffffff 155deg,
            transparent 180deg,
            transparent 210deg,
            #ff1e1e 240deg,
            #ff5a1f 270deg,
            #ff8c00 300deg,
            #ffb000 325deg,
            transparent 350deg
          );

          -webkit-mask:
            linear-gradient(#fff 0 0) content-box,
            linear-gradient(#fff 0 0);

          -webkit-mask-composite: xor;
          mask-composite: exclude;

          animation: electric-border-spin 2.5s linear infinite;

          filter:
            drop-shadow(0 0 5px #ff1e1e)
            drop-shadow(0 0 10px rgba(255, 90, 31, 0.65))
            drop-shadow(0 0 15px rgba(255, 176, 0, 0.35));

          transition: all 300ms ease;
        }

        .electric-card:hover .electric-border {
          opacity: 1;
          animation-duration: 0.9s;

          filter:
            drop-shadow(0 0 8px #ff1e1e)
            drop-shadow(0 0 16px #ff5a1f)
            drop-shadow(0 0 25px rgba(255, 176, 0, 0.9));
        }

        @keyframes electric-border-spin {
          from {
            --electric-angle: 0deg;
          }
          to {
            --electric-angle: 360deg;
          }
        }

        /* REDUCED MOTION */
        @media (prefers-reduced-motion: reduce) {
          .electric-border,
          .echo-text,
          .echo-text::before,
          .echo-text::after,
          .glass-fragment,
          .shatter-word::after {
            animation: none !important;
          }

          .shatter-word.is-shattered .letter-original,
          .shatter-word.is-reassembling .letter-original {
            opacity: 1;
          }

          .shatter-word.is-shattered .glass-fragment,
          .shatter-word.is-reassembling .glass-fragment {
            opacity: 0;
          }
        }
      `}</style>
    </section>
  );
}
