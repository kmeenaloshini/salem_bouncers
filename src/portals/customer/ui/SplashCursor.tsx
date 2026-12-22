
"use client";

import { useEffect, useRef } from "react";

type Props = {
  colors?: string[];
  size?: number;
  trail?: number;
  intensity?: number;
  force?: number;
  swirl?: number;
  momentum?: number;
  quality?: "high" | "medium" | "low";
  clickSplash?: boolean;
  contained?: boolean;
  zIndex?: number;
  rainbow?: boolean;
  colorSpeed?: number;
  shading?: number;
  intro?: boolean;
  theme?: "dark" | "light";
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
};

export default function SplashCursor({
  colors = ["#E6B325", "#B8860B", "#FAF9F6"],
  size = 1.6,
  trail = 2.5,
  intensity = 1,
  force = 1,
  swirl = 3,
  momentum = 1,
  quality = "high",
  clickSplash = false,
  contained = true,
  zIndex = 0,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // IMPORTANT: Listen on the actual cards container,
    // not on the pointer-events-none overlay.
    const overlay = canvas.parentElement;
    const host = overlay?.parentElement;

    if (!overlay || !host) return;

    let width = 0;
    let height = 0;
    let animationId = 0;
    let lastX = -100;
    let lastY = -100;

    const particles: Particle[] = [];

    const resize = () => {
      const rect = contained
        ? host.getBoundingClientRect()
        : {
            width: window.innerWidth,
            height: window.innerHeight,
          };

      width = rect.width;
      height = rect.height;

      const dpr = Math.min(
        window.devicePixelRatio || 1,
        quality === "high" ? 2 : quality === "medium" ? 1.5 : 1
      );

      canvas.width = width * dpr;
      canvas.height = height * dpr;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const observer = new ResizeObserver(resize);
    observer.observe(host);

    const addParticle = (x: number, y: number, distance: number) => {
      const color = colors[
        Math.floor(Math.random() * colors.length)
      ];

      particles.push({
        x,
        y,
        vx: (x - lastX) * 0.08 * force,
        vy: (y - lastY) * 0.08 * force,
        radius: (15 + Math.min(distance, 40)) * size,
        color,
        life: 1,
      });

      if (particles.length > 120) {
        particles.shift();
      }
    };

    const handleMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;

      const rect = canvas.getBoundingClientRect();

      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;

      const dx = x - lastX;
      const dy = y - lastY;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance > 1 && distance < 150) {
        const steps = Math.max(
          1,
          Math.ceil(distance / 8)
        );

        for (let i = 1; i <= steps; i++) {
          const t = i / steps;

          addParticle(
            lastX + dx * t,
            lastY + dy * t,
            distance * trail * 0.2
          );
        }
      }

      lastX = x;
      lastY = y;
    };

    const handleLeave = () => {
      lastX = -100;
      lastY = -100;
    };

    const handleClick = (event: PointerEvent) => {
      if (!clickSplash) return;

      const rect = canvas.getBoundingClientRect();

      for (let i = 0; i < 12; i++) {
        addParticle(
          event.clientX - rect.left + Math.random() * 30 - 15,
          event.clientY - rect.top + Math.random() * 30 - 15,
          30
        );
      }
    };

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];

        p.x += p.vx;
        p.y += p.vy;

        p.vx *= 0.96 * Math.min(momentum, 1.2);
        p.vy *= 0.96 * Math.min(momentum, 1.2);

        p.vx += Math.sin(p.y * 0.02) * swirl * 0.015;
        p.vy += Math.cos(p.x * 0.02) * swirl * 0.015;

        p.life -= 0.009 / Math.max(intensity, 0.1);

        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }

        const radius = p.radius * p.life;

        const gradient = ctx.createRadialGradient(
          p.x,
          p.y,
          0,
          p.x,
          p.y,
          radius
        );

        gradient.addColorStop(
          0,
          `${p.color}99`
        );

        gradient.addColorStop(
          0.35,
          `${p.color}55`
        );

        gradient.addColorStop(
          1,
          `${p.color}00`
        );

        ctx.globalCompositeOperation = "screen";
        ctx.fillStyle = gradient;

        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalCompositeOperation = "source-over";

      animationId = requestAnimationFrame(render);
    };

    // Listen to the cards container.
    host.addEventListener("pointermove", handleMove);
    host.addEventListener("pointerleave", handleLeave);

    if (clickSplash) {
      host.addEventListener("click", handleClick);
    }

    render();

    return () => {
      cancelAnimationFrame(animationId);
      observer.disconnect();

      host.removeEventListener("pointermove", handleMove);
      host.removeEventListener("pointerleave", handleLeave);
      host.removeEventListener("click", handleClick);
    };
  }, [
    colors,
    size,
    trail,
    intensity,
    force,
    swirl,
    momentum,
    quality,
    clickSplash,
    contained,
  ]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 h-full w-full"
      style={{ zIndex }}
      aria-hidden="true"
    />
  );
}