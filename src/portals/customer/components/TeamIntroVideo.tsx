
"use client";

import Link from "next/link";

export default function TeamIntroVideo() {
  return (
    <section className="team-intro-video relative isolate h-[600px] w-full overflow-hidden bg-transparent sm:h-[650px] lg:h-[900px]">

      {/* Dark Overlay */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/20 via-black/10 to-black/45" />
      
      {/* Gold Lighting */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(230,179,37,0.15),transparent_55%)]" />


      {/* Content */}
      <div className="relative z-10 flex h-full flex-col items-center justify-center px-5 text-center">

        <p className="mb-5 text-[10px] font-bold uppercase tracking-[0.5em] text-[#E6B325] sm:text-xs">
          Strength · Discipline · Protection
        </p>

        <h1 className="max-w-5xl text-4xl font-black uppercase leading-tight text-white sm:text-6xl lg:text-8xl">
          Meet Our
          <span className="mt-2 block text-[#E6B325]">
            Professional Team
          </span>
        </h1>

        

        <Link
          href="#specializations"
          className="mt-9 inline-flex items-center gap-4 border border-[#E6B325] bg-[#E6B325] px-8 py-4 text-xs font-black uppercase tracking-[3px] text-[#111111] transition-all duration-300 hover:bg-transparent hover:text-[#E6B325]"
        >
          Explore Our Team
          <span className="text-lg">→</span>
        </Link>

        

      </div>
    </section>
  );
}
