
"use client";

import { useEffect, useRef } from "react";

type GhostFibersProps = {
  color?: string;
  density?: number;
  speed?: number;
  className?: string;
};

type Fiber = {
  y: number;
  amplitude: number;
  frequency: number;
  phase: number;
  speed: number;
  opacity: number;
  width: number;
  depth: number;
};

type Particle = {
  x: number;
  y: number;
  radius: number;
  speed: number;
  opacity: number;
  phase: number;
};

export default function GhostFibers({
  color = "#FFB800",
  density = 85,
  speed = 0.85,
  className = "",
}: GhostFibersProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationId = 0;
    let width = 0;
    let height = 0;
    let time = 0;
    let fibers: Fiber[] = [];
    let particles: Particle[] = [];

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    const GOLD = color;
    const HIGHLIGHT = "#FFE3A0";
    const DEEP_GOLD = "#B87500";

    const createFibers = () => {
      const count = Math.max(20, Math.min(density, 160));

      fibers = Array.from({ length: count }, (_, index) => {
        const depth = Math.random();

        return {
          y: Math.random() * height,
          amplitude: 12 + Math.random() * 55,
          frequency: 0.0015 + Math.random() * 0.003,
          phase: Math.random() * Math.PI * 2,
          speed: 0.15 + Math.random() * 0.55,
          opacity: 0.12 + depth * 0.42,
          width: 0.5 + depth * 1.1,
          depth,
        };
      });
    };

    const createParticles = () => {
      const count = Math.max(15, Math.min(55, Math.floor(density / 2)));

      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 0.5 + Math.random() * 1.8,
        speed: 0.15 + Math.random() * 0.55,
        opacity: 0.2 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
      }));
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      width = rect.width;
      height = rect.height;

      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      createFibers();
      createParticles();
    };

    const drawFiber = (fiber: Fiber, index: number) => {
      const points = 90;

      const verticalOffset =
        Math.sin(time * 0.00035 * speed + fiber.phase) *
        fiber.amplitude *
        0.35;

      ctx.beginPath();

      for (let i = 0; i <= points; i++) {
        const progress = i / points;
        const x = progress * width;

        const wave =
          Math.sin(
            x * fiber.frequency +
              time * 0.00065 * speed * fiber.speed +
              fiber.phase
          ) * fiber.amplitude;

        const secondaryWave =
          Math.sin(
            x * 0.002 +
              time * 0.0003 * speed +
              fiber.phase * 1.5
          ) * fiber.amplitude * 0.28;

        const y = fiber.y + wave + secondaryWave + verticalOffset;

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }

      const depthOpacity = fiber.opacity;

      // Main rich-gold fiber
      ctx.strokeStyle = GOLD;
      ctx.globalAlpha = depthOpacity;
      ctx.lineWidth = fiber.width;
      ctx.shadowColor = GOLD;
      ctx.shadowBlur = fiber.depth > 0.7 ? 24 : 12;
      ctx.stroke();

      // Fine champagne highlight
      ctx.beginPath();

      for (let i = 0; i <= points; i++) {
        const progress = i / points;
        const x = progress * width;

        const wave =
          Math.sin(
            x * fiber.frequency +
              time * 0.00065 * speed * fiber.speed +
              fiber.phase
          ) * fiber.amplitude;

        const secondaryWave =
          Math.sin(
            x * 0.002 +
              time * 0.0003 * speed +
              fiber.phase * 1.5
          ) * fiber.amplitude * 0.28;

        const y =
          fiber.y +
          wave +
          secondaryWave +
          verticalOffset -
          1.1;

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }

      ctx.strokeStyle = HIGHLIGHT;
      ctx.globalAlpha = depthOpacity * 0.38;
      ctx.lineWidth = Math.max(0.35, fiber.width * 0.35);
      ctx.shadowColor = HIGHLIGHT;
      ctx.shadowBlur = 9;
      ctx.stroke();

      // Traveling golden light pulse
      const pulsePosition =
        (time * 0.00012 * speed * fiber.speed + fiber.phase / 10) % 1;

      const pulseX = pulsePosition * width;

      const pulseWave =
        Math.sin(
          pulseX * fiber.frequency +
            time * 0.00065 * speed * fiber.speed +
            fiber.phase
        ) * fiber.amplitude;

      const pulseSecondary =
        Math.sin(
          pulseX * 0.002 +
            time * 0.0003 * speed +
            fiber.phase * 1.5
        ) * fiber.amplitude * 0.28;

      const pulseY =
        fiber.y + pulseWave + pulseSecondary + verticalOffset;

      const pulseGlow = ctx.createRadialGradient(
        pulseX,
        pulseY,
        0,
        pulseX,
        pulseY,
        19
      );

      pulseGlow.addColorStop(0, "rgba(255, 239, 190, 0.95)");
      pulseGlow.addColorStop(0.2, "rgba(255, 184, 0, 0.55)");
      pulseGlow.addColorStop(1, "rgba(255, 184, 0, 0)");

      ctx.beginPath();
      ctx.fillStyle = pulseGlow;
      ctx.globalAlpha = 0.8;
      ctx.arc(pulseX, pulseY, 19, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.fillStyle = HIGHLIGHT;
      ctx.globalAlpha = 0.9;
      ctx.shadowColor = GOLD;
      ctx.shadowBlur = 18;
      ctx.arc(pulseX, pulseY, 1.5 + fiber.depth, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    };

    const drawParticles = () => {
      particles.forEach((particle) => {
        const drift = Math.sin(
          time * 0.0005 * speed + particle.phase
        );

        particle.x += particle.speed * speed;
        particle.y += drift * 0.18;

        if (particle.x > width + 10) {
          particle.x = -10;
          particle.y = Math.random() * height;
        }

        const glow = ctx.createRadialGradient(
          particle.x,
          particle.y,
          0,
          particle.x,
          particle.y,
          particle.radius * 5
        );

        glow.addColorStop(0, "rgba(255, 227, 160, 0.9)");
        glow.addColorStop(0.35, "rgba(255, 184, 0, 0.4)");
        glow.addColorStop(1, "rgba(255, 184, 0, 0)");

        ctx.beginPath();
        ctx.fillStyle = glow;
        ctx.globalAlpha = particle.opacity;
        ctx.arc(
          particle.x,
          particle.y,
          particle.radius * 5,
          0,
          Math.PI * 2
        );
        ctx.fill();

        ctx.beginPath();
        ctx.fillStyle = HIGHLIGHT;
        ctx.globalAlpha = particle.opacity;
        ctx.arc(
          particle.x,
          particle.y,
          particle.radius,
          0,
          Math.PI * 2
        );
        ctx.fill();
      });

      ctx.globalAlpha = 1;
    };

    const drawAmbientGlow = () => {
      const glow = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        0,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.65
      );

      glow.addColorStop(0, "rgba(255, 184, 0, 0.055)");
      glow.addColorStop(0.5, "rgba(184, 117, 0, 0.025)");
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");

      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
    };

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      drawAmbientGlow();

      // Draw deeper fibers first, brighter fibers on top.
      fibers.sort((a, b) => a.depth - b.depth);

      fibers.forEach((fiber, index) => {
        drawFiber(fiber, index);
      });

      drawParticles();

      time += 16;
      animationId = requestAnimationFrame(render);
    };

    resize();

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    if (!reducedMotion.matches) {
      render();
    } else {
      ctx.clearRect(0, 0, width, height);
      drawAmbientGlow();
      fibers.forEach((fiber, index) => drawFiber(fiber, index));
      drawParticles();
    }

    const handleMotionChange = () => {
      cancelAnimationFrame(animationId);

      if (!reducedMotion.matches) {
        render();
      } else {
        ctx.clearRect(0, 0, width, height);
        drawAmbientGlow();
        fibers.forEach((fiber, index) => drawFiber(fiber, index));
        drawParticles();
      }
    };

    reducedMotion.addEventListener("change", handleMotionChange);

    return () => {
      cancelAnimationFrame(animationId);
      resizeObserver.disconnect();
      reducedMotion.removeEventListener("change", handleMotionChange);
    };
  }, [color, density, speed]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
