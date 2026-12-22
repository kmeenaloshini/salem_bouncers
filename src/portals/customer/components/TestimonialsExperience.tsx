
"use client";

import { useEffect, useRef, useState } from "react";
import FallingText from "@/portals/customer/components/FallingText";

const testimonials = [
  {
    id: "01",
    category: "WEDDING SECURITY",
    name: "Rahul M.",
    role: "Wedding Event Client",
    quote:
      "Professional and punctual team. Their security arrangements helped our wedding celebration run smoothly. The staff were disciplined, well-presented and very supportive.",
    location: "Salem, Tamil Nadu",
    rating: 5,
    initials: "RM",
  },
  {
    id: "02",
    category: "FESTIVAL SECURITY",
    name: "Anitha C.",
    role: "College Event Organiser",
    quote:
      "The team handled our college fest with excellent coordination. The female security staff were professional, attentive and respectful throughout the event.",
    location: "Tamil Nadu",
    rating: 5,
    initials: "AC",
  },
  {
    id: "03",
    category: "VIP PROTECTION",
    name: "Studio 9 Events",
    role: "Event Management Team",
    quote:
      "We appreciated the team's professional approach and crowd management. Their presence helped us coordinate the event with confidence.",
    location: "Salem, Tamil Nadu",
    rating: 5,
    initials: "S9",
  },
  {
    id: "04",
    category: "LIVE EVENT SECURITY",
    name: "Event Partner",
    role: "Live Event Organiser",
    quote:
      "The security team maintained excellent coordination during our live event. Their disciplined approach made the arrangements easier to manage.",
    location: "Tamil Nadu",
    rating: 5,
    initials: "EP",
  },
];

