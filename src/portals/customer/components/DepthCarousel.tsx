
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type {
  CSSProperties,
  PointerEvent as ReactPointerEvent,
} from "react";

import gsap from "gsap";

export type DepthCarouselItem = {
  image: string;
  alt: string;
  title?: string;
  description?: string;
  category?: string;
  location?: string;
};

type DepthCarouselProps = {
  items: DepthCarouselItem[];
  depth?: number;
  spread?: number;
  tilt?: number;
  tiltDirection?: "left" | "right";
  perspective?: number;
  visibleCards?: number;
  falloff?: number;
  blur?: number;
  autoplay?: boolean;
  loop?: boolean;
  cardWidth?: number;
  cardHeight?: number;
  radius?: number;
  tint?: string;
  duration?: number;
  ease?: string;
  autoplayDelay?: number;
  showControls?: boolean;
  showIndicators?: boolean;
  onItemClick?: (index: number) => void;
};

type DragState = {
  pointerId: number | null;
  startX: number;
  lastX: number;
  startIndex: number;
  lastTime: number;
  velocity: number;
  dragging: boolean;
  moved: boolean;
};

export default function DepthCarousel({
  items,
  depth = 420,
  spread = 145,
  tilt = 22,
  tiltDirection = "right",
  perspective = 1600,
  visibleCards = 3,
  falloff = 0.18,
  blur = 5,
  autoplay = true,
  loop = true,
  cardWidth = 350,
  cardHeight = 460,
  radius = 22,
  tint = "#05060a",
  duration = 1000,
  ease = "power3.inOut",
  autoplayDelay = 4000,
  showControls = true,
  showIndicators = true,
  onItemClick,
}: DepthCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const activeRef = useRef(0);

  const autoplayTimer = useRef<ReturnType<typeof setInterval> | null>(
    null
  );

  const dragRef = useRef<DragState>({
    pointerId: null,
    startX: 0,
    lastX: 0,
    startIndex: 0,
    lastTime: 0,
    velocity: 0,
    dragging: false,
    moved: false,
  });

  const total = items.length;

  const normalize = useCallback(
    (index: number) => {
      if (total === 0) return 0;

      if (loop) {
        return ((index % total) + total) % total;
      }

      return Math.max(0, Math.min(total - 1, index));
    },
    [loop, total]
  );

  const offsetFor = useCallback(
    (index: number, current: number) => {
      let offset = index - current;

      if (loop && total > 1) {
        if (offset > total / 2) offset -= total;
        if (offset < -total / 2) offset += total;
      }

      return offset;
    },
    [loop, total]
  );

  /*
   * PREMIUM 3D CARD ANIMATION
   */

  const animateCards = useCallback(
    (current: number, immediate = false) => {
      if (!total) return;

      const maxVisible = Math.max(1, visibleCards);
      const tiltSign = tiltDirection === "right" ? 1 : -1;

      cardRefs.current.forEach((card, index) => {
        if (!card) return;

        const offset = offsetFor(index, current);
        const distance = Math.abs(offset);
        const direction = Math.sign(offset);

        const visible = distance <= maxVisible;

        const scale = Math.max(
          0.48,
          1 - distance * falloff
        );

        const opacity = visible
          ? Math.pow(0.48, distance)
          : 0;

        const blurAmount = Math.min(
          blur,
          distance * blur * 0.5
        );

        const xPosition = offset * spread;
        const zPosition = -distance * depth;

        const rotateY = -direction * tilt * tiltSign;
        const rotateZ = direction * tilt * 0.06;

        gsap.to(card, {
          x: xPosition,
          z: zPosition,
          rotateY,
          rotateZ,
          scale,
          opacity,
          filter: `blur(${blurAmount}px)`,
          duration: immediate ? 0 : duration / 1000,
          ease,
          overwrite: "auto",
        });

        card.style.zIndex = String(
          1000 - Math.round(distance * 100)
        );

        card.style.pointerEvents =
          visible && distance <= 1 ? "auto" : "none";

        card.setAttribute(
          "aria-hidden",
          distance <= 1 ? "false" : "true"
        );

        card.tabIndex = distance <= 1 ? 0 : -1;
      });
    },
    [
      total,
      visibleCards,
      tiltDirection,
      tilt,
      offsetFor,
      falloff,
      blur,
      spread,
      depth,
      duration,
      ease,
    ]
  );

  /*
   * NAVIGATION
   */

  const goTo = useCallback(
    (index: number) => {
      const nextIndex = normalize(index);

      activeRef.current = nextIndex;
      setActiveIndex(nextIndex);
    },
    [normalize]
  );

  const next = useCallback(() => {
    if (!loop && activeRef.current >= total - 1) return;
    goTo(activeRef.current + 1);
  }, [goTo, loop, total]);

  const previous = useCallback(() => {
    if (!loop && activeRef.current <= 0) return;
    goTo(activeRef.current - 1);
  }, [goTo, loop, total]);

  /*
   * INITIALISE CARDS
   */

  useEffect(() => {
    activeRef.current = normalize(activeIndex);

    cardRefs.current.forEach((card) => {
      if (!card) return;

      gsap.set(card, {
        xPercent: -50,
        yPercent: -50,
        transformPerspective: perspective,
        transformStyle: "preserve-3d",
      });
    });

    animateCards(activeIndex, true);

    return () => {
      cardRefs.current.forEach((card) => {
        if (card) gsap.killTweensOf(card);
      });
    };
  }, [
    activeIndex,
    animateCards,
    normalize,
    perspective,
  ]);

  /*
   * AUTOPLAY
   */

  useEffect(() => {
    if (!autoplay || total < 2 || isHovered) return;

    autoplayTimer.current = setInterval(() => {
      if (dragRef.current.dragging) return;

      if (!loop && activeRef.current >= total - 1) {
        if (autoplayTimer.current) {
          clearInterval(autoplayTimer.current);
          autoplayTimer.current = null;
        }
        return;
      }

      goTo(activeRef.current + 1);
    }, Math.max(500, autoplayDelay));

    return () => {
      if (autoplayTimer.current) {
        clearInterval(autoplayTimer.current);
        autoplayTimer.current = null;
      }
    };
  }, [
    autoplay,
    autoplayDelay,
    total,
    loop,
    goTo,
    isHovered,
  ]);

  /*
   * RESIZE
   */

  useEffect(() => {
    const handleResize = () => {
      animateCards(activeRef.current, true);
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, [animateCards]);

  /*
   * DRAG START
   */

  const handlePointerDown = (
    event: ReactPointerEvent<HTMLDivElement>
  ) => {
    if ((event.target as HTMLElement).closest("button")) {
      return;
    }

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      lastX: event.clientX,
      startIndex: activeRef.current,
      lastTime: performance.now(),
      velocity: 0,
      dragging: true,
      moved: false,
    };

    event.currentTarget.setPointerCapture(event.pointerId);
  };

  /*
   * DRAG MOVEMENT
   */

  const handlePointerMove = (
    event: ReactPointerEvent<HTMLDivElement>
  ) => {
    const drag = dragRef.current;

    if (
      !drag.dragging ||
      drag.pointerId !== event.pointerId
    ) {
      return;
    }

    const now = performance.now();
    const delta = event.clientX - drag.lastX;
    const elapsed = Math.max(1, now - drag.lastTime);

    drag.velocity = delta / elapsed;

    if (Math.abs(event.clientX - drag.startX) > 8) {
      drag.moved = true;
    }

    drag.lastX = event.clientX;
    drag.lastTime = now;

    const totalDelta = event.clientX - drag.startX;
    const threshold = Math.max(55, spread * 0.65);

    const direction = totalDelta < 0 ? 1 : -1;

    const steps = Math.trunc(
      Math.abs(totalDelta) / threshold
    );

    const desiredIndex = normalize(
      drag.startIndex + direction * steps
    );

    if (desiredIndex !== activeRef.current) {
      goTo(desiredIndex);
    }
  };

  /*
   * DRAG RELEASE
   */

  const handlePointerUp = (
    event: ReactPointerEvent<HTMLDivElement>
  ) => {
    const drag = dragRef.current;

    if (drag.pointerId !== event.pointerId) return;

    const velocity = drag.velocity;
    const moved = drag.moved;

    drag.dragging = false;
    drag.pointerId = null;

    if (moved && Math.abs(velocity) > 0.65) {
      if (velocity < 0) {
        next();
      } else {
        previous();
      }
    }
  };

  /*
   * CARD CLICK
   */

  const handleCardClick = (index: number) => {
    if (dragRef.current.moved) {
      dragRef.current.moved = false;
      return;
    }

    if (index !== activeRef.current) {
      goTo(index);
      return;
    }

    onItemClick?.(index);
  };

  const indicators = useMemo(
    () => items.map((_, index) => index),
    [items]
  );

  if (!total) return null;

  return (
    <section
      className="depth-carousel"
      style={
        {
          "--dc-tint": tint,
          "--dc-radius": `${radius}px`,
          "--dc-width": `${cardWidth}px`,
          "--dc-height": `${cardHeight}px`,
          "--dc-perspective": `${perspective}px`,
        } as CSSProperties
      }
    >
      {/* 3D CAROUSEL STAGE */}

      <div
        className="depth-carousel__stage"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerEnter={() => setIsHovered(true)}
        onPointerLeave={() => setIsHovered(false)}
      >
        {items.map((item, index) => (
          <div
            key={`${item.image}-${index}`}
            ref={(node) => {
              cardRefs.current[index] = node;
            }}
            className={`depth-carousel__card ${
              index === activeIndex ? "is-active" : ""
            }`}
            onClick={() => handleCardClick(index)}
            role="button"
            tabIndex={index === activeIndex ? 0 : -1}
            aria-label={`Focus ${item.alt}`}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" ||
                event.key === " "
              ) {
                event.preventDefault();
                handleCardClick(index);
              }
            }}
          >
            <img
              src={item.image}
              alt={item.alt}
              draggable={false}
              className="depth-carousel__image"
            />

            <div className="depth-carousel__shade" />

            <div className="depth-carousel__content">
              {item.category && (
                <span className="depth-carousel__category">
                  {item.category}
                </span>
              )}

              {item.title && <h3>{item.title}</h3>}

              {item.description && <p>{item.description}</p>}

              <div className="depth-carousel__discover">
                EXPLORE HIGHLIGHT <span>↗</span>
              </div>
            </div>

            <div className="depth-carousel__gold-edge" />
          </div>
        ))}
      </div>

      {/* NAVIGATION ARROWS */}

      {showControls && total > 1 && (
        <div className="depth-carousel__controls">
          <button
            type="button"
            className="depth-carousel__arrow"
            onClick={previous}
            aria-label="Previous card"
            disabled={!loop && activeIndex === 0}
          >
            ←
          </button>

          <button
            type="button"
            className="depth-carousel__arrow"
            onClick={next}
            aria-label="Next card"
            disabled={!loop && activeIndex === total - 1}
          >
            →
          </button>
        </div>
      )}

      {/* INDICATORS */}

      {showIndicators && total > 1 && (
        <div className="depth-carousel__indicators">
          {indicators.map((index) => (
            <button
              type="button"
              key={index}
              onClick={() => goTo(index)}
              className={`depth-carousel__indicator ${
                activeIndex === index ? "is-active" : ""
              }`}
              aria-label={`Go to card ${index + 1}`}
              aria-current={
                activeIndex === index ? "true" : undefined
              }
            />
          ))}
        </div>
      )}

      <style jsx>{`
        .depth-carousel {
          position: relative;
          width: 100%;
          overflow: hidden;
          padding: 0 0 12px;
          isolation: isolate;
        }

        /* REDUCED EMPTY SPACE AROUND THE CAROUSEL */

        .depth-carousel__stage {
          position: relative;
          width: 100%;
          height: max(
            500px,
            calc(min(var(--dc-height), 500px) + 45px)
          );
          perspective: var(--dc-perspective);
          perspective-origin: 50% 45%;
          transform-style: preserve-3d;
          touch-action: pan-y;
          cursor: grab;
          user-select: none;
          -webkit-user-select: none;
        }

        .depth-carousel__stage:active {
          cursor: grabbing;
        }

        .depth-carousel__card {
          position: absolute;
          top: 50%;
          left: 50%;
          width: min(
            var(--dc-width),
            calc(100vw - 45px)
          );
          height: min(var(--dc-height), 500px);
          overflow: hidden;
          border-radius: var(--dc-radius);
          background: var(--dc-tint);
          transform-style: preserve-3d;
          transform-origin: center center;
          backface-visibility: hidden;
          will-change: transform, opacity, filter;
          border: 1px solid rgba(230, 179, 37, 0.45);
          box-shadow:
            0 30px 75px rgba(0, 0, 0, 0.5),
            0 0 30px rgba(230, 179, 37, 0.1);
          cursor: pointer;
        }

        .depth-carousel__card.is-active {
          border: 2px solid rgba(245, 212, 119, 0.95);
          box-shadow:
            0 35px 90px rgba(0, 0, 0, 0.55),
            0 0 45px rgba(230, 179, 37, 0.3),
            inset 0 0 25px rgba(230, 179, 37, 0.1);
        }

        .depth-carousel__image {
          width: 100%;
          height: 100%;
          display: block;
          object-fit: cover;
          pointer-events: none;
          -webkit-user-drag: none;
          transition: transform 0.8s ease;
        }

        .depth-carousel__card.is-active .depth-carousel__image {
          transform: scale(1.035);
        }

        .depth-carousel__shade {
          position: absolute;
          inset: 0;
          background: linear-gradient(
            180deg,
            rgba(0, 0, 0, 0.02) 10%,
            rgba(0, 0, 0, 0.08) 38%,
            rgba(0, 0, 0, 0.55) 65%,
            rgba(0, 0, 0, 0.94) 100%
          );
          pointer-events: none;
        }

        .depth-carousel__content {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          padding: 34px 28px;
          color: #fff;
          pointer-events: none;
        }

        .depth-carousel__category {
          display: inline-flex;
          align-items: center;
          margin-bottom: 13px;
          padding: 7px 12px;
          border: 1px solid rgba(245, 212, 119, 0.4);
          border-radius: 30px;
          background: rgba(0, 0, 0, 0.45);
          color: #f5d477;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.2em;
          backdrop-filter: blur(10px);
        }

        .depth-carousel__content h3 {
          margin: 0;
          color: #f5d78a;
          font-size: clamp(21px, 2.1vw, 28px);
          line-height: 1.2;
          font-weight: 900;
          letter-spacing: 0.045em;
          text-transform: uppercase;
          text-shadow: 0 3px 15px rgba(0, 0, 0, 0.9);
        }

        .depth-carousel__content p {
          margin: 12px 0 0;
          color: rgba(255, 255, 255, 0.9);
          font-size: 14px;
          line-height: 1.7;
        }

        .depth-carousel__discover {
          display: flex;
          align-items: center;
          gap: 9px;
          margin-top: 20px;
          padding-top: 14px;
          border-top: 1px solid rgba(245, 212, 119, 0.3);
          color: #f5d477;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.2em;
        }

        .depth-carousel__discover span {
          font-size: 17px;
        }

        .depth-carousel__gold-edge {
          position: absolute;
          inset: 0;
          border: 1px solid rgba(230, 179, 37, 0.2);
          border-radius: inherit;
          pointer-events: none;
        }

        /* CONTROLS */

        .depth-carousel__controls {
          position: absolute;
          z-index: 2000;
          left: 0;
          right: 0;
          top: 45%;
          display: flex;
          justify-content: space-between;
          padding: 0 10px;
          transform: translateY(-50%);
          pointer-events: none;
        }

        .depth-carousel__arrow {
          width: 52px;
          height: 52px;
          display: grid;
          place-items: center;
          border: 1px solid rgba(230, 179, 37, 0.8);
          border-radius: 50%;
          background: rgba(12, 12, 12, 0.9);
          color: #f5d78a;
          font-size: 27px;
          cursor: pointer;
          pointer-events: auto;
          backdrop-filter: blur(12px);
          transition:
            background 0.25s ease,
            color 0.25s ease,
            box-shadow 0.25s ease,
            transform 0.25s ease;
        }

        .depth-carousel__arrow:hover:not(:disabled) {
          background: #e6b325;
          color: #111;
          box-shadow: 0 0 28px rgba(230, 179, 37, 0.5);
          transform: scale(1.1);
        }

        .depth-carousel__arrow:disabled {
          opacity: 0.35;
          cursor: not-allowed;
        }

        /* COMPACT INDICATORS */

        .depth-carousel__indicators {
          position: relative;
          z-index: 2000;
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 10px;
          margin-top: -2px;
          padding-bottom: 3px;
        }

        .depth-carousel__indicator {
          width: 8px;
          height: 8px;
          padding: 0;
          border: 0;
          border-radius: 20px;
          background: rgba(100, 80, 40, 0.35);
          cursor: pointer;
          transition:
            width 0.3s ease,
            background 0.3s ease,
            box-shadow 0.3s ease;
        }

        .depth-carousel__indicator.is-active {
          width: 30px;
          background: #b8860b;
          box-shadow: 0 0 14px rgba(184, 134, 11, 0.5);
        }

        /* TABLET AND MOBILE */

        @media (max-width: 768px) {
          .depth-carousel {
            padding: 0 0 8px;
          }

          .depth-carousel__stage {
            height: 440px;
          }

          .depth-carousel__card {
            width: min(var(--dc-width), calc(100vw - 65px));
            height: min(360px, calc(100vw * 1.22));
          }

          .depth-carousel__controls {
            top: 44%;
            padding: 0 3px;
          }

          .depth-carousel__arrow {
            width: 42px;
            height: 42px;
            font-size: 21px;
          }

          .depth-carousel__content {
            padding: 23px 19px;
          }

          .depth-carousel__content h3 {
            font-size: 21px;
          }

          .depth-carousel__content p {
            font-size: 12px;
          }

          .depth-carousel__discover {
            margin-top: 14px;
            font-size: 9px;
          }

          .depth-carousel__indicators {
            margin-top: 0;
          }
        }

        @media (max-width: 420px) {
          .depth-carousel__stage {
            height: 400px;
          }

          .depth-carousel__card {
            height: min(330px, calc(100vw * 1.15));
          }

          .depth-carousel__content {
            padding: 20px 16px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .depth-carousel__image {
            transition: none;
          }
        }
      `}</style>
    </section>
  );
}