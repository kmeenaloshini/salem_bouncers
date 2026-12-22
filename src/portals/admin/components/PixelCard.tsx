
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type MouseEvent,
} from "react";

interface PixelCardProps {
  children: ReactNode;
  className?: string;
}

interface Pixel {
  x: number;
  y: number;
  delay: number;
  size: number;
}

export default function PixelCard({
  children,
  className = "",
}: PixelCardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef<number | null>(null);
  const [hovered, setHovered] = useState(false);

  const pointerRef = useRef({ x: 0.5, y: 0.5 });

  const drawPixels = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;

    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = container.clientWidth;
    const height = container.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    ctx.scale(dpr, dpr);

    const pixelSize = 7;
    const columns = Math.ceil(width / pixelSize);
    const rows = Math.ceil(height / pixelSize);

    const originX = pointerRef.current.x * width;
    const originY = pointerRef.current.y * height;
    const maxDistance = Math.sqrt(width * width + height * height);

    const pixels: Pixel[] = [];

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const x = col * pixelSize;
        const y = row * pixelSize;

        const distance = Math.sqrt(
          (x - originX) ** 2 + (y - originY) ** 2
        );

        pixels.push({
          x,
          y,
          delay: (distance / maxDistance) * 0.8,
          size: 1 + Math.random() * 2,
        });
      }
    }

    let startTime: number | null = null;

    const animate = (timestamp: number) => {
      if (!canvasRef.current || !containerRef.current) return;

      if (startTime === null) startTime = timestamp;

      const elapsed = (timestamp - startTime) / 1000;

      ctx.clearRect(0, 0, width, height);

      pixels.forEach((pixel, index) => {
        const progress = Math.max(
          0,
          Math.min(1, (elapsed - pixel.delay) / 0.35)
        );

        if (progress <= 0) return;

        const twinkle =
          0.5 + Math.sin(elapsed * 7 + index * 0.7) * 0.35;

        const alpha = progress * twinkle;

        ctx.fillStyle = `rgba(255, ${190 + Math.floor(twinkle * 50)}, 80, ${alpha})`;

        ctx.shadowColor = "rgba(255, 190, 50, 0.8)";
        ctx.shadowBlur = 8 * alpha;

        ctx.fillRect(
          pixel.x,
          pixel.y,
          pixel.size + 2,
          pixel.size + 2
        );

        ctx.shadowBlur = 0;
      });

      if (hovered && elapsed < 1.5) {
        animationRef.current = requestAnimationFrame(animate);
      } else {
        animationRef.current = null;
      }
    };

    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current);
    }

    animationRef.current = requestAnimationFrame(animate);
  }, [hovered]);

  useEffect(() => {
    if (hovered) drawPixels();

    return () => {
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
    };
  }, [hovered, drawPixels]);

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();

    pointerRef.current = {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    };
  };

  const handleMouseEnter = (event: MouseEvent<HTMLDivElement>) => {
    handleMouseMove(event);
    setHovered(true);
  };

  return (
    <div
      ref={containerRef}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHovered(false)}
      className={`group/pixel relative isolate overflow-hidden rounded-xl ${className}`}
    >
      {/* Pixel animation */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-0 opacity-90"
      />

      {/* Background glow */}
      <div
        className={`pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(circle_at_center,rgba(230,179,37,0.18),transparent_70%)] transition-opacity duration-500 ${
          hovered ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Animated border */}
      <div
        className={`pointer-events-none absolute inset-0 z-10 rounded-xl border transition-all duration-500 ${
          hovered
            ? "border-[#ffe28a]/60 shadow-[inset_0_0_25px_rgba(230,179,37,0.12),0_0_22px_rgba(230,179,37,0.12)]"
            : "border-white/[0.06]"
        }`}
      />

      {/* Content */}
      <div className="relative z-20 h-full">
        {children}
      </div>
    </div>
  );
}
