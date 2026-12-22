
"use client";

import Link from "next/link";

export default function TeamFinalCTA() {
  return (
    <section
      id="team-final-cta"
      className="final-cta-section relative isolate w-full overflow-hidden px-4 py-24 sm:px-6 lg:px-10 lg:py-36"
    >
      {/* Animated background */}
      <div className="final-cta-bg pointer-events-none absolute inset-0">
        <div className="final-cta-orb final-cta-orb-one" />
        <div className="final-cta-orb final-cta-orb-two" />
        <div className="final-cta-light-beam" />

        <div className="final-cta-particles">
          {Array.from({ length: 22 }).map((_, index) => (
            <span
              key={index}
              style={{
                left: `${(index * 37) % 100}%`,
                top: `${(index * 53) % 100}%`,
                animationDelay: `${(index % 7) * -1.5}s`,
                animationDuration: `${8 + (index % 5) * 2}s`,
              }}
            />
          ))}
        </div>
      </div>

      <div className="relative z-10 mx-auto max-w-[1600px]">
        <div className="final-cta-panel group relative overflow-hidden rounded-[30px] border border-[#B8860B]/40 px-6 py-16 text-center sm:px-12 sm:py-24 lg:px-20">

          {/* Decorative circles */}
          <div className="final-cta-ring final-cta-ring-one pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full border border-[#B8860B]/30 transition-transform duration-1000 group-hover:scale-110" />

          <div className="final-cta-ring final-cta-ring-two pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full border border-[#B8860B]/25 transition-transform duration-1000 group-hover:scale-110" />

          {/* Moving reflection */}
          <div className="final-cta-reflection pointer-events-none absolute inset-0" />

          {/* Content */}
          <div className="final-cta-content relative z-10 mx-auto max-w-4xl">

            <span className="final-cta-label inline-flex items-center gap-3 rounded-full border border-[#B8860B]/40 bg-[#E6B325]/10 px-5 py-3 text-[10px] font-bold uppercase tracking-[4px] text-[#8B6508] backdrop-blur-md">
              <span className="final-cta-status-dot h-2 w-2 rounded-full bg-[#E6B325]" />
              Let's Work Together
            </span>

            <h2 className="mt-8 text-4xl font-black uppercase leading-tight text-[#292929] sm:text-5xl lg:text-7xl">
              Your Event.
              <span className="final-cta-heading-gold block">
                Our Responsibility.
              </span>
            </h2>

            <p className="mx-auto mt-7 max-w-2xl text-sm leading-8 text-[#555555] sm:text-base">
              Make your next event more secure with a professional,
              disciplined and dedicated team. Let's plan the right
              security support for your occasion.
            </p>

            {/* Buttons */}
            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">

              <Link
                href="/customer/booking"
                className="final-cta-primary group/btn inline-flex w-full items-center justify-center gap-4 rounded-full border border-[#E6B325] bg-[#E6B325] px-8 py-4 text-xs font-black uppercase tracking-[2px] text-[#111111] transition-all duration-300 hover:-translate-y-1 hover:bg-[#B8860B] hover:shadow-[0_12px_35px_rgba(184,134,11,0.35)] sm:w-auto"
              >
                Book Our Team
                <span className="transition-transform duration-300 group-hover/btn:translate-x-2">
                  →
                </span>
              </Link>

              <Link
                href="/customer/services"
                className="final-cta-secondary inline-flex w-full items-center justify-center gap-4 rounded-full border border-[#292929]/25 bg-white/50 px-8 py-4 text-xs font-bold uppercase tracking-[2px] text-[#292929] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:border-[#B8860B] hover:bg-white hover:text-[#8B6508] sm:w-auto"
              >
                Explore Services
                <span aria-hidden="true">↗</span>
              </Link>

            </div>

            {/* Bottom values */}
            <div className="mt-12 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-[10px] font-bold uppercase tracking-[3px] text-[#555555]/70">
              <span>Strength</span>
              <span className="text-[#B8860B]">✦</span>
              <span>Discipline</span>
              <span className="text-[#B8860B]">✦</span>
              <span>Protection</span>
            </div>

          </div>
        </div>
      </div>
    </section>
  );
}