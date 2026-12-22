
"use client";

import { motion } from "framer-motion";
import { useState, type ReactNode, type MouseEvent } from "react";

interface HoloCardProps {
  children: ReactNode;
  className?: string;
}

const sparkles = Array.from({ length: 28 }, (_, i) => ({
  id: i,
  left: `${(i * 37 + 13) % 100}%`,
  top: `${(i * 53 + 7) % 100}%`,
  size: 2 + (i % 4),
  delay: (i % 9) * 0.35,
  duration: 1.4 + (i % 5) * 0.4,
}));

export default function HoloCard({
  children,
  className = "",
}: HoloCardProps) {
  const [pointer, setPointer] = useState({
    x: 50,
    y: 50,
    rotateX: 0,
    rotateY: 0,
    active: false,
  });

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();

    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;

    setPointer({
      x,
      y,
      rotateX: ((50 - y) / 50) * 9,
      rotateY: ((x - 50) / 50) * 11,
      active: true,
    });
  };

  const handleMouseLeave = () => {
    setPointer({
      x: 50,
      y: 50,
      rotateX: 0,
      rotateY: 0,
      active: false,
    });
  };

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      animate={{
        rotateX: pointer.rotateX,
        rotateY: pointer.rotateY,
        scale: pointer.active ? 1.035 : 1,
      }}
      transition={{
        type: "spring",
        stiffness: 180,
        damping: 18,
        mass: 0.6,
      }}
      style={{
        perspective: 1000,
        transformStyle: "preserve-3d",
        borderRadius: 20,
      }}
      className={`group relative isolate h-full cursor-pointer ${className}`}
    >
      {/* BRIGHT OUTER HOLOGRAPHIC GLOW */}
      <div
        className="pointer-events-none absolute -inset-[2px] rounded-[22px] opacity-80 blur-[2px] transition-all duration-500 group-hover:opacity-100 group-hover:blur-[7px]"
        style={{
          background:
            "linear-gradient(125deg, #ffcf4a, #ff4fd8, #55eaff, #8b5cff, #fff08a, #ff8b36)",
        }}
      />

      {/* MAIN CARD */}
      <div className="relative h-full overflow-hidden rounded-[20px] border border-[#ffe58a]/50 bg-[#111116] shadow-[0_12px_40px_rgba(0,0,0,0.55)] transition-shadow duration-300 group-hover:shadow-[0_15px_55px_rgba(255,190,55,0.22)]">

        {/* BRIGHT RAINBOW FOIL */}
        <motion.div
          className="pointer-events-none absolute inset-0 z-[1] mix-blend-screen"
          animate={{
            opacity: pointer.active ? 0.8 : 0.48,
            backgroundPosition: pointer.active
              ? [`${pointer.x}% ${pointer.y}%`, "100% 100%"]
              : ["0% 0%", "100% 100%"],
          }}
          transition={{
            duration: 3,
            repeat: Infinity,
            repeatType: "reverse",
            ease: "linear",
          }}
          style={{
            backgroundImage: `
              linear-gradient(
                115deg,
                rgba(255, 55, 180, 0.42),
                rgba(80, 220, 255, 0.38),
                rgba(180, 95, 255, 0.40),
                rgba(255, 225, 100, 0.42),
                rgba(255, 95, 80, 0.35)
              ),
              repeating-linear-gradient(
                125deg,
                transparent 0px,
                rgba(255,255,255,0.15) 2px,
                transparent 5px,
                transparent 10px
              )
            `,
            backgroundSize: "250% 250%, 100% 100%",
          }}
        />

        {/* STRONG MOVING REFLECTION */}
        <div
          className="pointer-events-none absolute inset-0 z-[2] transition-opacity duration-300"
          style={{
            opacity: pointer.active ? 1 : 0.65,
            background: `radial-gradient(
              circle at ${pointer.x}% ${pointer.y}%,
              rgba(255,255,255,0.48) 0%,
              rgba(255,220,120,0.22) 12%,
              rgba(255,80,200,0.13) 28%,
              transparent 58%
            )`,
          }}
        />

        {/* DIAGONAL HOLOGRAPHIC LIGHT BANDS */}
        <motion.div
          className="pointer-events-none absolute -inset-y-full left-[-80%] z-[3] w-[65%] rotate-[25deg] bg-gradient-to-r from-transparent via-white/25 to-transparent"
          animate={{
            left: ["-80%", "180%"],
          }}
          transition={{
            duration: 4.5,
            repeat: Infinity,
            repeatDelay: 1.2,
            ease: "easeInOut",
          }}
        />

        {/* GOLDEN LIGHT EDGE */}
        <div className="pointer-events-none absolute inset-0 z-[4] rounded-[20px] border border-[#ffe58a]/35 shadow-[inset_0_0_25px_rgba(255,210,90,0.10)]" />

        {/* SPARKLING GLITTER */}
        <div className="pointer-events-none absolute inset-0 z-[5] overflow-hidden">
          {sparkles.map((sparkle) => (
            <motion.span
              key={sparkle.id}
              className="absolute block rounded-full bg-white"
              style={{
                left: sparkle.left,
                top: sparkle.top,
                width: sparkle.size,
                height: sparkle.size,
                boxShadow:
                  "0 0 5px #fff, 0 0 12px #ffe58a, 0 0 20px #ff9bdf",
              }}
              animate={{
                opacity: [0.1, 1, 0.25, 0.9, 0.1],
                scale: [0.5, 1.8, 0.7, 1.5, 0.5],
              }}
              transition={{
                duration: sparkle.duration,
                delay: sparkle.delay,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />
          ))}
        </div>

        {/* CENTRAL LIGHT FLASH */}
        <motion.div
          className="pointer-events-none absolute -left-1/2 top-0 z-[5] h-full w-1/2 rotate-[20deg] bg-gradient-to-r from-transparent via-white/20 to-transparent"
          animate={{
            x: ["0%", "350%"],
          }}
          transition={{
            duration: 5,
            repeat: Infinity,
            repeatDelay: 2,
            ease: "easeInOut",
          }}
        />

        {/* CARD CONTENT */}
        <div
          className="relative z-10 h-full"
          style={{
            transform: "translateZ(25px)",
          }}
        >
          {children}
        </div>
      </div>
    </motion.div>
  );
}
