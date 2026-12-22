
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const gallery = [
  {
    title: "VIP Protection",
    category: "Celebrity Security",
    image:
      "https://images.unsplash.com/photo-1506629905607-d9c297d6c8f0?auto=format&fit=crop&w=900&q=85",
  },
  {
    title: "Wedding Security",
    category: "Luxury Events",
    image:
      "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=85",
  },
  {
    title: "Live Events",
    category: "Crowd Management",
    image:
      "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=900&q=85",
  },
  {
    title: "Concert Security",
    category: "Stage Protection",
    image:
      "https://images.unsplash.com/photo-1506157786151-b8491531f063?auto=format&fit=crop&w=900&q=85",
  },
  {
    title: "Event Management",
    category: "Professional Team",
    image:
      "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=900&q=85",
  },
  {
    title: "Premium Events",
    category: "Professional Security",
    image:
      "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=900&q=85",
  },
];

const TOTAL = gallery.length;

function normalize(value: number) {
  return ((value % TOTAL) + TOTAL) % TOTAL;
}

// AUTOMATIC + INTERACTIVE ELASTIC WAVE HEADING
function ElasticHeading() {
  const heading = "OUR WORLD UNFILTERED";
  const letters = heading.split("");

  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [released, setReleased] = useState(true);
  const [hasAnimated, setHasAnimated] = useState(false);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const pointerStart = useRef({ x: 0, y: 0 });
  const pointerId = useRef<number | null>(null);
  const releaseTimer = useRef<number | null>(null);

  // Detect the first time the heading enters the screen.
  useEffect(() => {
    const headingElement = headingRef.current;

    if (!headingElement || hasAnimated) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setHasAnimated(true);
        }
      },
      {
        threshold: 0.5,
      }
    );

    observer.observe(headingElement);

    return () => observer.disconnect();
  }, [hasAnimated]);

  // Automatically stretch and restore the letters.
  useEffect(() => {
    if (!hasAnimated) return;

    const timer = window.setTimeout(() => {
      setDraggedIndex(Math.floor(letters.length / 2));
      setDragOffset({ x: 85, y: -22 });
      setReleased(false);

      const restoreTimer = window.setTimeout(() => {
        setReleased(true);

        const finishTimer = window.setTimeout(() => {
          setDraggedIndex(null);
          setDragOffset({ x: 0, y: 0 });
          releaseTimer.current = null;
        }, 900);

        releaseTimer.current = finishTimer;
      }, 550);

      releaseTimer.current = restoreTimer;
    }, 250);

    return () => {
      window.clearTimeout(timer);

      if (releaseTimer.current !== null) {
        window.clearTimeout(releaseTimer.current);
        releaseTimer.current = null;
      }
    };
  }, [hasAnimated]);

  // Clear timers when the component is removed.
  useEffect(() => {
    return () => {
      if (releaseTimer.current !== null) {
        window.clearTimeout(releaseTimer.current);
      }
    };
  }, []);

  // MANUAL LETTER DRAG
  const handlePointerDown = (
    event: React.PointerEvent<HTMLSpanElement>,
    index: number
  ) => {
    event.preventDefault();
    event.stopPropagation();

    if (releaseTimer.current !== null) {
      window.clearTimeout(releaseTimer.current);
      releaseTimer.current = null;
    }

    pointerId.current = event.pointerId;

    event.currentTarget.setPointerCapture(event.pointerId);

    pointerStart.current = {
      x: event.clientX,
      y: event.clientY,
    };

    setDraggedIndex(index);
    setDragOffset({ x: 0, y: 0 });
    setReleased(false);
  };

  // FOLLOW POINTER MOVEMENT
  const handlePointerMove = (
    event: React.PointerEvent<HTMLHeadingElement>
  ) => {
    if (draggedIndex === null || released) return;

    setDragOffset({
      x: Math.max(
        -120,
        Math.min(120, event.clientX - pointerStart.current.x)
      ),
      y: Math.max(
        -75,
        Math.min(75, event.clientY - pointerStart.current.y)
      ),
    });
  };

  // ELASTIC RELEASE
  const handlePointerUp = () => {
    if (draggedIndex === null || released) return;

    setReleased(true);

    releaseTimer.current = window.setTimeout(() => {
      setDraggedIndex(null);
      setDragOffset({ x: 0, y: 0 });
      releaseTimer.current = null;
    }, 950);

    pointerId.current = null;
  };

  return (
    <h2
      ref={headingRef}
      className="elastic-wave-heading"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      aria-label={heading}
    >
      {letters.map((char, index) => {
        const isSpace = char === " ";

        const distance =
          draggedIndex === null ? 999 : index - draggedIndex;

        const absoluteDistance = Math.abs(distance);

        const influence = Math.exp(-absoluteDistance * 0.48);
        const wave = Math.sin(distance * 0.85);

        const x =
          draggedIndex === null
            ? 0
            : dragOffset.x * influence;

        const y =
          draggedIndex === null
            ? 0
            : dragOffset.y * influence +
              wave * Math.abs(dragOffset.x) * 0.13 * influence;

        const rotation =
          draggedIndex === null
            ? 0
            : distance * 2.5 * influence +
              dragOffset.x * 0.08 * influence;

        const scale =
          draggedIndex === null
            ? 1
            : 1 +
              influence *
                Math.min(0.45, Math.abs(dragOffset.x) / 260);

        return (
          <span
            key={`${char}-${index}`}
            className={`elastic-wave-letter ${
              draggedIndex === index ? "elastic-wave-active" : ""
            } ${isSpace ? "elastic-wave-space" : ""}`}
            onPointerDown={(event) => {
              if (isSpace) return;
              handlePointerDown(event, index);
            }}
            style={{
              transform: `
                translate3d(${x}px, ${y}px, 0)
                rotate(${rotation}deg)
                scale(${scale})
              `,
              transition:
                draggedIndex !== null && !released
                  ? "transform 70ms linear"
                  : "transform 850ms cubic-bezier(0.16, 1.4, 0.3, 1)",
              zIndex:
                draggedIndex === index
                  ? 10
                  : Math.max(1, 8 - absoluteDistance),
            }}
          >
            {isSpace ? "\u00A0" : char}
          </span>
        );
      })}
    </h2>
  );
}

