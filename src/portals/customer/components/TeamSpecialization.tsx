
"use client";

import { useRef } from "react";
import Link from "next/link";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";

const specializations = [
  {
    number: "01",
    title: "VIP PROTECTION",
    description:
      "Professional personal protection for celebrities, VIP guests and important personalities.",
    image: "/team-specializations/vip-protection.jpg",
    tag: "PERSONAL SECURITY",
    href: "/customer/services",
  },
  {
    number: "02",
    title: "ELITE BOUNCERS",
    description:
      "Experienced security professionals ensuring safety, discipline and crowd control.",
    image: "/team-specializations/elite-bouncers.jpg",
    tag: "PROFESSIONAL TEAM",
    href: "/customer/services",
  },
  {
    number: "03",
    title: "EVENT SECURITY",
    description:
      "Reliable security arrangements for weddings, concerts, celebrations and special events.",
    image: "/team-specializations/event-security.jpg",
    tag: "EVENT MANAGEMENT",
    href: "/customer/services",
  },
  {
    number: "04",
    title: "LADY BOUNCERS",
    description:
      "Professional female security personnel for events, VIP assistance and personal safety.",
    image: "/team-specializations/lady-bouncers.jpg",
    tag: "SPECIALIZED SECURITY",
    href: "/customer/services",
  },
];

const cardDirections = [
  { x: -90, y: 55 },
  { x: 90, y: 55 },
  { x: -90, y: 55 },
  { x: 90, y: 55 },
];

export default function TeamSpecializations() {
  const sectionRef = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });

  const backgroundY = useTransform(
    scrollYProgress,
    [0, 1],
    reduceMotion ? [0, 0] : [100, -100]
  );

  return (
    <section
      ref={sectionRef}
      id="specializations"
      className="specialization-section relative isolate w-full overflow-hidden px-4 py-20 sm:px-6 lg:px-10"
    >
      {/* Animated Grid Motion Background */}
<motion.div
  className="specialization-grid-background pointer-events-none absolute inset-0 overflow-hidden"
  style={{ y: backgroundY }}
>
  <div className="specialization-grid-perspective">
    <div className="specialization-grid-lines" />
    <div className="specialization-grid-glow" />
  </div>
</motion.div>
      <div className="relative z-10 mx-auto w-full max-w-[1800px]">
        {/* Animated heading */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, x: -70 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="mb-14 max-w-3xl"
        >
          <span className="inline-flex items-center gap-3 text-xs font-black uppercase tracking-[5px] text-[#B8860B]">
            <span className="h-[2px] w-9 bg-[#E6B325]" />
            What We Do
          </span>

          <h2 className="mt-5 text-3xl font-black uppercase leading-tight text-[#111111] sm:text-4xl lg:text-6xl">
            Our
            <span className="specialization-title-gold">
              {" "}Specializations
            </span>
          </h2>

          <p className="mt-5 max-w-2xl text-sm leading-7 text-[#292929]/80 sm:text-base">
            Every event demands a different level of protection. Discover
            our specialized security services, delivered by trained and
            professional teams.
          </p>
        </motion.div>

        {/* Grid motion */}
        <motion.div
          className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4 2xl:gap-8"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.12 }}
          variants={{
            hidden: {},
            visible: {
              transition: {
                staggerChildren: reduceMotion ? 0 : 0.18,
              },
            },
          }}
        >
          {specializations.map((item, index) => (
            <motion.article
              key={item.number}
              variants={{
                hidden: reduceMotion
                  ? { opacity: 1, x: 0, y: 0, scale: 1 }
                  : {
                      opacity: 0,
                      x: cardDirections[index].x,
                      y: cardDirections[index].y,
                      scale: 0.94,
                    },
                visible: {
                  opacity: 1,
                  x: 0,
                  y: 0,
                  scale: 1,
                  transition: {
                    duration: 0.85,
                    ease: [0.22, 1, 0.36, 1],
                  },
                },
              }}
              className="specialization-card group relative isolate min-h-[530px] overflow-hidden rounded-2xl"
            >
              {/* Metallic gradient border */}
              <div className="specialization-card-border" />

              <div className="specialization-card-inner relative flex min-h-[530px] flex-col justify-between overflow-hidden rounded-2xl">

                {/* Background image */}
                <motion.div
                  className="specialization-card-image absolute inset-0 -z-20 bg-cover bg-center"
                  style={{
                    backgroundImage: `url("${item.image}")`,
                  }}
                  initial={false}
                  whileHover={reduceMotion ? {} : { scale: 1.08 }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                />

                {/* Charcoal image overlay */}
                <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#111111]/95 via-[#292929]/65 to-[#111111]/20" />

                {/* Yellow ambient lighting */}
                <div className="specialization-image-glow pointer-events-none absolute inset-0 -z-10" />

                {/* Reflective glass surface */}
                <div className="specialization-reflection pointer-events-none absolute inset-0 z-10" />

                {/* Top information */}
                <div className="relative z-20 flex items-center justify-between p-6 sm:p-7">
                  <span className="specialization-number flex h-12 w-12 items-center justify-center rounded-full border border-[#E6B325]/70 bg-[#111111]/70 text-sm font-black tracking-widest text-[#E6B325] backdrop-blur-md">
                    {item.number}
                  </span>

                  <span className="rounded-full border border-[#E6B325]/60 bg-[#111111]/65 px-3 py-2 text-[9px] font-black tracking-[1.5px] text-white backdrop-blur-md">
                    {item.tag}
                  </span>
                </div>

                {/* Bottom content */}
                <div className="relative z-20 p-6 sm:p-7">
                  <div className="mb-5 flex items-center gap-3">
                    <div className="h-[3px] w-10 bg-[#E6B325] transition-all duration-500 group-hover:w-20" />

                    <span className="text-[10px] font-bold uppercase tracking-[3px] text-[#E6B325]">
                      Security Services
                    </span>
                  </div>

                  <h3 className="text-2xl font-black uppercase leading-tight text-white transition-colors duration-300 group-hover:text-[#E6B325] sm:text-3xl">
                    {item.title}
                  </h3>

                  <p className="mt-4 text-sm leading-7 text-[#F2F2F2]/85">
                    {item.description}
                  </p>

                  <Link
                    href={item.href}
                    className="specialization-link mt-7 inline-flex items-center gap-3 text-xs font-black uppercase tracking-[2px] text-[#E6B325]"
                  >
                    <span>Explore Service</span>
                    <span className="specialization-arrow text-lg">→</span>
                  </Link>
                </div>
              </div>
            </motion.article>
          ))}
        </motion.div>
      </div>
    </section>
  );
}