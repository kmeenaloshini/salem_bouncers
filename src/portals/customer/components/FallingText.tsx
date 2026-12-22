
"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import gsap from "gsap";

type FallingTextProps = {
  text: string;
  autoPlay?: boolean;
};

export default function FallingText({
  text,
  autoPlay = true,
}: FallingTextProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const letterRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const restoreTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasAutoPlayed = useRef(false);

  const dragRef = useRef<{
    index: number;
    pointerX: number;
    pointerY: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    lastTime: number;
    velocityX: number;
    velocityY: number;
  } | null>(null);

  const [scattered, setScattered] = useState(false);

  const letters = Array.from(text);

  const clearRestoreTimer = () => {
    if (restoreTimer.current) {
      clearTimeout(restoreTimer.current);
      restoreTimer.current = null;
    }
  };

  const restoreLetters = () => {
    clearRestoreTimer();
    dragRef.current = null;

    letterRefs.current.forEach((letter, index) => {
      if (!letter) return;

      gsap.killTweensOf(letter);

      gsap.to(letter, {
        x: 0,
        y: 0,
        rotation: 0,
        duration: 0.9,
        delay: index * 0.006,
        ease: "back.out(1.5)",
        overwrite: "auto",
      });
    });

    setScattered(false);
  };

  const scheduleRestore = (delay = 4500) => {
    clearRestoreTimer();

    restoreTimer.current = setTimeout(() => {
      restoreLetters();
    }, delay);
  };

  // AUTOMATIC FALLING ANIMATION

  const scatterLetters = () => {
    const container = containerRef.current;

    if (!container) return;

    clearRestoreTimer();

    const containerRect = container.getBoundingClientRect();

    letterRefs.current.forEach((letter) => {
      if (!letter) return;

      gsap.killTweensOf(letter);

      const rect = letter.getBoundingClientRect();

      const targetX =
        containerRect.width / 2 -
        (rect.left - containerRect.left) -
        rect.width / 2 +
        (Math.random() - 0.5) *
          Math.min(containerRect.width * 0.45, 180);

      const targetY =
        containerRect.height -
        (rect.top - containerRect.top) -
        rect.height +
        (Math.random() - 0.5) * 65;

      gsap.to(letter, {
        x: targetX,
        y: Math.max(-20, targetY),
        rotation: (Math.random() - 0.5) * 100,
        duration: 1.1 + Math.random() * 0.7,
        delay: Math.random() * 0.35,
        ease: "bounce.out",
        overwrite: "auto",
      });
    });

    setScattered(true);

    scheduleRestore(5000);
  };

  // PLAY WHEN THE COMMENT ENTERS THE VIEWPORT

  useEffect(() => {
    const container = containerRef.current;

    if (!container || !autoPlay || hasAutoPlayed.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasAutoPlayed.current) {
          hasAutoPlayed.current = true;

          observer.disconnect();

          // Small delay makes the falling animation clearly visible.
          setTimeout(() => {
            scatterLetters();
          }, 350);
        }
      },
      {
        threshold: 0.15,
      }
    );

    observer.observe(container);

    return () => observer.disconnect();
  }, [text, autoPlay]);

  // START DRAGGING

  const handlePointerDown = (
    event: ReactPointerEvent<HTMLSpanElement>,
    index: number
  ) => {
    const letter = letterRefs.current[index];

    if (!letter || event.button !== 0) return;

    event.preventDefault();
    event.stopPropagation();

    clearRestoreTimer();

    letter.setPointerCapture(event.pointerId);

    gsap.killTweensOf(letter);

    dragRef.current = {
      index,
      pointerX: event.clientX,
      pointerY: event.clientY,
      startX: Number(gsap.getProperty(letter, "x")),
      startY: Number(gsap.getProperty(letter, "y")),
      lastX: event.clientX,
      lastY: event.clientY,
      lastTime: performance.now(),
      velocityX: 0,
      velocityY: 0,
    };

    setScattered(true);
  };

  // MOVE LETTER

  const handlePointerMove = (
    event: ReactPointerEvent<HTMLSpanElement>,
    index: number
  ) => {
    const drag = dragRef.current;
    const letter = letterRefs.current[index];

    if (!drag || drag.index !== index || !letter) return;

    const now = performance.now();
    const elapsed = Math.max(now - drag.lastTime, 1);

    drag.velocityX =
      ((event.clientX - drag.lastX) / elapsed) * 16;

    drag.velocityY =
      ((event.clientY - drag.lastY) / elapsed) * 16;

    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.lastTime = now;

    gsap.set(letter, {
      x: drag.startX + event.clientX - drag.pointerX,
      y: drag.startY + event.clientY - drag.pointerY,
      rotation: (event.clientX - drag.pointerX) * 0.35,
    });
  };

  // THROW LETTER

  const handlePointerUp = (
    event: ReactPointerEvent<HTMLSpanElement>,
    index: number
  ) => {
    const drag = dragRef.current;
    const letter = letterRefs.current[index];

    if (!drag || drag.index !== index || !letter) return;

    if (letter.hasPointerCapture(event.pointerId)) {
      letter.releasePointerCapture(event.pointerId);
    }

    const currentX = Number(gsap.getProperty(letter, "x"));
    const currentY = Number(gsap.getProperty(letter, "y"));
    const currentRotation = Number(
      gsap.getProperty(letter, "rotation")
    );

    gsap.to(letter, {
      x: currentX + drag.velocityX * 5,
      y: currentY + 55 + Math.max(0, drag.velocityY * 3),
      rotation: currentRotation + drag.velocityX * 2,
      duration: 0.9,
      ease: "bounce.out",
      overwrite: "auto",
    });

    dragRef.current = null;

    setScattered(true);

    scheduleRestore(3000);
  };

  // CLEANUP

  useEffect(() => {
    return () => {
      clearRestoreTimer();

      letterRefs.current.forEach((letter) => {
        if (letter) {
          gsap.killTweensOf(letter);
        }
      });
    };
  }, []);

  return (
    <div className="falling-text-wrapper">

      {/* ANIMATION TOOLBAR */}

      <div className="falling-text-toolbar">
        <span className="falling-text-hint">
          {scattered
            ? "DRAG OR THROW THE LETTERS"
            : "INTERACTIVE CLIENT STORY"}
        </span>

        <button
          type="button"
          onClick={scattered ? restoreLetters : scatterLetters}
          className="falling-text-button"
        >
          {scattered ? "RESTORE TEXT ↗" : "BREAK APART ✦"}
        </button>
      </div>

      {/* FALLING LETTERS */}

      <div
        ref={containerRef}
        className="falling-text-container"
      >
        {letters.map((character, index) => (
          <span
            key={`${index}-${character}`}
            ref={(element) => {
              letterRefs.current[index] = element;
            }}
            onPointerDown={(event) =>
              handlePointerDown(event, index)
            }
            onPointerMove={(event) =>
              handlePointerMove(event, index)
            }
            onPointerUp={(event) =>
              handlePointerUp(event, index)
            }
            onPointerCancel={(event) =>
              handlePointerUp(event, index)
            }
            className={`falling-letter ${
              character === " " ? "falling-space" : ""
            }`}
            aria-hidden="true"
          >
            {character === " " ? "\u00A0" : character}
          </span>
        ))}
      </div>

      {/* FALLING TEXT STYLING */}

      <style jsx>{`

        .falling-text-wrapper {
          position: relative;
          margin-top: 28px;
        }

        .falling-text-toolbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px;
          margin-bottom: 18px;
        }

        .falling-text-hint {
          color: #d6a62c;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 0.2em;
        }

        .falling-text-button {
          border: 1px solid rgba(230, 179, 37, 0.55);
          border-radius: 999px;
          padding: 9px 15px;
          background: rgba(230, 179, 37, 0.1);
          color: #ffe08a;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 0.12em;
          transition: all 0.3s ease;
          cursor: pointer;
        }

        .falling-text-button:hover {
          background: #e6b325;
          color: #080808;
          box-shadow: 0 0 25px rgba(230, 179, 37, 0.3);
        }

        .falling-text-container {
          position: relative;
          z-index: 5;
          min-height: 210px;
          padding: 5px 0 25px;
          overflow: visible;
          line-height: 1.55;
          font-size: clamp(19px, 2.2vw, 29px);
          font-weight: 700;
          color: #fff;
          isolation: isolate;
        }

        .falling-letter {
          position: relative;
          display: inline-block;
          white-space: pre;
          cursor: grab;
          touch-action: none;
          user-select: none;
          -webkit-user-select: none;
          will-change: transform;
          transform-origin: center;
          transition: color 0.2s ease;
        }

        .falling-letter:hover {
          color: #ffe08a;
          text-shadow: 0 0 15px rgba(230, 179, 37, 0.7);
        }

        .falling-letter:active {
          cursor: grabbing;
        }

        .falling-space {
          cursor: default;
        }

        @media (max-width: 640px) {
          .falling-text-container {
            min-height: 260px;
            font-size: 19px;
          }

          .falling-text-hint {
            font-size: 8px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .falling-text-button {
            transition: none;
          }
        }

      `}</style>
    </div>
  );
}