export default function InstagramShowcase() {
  const [position, setPosition] = useState(0);
  const [selectedImage, setSelectedImage] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const positionRef = useRef(0);
  const dragStartX = useRef(0);
  const dragStartPosition = useRef(0);
  const lastPointerX = useRef(0);
  const lastPointerTime = useRef(0);
  const velocity = useRef(0);
  const dragging = useRef(false);
  const pauseUntil = useRef(0);
  const animationFrame = useRef<number | null>(null);
  const autoFrame = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const movedDuringDrag = useRef(false);

  const updatePosition = useCallback((value: number) => {
    positionRef.current = value;
    setPosition(normalize(value));
  }, []);

  // AUTO SCROLL + INFINITE LOOP
  useEffect(() => {
    let previousTime = 0;

    const animate = (time: number) => {
      if (!previousTime) previousTime = time;

      const delta = Math.min(time - previousTime, 40);
      previousTime = time;

      if (
        !dragging.current &&
        selectedImage === null &&
        !isPaused &&
        time > pauseUntil.current
      ) {
        updatePosition(positionRef.current + delta * 0.00048);
      }

      autoFrame.current = requestAnimationFrame(animate);
    };

    autoFrame.current = requestAnimationFrame(animate);

    return () => {
      if (autoFrame.current !== null) {
        cancelAnimationFrame(autoFrame.current);
      }
    };
  }, [isPaused, selectedImage, updatePosition]);

  // CAROUSEL DRAG START
  const handlePointerDown = (
    event: React.PointerEvent<HTMLDivElement>
  ) => {
    if ((event.target as HTMLElement).closest("button")) return;

    dragging.current = true;
    movedDuringDrag.current = false;

    dragStartX.current = event.clientX;
    dragStartPosition.current = positionRef.current;
    lastPointerX.current = event.clientX;
    lastPointerTime.current = performance.now();
    velocity.current = 0;

    if (animationFrame.current !== null) {
      cancelAnimationFrame(animationFrame.current);
      animationFrame.current = null;
    }

    setIsDragging(true);
    setIsPaused(true);

    event.currentTarget.setPointerCapture(event.pointerId);
  };

  // CAROUSEL DRAG MOVEMENT
  const handlePointerMove = (
    event: React.PointerEvent<HTMLDivElement>
  ) => {
    if (!dragging.current) return;

    const now = performance.now();
    const distance = event.clientX - dragStartX.current;

    if (Math.abs(distance) > 4) {
      movedDuringDrag.current = true;
    }

    const width =
      stageRef.current?.getBoundingClientRect().width || 1000;

    const sensitivity = Math.max(130, width * 0.22);

    const nextPosition =
      dragStartPosition.current - distance / sensitivity;

    const deltaTime = Math.max(
      1,
      now - lastPointerTime.current
    );

    velocity.current =
      -(event.clientX - lastPointerX.current) /
      sensitivity /
      deltaTime;

    lastPointerX.current = event.clientX;
    lastPointerTime.current = now;

    updatePosition(nextPosition);
  };

  // RELEASE + MOMENTUM + SNAP
  const finishDrag = () => {
    if (!dragging.current) return;

    dragging.current = false;
    setIsDragging(false);

    let currentPosition = positionRef.current;

    let speed = Math.max(
      -0.035,
      Math.min(0.035, velocity.current * 16)
    );

    const animateMomentum = () => {
      currentPosition += speed;
      speed *= 0.94;

      if (Math.abs(speed) > 0.0005) {
        updatePosition(currentPosition);

        animationFrame.current =
          requestAnimationFrame(animateMomentum);
      } else {
        const snappedPosition = Math.round(currentPosition);

        updatePosition(snappedPosition);
        animationFrame.current = null;

        pauseUntil.current = performance.now() + 1200;

        window.setTimeout(() => {
          if (selectedImage === null) {
            setIsPaused(false);
          }
        }, 1200);
      }
    };

    animationFrame.current =
      requestAnimationFrame(animateMomentum);
  };

  // PREVIOUS / NEXT
  const moveCarousel = (direction: number) => {
    if (animationFrame.current !== null) {
      cancelAnimationFrame(animationFrame.current);
      animationFrame.current = null;
    }

    const next = Math.round(positionRef.current) + direction;

    updatePosition(next);
    setIsPaused(true);

    pauseUntil.current = performance.now() + 1800;

    window.setTimeout(() => {
      if (selectedImage === null && !dragging.current) {
        setIsPaused(false);
      }
    }, 1800);
  };

  // IMAGE PREVIEW KEYBOARD SUPPORT
  useEffect(() => {
    if (selectedImage === null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedImage(null);
        setIsPaused(false);
      }

      if (event.key === "ArrowRight") {
        setSelectedImage((current) =>
          current === null ? 0 : (current + 1) % TOTAL
        );
      }

      if (event.key === "ArrowLeft") {
        setSelectedImage((current) =>
          current === null ? 0 : (current - 1 + TOTAL) % TOTAL
        );
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [selectedImage]);

  // CLEANUP
  useEffect(() => {
    return () => {
      if (animationFrame.current !== null) {
        cancelAnimationFrame(animationFrame.current);
      }
    };
  }, []);

  // 3D ARC POSITION
  const getCardStyle = (index: number) => {
    let distance = index - position;

    while (distance > TOTAL / 2) distance -= TOTAL;
    while (distance < -TOTAL / 2) distance += TOTAL;

    const angle = distance * 0.48;

    const x = Math.sin(angle) * 420;
    const y = (1 - Math.cos(angle)) * 155;

    const rotation = distance * -9;

    const scale = Math.max(
      0.62,
      1 - Math.abs(distance) * 0.105
    );

    const opacity = Math.max(
      0.3,
      1 - Math.abs(distance) * 0.19
    );

    return {
      transform: `
        translate(-50%, -50%)
        translate3d(${x}px, ${y}px, 0)
        rotate(${rotation}deg)
        scale(${scale})
      `,
      zIndex: 100 - Math.round(Math.abs(distance) * 10),
      opacity,
      pointerEvents:
        Math.abs(distance) < 2.8 ? ("auto" as const) : ("none" as const),
    };
  };

  return (
    <>
      <section className="relative overflow-hidden bg-[#E8DDCE] px-4 py-20 text-black sm:px-8 lg:px-12">

        {/* GOLD BACKGROUND LIGHTS */}
        <div className="pointer-events-none absolute -left-40 top-20 h-80 w-80 rounded-full bg-yellow-600/10 blur-[120px]" />

        <div className="pointer-events-none absolute -right-40 bottom-0 h-80 w-80 rounded-full bg-amber-500/10 blur-[120px]" />

        <div className="pointer-events-none absolute left-1/2 top-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#D6B46A]/[0.06] blur-[130px]" />

        <div className="relative mx-auto max-w-7xl">

          {/* HEADING */}
          <div className="mb-10 text-center">

            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.4em] text-[#A87912]">
              SALEM BOUNCERS • OUR GALLERY
            </p>

            <ElasticHeading />

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-stone-600 sm:text-base">
              Real Moments. Powerful Presence. Explore our
              professional security teams, exclusive events
              and unforgettable experiences.
            </p>

            <div className="mx-auto mt-6 h-[2px] w-20 bg-gradient-to-r from-transparent via-[#D6B46A] to-transparent" />

            <p className="mt-3 text-[9px] font-semibold uppercase tracking-[0.25em] text-[#A87912]/70">
              Grab a letter • Stretch it • Let it bounce
            </p>
          </div>

          {/* INSTAGRAM PROFILE */}
          <div className="mb-5 flex flex-col items-center justify-between gap-5 rounded-2xl border border-[#D6B46A]/30 bg-white/50 p-5 sm:flex-row sm:px-7">

            <div className="flex items-center gap-4">

              <div className="grid h-12 w-12 place-items-center rounded-xl border border-[#D6B46A]/40 bg-[#D6B46A]/10 text-2xl text-[#A87912]">
                ◎
              </div>

              <div>
                <p className="font-semibold tracking-wide text-black">
                  Salem Bouncers
                </p>

                <p className="mt-1 text-xs text-stone-600">
                  Professional Security & Event Protection
                </p>
              </div>

            </div>

            <a
              href="https://www.instagram.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-[#A87912] px-7 py-3 text-xs font-bold uppercase tracking-[0.2em] text-[#8A6410] transition-all duration-300 hover:bg-[#D6B46A] hover:text-black"
            >
              Follow on Instagram ↗
            </a>

          </div>

          {/* 3D ARC CAROUSEL */}
          <div
            className={`arc-showcase ${isDragging ? "arc-dragging" : ""}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            onMouseEnter={() => {
              if (!dragging.current) setIsPaused(true);
            }}
            onMouseLeave={() => {
              if (!dragging.current && selectedImage === null) {
                setIsPaused(false);
              }
            }}
          >

            <div
              ref={stageRef}
              className="arc-showcase-stage"
            >

              {gallery.map((item, index) => (
                <button
                  key={item.title}
                  type="button"
                  style={getCardStyle(index)}
                  className="arc-showcase-card"
                  onClick={() => {
                    if (!movedDuringDrag.current) {
                      setSelectedImage(index);
                      setIsPaused(true);
                    }
                  }}
                  aria-label={`View ${item.title}`}
                  draggable={false}
                >

                  <div className="arc-showcase-image">

                    <img
                      src={item.image}
                      alt={item.title}
                      draggable={false}
                    />

                    <div className="arc-showcase-shade" />

                    <div className="arc-showcase-border" />

                    <div className="arc-showcase-caption">

                      <p>{item.category}</p>

                      <h3>{item.title}</h3>

                    </div>

                    <div className="arc-showcase-view">
                      ↗
                    </div>

                  </div>

                </button>
              ))}

            </div>

            {/* CAROUSEL CONTROLS */}
            <div className="arc-showcase-controls">

              <button
                type="button"
                onClick={() => moveCarousel(-1)}
                aria-label="Previous image"
              >
                ‹
              </button>

              <span>
                {isDragging
                  ? "RELEASE TO EXPLORE"
                  : "DRAG TO EXPLORE"}
              </span>

              <button
                type="button"
                onClick={() => moveCarousel(1)}
                aria-label="Next image"
              >
                ›
              </button>

            </div>

          </div>

          {/* BOTTOM TEXT */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-center text-[9px] font-semibold uppercase tracking-[0.3em] text-stone-600 sm:gap-7">

            <span>Strength</span>
            <span className="text-[#A87912]">✦</span>

            <span>Discipline</span>
            <span className="text-[#A87912]">✦</span>

            <span>Professionalism</span>

          </div>

        </div>
      </section>

      {/* FULL SCREEN IMAGE PREVIEW */}
      {selectedImage !== null && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/95 p-4 backdrop-blur-md"
          onClick={() => {
            setSelectedImage(null);
            setIsPaused(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Image preview"
        >

          <button
            type="button"
            onClick={() => {
              setSelectedImage(null);
              setIsPaused(false);
            }}
            aria-label="Close image preview"
            className="absolute right-5 top-5 z-20 grid h-11 w-11 place-items-center rounded-full border border-white/20 bg-white/10 text-2xl text-white transition hover:border-[#D6B46A] hover:text-[#D6B46A]"
          >
            ×
          </button>

          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();

              setSelectedImage(
                (selectedImage - 1 + TOTAL) % TOTAL
              );
            }}
            aria-label="Previous image"
            className="absolute left-3 z-20 grid h-11 w-11 place-items-center rounded-full border border-white/20 bg-black/60 text-2xl text-white transition hover:border-[#D6B46A] hover:text-[#D6B46A] sm:left-8"
          >
            ‹
          </button>

          <div
            className="relative max-h-[85vh] w-full max-w-5xl"
            onClick={(event) => event.stopPropagation()}
          >

            <img
              src={gallery[selectedImage].image}
              alt={gallery[selectedImage].title}
              className="mx-auto max-h-[75vh] w-full rounded-xl object-contain"
            />

            <div className="mt-4 text-center">

              <p className="text-xs uppercase tracking-[0.3em] text-[#D6B46A]">
                {gallery[selectedImage].category}
              </p>

              <h3 className="mt-2 text-xl font-bold text-white">
                {gallery[selectedImage].title}
              </h3>

              <p className="mt-2 text-xs text-white/40">
                {selectedImage + 1} / {TOTAL}
              </p>

            </div>

          </div>

          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();

              setSelectedImage(
                (selectedImage + 1) % TOTAL
              );
            }}
            aria-label="Next image"
            className="absolute right-3 z-20 grid h-11 w-11 place-items-center rounded-full border border-white/20 bg-black/60 text-2xl text-white transition hover:border-[#D6B46A] hover:text-[#D6B46A] sm:right-8"
          >
            ›
          </button>

        </div>
      )}

      {/* ELASTIC WAVE STYLING */}
      <style jsx global>{`
        .elastic-wave-heading {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          align-items: center;
          font-size: clamp(2rem, 5vw, 3.5rem);
          line-height: 1.3;
          font-weight: 800;
          letter-spacing: 0.035em;
          color: #171717;
          user-select: none;
          touch-action: pan-y;
          perspective: 900px;
        }

        .elastic-wave-letter {
          display: inline-block;
          position: relative;
          transform-origin: center center;
          will-change: transform;
          cursor: grab;
          user-select: none;
          -webkit-user-select: none;
          -webkit-tap-highlight-color: transparent;
        }

        .elastic-wave-letter:nth-child(n + 10) {
          color: #a87912;
        }

        .elastic-wave-letter:hover {
          color: #c08d26;
          text-shadow: 0 5px 18px rgba(168, 121, 18, 0.22);
        }

        .elastic-wave-active {
          cursor: grabbing;
          color: #c08d26 !important;
          text-shadow: 0 8px 24px rgba(168, 121, 18, 0.35);
        }

        .elastic-wave-space {
          width: 0.28em;
          cursor: default;
        }

        @media (max-width: 640px) {
          .elastic-wave-heading {
            letter-spacing: 0.015em;
          }
        }
      `}</style>
    </>
  );
}