export default function TestimonialsExperience() {
  const [active, setActive] = useState(0);
  const [hasEntered, setHasEntered] = useState(false);

  const sectionRef = useRef<HTMLElement | null>(null);
  const hasPlayed = useRef(false);

  const selected = testimonials[active];

  useEffect(() => {
    const section = sectionRef.current;

    if (!section || hasPlayed.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasPlayed.current) {
          hasPlayed.current = true;
          setHasEntered(true);
          observer.disconnect();
        }
      },
      {
        threshold: 0.15,
      }
    );

    observer.observe(section);

    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      className={`testimonial-entrance relative isolate overflow-hidden bg-[#080808] px-4 py-24 text-white sm:px-6 lg:py-32 ${
        hasEntered ? "testimonial-visible" : ""
      }`}
    >
      {/* CINEMATIC VIDEO BACKGROUND */}

      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <video
          className="absolute inset-0 h-full w-full object-cover"
          src="/videos/comments-background.mp4"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
        />

        <div className="absolute inset-0 bg-black/65" />

        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/30 to-black/80" />

        <div className="absolute -left-40 top-20 h-96 w-96 rounded-full bg-[#D6A62C]/10 blur-[140px]" />

        <div className="absolute -right-40 bottom-0 h-96 w-96 rounded-full bg-amber-500/10 blur-[140px]" />
      </div>

      {/* MAIN CONTENT */}

      <div className="relative z-10 mx-auto max-w-7xl">

        {/* HEADING */}

        <div className="testimonial-heading mb-16 text-center">
          <div className="mb-5 inline-flex items-center gap-3 rounded-full border border-[#D6A62C]/40 bg-black/40 px-5 py-2 backdrop-blur-md">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#E6B325]" />

            <span className="text-[10px] font-bold tracking-[0.3em] text-[#E6B325]">
              TRUST BUILT THROUGH EXPERIENCE
            </span>
          </div>

          <h2 className="text-4xl font-black tracking-tight sm:text-5xl lg:text-6xl">
            The Security
            <span className="block text-[#E6B325]">
              Experience
            </span>
          </h2>

          <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-stone-300 sm:text-base">
            Every event has a story. Explore feedback from clients and event
            partners about their experience with our team.
          </p>

          <div className="mx-auto mt-8 h-[2px] w-24 bg-gradient-to-r from-transparent via-[#E6B325] to-transparent" />
        </div>

        {/* REVIEW SHOWCASE */}

        <div className="testimonial-showcase grid gap-7 lg:grid-cols-[1.5fr_0.8fr]">

          {/* FEATURED CUSTOMER REVIEW CARD */}

          <div
            key={selected.id}
            className="gold-review-card group relative isolate flex min-h-[430px] flex-col justify-between overflow-hidden rounded-3xl border border-[#D6A62C]/50 bg-[#080808] p-7 shadow-[0_20px_80px_rgba(214,166,44,0.15)] transition-all duration-500 hover:border-[#FFE08A] hover:shadow-[0_20px_100px_rgba(214,166,44,0.3)] sm:p-12"
          >
            {/* GOLD SWIRLING LIGHT */}

            <div className="gold-light gold-light-one" />
            <div className="gold-light gold-light-two" />
            <div className="gold-light gold-light-three" />

            {/* GOLDEN ENERGY RIBBONS */}

            <div className="gold-energy gold-energy-one" />
            <div className="gold-energy gold-energy-two" />

            {/* GOLD PARTICLES */}

            <div className="gold-dust" />

            {/* DARK TEXT READABILITY LAYER */}

            <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-br from-black/60 via-black/35 to-black/70" />

            {/* GOLD DECORATIVE RINGS */}

            <div className="pointer-events-none absolute -right-16 -top-16 z-[2] h-72 w-72 rounded-full border border-[#E6B325]/10 transition-transform duration-1000 group-hover:scale-125" />

            <div className="pointer-events-none absolute -right-8 -top-8 z-[2] h-60 w-60 rounded-full bg-[#E6B325]/5 blur-[80px]" />

            {/* REVIEW INFORMATION */}

            <div className="relative z-10">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <span className="rounded-full border border-[#E6B325]/50 bg-black/60 px-4 py-2 text-[10px] font-bold tracking-[0.2em] text-[#FFE08A] backdrop-blur-md">
                  {selected.category}
                </span>

                <span className="text-5xl font-black text-[#E6B325]/30">
                  “
                </span>
              </div>

              {/* STAR RATING */}

              <div className="mt-12 flex gap-1 text-xl text-[#E6B325]">
                {Array.from({ length: selected.rating }).map((_, index) => (
                  <span key={index}>★</span>
                ))}
              </div>

              {/* FALLING TEXT ANIMATION */}

              <FallingText
                key={selected.id}
                text={`“${selected.quote}”`}
              />
            </div>

            {/* CUSTOMER PROFILE */}

            <div className="relative z-10 mt-12 flex flex-wrap items-center justify-between gap-5 border-t border-white/15 pt-7">
              <div className="flex items-center gap-4">
                <div className="grid h-14 w-14 place-items-center rounded-full border border-[#E6B325]/60 bg-black/70 text-lg font-black text-[#E6B325] shadow-[0_0_25px_rgba(230,179,37,0.2)]">
                  {selected.initials}
                </div>

                <div>
                  <h3 className="font-bold text-white">
                    {selected.name}
                  </h3>

                  <p className="mt-1 text-xs text-stone-300">
                    {selected.role}
                  </p>

                  <p className="mt-1 text-[10px] tracking-wide text-[#D6A62C]">
                    {selected.location}
                  </p>
                </div>
              </div>

              <div className="text-right">
                <p className="text-[10px] font-bold tracking-[0.2em] text-stone-400">
                  CLIENT STORY
                </p>

                <p className="mt-1 text-2xl font-black text-[#E6B325]">
                  {selected.id}
                  <span className="text-stone-500">
                    {" "}/ 04
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* REVIEW SELECTOR CARDS */}

          <div className="testimonial-selectors flex flex-col gap-3">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-bold tracking-[0.2em] text-[#E6B325]">
                EXPLORE STORIES
              </h3>

              <span className="text-xs text-stone-300">
                {active + 1} of {testimonials.length}
              </span>
            </div>

            {testimonials.map((item, index) => {
              const isActive = active === index;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActive(index)}
                  aria-pressed={isActive}
                  className={`gold-selector group relative isolate overflow-hidden rounded-2xl border p-5 text-left backdrop-blur-md transition-all duration-300 ${
                    isActive
                      ? "border-[#E6B325] shadow-[0_8px_35px_rgba(214,166,44,0.20)]"
                      : "border-white/15 hover:border-[#E6B325]/70"
                  }`}
                >
                  {/* SMALL CARD GOLD LIGHT */}

                  <div className="gold-selector-light" />
                  <div className="gold-selector-glow" />

                  <div className="pointer-events-none absolute inset-0 z-[1] bg-black/65 transition-colors duration-300 group-hover:bg-black/45" />

                  {/* CARD CONTENT */}

                  <div className="relative z-10 flex items-center gap-4">
                    <span
                      className={`text-2xl font-black ${
                        isActive
                          ? "text-[#E6B325]"
                          : "text-stone-400"
                      }`}
                    >
                      {item.id}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-sm font-bold ${
                          isActive
                            ? "text-[#FFE08A]"
                            : "text-white"
                        }`}
                      >
                        {item.name}
                      </p>

                      <p className="mt-1 text-xs text-stone-300">
                        {item.category}
                      </p>
                    </div>

                    <span
                      className={`text-xl transition-all duration-300 ${
                        isActive
                          ? "translate-x-0 text-[#E6B325]"
                          : "-translate-x-2 text-stone-400 group-hover:translate-x-0 group-hover:text-[#FFE08A]"
                      }`}
                    >
                      →
                    </span>
                  </div>

                  {/* STARS */}

                  <div className="relative z-10 mt-4 flex gap-1 text-xs text-[#E6B325]">
                    {"★★★★★"}
                  </div>

                  {/* ACTIVE INDICATOR */}

                  {isActive && (
                    <div className="absolute bottom-0 left-0 z-20 h-[2px] w-full bg-gradient-to-r from-[#B8860B] via-[#FFE08A] to-[#B8860B]" />
                  )}
                </button>
              );
            })}

            {/* OUR COMMITMENT CARD */}

            <div className="gold-commitment relative isolate mt-3 overflow-hidden rounded-2xl border border-[#D6A62C]/40 bg-[#0b0a08] p-5 backdrop-blur-md">
              <div className="gold-commitment-light" />

              <div className="pointer-events-none absolute inset-0 z-[1] bg-black/55" />

              <div className="relative z-10">
                <p className="text-xs font-bold tracking-[0.2em] text-[#E6B325]">
                  OUR COMMITMENT
                </p>

                <p className="mt-2 text-sm leading-6 text-stone-200">
                  Professional conduct, reliable coordination and security
                  support for every occasion.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM BOOKING SECTION */}

        <div className="testimonial-booking mt-14 flex flex-col items-center justify-between gap-5 border-t border-white/10 pt-8 text-center sm:flex-row sm:text-left">
          <p className="text-xs leading-6 text-stone-300">
            Your event deserves professional attention at every step.
          </p>

          <a
            href="/customer/booking"
            className="inline-flex items-center gap-3 rounded-full bg-[#E6B325] px-7 py-3 text-xs font-extrabold tracking-widest text-black transition-all duration-300 hover:-translate-y-1 hover:bg-[#F5D477] hover:shadow-[0_8px_30px_rgba(230,179,37,0.3)]"
          >
            PLAN YOUR EVENT
            <span className="text-base">→</span>
          </a>
        </div>

        {/* DISCLAIMER */}

        <p className="mt-6 text-center text-[10px] leading-5 text-stone-400">
          Sample testimonial content for demonstration. Replace with verified
          client feedback and permission before publishing.
        </p>
      </div>

      {/* LUXURY GOLD ANIMATION CSS */}

      <style jsx>{`

        /* SECTION ENTRANCE ANIMATION */

        .testimonial-heading,
        .testimonial-showcase,
        .testimonial-booking {
          opacity: 0;
          transform: translateY(35px);
        }

        .testimonial-visible .testimonial-heading {
          animation: testimonialReveal 0.9s cubic-bezier(.2,.8,.2,1) forwards;
        }

        .testimonial-visible .testimonial-showcase {
          animation: testimonialReveal 1s cubic-bezier(.2,.8,.2,1) 0.2s forwards;
        }

        .testimonial-visible .testimonial-booking {
          animation: testimonialReveal 0.9s cubic-bezier(.2,.8,.2,1) 0.4s forwards;
        }

        @keyframes testimonialReveal {
          from {
            opacity: 0;
            transform: translateY(35px);
          }

          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .gold-review-card {
          isolation: isolate;
          background: #080808;
        }

        .gold-light {
          position: absolute;
          z-index: 0;
          width: 150%;
          height: 75%;
          left: -25%;
          border-radius: 50%;
          pointer-events: none;
          filter: blur(38px);
          mix-blend-mode: screen;
          will-change: transform;
        }

        .gold-light-one {
          top: -20%;
          background: linear-gradient(
            115deg,
            transparent 15%,
            rgba(184, 134, 11, 0.15) 30%,
            rgba(255, 215, 100, 0.85) 48%,
            rgba(214, 166, 44, 0.35) 58%,
            transparent 78%
          );
          opacity: 0.35;
          animation: luxuryGoldOne 12s ease-in-out infinite alternate;
        }

        .gold-light-two {
          top: 30%;
          background: linear-gradient(
            70deg,
            transparent 15%,
            rgba(214, 166, 44, 0.1) 35%,
            rgba(255, 224, 138, 0.8) 50%,
            rgba(184, 134, 11, 0.2) 65%,
            transparent 85%
          );
          opacity: 0.3;
          animation: luxuryGoldTwo 16s ease-in-out infinite alternate;
        }

        .gold-light-three {
          bottom: -45%;
          background: linear-gradient(
            120deg,
            transparent 20%,
            rgba(184, 134, 11, 0.3) 40%,
            rgba(255, 215, 100, 0.75) 50%,
            transparent 75%
          );
          opacity: 0.25;
          animation: luxuryGoldThree 14s ease-in-out infinite alternate;
        }

        .gold-energy {
          position: absolute;
          z-index: 0;
          width: 130%;
          height: 180px;
          left: -15%;
          border: 2px solid rgba(255, 215, 100, 0.25);
          border-color: rgba(255, 215, 100, 0.35) transparent transparent transparent;
          border-radius: 50%;
          filter: blur(5px);
          pointer-events: none;
          will-change: transform;
        }

        .gold-energy-one {
          top: 15%;
          transform: rotate(-18deg);
          animation: energyFlowOne 10s ease-in-out infinite alternate;
        }

        .gold-energy-two {
          bottom: 5%;
          transform: rotate(15deg);
          animation: energyFlowTwo 13s ease-in-out infinite alternate;
        }

        .gold-dust {
          position: absolute;
          z-index: 0;
          inset: 0;
          pointer-events: none;
          opacity: 0.35;
          background-image:
            radial-gradient(circle, #FFE08A 1px, transparent 2px),
            radial-gradient(circle, #D6A62C 1px, transparent 2px),
            radial-gradient(circle, #FFF0BD 1.5px, transparent 2px);
          background-size:
            100px 120px,
            160px 150px,
            210px 180px;
          background-position:
            0 0,
            50px 70px,
            100px 30px;
          animation: goldDustMove 22s linear infinite;
        }

        @keyframes luxuryGoldOne {
          0% {
            transform: translate(-10%, -10%) rotate(-15deg) scale(.85);
          }

          100% {
            transform: translate(12%, 20%) rotate(15deg) scale(1.15);
          }
        }

        @keyframes luxuryGoldTwo {
          0% {
            transform: translate(12%, 10%) rotate(12deg);
          }

          100% {
            transform: translate(-10%, -15%) rotate(-12deg);
          }
        }

        @keyframes luxuryGoldThree {
          0% {
            transform: translate(-10%, 0) rotate(10deg);
          }

          100% {
            transform: translate(12%, -15%) rotate(-15deg);
          }
        }

        @keyframes energyFlowOne {
          0% {
            transform: translateX(-8%) rotate(-18deg) scale(.9);
            opacity: .2;
          }

          100% {
            transform: translateX(8%) rotate(-5deg) scale(1.15);
            opacity: .65;
          }
        }

        @keyframes energyFlowTwo {
          0% {
            transform: translateX(8%) rotate(15deg);
            opacity: .15;
          }

          100% {
            transform: translateX(-8%) rotate(25deg);
            opacity: .6;
          }
        }

        @keyframes goldDustMove {
          from {
            background-position: 0 0, 50px 70px, 100px 30px;
          }

          to {
            background-position: 100px -120px, -110px -80px, 300px -180px;
          }
        }

        .gold-review-card:hover .gold-light-one {
          opacity: .65;
        }

        .gold-review-card:hover .gold-light-two {
          opacity: .5;
        }

        .gold-review-card:hover .gold-light-three {
          opacity: .45;
        }

        .gold-review-card:hover .gold-dust {
          opacity: .65;
        }

        .gold-selector {
          isolation: isolate;
          background: #0a0907;
        }

        .gold-selector-light {
          position: absolute;
          z-index: 0;
          pointer-events: none;
          width: 180%;
          height: 180%;
          left: -40%;
          top: -40%;
          background: conic-gradient(
            from 0deg,
            transparent 0deg,
            rgba(184, 134, 11, 0.05) 55deg,
            rgba(255, 215, 100, 0.55) 100deg,
            transparent 150deg,
            rgba(214, 166, 44, 0.2) 220deg,
            transparent 280deg
          );
          filter: blur(30px);
          opacity: 0.35;
          animation: selectorSwirl 18s linear infinite;
        }

        .gold-selector-glow {
          position: absolute;
          z-index: 0;
          width: 160px;
          height: 100px;
          right: -50px;
          top: -40px;
          border-radius: 50%;
          background: rgba(214, 166, 44, 0.2);
          filter: blur(50px);
          pointer-events: none;
          transition: opacity 0.4s ease;
        }

        .gold-selector:hover .gold-selector-light {
          opacity: 0.7;
          animation-duration: 9s;
        }

        .gold-selector:hover .gold-selector-glow {
          opacity: 1;
        }

        @keyframes selectorSwirl {
          from {
            transform: rotate(0deg);
          }

          to {
            transform: rotate(360deg);
          }
        }

        .gold-commitment {
          isolation: isolate;
        }

        .gold-commitment-light {
          position: absolute;
          z-index: 0;
          inset: -100%;
          pointer-events: none;
          background: conic-gradient(
            from 90deg,
            transparent,
            rgba(214, 166, 44, 0.35),
            transparent,
            rgba(255, 224, 138, 0.25),
            transparent
          );
          filter: blur(45px);
          animation: commitmentSwirl 20s linear infinite;
        }

        @keyframes commitmentSwirl {
          from {
            transform: rotate(0deg);
          }

          to {
            transform: rotate(360deg);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .testimonial-heading,
          .testimonial-showcase,
          .testimonial-booking {
            opacity: 1;
            transform: none;
            animation: none !important;
          }

          .gold-review-card .gold-light,
          .gold-review-card .gold-energy,
          .gold-review-card .gold-dust,
          .gold-selector-light,
          .gold-commitment-light {
            animation: none !important;
          }
        }

      `}</style>
    </section>
  );
}
