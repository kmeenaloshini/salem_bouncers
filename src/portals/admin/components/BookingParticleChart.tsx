
"use client";

import { useEffect, useRef, useState } from "react";

type ChartItem = {
  label: string;
  value: number;
};

type Particle = {
  tube: number;
  x: number;
  progress: number;
  speed: number;
  size: number;
  alpha: number;
};

type FlowParticle = {
  from: number;
  progress: number;
  speed: number;
  offset: number;
  size: number;
};

type BookingParticleChartProps = {
  data?: ChartItem[];
  weeklyData?: ChartItem[];
  monthlyData?: ChartItem[];
  height?: number;
  /** Badge shown for the weekly / monthly range (e.g. "7 days", "6 months"). */
  weeklyBadge?: string;
  monthlyBadge?: string;
};

export default function BookingParticleChart({
  data,
  weeklyData,
  monthlyData = [],
  height = 290,
  weeklyBadge = "7 days",
  monthlyBadge = "6 months",
}: BookingParticleChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const [period, setPeriod] = useState<"weekly" | "monthly">("weekly");

  const chartData =
    period === "weekly"
      ? weeklyData ?? data ?? []
      : monthlyData;

  const totalBookings = chartData.reduce(
    (total, item) => total + item.value,
    0
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;

    if (!canvas || !wrapper) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (chartData.length === 0) return;

    let width = 0;
    let canvasHeight = height;
    let animationId = 0;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const maxValue = Math.max(
      ...chartData.map((item) => item.value),
      1
    );

    const particles: Particle[] = Array.from(
      { length: 110 },
      (_, index) => ({
        tube: index % chartData.length,
        x: Math.random(),
        progress: Math.random(),
        speed: 0.002 + Math.random() * 0.005,
        size: 0.7 + Math.random() * 1.7,
        alpha: 0.25 + Math.random() * 0.7,
      })
    );

    const flowParticles: FlowParticle[] = Array.from(
      { length: 45 },
      (_, index) => ({
        from: index % Math.max(chartData.length - 1, 1),
        progress: Math.random(),
        speed: 0.002 + Math.random() * 0.004,
        offset: Math.random() * 12 - 6,
        size: 0.8 + Math.random() * 1.5,
      })
    );

    let pointer = { x: -1000, y: -1000 };

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();

      width = rect.width;
      canvasHeight = height;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(canvasHeight * dpr);

      canvas.style.width = `${width}px`;
      canvas.style.height = `${canvasHeight}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const getTubes = () => {
      const sidePadding = 30;
      const availableWidth = Math.max(width - sidePadding * 2, 100);
      const gap = availableWidth / chartData.length;

      const tubeWidth = Math.min(42, gap * 0.48);
      const tubeHeight = canvasHeight - 75;
      const top = 22;
      const bottom = top + tubeHeight;

      return chartData.map((item, index) => {
        const centerX = sidePadding + gap * index + gap / 2;
        const fillRatio = item.value / maxValue;
        const fillHeight = fillRatio * tubeHeight * 0.76;

        return {
          ...item,
          centerX,
          x: centerX - tubeWidth / 2,
          y: top,
          width: tubeWidth,
          height: tubeHeight,
          bottom,
          fillHeight,
          fillTop: bottom - fillHeight,
          fillRatio,
        };
      });
    };

    const roundedRect = (
      x: number,
      y: number,
      w: number,
      h: number,
      radius: number
    ) => {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
    };

    const drawBackground = () => {
      ctx.save();

      ctx.strokeStyle = "rgba(255,255,255,0.035)";
      ctx.lineWidth = 1;

      for (let y = 35; y < canvasHeight - 45; y += 35) {
        ctx.beginPath();
        ctx.moveTo(10, y);
        ctx.lineTo(width - 10, y);
        ctx.stroke();
      }

      const glow = ctx.createRadialGradient(
        width / 2,
        canvasHeight / 2,
        5,
        width / 2,
        canvasHeight / 2,
        width * 0.65
      );

      glow.addColorStop(0, "rgba(230,179,37,0.055)");
      glow.addColorStop(1, "rgba(230,179,37,0)");

      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, canvasHeight);

      ctx.restore();
    };

    const drawSand = (
      tube: ReturnType<typeof getTubes>[number],
      time: number
    ) => {
      const { x, width: w, bottom, fillTop, fillHeight } = tube;

      if (fillHeight <= 0) return;

      ctx.save();

      roundedRect(x, tube.y, w, tube.height, 9);
      ctx.clip();

      const gradient = ctx.createLinearGradient(
        x,
        fillTop,
        x + w,
        bottom
      );

      gradient.addColorStop(0, "#fff0a3");
      gradient.addColorStop(0.3, "#e6b325");
      gradient.addColorStop(0.72, "#bd8418");
      gradient.addColorStop(1, "#80500c");

      ctx.beginPath();
      ctx.moveTo(x, bottom);
      ctx.lineTo(x, fillTop + 12);

      ctx.bezierCurveTo(
        x + w * 0.22,
        fillTop - 5 - Math.sin(time * 0.001) * 2,
        x + w * 0.78,
        fillTop - 5 + Math.sin(time * 0.001) * 2,
        x + w,
        fillTop + 12
      );

      ctx.lineTo(x + w, bottom);
      ctx.closePath();

      ctx.fillStyle = gradient;
      ctx.fill();

      for (let i = 0; i < 38; i++) {
        const grainX = x + 3 + Math.random() * (w - 6);
        const grainY =
          fillTop + 12 + Math.random() * Math.max(fillHeight - 10, 1);

        ctx.fillStyle =
          Math.random() > 0.5
            ? "rgba(255,244,190,0.65)"
            : "rgba(100,61,5,0.32)";

        ctx.beginPath();
        ctx.arc(grainX, grainY, Math.random() * 0.9 + 0.25, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    const drawGlass = (
      tube: ReturnType<typeof getTubes>[number],
      time: number
    ) => {
      const { x, y, width: w, height: h } = tube;

      ctx.save();

      roundedRect(x, y, w, h, 9);

      const glassGradient = ctx.createLinearGradient(x, 0, x + w, 0);
      glassGradient.addColorStop(0, "rgba(255,255,255,0.015)");
      glassGradient.addColorStop(0.2, "rgba(255,255,255,0.08)");
      glassGradient.addColorStop(0.5, "rgba(255,255,255,0.015)");
      glassGradient.addColorStop(0.85, "rgba(255,255,255,0.07)");
      glassGradient.addColorStop(1, "rgba(255,255,255,0.015)");

      ctx.fillStyle = glassGradient;
      ctx.fill();

      ctx.strokeStyle = "rgba(255,255,255,0.32)";
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x + 5, y + 12);
      ctx.lineTo(x + 5, y + h - 15);

      ctx.strokeStyle = "rgba(255,255,255,0.27)";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x + w - 5, y + 15);
      ctx.lineTo(x + w - 5, y + h - 20);

      ctx.strokeStyle = "rgba(255,255,255,0.09)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(
        x + w / 2,
        y + 2,
        w / 2 - 1,
        4,
        0,
        0,
        Math.PI * 2
      );

      ctx.strokeStyle = "rgba(255,255,255,0.38)";
      ctx.stroke();

      const shine = 0.4 + Math.sin(time * 0.0015) * 0.15;

      ctx.strokeStyle = `rgba(230,179,37,${shine})`;
      ctx.lineWidth = 1;

      ctx.beginPath();
      ctx.moveTo(x + 2, tube.fillTop);
      ctx.lineTo(x + w - 2, tube.fillTop);
      ctx.stroke();

      ctx.restore();
    };

    const drawFallingParticles = (
      tubes: ReturnType<typeof getTubes>
    ) => {
      particles.forEach((particle) => {
        const tube = tubes[particle.tube];
        if (!tube) return;

        const particleX =
          tube.x + 5 + particle.x * (tube.width - 10);

        const availableFall = Math.max(tube.fillTop - tube.y - 8, 8);
        const particleY =
          tube.y + 6 + particle.progress * availableFall;

        const hoverDistance = Math.hypot(
          pointer.x - particleX,
          pointer.y - particleY
        );

        const hoverBoost = hoverDistance < 65 ? 1.7 : 1;

        ctx.beginPath();
        ctx.arc(
          particleX,
          particleY,
          particle.size * hoverBoost,
          0,
          Math.PI * 2
        );

        ctx.fillStyle = `rgba(255,218,105,${particle.alpha})`;
        ctx.shadowColor = "#e6b325";
        ctx.shadowBlur = hoverDistance < 65 ? 12 : 5;
        ctx.fill();
        ctx.shadowBlur = 0;

        particle.progress += particle.speed;

        if (particle.progress > 1) {
          particle.progress = 0;
          particle.x = Math.random();
        }
      });
    };

    const drawFlowBetweenTubes = (
      tubes: ReturnType<typeof getTubes>
    ) => {
      if (tubes.length < 2) return;

      flowParticles.forEach((particle) => {
        const from = tubes[particle.from];
        const to = tubes[particle.from + 1];

        if (!from || !to) return;

        const startX = from.centerX + from.width * 0.2;
        const startY = from.fillTop + 8;

        const endX = to.centerX - to.width * 0.2;
        const endY = to.fillTop + 8;

        const controlY =
          Math.min(startY, endY) -
          28 -
          Math.sin(particle.progress * Math.PI) * 14;

        const t = particle.progress;
        const oneMinusT = 1 - t;

        const px =
          oneMinusT * oneMinusT * startX +
          2 * oneMinusT * t * ((startX + endX) / 2) +
          t * t * endX;

        const py =
          oneMinusT * oneMinusT * startY +
          2 * oneMinusT * t * controlY +
          t * t * endY +
          particle.offset;

        ctx.beginPath();
        ctx.arc(px, py, particle.size, 0, Math.PI * 2);

        ctx.fillStyle = `rgba(255,210,85,${
          0.35 + Math.sin(t * Math.PI) * 0.55
        })`;

        ctx.shadowColor = "#e6b325";
        ctx.shadowBlur = 9;
        ctx.fill();
        ctx.shadowBlur = 0;

        particle.progress += particle.speed;

        if (particle.progress >= 1) {
          particle.progress = 0;
          particle.offset = Math.random() * 12 - 6;
        }
      });
    };

    const drawLabels = (tubes: ReturnType<typeof getTubes>) => {
      ctx.save();

      ctx.textAlign = "center";
      ctx.textBaseline = "top";

      tubes.forEach((tube) => {
        ctx.font = "11px Arial";
        ctx.fillStyle = "rgba(245,231,189,0.75)";
        ctx.fillText(tube.label, tube.centerX, tube.bottom + 15);

        ctx.font = "bold 11px Arial";
        ctx.fillStyle = "#e6b325";
        ctx.fillText(String(tube.value), tube.centerX, tube.bottom + 31);
      });

      ctx.restore();
    };

    const draw = (time: number) => {
      if (!width) return;

      ctx.clearRect(0, 0, width, canvasHeight);

      drawBackground();

      const tubes = getTubes();

      drawFallingParticles(tubes);

      tubes.forEach((tube) => drawSand(tube, time));
      tubes.forEach((tube) => drawGlass(tube, time));

      drawFlowBetweenTubes(tubes);
      drawLabels(tubes);
    };

    const animate = (time: number) => {
      draw(time);

      if (!reducedMotion) {
        animationId = requestAnimationFrame(animate);
      }
    };

    const observer = new ResizeObserver(() => {
      resize();
      draw(performance.now());
    });

    observer.observe(wrapper);

    resize();

    if (reducedMotion) {
      draw(0);
    } else {
      animationId = requestAnimationFrame(animate);
    }

    const handlePointerMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();

      pointer = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };
    };

    const handlePointerLeave = () => {
      pointer = { x: -1000, y: -1000 };
    };

    canvas.addEventListener("pointermove", handlePointerMove);
    canvas.addEventListener("pointerleave", handlePointerLeave);

    return () => {
      cancelAnimationFrame(animationId);
      observer.disconnect();

      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerleave", handlePointerLeave);
    };
  }, [chartData, height]);

  return (
    <div className="mt-5 w-full">
      {/* Chart heading and filters */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-300">
            Booking Activity
          </p>
          <p className="mt-1 text-[11px] text-stone-500">
            {period === "weekly"
              ? "Bookings received over the last 7 days"
              : "Bookings received month by month"}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/40 p-1">
          <button
            type="button"
            onClick={() => setPeriod("weekly")}
            className={`rounded-lg px-4 py-2 text-[11px] font-semibold uppercase tracking-wider transition-all duration-300 ${
              period === "weekly"
                ? "bg-[#e6b325] text-black shadow-[0_0_18px_rgba(230,179,37,0.25)]"
                : "text-stone-400 hover:bg-white/5 hover:text-white"
            }`}
          >
            Weekly
          </button>

          <button
            type="button"
            onClick={() => setPeriod("monthly")}
            className={`rounded-lg px-4 py-2 text-[11px] font-semibold uppercase tracking-wider transition-all duration-300 ${
              period === "monthly"
                ? "bg-[#e6b325] text-black shadow-[0_0_18px_rgba(230,179,37,0.25)]"
                : "text-stone-400 hover:bg-white/5 hover:text-white"
            }`}
          >
            Monthly
          </button>
        </div>
      </div>

      {/* Booking total */}
      <div className="mb-3 flex items-end justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.15em] text-stone-500">
            {period === "weekly" ? "Weekly bookings" : "Monthly bookings"}
          </p>
          <p className="mt-1 text-2xl font-semibold text-[#f5e7bd]">
            {totalBookings.toLocaleString("en-IN")}
          </p>
        </div>

        <span className="rounded-full border border-[#e6b325]/20 bg-[#e6b325]/[0.07] px-3 py-1 text-[9px] uppercase tracking-widest text-[#e6b325]">
          {period === "weekly" ? weeklyBadge : monthlyBadge}
        </span>
      </div>

      {/* Animated chart */}
      <div
        ref={wrapperRef}
        className="relative w-full overflow-hidden rounded-xl"
        style={{ height }}
      >
        <canvas
          ref={canvasRef}
          className="block h-full w-full"
          aria-label={`Animated golden sand booking activity chart showing ${
            period === "weekly" ? "weekly" : "monthly"
          } bookings`}
          role="img"
        />
        {chartData.length === 0 && (
          <div className="absolute inset-0 grid place-items-center text-xs text-stone-500">
            No booking data to display yet.
          </div>
        )}
      </div>

      {/* Chart footer */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#e6b325] shadow-[0_0_10px_#e6b325]" />
          <span className="text-[10px] uppercase tracking-[0.16em] text-stone-500">
            Golden particle flow
          </span>
        </div>

        <span className="text-[10px] text-stone-600">
          Interactive glass tube visualization
        </span>
      </div>
    </div>
  );
}
