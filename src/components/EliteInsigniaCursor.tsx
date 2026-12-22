"use client";

import { useEffect, useRef } from "react";

export default function EliteInsigniaCursor() {
  const cursorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cursor = cursorRef.current;
    if (!cursor) return;

    const finePointer = window.matchMedia("(pointer: fine)");
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    if (!finePointer.matches || reducedMotion.matches) return;

    // Only actual buttons and customer header navigation links.
    const selector =
      'button, input[type="submit"], input[type="button"], header nav a';

    // Card containers that must never trigger the expanding outline.
    const cardSelector = [
      '[data-cursor-card]',
      '[data-card]',
      '.card',
      '.booking-card',
      '.service-card',
      '.testimonial-card',
      'article',
      '[class*="card"]',
    ].join(",");

    let hoveredElement: HTMLElement | null = null;
    let animationFrame = 0;
    let mouseX = 0;
    let mouseY = 0;

    const updatePosition = () => {
      if (!cursor) return;

      if (hoveredElement && document.contains(hoveredElement)) {
        const rect = hoveredElement.getBoundingClientRect();
        const padding = 7;

        cursor.style.left = `${rect.left - padding}px`;
        cursor.style.top = `${rect.top - padding}px`;
        cursor.style.width = `${rect.width + padding * 2}px`;
        cursor.style.height = `${rect.height + padding * 2}px`;
      } else {
        cursor.style.left = `${mouseX}px`;
        cursor.style.top = `${mouseY}px`;
        cursor.style.width = "25px";
        cursor.style.height = "32px";
      }
    };

    const scheduleUpdate = () => {
      cancelAnimationFrame(animationFrame);
      animationFrame = requestAnimationFrame(updatePosition);
    };

    const clearExpanded = () => {
      hoveredElement = null;
      cursor.classList.remove("is-expanded");
      scheduleUpdate();
    };

    const handlePointerMove = (event: PointerEvent) => {
      mouseX = event.clientX;
      mouseY = event.clientY;

      if (!hoveredElement) scheduleUpdate();
    };

    const handlePointerOver = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;

      // Exclude every card and anything inside a card.
      if (target.closest(cardSelector)) {
        if (hoveredElement) clearExpanded();
        return;
      }

      const element = target.closest(selector) as HTMLElement | null;

      if (
        !element ||
        element.hasAttribute("data-cursor-ignore") ||
        element.closest(cardSelector)
      ) {
        if (hoveredElement) clearExpanded();
        return;
      }

      if (hoveredElement === element) return;

      hoveredElement = element;
      cursor.classList.add("is-expanded");
      scheduleUpdate();
    };

    const handlePointerOut = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;

      const element = target.closest(selector);
      if (!element || element !== hoveredElement) return;

      const nextTarget = event.relatedTarget;

      if (
        nextTarget instanceof Node &&
        element.contains(nextTarget)
      ) {
        return;
      }

      clearExpanded();
    };

    const handlePointerDown = () => {
      cursor.classList.add("is-clicking");
    };

    const handlePointerUp = () => {
      cursor.classList.remove("is-clicking");
    };

    const handleWindowLeave = () => {
      hoveredElement = null;
      cursor.classList.remove("is-expanded", "is-clicking");
      cursor.classList.add("is-hidden");
    };

    const handleWindowEnter = () => {
      cursor.classList.remove("is-hidden");
    };

    document.documentElement.classList.add("elite-cursor-enabled");

    document.addEventListener("pointermove", handlePointerMove);
    document.addEventListener("pointerover", handlePointerOver);
    document.addEventListener("pointerout", handlePointerOut);
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("pointerup", handlePointerUp);

    window.addEventListener("scroll", scheduleUpdate, true);
    window.addEventListener("resize", scheduleUpdate);
    window.addEventListener("blur", handleWindowLeave);
    window.addEventListener("focus", handleWindowEnter);

    return () => {
      cancelAnimationFrame(animationFrame);

      document.documentElement.classList.remove(
        "elite-cursor-enabled"
      );

      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerover", handlePointerOver);
      document.removeEventListener("pointerout", handlePointerOut);
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("pointerup", handlePointerUp);

      window.removeEventListener("scroll", scheduleUpdate, true);
      window.removeEventListener("resize", scheduleUpdate);
      window.removeEventListener("blur", handleWindowLeave);
      window.removeEventListener("focus", handleWindowEnter);
    };
  }, []);

  return (
    <>
      <div
        ref={cursorRef}
        className="elite-insignia-cursor"
        aria-hidden="true"
      />

      <style jsx global>{`
        .elite-cursor-enabled,
        .elite-cursor-enabled * {
          cursor: none !important;
        }

        .elite-cursor-enabled input,
        .elite-cursor-enabled textarea,
        .elite-cursor-enabled [contenteditable="true"] {
          cursor: text !important;
        }

        .elite-insignia-cursor {
          position: fixed;
          top: 0;
          left: 0;
          width: 25px;
          height: 32px;
          z-index: 99999;
          pointer-events: none;
          transform: translate(-50%, -50%);
          opacity: 1;

          background: linear-gradient(
            145deg,
            #fff4b0 0%,
            #e8bd50 35%,
            #a87519 75%,
            #f8dc83 100%
          );

          clip-path: polygon(
            50% 0%,
            94% 17%,
            88% 68%,
            50% 100%,
            12% 68%,
            6% 17%
          );

          filter: drop-shadow(
            0 0 5px rgba(245, 184, 0, 0.8)
          );

          transition:
            width 0.25s ease,
            height 0.25s ease,
            opacity 0.2s ease,
            filter 0.25s ease,
            transform 0.25s ease,
            clip-path 0.25s ease,
            border-radius 0.25s ease;

          will-change: left, top, width, height;
        }

        .elite-insignia-cursor.is-expanded {
          background: transparent;
          clip-path: none;
          border: 1.5px solid #f5c451;
          border-radius: 12px;

          box-shadow:
            0 0 5px rgba(245, 184, 0, 0.55),
            0 0 15px rgba(245, 184, 0, 0.25),
            inset 0 0 5px rgba(245, 184, 0, 0.12);

          filter: none;
          transform: none;
        }

        .elite-insignia-cursor.is-clicking {
          filter: drop-shadow(0 0 12px #ffd76a);
          opacity: 0.8;
        }

        .elite-insignia-cursor.is-expanded.is-clicking {
          border-color: #fff0a6;
          box-shadow:
            0 0 8px #f5c451,
            0 0 22px rgba(245, 184, 0, 0.65);
        }

        .elite-insignia-cursor.is-hidden {
          opacity: 0;
        }

        @media (pointer: coarse), (prefers-reduced-motion: reduce) {
          .elite-insignia-cursor {
            display: none !important;
          }

          .elite-cursor-enabled,
          .elite-cursor-enabled * {
            cursor: auto !important;
          }
        }
      `}</style>
    </>
  );
}