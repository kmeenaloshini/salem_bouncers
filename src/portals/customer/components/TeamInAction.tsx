

"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";

/* =========================================
   TEAM ACTION - FOUR RESPONSIVE CARDS
========================================= */

const actionImages = [
  {
    number: "01",
    title: "VIP PROTECTION",
    image: "https://activespartans.com/images/bouncer.png",
    description:
      "Professional close protection and dedicated VIP assistance.",
  },
  {
    number: "02",
    title: "WEDDING SECURITY",
    image:
      "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=1200",
    description:
      "Organized security support for wedding celebrations.",
  },
  {
    number: "03",
    title: "EVENT SECURITY",
    image:
      "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=1200",
    description:
      "Professional event entry and guest security management.",
  },
  {
    number: "04",
    title: "CROWD MANAGEMENT",
    image: "https://gauravsecurity.com/img/croud.png",
    description:
      "A coordinated team supporting safe and organized events.",
  },
];

/* =========================================
   TEAM IN ACTION COMPONENT
========================================= */

export default function TeamInAction() {
  const sectionRef = useRef<HTMLElement>(null);

  const [activeSlide, setActiveSlide] = useState(0);

  const reduceMotion = useReducedMotion();

  /* =========================================
     SECTION SCROLL ANIMATION
  ========================================= */

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });

  const backgroundY = useTransform(
    scrollYProgress,
    [0, 1],
    reduceMotion ? [0, 0] : [100, -100]
  );

  const featuredY = useTransform(
    scrollYProgress,
    [0, 1],
    reduceMotion ? [0, 0] : [45, -45]
  );

  const revealTransition = {
    duration: reduceMotion ? 0 : 0.8,
    ease: "easeOut" as const,
  };

  /* =========================================
     CARD NAVIGATION - NO SCROLLING
  ========================================= */

  const goToSlide = (index: number) => {
    const nextIndex = Math.max(
      0,
      Math.min(index, actionImages.length - 1)
    );

    setActiveSlide(nextIndex);
  };

  return (
    <section
      ref={sectionRef}
      id="team-in-action"
      className="action-section relative w-full overflow-hidden px-4 py-16 sm:px-6 sm:py-20 lg:px-10 lg:py-28"
    >
      {/* =====================================
          ANIMATED BACKGROUND
      ===================================== */}

      <motion.div
        className="action-bg-motion pointer-events-none absolute -inset-[110px]"
        style={{ y: backgroundY }}
        aria-hidden="true"
      >
        <div className="action-liquid action-liquid-one" />
        <div className="action-liquid action-liquid-two" />
        <div className="action-liquid action-liquid-three" />

        {/* GOLD PARTICLES */}

        <div className="action-particles">
          {Array.from({ length: 18 }).map((_, index) => (
            <span
              key={index}
              style={{
                left: `${(index * 37) % 100}%`,
                top: `${(index * 53) % 100}%`,
                animationDelay: `${(index % 6) * -1.5}s`,
                animationDuration: `${8 + (index % 5) * 2}s`,
              }}
            />
          ))}
        </div>
      </motion.div>

      <div className="relative z-10 mx-auto w-full max-w-[1800px]">

        {/* =====================================
            SECTION HEADING
        ===================================== */}

        <motion.div
          className="action-reveal mb-10 max-w-3xl sm:mb-14"
          initial={{
            opacity: 0,
            x: reduceMotion ? 0 : -50,
          }}
          whileInView={{
            opacity: 1,
            x: 0,
          }}
          transition={revealTransition}
          viewport={{
            once: true,
            amount: 0.25,
          }}
        >
          <span className="text-[10px] font-bold uppercase tracking-[3px] text-[#B8860B] sm:text-xs sm:tracking-[5px]">
            Professionalism In Action
          </span>

          <h2 className="mt-4 text-3xl font-black uppercase leading-tight text-[#111111] sm:mt-5 sm:text-5xl lg:text-7xl">
            Ready For

            <span className="block action-title-gold">
              Every Moment.
            </span>
          </h2>

          <p className="mt-5 max-w-2xl text-sm leading-7 text-[#292929]/80 sm:mt-6 sm:text-base sm:leading-8">
            Every event is different. Our professionals bring
            preparation, coordination and a strong sense of
            responsibility to every assignment.
          </p>
        </motion.div>

        {/* =====================================
            FEATURED IMAGE + RIGHT CARDS
        ===================================== */}

        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-7">

          {/* =================================
              LEFT FEATURED TEAM CARD
          ================================= */}

          <motion.article
            className="action-featured group relative min-h-[420px] overflow-hidden rounded-[24px] border border-[#B8860B]/40 bg-[#111111] sm:min-h-[500px] sm:rounded-[28px] lg:col-span-7 lg:min-h-[560px]"
            initial={{
              opacity: 0,
              x: reduceMotion ? 0 : -40,
            }}
            whileInView={{
              opacity: 1,
              x: 0,
            }}
            transition={revealTransition}
            viewport={{
              once: true,
              amount: 0.2,
            }}
          >
            {/* FEATURED IMAGE */}

            <motion.div
              className="absolute inset-[-5%] bg-cover bg-center transition-transform duration-1000 group-hover:scale-105"
              style={{
                backgroundImage:
                  "url('https://gauravsecurity.com/img/croud.png')",
                y: featuredY,
              }}
            />

            {/* DARK OVERLAY */}

            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-black/5" />

            {/* TOP LABEL */}

            <div className="absolute left-5 top-5 z-20 sm:left-7 sm:top-7">
              <span className="rounded-full border border-[#E6B325]/60 bg-black/50 px-4 py-2 text-[9px] font-bold tracking-[2px] text-[#E6B325] backdrop-blur-xl sm:px-5 sm:py-3 sm:text-[10px] sm:tracking-[3px]">
                SALEM BOUNCERS
              </span>
            </div>

            {/* FEATURED CONTENT */}

            <div className="absolute bottom-0 left-0 z-20 p-5 sm:p-8 lg:p-10">

              <span className="text-[10px] font-bold tracking-[3px] text-[#E6B325] sm:text-xs sm:tracking-[5px]">
                OUR PROFESSIONAL TEAM
              </span>

              <h3 className="mt-4 text-3xl font-black uppercase leading-tight text-white sm:mt-5 sm:text-5xl lg:text-6xl">
                Strength In

                <span className="block text-[#E6B325]">
                  Every Assignment.
                </span>
              </h3>

              <p className="mt-4 max-w-md text-xs leading-6 text-[#D6D6D6] sm:mt-5 sm:text-sm sm:leading-7">
                A dedicated team. A professional approach.
                Security support you can depend on.
              </p>

              <Link
                href="/customer/booking"
                className="mt-6 inline-flex items-center gap-3 border-b border-[#E6B325] pb-3 text-[10px] font-bold uppercase tracking-[2px] text-[#E6B325] transition-all duration-300 hover:gap-6 sm:mt-7 sm:gap-4 sm:text-xs sm:tracking-[3px]"
              >
                Book Our Team
                <span aria-hidden="true">→</span>
              </Link>
            </div>

            {/* FEATURED GOLD BORDER */}

            <div className="pointer-events-none absolute inset-0 rounded-[24px] border border-white/10 transition-all duration-500 group-hover:border-[#E6B325]/80 sm:rounded-[28px]" />
          </motion.article>

          {/* =====================================
              RIGHT SIDE - RESPONSIVE CARDS
              NO HORIZONTAL SCROLLING
          ===================================== */}

          <div className="action-tunnel-carousel relative min-w-0 lg:col-span-5">

            {/* TUNNEL BACKGROUND */}

            <div className="action-tunnel-glow pointer-events-none absolute inset-0" />

            {/* CARD DISPLAY */}

            <div className="relative z-10 flex items-center justify-center">

              <div className="relative mx-auto w-full max-w-[560px]">

                {actionImages.map((item, index) => (
                  <motion.article
                    key={item.number}
                    className={`action-gallery-card group relative h-[500px] w-full overflow-hidden rounded-[22px] border border-[#B8860B]/50 bg-[#111111] sm:h-[500px] md:h-[520px] lg:h-[560px] ${
                      activeSlide === index ? "block" : "hidden"
                    }`}
                    initial={{
                      opacity: 0,
                      y: reduceMotion ? 0 : 20,
                    }}
                    animate={{
                      opacity: 1,
                      y: 0,
                    }}
                    transition={{
                      duration: reduceMotion ? 0 : 0.5,
                    }}
                  >
                    {/* CARD IMAGE */}

                    <div
                      className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
                      style={{
                        backgroundImage: `url("${item.image}")`,
                      }}
                    />

                    {/* DARK OVERLAY */}

                    <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-black/10" />

                    {/* TOP DETAILS */}

                    <div className="absolute left-5 top-5 z-20 sm:left-6 sm:top-6">

                      <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E6B325] bg-black/60 backdrop-blur-xl sm:h-11 sm:w-11">
                        <span className="text-xs font-black text-[#E6B325] sm:text-sm">
                          {item.number}
                        </span>
                      </div>
                    </div>

                    {/* BOTTOM DETAILS */}

                    <div className="absolute bottom-0 left-0 z-20 w-full p-5 sm:p-7 md:p-8">

                      <div className="mb-4 h-[2px] w-10 bg-[#E6B325] transition-all duration-500 group-hover:w-20" />

                      <h3 className="text-xl font-black uppercase leading-tight text-white sm:text-2xl md:text-3xl">
                        {item.title}
                      </h3>

                      <p className="mt-3 max-w-sm text-xs leading-6 text-white/75 sm:text-sm sm:leading-7">
                        {item.description}
                      </p>

                      <div className="mt-5 flex items-center justify-between border-t border-white/20 pt-4 sm:mt-7 sm:pt-5">

                        <span className="text-[9px] font-bold tracking-[2px] text-[#E6B325] sm:text-[10px] sm:tracking-[3px]">
                          SALEM BOUNCERS
                        </span>

                        <span className="text-xl text-[#E6B325] transition-transform duration-300 group-hover:translate-x-2 sm:text-2xl">
                          →
                        </span>

                      </div>
                    </div>

                    {/* GOLD BORDER */}

                    <div className="pointer-events-none absolute inset-0 rounded-[22px] border border-white/10 transition-all duration-500 group-hover:border-[#E6B325] group-hover:shadow-[inset_0_0_40px_rgba(230,179,37,0.18)]" />

                    {/* ANIMATED SHINE */}

                    <div className="action-card-shine pointer-events-none absolute inset-0 z-30" />

                  </motion.article>
                ))}

              </div>
            </div>

            {/* =================================
                NAVIGATION CONTROLS
            ================================= */}

            <div className="relative z-20 mt-5 flex items-center justify-between gap-2 sm:mt-6 sm:gap-3">

              {/* PREVIOUS / NEXT */}

              <div className="flex shrink-0 gap-2">

                <button
                  type="button"
                  onClick={() => goToSlide(activeSlide - 1)}
                  disabled={activeSlide === 0}
                  aria-label="Previous slide"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E6B325]/60 bg-black text-base text-[#E6B325] transition hover:bg-[#E6B325] hover:text-black disabled:cursor-not-allowed disabled:opacity-30 sm:h-11 sm:w-11 sm:text-xl"
                >
                  ←
                </button>

                <button
                  type="button"
                  onClick={() => goToSlide(activeSlide + 1)}
                  disabled={activeSlide === actionImages.length - 1}
                  aria-label="Next slide"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E6B325]/60 bg-black text-base text-[#E6B325] transition hover:bg-[#E6B325] hover:text-black disabled:cursor-not-allowed disabled:opacity-30 sm:h-11 sm:w-11 sm:text-xl"
                >
                  →
                </button>

              </div>

              {/* PAGINATION DOTS */}

              <div className="flex items-center gap-1.5 sm:gap-2">

                {actionImages.map((item, index) => (
                  <button
                    key={item.number}
                    type="button"
                    onClick={() => goToSlide(index)}
                    aria-label={`Go to slide ${index + 1}`}
                    aria-current={
                      activeSlide === index ? "true" : undefined
                    }
                    className={`h-2 rounded-full transition-all duration-300 ${
                      activeSlide === index
                        ? "w-6 bg-[#E6B325] sm:w-9"
                        : "w-2 bg-[#B8860B]/50 hover:bg-[#E6B325]"
                    }`}
                  />
                ))}

              </div>

              {/* SLIDE COUNTER */}

              <span className="whitespace-nowrap text-[9px] font-bold tracking-widest text-[#E6B325] sm:text-xs">
                0{activeSlide + 1} / 04
              </span>

            </div>
          </div>
        </div>

        {/* =====================================
            BOTTOM BOOKING CTA
        ===================================== */}

        <motion.div
          className="action-reveal mt-10 flex flex-col justify-between gap-5 border-t border-[#B8860B]/30 pt-7 sm:mt-12 sm:gap-6 sm:pt-8 md:flex-row md:items-center"
          initial={{
            opacity: 0,
            y: reduceMotion ? 0 : 35,
          }}
          whileInView={{
            opacity: 1,
            y: 0,
          }}
          transition={revealTransition}
          viewport={{
            once: true,
            amount: 0.3,
          }}
        >
          <div>

            <span className="text-[10px] font-bold uppercase tracking-[3px] text-[#B8860B] sm:text-xs sm:tracking-[4px]">
              Ready For Your Event?
            </span>

            <p className="mt-3 text-base font-semibold text-[#111111] sm:text-lg">
              Let's make your event safe and well organized.
            </p>

          </div>

          <Link
            href="/customer/booking"
            className="action-booking-button inline-flex items-center justify-center gap-4 rounded-full border border-[#B8860B] bg-[#E6B325] px-6 py-3.5 text-[10px] font-black uppercase tracking-[2px] text-[#111111] transition-all duration-300 hover:-translate-y-1 hover:bg-[#B8860B] hover:shadow-[0_10px_35px_rgba(230,179,37,0.25)] sm:px-7 sm:py-4 sm:text-xs"
          >
            Book Our Team
            <span aria-hidden="true">→</span>
          </Link>

        </motion.div>

      </div>
    </section>
  );
}