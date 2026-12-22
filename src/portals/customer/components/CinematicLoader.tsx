
"use client";

import { useEffect, useState } from "react";

type CinematicLoaderProps = {
  onComplete: () => void;
};

const particles = Array.from({ length: 24 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  top: `${(i * 53 + 7) % 100}%`,
  delay: `${(i % 8) * 0.35}s`,
  size: i % 3 === 0 ? "4px" : "2px",
}));

export default function CinematicLoader({
  onComplete,
}: CinematicLoaderProps) {
  const [progress, setProgress] = useState(0);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    let currentProgress = 0;
    let pageLoaded = document.readyState === "complete";
    let minimumTimePassed = false;
    let finished = false;

    const startTime = window.setTimeout(() => {
      minimumTimePassed = true;
      checkComplete();
    }, 2600);

    const handleLoad = () => {
      pageLoaded = true;
      checkComplete();
    };

    function checkComplete() {
      if (
        finished ||
        !pageLoaded ||
        !minimumTimePassed ||
        currentProgress < 90
      ) {
        return;
      }

      finished = true;
      setProgress(100);

      window.setTimeout(() => {
        setExiting(true);
        window.setTimeout(onComplete, 850);
      }, 450);
    }

    window.addEventListener("load", handleLoad);

    const progressTimer = window.setInterval(() => {
      if (currentProgress < 90) {
        currentProgress += Math.max(
          0.3,
          (90 - currentProgress) * 0.055
        );

        currentProgress = Math.min(currentProgress, 90);
        setProgress(Math.floor(currentProgress));
      }

      checkComplete();
    }, 60);

    return () => {
      window.clearTimeout(startTime);
      window.clearInterval(progressTimer);
      window.removeEventListener("load", handleLoad);
    };
  }, [onComplete]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 z-[100000] flex items-center justify-center overflow-hidden bg-[#080807] transition-all duration-1000 ${
        exiting
          ? "pointer-events-none opacity-0 scale-105"
          : "opacity-100 scale-100"
      }`}
    >
      {/* Background lighting */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(184,134,11,0.16),transparent_55%)]" />

      <div className="absolute inset-0 bg-[linear-gradient(115deg,transparent_35%,rgba(230,179,37,0.06)_50%,transparent_65%)] animate-pulse" />

      {/* Golden particles */}
      {particles.map((particle, index) => (
        <span
          key={index}
          className="absolute rounded-full bg-[#E6B325] shadow-[0_0_12px_#E6B325] animate-pulse"
          style={{
            left: particle.left,
            top: particle.top,
            width: particle.size,
            height: particle.size,
            animationDelay: particle.delay,
          }}
        />
      ))}

      {/* Center content */}
      <div className="relative z-10 flex w-[85%] max-w-xl flex-col items-center text-center">
        <div className="relative mb-8">
          <div className="absolute -inset-12 rounded-full bg-[#E6B325]/10 blur-3xl animate-pulse" />

          <div className="relative flex h-32 w-32 items-center justify-center rounded-full border border-[#E6B325]/50 shadow-[0_0_45px_rgba(230,179,37,0.16)]">
            <div className="absolute inset-2 rounded-full border border-[#E6B325]/30 animate-[spin_12s_linear_infinite]" />

            <span className="font-heading text-5xl font-semibold tracking-widest text-[#E6B325]">
              SB
            </span>
          </div>
        </div>

        <p className="text-2xl font-bold tracking-[0.35em] text-white sm:text-3xl">
          SALEM <span className="text-[#E6B325]">BOUNCERS</span>
        </p>

        <p className="mt-3 text-[10px] tracking-[0.45em] text-[#D6D6D6]/70 sm:text-xs">
          THE ART OF PROTECTION
        </p>

        {/* Progress bar */}
        <div className="mt-14 w-full max-w-sm">
          <div className="mb-3 flex items-center justify-between text-[9px] tracking-[0.25em] text-[#E6B325]">
            <span>PREPARING YOUR EXPERIENCE</span>
            <span>{progress}%</span>
          </div>

          <div className="h-[2px] w-full overflow-hidden bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-[#8A6415] via-[#E6B325] to-[#FFF0A6] shadow-[0_0_15px_#E6B325] transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <p className="mt-8 text-[9px] tracking-[0.5em] text-white/30">
          EXCELLENCE. DISCIPLINE. SECURITY.
        </p>
      </div>

      <div className="absolute bottom-8 left-0 right-0 text-center">
        <span className="text-[9px] tracking-[0.4em] text-[#E6B325]/50">
          SALEM • TAMIL NADU
        </span>
      </div>
    </div>
  );
}
