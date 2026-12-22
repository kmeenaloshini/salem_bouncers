
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  motion,
  useAnimationControls,
  useReducedMotion,
} from "framer-motion";

const testimonials = [
  {
    number: "01",
    name: "Wedding Client",
    role: "Wedding Event",
    review:
      "The security team was professional, punctual and well coordinated. They helped our wedding celebration run smoothly.",
  },
  {
    number: "02",
    name: "Corporate Client",
    role: "Corporate Event",
    review:
      "Excellent coordination and professional behaviour. The team handled our event security requirements with care.",
  },
  {
    number: "03",
    name: "VIP Event Client",
    role: "VIP Protection",
    review:
      "The team was attentive, disciplined and organized throughout the event. We appreciated their professional approach.",
  },
];

export default function TeamTestimonials() {
  const controls = useAnimationControls();
  const shouldReduceMotion = useReducedMotion();
  const [direction, setDirection] = useState<"right" | "left">("right");

  const startCarousel = useCallback(() => {
    if (shouldReduceMotion) return;

    const from = direction === "right" ? "-50%" : "0%";
    const to = direction === "right" ? "0%" : "-50%";

    controls.set({ x: from });

    controls.start({
      x: to,
      transition: {
        duration: 38,
        ease: "linear",
        repeat: Infinity,
        repeatType: "loop",
      },
    });
  }, [controls, direction, shouldReduceMotion]);

  useEffect(() => {
    startCarousel();

    return () => controls.stop();
  }, [startCarousel, controls]);

  const moveRight = () => setDirection("right");
  const moveLeft = () => setDirection("left");

  return (
    <section
      id="testimonials"
      className="testimonial-section relative isolate w-full overflow-hidden px-4 py-24 sm:px-6 lg:px-10 lg:py-34"
    >
      {/* Animated background */}
      <div className="testimonial-bg pointer-events-none absolute inset-0">
        <div className="testimonial-wave testimonial-wave-one" />
        <div className="testimonial-wave testimonial-wave-two" />
        <div className="testimonial-wave testimonial-wave-three" />

        <div className="testimonial-particles">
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

      <div className="relative z-10 mx-auto w-full max-w-[1600px]">
        {/* Heading */}
        <div className="testimonial-reveal mx-auto mb-16 max-w-3xl text-center">
          <span className="text-xs font-bold uppercase tracking-[5px] text-[#B8860B]">
            Trusted By Our Clients
          </span>

          <h2 className="mt-5 text-4xl font-black uppercase leading-tight text-[#292929] sm:text-5xl lg:text-6xl">
            Words That
            <span className="testimonial-gold-text block">
              Build Trust.
            </span>
          </h2>

          <p className="mt-6 text-sm leading-8 text-[#555555] sm:text-base">
            Professional service is built on trust, responsibility and
            commitment. Discover what clients value about our approach.
          </p>
        </div>

        {/* Automatic testimonial carousel */}
        <div
          className="relative"
          onMouseEnter={() => controls.stop()}
          onMouseLeave={startCarousel}
          onFocus={() => controls.stop()}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              startCarousel();
            }
          }}
        >
          {/* Left and right controls */}
          <div className="mb-8 flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-[3px] text-[#B8860B]">
              Client Experiences
            </p>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={moveLeft}
                aria-label="Move testimonials left"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#B8860B]/50 bg-white/80 text-xl text-[#B8860B] transition-all duration-300 hover:border-[#E6B325] hover:bg-[#E6B325] hover:text-[#111111]"
              >
                ←
              </button>

              <button
                type="button"
                onClick={moveRight}
                aria-label="Move testimonials right"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#B8860B]/50 bg-white/80 text-xl text-[#B8860B] transition-all duration-300 hover:border-[#E6B325] hover:bg-[#E6B325] hover:text-[#111111]"
              >
                →
              </button>
            </div>
          </div>

          {/* Carousel viewport */}
          <div className="overflow-hidden">
            <motion.div
              className="flex w-max gap-6"
              initial={{ x: "-50%" }}
              animate={controls}
              style={{ willChange: "transform" }}
            >
              {/* Original slides */}
              {testimonials.map((item) => (
                <article
                  key={`original-${item.number}`}
                  className="testimonial-card group relative flex min-h-[350px] w-[min(86vw,420px)] shrink-0 flex-col justify-between overflow-hidden rounded-3xl border border-[#B8860B]/30 bg-white/65 p-7 backdrop-blur-xl transition-all duration-500 hover:-translate-y-3 hover:border-[#E6B325] hover:shadow-[0_25px_65px_rgba(184,134,11,0.20)] sm:p-9"
                >
                  {/* Ambient glow */}
                  <div className="testimonial-card-glow pointer-events-none absolute -right-20 -top-20 h-52 w-52 rounded-full bg-[#E6B325]/15 blur-[75px] transition-all duration-700 group-hover:bg-[#E6B325]/30" />

                  {/* Moving reflection */}
                  <div className="testimonial-card-reflection pointer-events-none absolute inset-0" />

                  <div className="relative z-10">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold tracking-[3px] text-[#B8860B]">
                        {item.number}
                      </span>

                      <span
                        className="testimonial-stars text-2xl tracking-[3px] text-[#B8860B]"
                        aria-label="Five star design"
                      >
                        ★★★★★
                      </span>
                    </div>

                    <div className="mt-10 font-highlight text-6xl leading-none text-[#E6B325]/60">
                      “
                    </div>

                    <p className="mt-3 text-sm leading-8 text-[#444444]">
                      {item.review}
                    </p>
                  </div>

                  <div className="relative z-10 mt-10 border-t border-[#B8860B]/25 pt-6">
                    <h3 className="text-base font-black uppercase tracking-[1px] text-[#292929]">
                      {item.name}
                    </h3>

                    <p className="mt-2 text-[10px] font-bold uppercase tracking-[3px] text-[#B8860B]">
                      {item.role}
                    </p>
                  </div>
                </article>
              ))}

              {/* Duplicate slides for seamless looping */}
              {testimonials.map((item) => (
                <article
                  key={`duplicate-${item.number}`}
                  aria-hidden="true"
                  className="testimonial-card group relative flex min-h-[350px] w-[min(86vw,420px)] shrink-0 flex-col justify-between overflow-hidden rounded-3xl border border-[#B8860B]/30 bg-white/65 p-7 backdrop-blur-xl transition-all duration-500 hover:-translate-y-3 hover:border-[#E6B325] hover:shadow-[0_25px_65px_rgba(184,134,11,0.20)] sm:p-9"
                >
                  <div className="testimonial-card-glow pointer-events-none absolute -right-20 -top-20 h-52 w-52 rounded-full bg-[#E6B325]/15 blur-[75px]" />

                  <div className="testimonial-card-reflection pointer-events-none absolute inset-0" />

                  <div className="relative z-10">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold tracking-[3px] text-[#B8860B]">
                        {item.number}
                      </span>

                      <span className="testimonial-stars text-2xl tracking-[3px] text-[#B8860B]">
                        ★★★★★
                      </span>
                    </div>

                    <div className="mt-10 font-highlight text-6xl leading-none text-[#E6B325]/60">
                      “
                    </div>

                    <p className="mt-3 text-sm leading-8 text-[#444444]">
                      {item.review}
                    </p>
                  </div>

                  <div className="relative z-10 mt-10 border-t border-[#B8860B]/25 pt-6">
                    <h3 className="text-base font-black uppercase tracking-[1px] text-[#292929]">
                      {item.name}
                    </h3>

                    <p className="mt-2 text-[10px] font-bold uppercase tracking-[3px] text-[#B8860B]">
                      {item.role}
                    </p>
                  </div>
                </article>
              ))}
            </motion.div>
          </div>

          <p className="mt-6 text-center text-[10px] font-bold uppercase tracking-[3px] text-[#B8860B]/80">
            Hover to pause · Use arrows to change direction
          </p>
        </div>

        {/* Bottom message */}
        <div className="testimonial-reveal mt-14 text-center">
          <div className="mx-auto mb-5 h-[2px] w-16 bg-gradient-to-r from-transparent via-[#E6B325] to-transparent" />

          <p className="text-sm font-semibold tracking-wide text-[#555555]">
            Your trust is our greatest responsibility.
          </p>
        </div>
      </div>
    </section>
  );
}