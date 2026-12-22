
"use client";

import { useEffect, useRef } from "react";

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  angle: number;
  orbit: number;
  speed: number;
  phase: number;
};

type Target = {
  element: HTMLElement;
  x: number;
  y: number;
  width: number;
  height: number;
};

export default function ProtectiveHandCursor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const media = window.matchMedia(
      "(pointer: coarse), (prefers-reduced-motion: reduce)"
    );

    if (media.matches) return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const PARTICLE_COUNT = 230;

    const mouse = {
      x: width / 2,
      y: height / 2,
      lastX: width / 2,
      lastY: height / 2,
      active: false,
      lastMove: 0,
    };

    const smoothMouse = {
      x: mouse.x,
      y: mouse.y,
    };

    let hoveredTarget: Target | null = null;
    let selectedTarget: Target | null = null;

    let animationFrame = 0;
    let disposed = false;

    const particles: Particle[] = [];

    const random = (min: number, max: number) =>
      Math.random() * (max - min) + min;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const angle = random(0, Math.PI * 2);
      const distance = random(15, 180);

      particles.push({
        x: mouse.x + Math.cos(angle) * distance,
        y: mouse.y + Math.sin(angle) * distance,
        vx: 0,
        vy: 0,
        size: random(0.8, 2.7),
        alpha: random(0.4, 1),
        angle: random(0, Math.PI * 2),
        orbit: random(15, 125),
        speed: random(0.008, 0.035),
        phase: random(0, Math.PI * 2),
      });
    }

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas!.width = width * dpr;
      canvas!.height = height * dpr;
      canvas!.style.width = `${width}px`;
      canvas!.style.height = `${height}px`;

      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();

    function findTarget(
      element: EventTarget | null
    ): Target | null {
      if (!(element instanceof HTMLElement)) return null;

      const interactive = element.closest(
        "a, button, [role='button'], [role='option'], [role='radio'], [role='checkbox'], [data-cursor-protect]"
      ) as HTMLElement | null;

      if (!interactive) return null;

      const rect = interactive.getBoundingClientRect();

      return {
        element: interactive,
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height,
      };
    }

    function updateTargetPosition(
      target: Target | null
    ): Target | null {
      if (!target || !target.element.isConnected) return null;

      const rect = target.element.getBoundingClientRect();

      return {
        element: target.element,
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height,
      };
    }

    function pointerMove(event: PointerEvent) {
      mouse.lastX = mouse.x;
      mouse.lastY = mouse.y;

      mouse.x = event.clientX;
      mouse.y = event.clientY;
      mouse.active = true;
      mouse.lastMove = performance.now();

      hoveredTarget = findTarget(event.target);
    }

    function pointerLeave() {
      mouse.active = false;
      hoveredTarget = null;
    }

    function handleClick(event: MouseEvent) {
      const clicked = findTarget(event.target);
      if (!clicked) return;

      const element = clicked.element;

      const isSelectable =
        element.matches(
          "[role='option'], [role='radio'], [role='checkbox'], input, button[data-cursor-select]"
        ) ||
        element.getAttribute("aria-pressed") === "true" ||
        element.getAttribute("aria-selected") === "true" ||
        element.getAttribute("aria-checked") === "true";

      if (isSelectable) {
        selectedTarget = clicked;
      }
    }

    function handleSelectionChange(event: Event) {
      const element = event.target;

      if (!(element instanceof HTMLElement)) return;

      const target = findTarget(element);
      if (!target) return;

      const selected =
        element.matches(":checked, :selected") ||
        element.getAttribute("aria-selected") === "true" ||
        element.getAttribute("aria-checked") === "true" ||
        element.getAttribute("aria-pressed") === "true" ||
        element.classList.contains("selected") ||
        element.classList.contains("active");

      if (selected) {
        selectedTarget = target;
      } else if (selectedTarget?.element === target.element) {
        selectedTarget = null;
      }
    }

    window.addEventListener("pointermove", pointerMove);
    document.addEventListener("pointerleave", pointerLeave);
    window.addEventListener("resize", resize);
    document.addEventListener("click", handleClick, true);
    document.addEventListener("change", handleSelectionChange, true);

    function getPerimeterPoint(
      index: number,
      total: number,
      rect: Target,
      time: number,
      selected: boolean
    ) {
      const padding = selected ? 12 : 9;

      const w = rect.width + padding * 2;
      const h = rect.height + padding * 2;

      const perimeter = 2 * (w + h);

      const distance =
        ((index / total) * perimeter +
          time * (selected ? 0.018 : 0.009)) %
        perimeter;

      let x = 0;
      let y = 0;

      if (distance < w) {
        x = rect.x - padding + distance;
        y = rect.y - padding;
      } else if (distance < w + h) {
        x = rect.x + rect.width + padding;
        y = rect.y - padding + (distance - w);
      } else if (distance < 2 * w + h) {
        x =
          rect.x +
          rect.width +
          padding -
          (distance - w - h);

        y = rect.y + rect.height + padding;
      } else {
        x = rect.x - padding;

        y =
          rect.y +
          rect.height +
          padding -
          (distance - 2 * w - h);
      }

      const wave = Math.sin(time * 0.003 + index * 0.4);
      const offset = wave * (selected ? 2 : 1.2);

      if (distance < w) {
        y -= offset;
      } else if (distance < w + h) {
        x += offset;
      } else if (distance < 2 * w + h) {
        y += offset;
      } else {
        x -= offset;
      }

      return { x, y };
    }

    function drawGlow(
      x: number,
      y: number,
      radius: number,
      color: string,
      alpha: number
    ) {
      const gradient = ctx!.createRadialGradient(
        x, y, 0, x, y, radius
      );

      gradient.addColorStop(0, color);
      gradient.addColorStop(1, "rgba(255, 180, 60, 0)");

      ctx!.globalAlpha = alpha;
      ctx!.fillStyle = gradient;
      ctx!.beginPath();
      ctx!.arc(x, y, radius, 0, Math.PI * 2);
      ctx!.fill();
      ctx!.globalAlpha = 1;
    }

    function drawParticle(
      particle: Particle,
      time: number,
      selected: boolean,
      opacity: number
    ) {
      const shimmer =
        0.7 + Math.sin(time * 0.004 + particle.phase) * 0.3;

      const alpha = particle.alpha * shimmer * opacity;

      if (alpha <= 0.001) return;

      ctx!.save();

      ctx!.globalAlpha = alpha * 0.5;
      ctx!.shadowBlur = selected ? 23 : 15;
      ctx!.shadowColor = selected ? "#ffd36c" : "#ffc15a";
      ctx!.fillStyle = "#ffcf79";

      ctx!.beginPath();
      ctx!.arc(
        particle.x,
        particle.y,
        particle.size * (selected ? 2.3 : 1.8),
        0,
        Math.PI * 2
      );
      ctx!.fill();

      ctx!.globalAlpha = alpha;
      ctx!.shadowBlur = selected ? 10 : 5;
      ctx!.fillStyle = selected
        ? "#fff5d6"
        : particle.size > 1.8
          ? "#fff1ca"
          : "#ffbd52";

      ctx!.beginPath();
      ctx!.arc(
        particle.x,
        particle.y,
        particle.size,
        0,
        Math.PI * 2
      );
      ctx!.fill();

      ctx!.restore();
    }

    function drawEnergyStreaks() {
      const dx = mouse.x - mouse.lastX;
      const dy = mouse.y - mouse.lastY;
      const speed = Math.hypot(dx, dy);

      if (speed < 1.5 || !mouse.active || hoveredTarget) return;

      const count = Math.min(7, Math.floor(speed / 5));

      for (let i = 0; i < count; i++) {
        const x = smoothMouse.x - dx * (i * 0.09);
        const y = smoothMouse.y - dy * (i * 0.09);

        const gradient = ctx!.createRadialGradient(
          x, y, 0, x, y, 22
        );

        gradient.addColorStop(
          0,
          "rgba(255, 225, 165, 0.5)"
        );

        gradient.addColorStop(
          1,
          "rgba(255, 170, 50, 0)"
        );

        ctx!.fillStyle = gradient;
        ctx!.beginPath();
        ctx!.arc(x, y, 22, 0, Math.PI * 2);
        ctx!.fill();
      }
    }

    function drawVortex(time: number) {
      if (!mouse.active || hoveredTarget) return;

      const idle = performance.now() - mouse.lastMove > 250;
      if (!idle) return;

      const radius = 23 + Math.sin(time * 0.003) * 5;

      ctx!.save();
      ctx!.translate(smoothMouse.x, smoothMouse.y);
      ctx!.rotate(time * 0.0005);

      for (let i = 0; i < 3; i++) {
        ctx!.beginPath();

        ctx!.ellipse(
          0,
          0,
          radius + i * 13,
          radius * 0.65 + i * 9,
          i * 0.7,
          0.2,
          Math.PI * 1.75
        );

        ctx!.strokeStyle =
          `rgba(255, 193, 91, ${0.2 - i * 0.045})`;

        ctx!.lineWidth = 1.1;
        ctx!.shadowBlur = 13;
        ctx!.shadowColor = "#ffb946";
        ctx!.stroke();
      }

      ctx!.restore();
    }

    function drawButtonAura(
      target: Target,
      time: number,
      selected: boolean
    ) {
      const padding = selected ? 12 : 9;
      const pulse = Math.sin(time * 0.004) * (selected ? 5 : 3);

      const x = target.x - padding;
      const y = target.y - padding;
      const w = target.width + padding * 2;
      const h = target.height + padding * 2;

      ctx!.save();

      ctx!.shadowBlur = selected ? 32 : 22;
      ctx!.shadowColor = selected ? "#ffce69" : "#ffbd58";

      ctx!.lineWidth = selected ? 2 : 1.3;
      ctx!.strokeStyle = selected
        ? "rgba(255, 221, 151, 0.95)"
        : "rgba(255, 204, 117, 0.65)";

      ctx!.beginPath();
      ctx!.roundRect(
        x - pulse / 2,
        y - pulse / 2,
        w + pulse,
        h + pulse,
        17
      );
      ctx!.stroke();

      ctx!.shadowBlur = 14;
      ctx!.lineWidth = 1;
      ctx!.strokeStyle = selected
        ? "rgba(255, 241, 201, 0.7)"
        : "rgba(255, 220, 165, 0.3)";

      ctx!.beginPath();
      ctx!.roundRect(
        target.x,
        target.y,
        target.width,
        target.height,
        10
      );
      ctx!.stroke();

      ctx!.restore();
    }

    function animate(time: number) {
      if (disposed) return;

      animationFrame = requestAnimationFrame(animate);

      ctx!.clearRect(0, 0, width, height);

      const idleDuration = performance.now() - mouse.lastMove;
      const idle = idleDuration > 250;

      smoothMouse.x += (mouse.x - smoothMouse.x) * 0.2;
      smoothMouse.y += (mouse.y - smoothMouse.y) * 0.2;

      hoveredTarget = updateTargetPosition(hoveredTarget);
      selectedTarget = updateTargetPosition(selectedTarget);

      const currentTarget = hoveredTarget || selectedTarget;
      const isSelected = !hoveredTarget && !!selectedTarget;

      // Fade particles after the pointer stops.
      // Keep full visibility while hovering or selecting a button.
      const particleOpacity = currentTarget
        ? 1
        : Math.max(
            0,
            1 - Math.max(0, idleDuration - 250) / 500
          );

      drawEnergyStreaks();
      drawVortex(time);

      if (currentTarget) {
        drawButtonAura(currentTarget, time, isSelected);
      }

      const speed = Math.hypot(
        mouse.x - mouse.lastX,
        mouse.y - mouse.lastY
      );

      particles.forEach((particle, index) => {
        particle.angle += particle.speed;

        let destinationX = smoothMouse.x;
        let destinationY = smoothMouse.y;

        if (currentTarget) {
          const point = getPerimeterPoint(
            index,
            PARTICLE_COUNT,
            currentTarget,
            time,
            isSelected
          );

          destinationX = point.x;
          destinationY = point.y;
        } else {
          const flowAngle =
            particle.angle +
            Math.sin(time * 0.001 + particle.phase) * 0.8;

          const idleRadius = idle
            ? particle.orbit * 0.45
            : particle.orbit;

          const swirlX = Math.cos(flowAngle) * idleRadius;
          const swirlY = Math.sin(flowAngle) * idleRadius;

          const trailFactor = Math.min(speed / 20, 2.2);

          destinationX += swirlX - trailFactor * 15;
          destinationY += swirlY;
        }

        const dx = destinationX - particle.x;
        const dy = destinationY - particle.y;

        const distance = Math.max(Math.hypot(dx, dy), 0.001);

        const attraction = currentTarget
          ? isSelected
            ? 0.105
            : 0.085
          : 0.045;

        particle.vx += dx * attraction;
        particle.vy += dy * attraction;

        const curlStrength = currentTarget ? 0.009 : 0.028;

        particle.vx +=
          (-dy / distance) * curlStrength * distance * 0.15;

        particle.vy +=
          (dx / distance) * curlStrength * distance * 0.15;

        particle.vx +=
          Math.sin(time * 0.0015 + particle.phase) * 0.035;

        particle.vy +=
          Math.cos(time * 0.0012 + particle.phase) * 0.035;

        particle.vx *= currentTarget ? 0.85 : 0.88;
        particle.vy *= currentTarget ? 0.85 : 0.88;

        const maxSpeed = 15;
        const velocity = Math.hypot(
          particle.vx,
          particle.vy
        );

        if (velocity > maxSpeed) {
          particle.vx =
            (particle.vx / velocity) * maxSpeed;

          particle.vy =
            (particle.vy / velocity) * maxSpeed;
        }

        particle.x += particle.vx;
        particle.y += particle.vy;

        drawParticle(
          particle,
          time,
          isSelected,
          particleOpacity
        );
      });

      if (mouse.active) {
        drawGlow(
          smoothMouse.x,
          smoothMouse.y,
          26,
          "rgba(255, 190, 80, 0.32)",
          0.7
        );
      }
    }

    animationFrame = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(animationFrame);

      window.removeEventListener("pointermove", pointerMove);
      document.removeEventListener("pointerleave", pointerLeave);
      window.removeEventListener("resize", resize);
      document.removeEventListener("click", handleClick, true);
      document.removeEventListener(
        "change",
        handleSelectionChange,
        true
      );
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        className="swarm-cursor-canvas"
        aria-hidden="true"
      />

      <style jsx global>{`
        .swarm-cursor-canvas {
          position: fixed;
          inset: 0;
          width: 100%;
          height: 100%;
          z-index: 99990;
          pointer-events: none;
          background: transparent;
        }

        @media (pointer: coarse), (prefers-reduced-motion: reduce) {
          .swarm-cursor-canvas {
            display: none !important;
          }
        }
      `}</style>
    </>
  );
}