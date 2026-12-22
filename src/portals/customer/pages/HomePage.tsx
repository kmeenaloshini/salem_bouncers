
"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { STAFF } from "@/data/mock";
import StaffCard from "@/portals/customer/components/StaffCard";

import HeroBanner from "@/portals/customer/components/HeroBanner";
import OurServices from "@/portals/customer/components/OurServices";
import LogoIntro from "@/portals/customer/components/LogoIntro";

import TestimonialsExperience from "@/portals/customer/components/TestimonialsExperience";
import InstagramShowcase from "@/portals/customer/components/InstagramShowcase";
import BouncerProtectionDivider from "@/portals/customer/components/BouncerProtectionDivider";
import EventSectionDivider from "@/portals/customer/components/EventSectionDivider";
import FadeContent from "@/portals/customer/components/FadeContent";
import DepthCarousel from "@/portals/customer/components/DepthCarousel";

let homeIntroPlayedInThisDocument = false;

type ApplicationForm = {
  name: string;
  gender: string;
  mobile: string;
  email: string;
  age: string;
  category: string;
  experience: string;
  height: string;
  weight: string;
  location: string;
  introduction: string;
};

const initialForm: ApplicationForm = {
  name: "",
  gender: "Male",
  mobile: "",
  email: "",
  age: "",
  category: "",
  experience: "",
  height: "",
  weight: "",
  location: "",
  introduction: "",
};

const highlights = [
  {
    title: "VIP Wedding Security",
    category: "WEDDING EVENTS",
    location: "Luxury Wedding Celebrations",
    image:
      "https://images.unsplash.com/photo-1768508661691-f145bd2137ca?auto=format&fit=crop&w=1200&q=85",
    description:
      "Professional event security for elegant wedding celebrations.",
  },
  {
    title: "Celebrity Protection",
    category: "VIP PROTECTION",
    location: "Celebrity & VIP Appearances",
    image:
      "https://drop.ndtv.com/albums/ENTERTAINMENT/shahrukhraees/srk7.jpg",
    description:
      "Dedicated security support for VIP guests and special appearances.",
  },
  {
    title: "Stage Launch Events",
    category: "STAGE EVENTS",
    location: "Stage & Brand Launches",
    image:
      "https://images.unsplash.com/photo-1506157786151-b8491531f063?w=1200&q=85",
    description:
      "Organised crowd management and professional stage-side security.",
  },
  {
    title: "Audio Launch & Concerts",
    category: "LIVE EVENTS",
    location: "Concerts & Audio Launches",
    image:
      "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=1200&q=85",
    description:
      "Professional crowd control and event security for live entertainment.",
  },
];

const Sec = ({
  title,
  children,
  cls = "",
}: {
  title: string;
  children: React.ReactNode;
  cls?: string;
}) => (
  <section className={`py-12 ${cls}`}>
    <div className="mx-auto max-w-6xl px-4">
      <h2 className="mb-6 text-3xl">{title}</h2>
      {children}
    </div>
  </section>
);

const bookingSteps = [
  {
    number: "01",
    icon: "🎯",
    title: "Choose Your Service",
    description:
      "Explore our professional security and event services. Select the right team for your occasion.",
    detail: "Find your perfect service",
    video: "/videos/choose-service.mp4",
  },
  {
    number: "02",
    icon: "📝",
    title: "Send Your Enquiry",
    description:
      "Share your event date, venue, staff requirements and other details with our team.",
    detail: "Tell us your requirements",
    video: "/videos/send-enquiry.mp4",
  },
  {
    number: "03",
    icon: "🤝",
    title: "Get Your Quotation",
    description:
      "Our team checks availability and shares a suitable quotation through WhatsApp or email.",
    detail: "Receive a custom quotation",
    video: "/videos/get-quotation.mp4",
  },
  {
    number: "04",
    icon: "🛡️",
    title: "Enjoy Your Event",
    description:
      "Once confirmed, our team coordinates the staff assignment and keeps you updated.",
    detail: "Relax. We've got it covered",
    video: "/videos/enjoy-event.mp4",
  },
];

/* ==========================================
   SCRAMBLED TEXT EFFECT
========================================== */

function ScrambledText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const [displayChars, setDisplayChars] = useState(text.split(""));
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const letterRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const timers = useRef<(ReturnType<typeof setTimeout> | null)[]>([]);
  const autoInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const hasPlayed = useRef(false);

  const characters = "!<>-_\\/[]{}—=+*^?#";

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting || hasPlayed.current) return;

          hasPlayed.current = true;

          const scrambled = text.split("").map((char) => {
            if (char === " ") return " ";
            return characters[
              Math.floor(Math.random() * characters.length)
            ];
          });

          setDisplayChars(scrambled);

          let currentIndex = 0;

          autoInterval.current = setInterval(() => {
            currentIndex++;

            setDisplayChars((previous) => {
              const next = [...previous];

              for (let i = 0; i < currentIndex; i++) {
                next[i] = text[i];
              }

              return next;
            });

            if (currentIndex >= text.length) {
              if (autoInterval.current) {
                clearInterval(autoInterval.current);
                autoInterval.current = null;
              }

              setDisplayChars(text.split(""));
            }
          }, 55);

          observer.disconnect();
        });
      },
      {
        threshold: 0.45,
        rootMargin: "0px 0px -40px 0px",
      }
    );

    observer.observe(element);

    return () => {
      observer.disconnect();

      if (autoInterval.current) {
        clearInterval(autoInterval.current);
      }
    };
  }, [text]);

  const scrambleAtPointer = (
    event: React.PointerEvent<HTMLSpanElement>
  ) => {
    if (event.pointerType === "touch") return;

    letterRefs.current.forEach((letter, index) => {
      if (!letter || text[index] === " ") return;

      const rect = letter.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const distance = Math.hypot(
        event.clientX - centerX,
        event.clientY - centerY
      );

      if (distance < 95) {
        const randomChar =
          characters[
            Math.floor(Math.random() * characters.length)
          ];

        setDisplayChars((previous) => {
          if (previous[index] === randomChar) return previous;

          const next = [...previous];
          next[index] = randomChar;
          return next;
        });

        if (timers.current[index]) {
          clearTimeout(timers.current[index]!);
        }

        timers.current[index] = setTimeout(() => {
          setDisplayChars((previous) => {
            const next = [...previous];
            next[index] = text[index];
            return next;
          });

          timers.current[index] = null;
        }, 220);
      }
    });
  };

  const restoreText = () => {
    timers.current.forEach((timer) => {
      if (timer) clearTimeout(timer);
    });

    timers.current = [];
    setDisplayChars(text.split(""));
  };

  useEffect(() => {
    return () => {
      timers.current.forEach((timer) => {
        if (timer) clearTimeout(timer);
      });

      if (autoInterval.current) {
        clearInterval(autoInterval.current);
      }
    };
  }, []);

  return (
    <span
      ref={containerRef}
      onPointerMove={scrambleAtPointer}
      onPointerLeave={restoreText}
      className={`inline-flex cursor-default ${className}`}
      aria-label={text}
    >
      {displayChars.map((char, index) => (
        <span
          key={index}
          ref={(element) => {
            letterRefs.current[index] = element;
          }}
          aria-hidden="true"
          className="inline-block transition-colors duration-150"
          style={{
            minWidth: char === " " ? "0.28em" : undefined,
            color: char !== text[index] ? "#D6A62C" : undefined,
            textShadow:
              char !== text[index]
                ? "0 0 12px rgba(230,179,37,0.7)"
                : "none",
          }}
        >
          {char === " " ? "\u00A0" : char}
        </span>
      ))}
    </span>
  );
}

/* ==========================================
   TEXT SCATTER EFFECT
========================================== */

function ScatterText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const [scattered, setScattered] = useState(false);
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasPlayed = useRef(false);

  const scatter = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    setScattered(true);

    timeoutRef.current = setTimeout(() => {
      setScattered(false);
      timeoutRef.current = null;
    }, 850);
  };

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting || hasPlayed.current) return;

          hasPlayed.current = true;

          setTimeout(() => {
            scatter();
          }, 250);

          observer.disconnect();
        });
      },
      {
        threshold: 0.45,
        rootMargin: "0px 0px -40px 0px",
      }
    );

    observer.observe(element);

    return () => {
      observer.disconnect();

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return (
    <span
      ref={containerRef}
      onMouseEnter={scatter}
      onClick={scatter}
      onTouchStart={scatter}
      className={`inline-flex cursor-pointer ${className}`}
      aria-label={text}
    >
      {text.split("").map((letter, index) => {
        const angle = (index * 47 + 25) * (Math.PI / 180);
        const distance = 28 + (index % 4) * 13;
        const x = Math.cos(angle) * distance;
        const y = Math.sin(angle) * distance - 15;
        const rotate =
          (index % 2 === 0 ? 1 : -1) * (35 + index * 7);

        return (
          <span
            key={`${letter}-${index}`}
            aria-hidden="true"
            className="inline-block transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transform: scattered
                ? `translate(${x}px, ${y}px) rotate(${rotate}deg) scale(0.65)`
                : "translate(0, 0) rotate(0deg) scale(1)",
              opacity: scattered ? 0.25 : 1,
              filter: scattered ? "blur(2px)" : "blur(0px)",
              transitionDelay: scattered
                ? `${index * 18}ms`
                : `${(text.length - index) * 22}ms`,
            }}
          >
            {letter === " " ? "\u00A0" : letter}
          </span>
        );
      })}
    </span>
  );
}

/* ==========================================
   CIRCULAR BOOKING CAROUSEL
========================================== */

function CircularBookingCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isSnapping, setIsSnapping] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  const rotationRef = useRef(0);
  const dragging = useRef(false);
  const lastX = useRef(0);
  const lastTime = useRef(0);
  const velocity = useRef(0);

  const animationFrame = useRef<number | null>(null);
  const activeIndexRef = useRef(0);

  const cardCount = bookingSteps.length;
  const stepAngle = 360 / cardCount;

  const updateRotation = (value: number) => {
    rotationRef.current = value;

    if (ringRef.current) {
      ringRef.current.style.transform =
        `translate3d(-50%, -50%, 0) rotateY(${value}deg)`;
    }

    const normalized = ((-value % 360) + 360) % 360;
    const nearest = Math.round(normalized / stepAngle) % cardCount;

    if (activeIndexRef.current !== nearest) {
      activeIndexRef.current = nearest;
      setActiveIndex(nearest);
    }
  };

  const stopAnimation = () => {
    if (animationFrame.current !== null) {
      cancelAnimationFrame(animationFrame.current);
      animationFrame.current = null;
    }
  };

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      {
        threshold: 0.1,
      }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    videoRefs.current.forEach((video, index) => {
      if (!video) return;

      if (isVisible && index === activeIndex) {
        const playPromise = video.play();

        if (playPromise) {
          playPromise.catch(() => {});
        }
      } else {
        video.pause();
      }
    });
  }, [activeIndex, isVisible]);

  useEffect(() => {
    if (
      !isVisible ||
      isHovered ||
      isDragging ||
      isSnapping
    ) {
      return;
    }

    let frame = 0;
    let previousTime = 0;
    const speed = 15;

    const autoRotate = (time: number) => {
      if (previousTime) {
        const delta = Math.min(time - previousTime, 40);

        updateRotation(
          rotationRef.current - (speed * delta) / 1000
        );
      }

      previousTime = time;
      frame = requestAnimationFrame(autoRotate);
    };

    frame = requestAnimationFrame(autoRotate);
    return () => cancelAnimationFrame(frame);
  }, [isVisible, isHovered, isDragging, isSnapping]);

  const snapToNearest = (current: number) => {
    stopAnimation();
    setIsSnapping(true);

    const target = Math.round(current / stepAngle) * stepAngle;
    const start = current;
    const difference = target - start;
    const began = performance.now();
    const duration = 420;

    const animateSnap = (now: number) => {
      const progress = Math.min(
        (now - began) / duration,
        1
      );

      const eased = 1 - Math.pow(1 - progress, 4);
      updateRotation(start + difference * eased);

      if (progress < 1) {
        animationFrame.current =
          requestAnimationFrame(animateSnap);
      } else {
        updateRotation(target);
        animationFrame.current = null;
        setIsSnapping(false);
      }
    };

    animationFrame.current =
      requestAnimationFrame(animateSnap);
  };

  const handlePointerDown = (
    event: React.PointerEvent<HTMLDivElement>
  ) => {
    stopAnimation();
    dragging.current = true;
    setIsDragging(true);

    lastX.current = event.clientX;
    lastTime.current = performance.now();
    velocity.current = 0;

    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (
    event: React.PointerEvent<HTMLDivElement>
  ) => {
    if (!dragging.current) return;

    const now = performance.now();
    const delta = event.clientX - lastX.current;
    const elapsed = Math.max(now - lastTime.current, 1);
    const movement = delta * 0.42;

    velocity.current = movement / elapsed;
    updateRotation(rotationRef.current + movement);

    lastX.current = event.clientX;
    lastTime.current = now;
  };

  const handlePointerUp = () => {
    if (!dragging.current) return;

    dragging.current = false;
    setIsDragging(false);

    let speed = Math.max(
      -1.8,
      Math.min(1.8, velocity.current * 16)
    );

    const coast = () => {
      if (Math.abs(speed) > 0.12) {
        updateRotation(rotationRef.current + speed);
        speed *= 0.94;

        animationFrame.current =
          requestAnimationFrame(coast);
      } else {
        animationFrame.current = null;
        snapToNearest(rotationRef.current);
      }
    };

    animationFrame.current =
      requestAnimationFrame(coast);
  };

  const focusCard = (index: number) => {
    stopAnimation();

    const target = -index * stepAngle;
    const current = rotationRef.current;
    const turns = Math.round((current - target) / 360);

    snapToNearest(target + turns * 360);
  };

  const moveBy = (direction: number) => {
    stopAnimation();
    snapToNearest(
      rotationRef.current - direction * stepAngle
    );
  };

  useEffect(() => {
    return () => {
      stopAnimation();
      videoRefs.current.forEach((video) => video?.pause());
    };
  }, []);

  return (
    <div className="relative mx-auto w-full max-w-7xl">
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#E6B325]/15 blur-[110px]" />

      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#B8860B]/10" />

      <div
        ref={viewportRef}
        className="relative mx-auto h-[490px] w-full select-none overflow-hidden [perspective:1500px] sm:h-[540px] lg:h-[570px]"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onLostPointerCapture={handlePointerUp}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        style={{
          touchAction: "pan-y",
          cursor: isDragging ? "grabbing" : "grab",
        }}
      >
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-[#E8DDCE] to-transparent sm:w-24 lg:w-32" />

        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-[#E8DDCE] to-transparent sm:w-24 lg:w-32" />

        <div
          ref={ringRef}
          className="absolute left-1/2 top-1/2 h-0 w-0 [transform-style:preserve-3d]"
          style={{
            transform:
              "translate3d(-50%, -50%, 0) rotateY(0deg)",
          }}
        >
          {bookingSteps.map((step, index) => {
            const angle = index * stepAngle;
            const isActive = activeIndex === index;

            return (
              <button
                key={step.number}
                type="button"
                aria-label={`Focus ${step.title}`}
                onClick={() => focusCard(index)}
                onPointerMove={(event) => {
                  if (dragging.current) return;

                  const rect =
                    event.currentTarget.getBoundingClientRect();

                  const x =
                    (event.clientX - rect.left) / rect.width - 0.5;

                  const y =
                    (event.clientY - rect.top) / rect.height - 0.5;

                  event.currentTarget.style.setProperty(
                    "--bend-x",
                    `${-y * 12}deg`
                  );

                  event.currentTarget.style.setProperty(
                    "--bend-y",
                    `${x * 14}deg`
                  );
                }}
                onPointerLeave={(event) => {
                  event.currentTarget.style.setProperty(
                    "--bend-x",
                    "0deg"
                  );

                  event.currentTarget.style.setProperty(
                    "--bend-y",
                    "0deg"
                  );
                }}
                className={`group absolute left-1/2 top-1/2 w-[270px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[26px] border bg-[#111111] text-left shadow-[0_25px_70px_rgba(0,0,0,0.45)] transition-[filter,opacity,border-color,box-shadow] duration-500 sm:w-[320px] lg:w-[340px] ${
                  isActive
                    ? "border-[#F5D477] shadow-[0_0_50px_rgba(230,179,37,0.32)]"
                    : "border-[#D6A62C]/30"
                }`}
                style={{
                  transform: `translate(-50%, -50%) rotateY(${angle}deg) translateZ(clamp(240px, 30vw, 290px)) rotateX(var(--bend-x, 0deg)) rotateY(var(--bend-y, 0deg))`,
                  opacity: isActive ? 1 : 0.78,
                  filter: isActive
                    ? "brightness(1)"
                    : "brightness(0.68)",
                  backfaceVisibility: "hidden",
                  transformStyle: "preserve-3d",
                }}
              >
                <div className="relative aspect-[4/5] overflow-hidden bg-black">
                  <video
                    ref={(element) => {
                      videoRefs.current[index] = element;
                    }}
                    src={step.video}
                    muted
                    loop
                    playsInline
                    preload="none"
                    draggable={false}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />

                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/15 to-black/10" />

                  <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#E6B325]/15 to-transparent" />

                  <div className="absolute left-5 top-5 flex items-center gap-2 rounded-full border border-[#F5D477]/40 bg-black/65 px-4 py-2 backdrop-blur-md">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#F5D477] shadow-[0_0_10px_#F5D477]" />

                    <span className="text-[10px] font-black tracking-[0.2em] text-[#F5D477]">
                      STEP {step.number}
                    </span>
                  </div>

                  <div className="absolute inset-x-0 bottom-0 p-6 sm:p-7">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E6B325]/50 bg-black/60 text-2xl shadow-[0_0_20px_rgba(230,179,37,0.12)] backdrop-blur-md">
                      {step.icon}
                    </div>

                    <h3 className="text-2xl font-extrabold leading-tight text-white sm:text-[27px]">
                      {step.title}
                    </h3>

                    <p className="mt-3 text-sm leading-7 text-stone-300">
                      {step.description}
                    </p>

                    <div className="mt-5 flex items-center gap-3 border-t border-white/20 pt-4">
                      <span className="h-[2px] w-8 bg-[#E6B325]" />

                      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#F5D477]">
                        {step.detail}
                      </span>
                    </div>
                  </div>

                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-transparent via-[#F5D477] to-transparent opacity-80" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative z-20 mt-3 flex flex-col items-center justify-center gap-5 sm:flex-row">
        <button
          type="button"
          onClick={() => moveBy(-1)}
          aria-label="Previous booking step"
          className="grid h-12 w-12 place-items-center rounded-full border border-[#A87912]/50 bg-[#111111] text-2xl text-[#F5D477] transition duration-300 hover:scale-110 hover:border-[#F5D477] hover:bg-[#E6B325] hover:text-black hover:shadow-[0_0_25px_rgba(230,179,37,0.35)]"
        >
          ←
        </button>

        <div className="flex items-center gap-2">
          {bookingSteps.map((step, index) => (
            <button
              key={step.number}
              type="button"
              onClick={() => focusCard(index)}
              aria-label={`Go to step ${step.number}`}
              className={`h-2 rounded-full transition-all duration-300 ${
                activeIndex === index
                  ? "w-10 bg-[#B8860B] shadow-[0_0_12px_rgba(184,134,11,0.5)]"
                  : "w-2 bg-[#A87912]/35 hover:bg-[#B8860B]/70"
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => moveBy(1)}
          aria-label="Next booking step"
          className="grid h-12 w-12 place-items-center rounded-full border border-[#A87912]/50 bg-[#111111] text-2xl text-[#F5D477] transition duration-300 hover:scale-110 hover:border-[#F5D477] hover:bg-[#E6B325] hover:text-black hover:shadow-[0_0_25px_rgba(230,179,37,0.35)]"
        >
          →
        </button>
      </div>

      <p className="mt-5 text-center text-[10px] font-semibold uppercase tracking-[0.22em] text-stone-600">
        {isHovered
          ? "Move your cursor away to resume automatic rotation"
          : "Automatic rotation · Drag to control · Click to focus"}
      </p>
    </div>
  );
}

/* ==========================================
   HOME PAGE
========================================== */

export default function Home() {
  const playIntroOnThisMount = useRef(!homeIntroPlayedInThisDocument);

  const [logoFinished, setLogoFinished] = useState(
    () => homeIntroPlayedInThisDocument
  );

  useEffect(() => {
    if (playIntroOnThisMount.current) {
      homeIntroPlayedInThisDocument = true;
    }
  }, []);

  const handleLogoComplete = () => {
    setLogoFinished(true);
  };

  const [uploadOpen, setUploadOpen] = useState(false);
  const [form, setForm] = useState<ApplicationForm>(initialForm);

  const [photo, setPhoto] = useState<File | null>(null);
  const [video, setVideo] = useState<File | null>(null);

  const [photoPreview, setPhotoPreview] = useState("");
  const [videoPreview, setVideoPreview] = useState("");

  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const [activeHighlight, setActiveHighlight] = useState<number | null>(
    null
  );

  useEffect(() => {
    if (!photo) {
      setPhotoPreview("");
      return;
    }

    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [photo]);

  useEffect(() => {
    if (!video) {
      setVideoPreview("");
      return;
    }

    const url = URL.createObjectURL(video);
    setVideoPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [video]);

  useEffect(() => {
    if (activeHighlight === null) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveHighlight(null);
      }

      if (event.key === "ArrowRight") {
        setActiveHighlight((current) =>
          current === null ? null : (current + 1) % highlights.length
        );
      }

      if (event.key === "ArrowLeft") {
        setActiveHighlight((current) =>
          current === null
            ? null
            : (current - 1 + highlights.length) % highlights.length
        );
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [activeHighlight]);

  const closeUpload = () => {
    setUploadOpen(false);
    setSubmitted(false);
    setError("");
    setForm(initialForm);
    setPhoto(null);
    setVideo(null);
  };

  const updateForm = (
    field: keyof ApplicationForm,
    value: string
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const handlePhoto = (file: File | undefined) => {
    setError("");

    if (!file) {
      setPhoto(null);
      return;
    }

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("Photo must be smaller than 10 MB.");
      return;
    }

    setPhoto(file);
  };

  const handleVideo = (file: File | undefined) => {
    setError("");

    if (!file) {
      setVideo(null);
      return;
    }

    if (!file.type.startsWith("video/")) {
      setError("Please select a valid video.");
      return;
    }

    if (file.size > 100 * 1024 * 1024) {
      setError("Video must be smaller than 100 MB.");
      return;
    }

    setVideo(file);
  };

  const handleSubmit = (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setError("");

    if (!photo) {
      setError("Please upload your profile photo.");
      return;
    }

    if (!form.mobile.trim()) {
      setError("Please enter your mobile number.");
      return;
    }

    setSubmitted(true);
  };

  return (
    <>
      {!logoFinished && (
        <LogoIntro onComplete={handleLogoComplete} />
      )}

      {logoFinished && (
        <>
          {/* HERO */}
          <main
            id="hero-banner"
            className="w-full scroll-mt-0"
          >
            <HeroBanner />
          </main>

          {/* ORIGINAL DIVIDER: HERO → SERVICES */}
          <BouncerProtectionDivider />

          <FadeContent blur gray delay={80}>
            <OurServices />
          </FadeContent>

          {/* NEW DIVIDER: SERVICES → BOOKING */}
          <EventSectionDivider variant="shield" />

          {/* HOW BOOKING WORKS */}
          <FadeContent blur delay={60}>
            <section className="relative overflow-hidden bg-[#E8DDCE] px-4 py-16 text-black sm:px-6 lg:py-20">
              <div className="pointer-events-none absolute -left-40 top-20 h-96 w-96 rounded-full bg-[#E6B325]/10 blur-[130px]" />

              <div className="pointer-events-none absolute -right-40 bottom-0 h-96 w-96 rounded-full bg-amber-500/10 blur-[130px]" />

              <div className="relative mx-auto max-w-7xl">
                <div className="mx-auto mb-12 max-w-3xl text-center">
                  <div className="mb-5 inline-flex items-center gap-3 rounded-full border border-[#C99A32]/40 bg-[#C99A32]/10 px-5 py-2">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#E6B325]" />

                    <span className="text-xs font-semibold tracking-[0.25em] text-[#E6B325]">
                      SIMPLE & HASSLE-FREE
                    </span>
                  </div>

                  <h2 className="text-4xl font-bold sm:text-5xl lg:text-6xl">
                    <ScatterText text="How Booking" />{" "}
                    <ScatterText
                      text="Works"
                      className="text-[#B8860B]"
                    />
                  </h2>

                  <p className="mt-6 text-sm leading-7 text-stone-600 sm:text-base">
                    Getting professional security and event services has never
                    been easier. Follow four simple steps and let our team
                    handle the rest.
                  </p>

                  <div className="mx-auto mt-8 h-[2px] w-24 bg-gradient-to-r from-transparent via-[#E6B325] to-transparent" />
                </div>

                <CircularBookingCarousel />

                <div className="mt-12 text-center">
                  <p className="mb-6 text-sm text-stone-600">
                    Ready to plan your next event with professional support?
                  </p>

                  <Link
                    href="/customer/booking"
                    className="inline-flex items-center gap-3 rounded-full bg-[#E6B325] px-9 py-4 text-sm font-bold text-black transition-all duration-300 hover:-translate-y-1 hover:bg-[#F5CD62] hover:shadow-[0_10px_35px_rgba(230,179,37,0.25)]"
                  >
                    Start Your Booking
                    <span className="text-lg">→</span>
                  </Link>
                </div>
              </div>
            </section>
          </FadeContent>

          {/* NEW DIVIDER: BOOKING → FEATURED TEAM */}
          <EventSectionDivider variant="soundwave" />

          {/* FEATURED TEAM */}
          <FadeContent blur gray delay={80}>
            <Sec title="Featured Team" cls="bg-[#E8DDCE] text-black">
              <div className="mb-8 flex flex-col justify-between gap-5 rounded-2xl border border-[#E6B325]/20 bg-gradient-to-r from-[#171717] to-[#211b0d] p-6 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-bold tracking-[0.25em] text-[#E6B325]">
                    JOIN OUR PROFESSIONAL TEAM
                  </p>

                  <h3 className="mt-2 text-xl font-bold text-white sm:text-2xl">
                    Are you a professional bouncer?
                  </h3>

                  <p className="mt-2 max-w-xl text-sm leading-6 text-stone-400">
                    Showcase your experience. Upload your profile photo and
                    introduce yourself to the Salem Bouncers team.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setUploadOpen(true)}
                  className="inline-flex shrink-0 items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-[#D6A62C] to-[#F5D477] px-6 py-4 text-sm font-extrabold tracking-wide text-black shadow-[0_8px_30px_rgba(230,179,37,0.15)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_35px_rgba(230,179,37,0.3)]"
                >
                  <span className="text-xl">＋</span>
                  UPLOAD YOUR PROFILE
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {STAFF.slice(0, 4).map((s) => (
                  <StaffCard key={s.id} s={s} />
                ))}
              </div>

              <p className="mt-5 text-center text-xs text-stone-600">
                New applications will require review before appearing in the
                Featured Team.
              </p>
            </Sec>
          </FadeContent>

          {/* NEW DIVIDER: FEATURED TEAM → VIP */}
          <EventSectionDivider variant="spotlight" />

          {/* VIP & CELEBRITY HIGHLIGHTS */}
          <section className="bg-[#E8DDCE] py-6 text-black sm:py-8">
            <div className="mx-auto max-w-6xl px-4">
              <FadeContent blur delay={60}>
                <div className="mb-6 flex flex-col items-center text-center sm:mb-8">
                  <h2 className="mb-4 text-3xl font-black tracking-tight text-[#171717] sm:text-4xl lg:text-5xl">
                    <ScrambledText text="VIP & Celebrity Highlights" />
                  </h2>

                  <div className="mb-4 inline-flex items-center gap-3 rounded-full border border-[#A87912]/30 bg-[#E6B325]/10 px-5 py-2">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#B8860B]" />

                    <p className="text-[11px] font-extrabold tracking-[0.3em] text-[#A87912]">
                      MOMENTS OF EXCELLENCE
                    </p>
                  </div>

                  <h3 className="text-2xl font-black tracking-tight text-[#171717] sm:text-3xl lg:text-4xl">
                    <ScrambledText text="Protecting the" />{" "}
                    <ScrambledText
                      text="Extraordinary"
                      className="text-[#A87912]"
                    />
                  </h3>

                  <p className="mt-3 max-w-2xl text-sm leading-6 text-stone-600 sm:text-base">
                    Professional security and premium event management for
                    weddings, celebrity appearances, stage launches and special
                    occasions. Every moment deserves exceptional protection.
                  </p>

                  <div className="mt-5 h-[3px] w-24 rounded-full bg-gradient-to-r from-transparent via-[#B8860B] to-transparent" />
                </div>

                <div className="relative overflow-hidden rounded-3xl border border-[#A87912]/15 bg-gradient-to-b from-[#E9DFCF] to-[#DED0BC] px-1 py-3 sm:px-4 sm:py-5">
                  <div className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#E6B325]/15 blur-[90px]" />

                  <DepthCarousel
                    items={highlights.map((item) => ({
                      image: item.image,
                      alt: item.title,
                      title: item.title,
                      category: item.category,
                      location: item.location,
                      description: item.description,
                    }))}
                    depth={300}
                    spread={115}
                    tilt={18}
                    perspective={1300}
                    visibleCards={3}
                    falloff={0.2}
                    blur={4}
                    cardWidth={460}
                    cardHeight={650}
                    radius={22}
                    duration={1000}
                    autoplayDelay={4200}
                    showControls
                    showIndicators
                    onItemClick={(index) => setActiveHighlight(index)}
                  />
                </div>

                <div className="mt-5 flex flex-col items-center justify-center gap-2 text-center">
                  <div className="flex items-center gap-2">
                    <span className="h-px w-10 bg-[#B8860B]/50" />

                    <span className="text-[10px] font-bold tracking-[0.25em] text-[#A87912]">
                      EXCELLENCE IN EVERY EVENT
                    </span>

                    <span className="h-px w-10 bg-[#B8860B]/50" />
                  </div>

                  <p className="max-w-xl text-xs leading-5 text-stone-600">
                    Illustrative sample photography. Actual client event
                    photographs should be displayed only with permission.
                  </p>
                </div>
              </FadeContent>

              {activeHighlight !== null && (
                <div
                  className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/95 p-4 backdrop-blur-xl sm:p-8"
                  onClick={() => setActiveHighlight(null)}
                >
                  <button
                    type="button"
                    onClick={() => setActiveHighlight(null)}
                    aria-label="Close image preview"
                    className="absolute right-5 top-5 z-20 grid h-12 w-12 place-items-center rounded-full border border-[#E6B325]/50 bg-black/70 text-3xl text-[#E6B325] transition hover:bg-[#E6B325] hover:text-black"
                  >
                    ×
                  </button>

                  <div
                    className="relative w-full max-w-5xl overflow-hidden rounded-2xl border border-[#E6B325]/40 bg-[#111111] shadow-[0_0_80px_rgba(230,179,37,0.2)]"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <div className="relative max-h-[72vh] overflow-hidden bg-black">
                      <img
                        src={highlights[activeHighlight].image}
                        alt={highlights[activeHighlight].title}
                        className="mx-auto max-h-[72vh] w-full object-contain"
                      />
                    </div>

                    <div className="p-5 sm:p-7">
                      <p className="text-[10px] font-bold tracking-[0.3em] text-[#E6B325]">
                        {highlights[activeHighlight].category}
                      </p>

                      <h3 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
                        {highlights[activeHighlight].title}
                      </h3>

                      <p className="mt-2 text-sm text-stone-400">
                        {highlights[activeHighlight].description}
                      </p>

                      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
                        <span className="text-xs text-stone-500">
                          {highlights[activeHighlight].location}
                        </span>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setActiveHighlight(
                                (activeHighlight - 1 + highlights.length) %
                                  highlights.length
                              )
                            }
                            className="rounded-full border border-[#E6B325]/40 px-5 py-2 text-sm text-[#E6B325] transition hover:bg-[#E6B325] hover:text-black"
                          >
                            ← Previous
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setActiveHighlight(
                                (activeHighlight + 1) % highlights.length
                              )
                            }
                            className="rounded-full bg-[#E6B325] px-5 py-2 text-sm font-bold text-black transition hover:bg-[#F5D477]"
                          >
                            Next →
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* NEW DIVIDER: VIP → TESTIMONIALS */}
          <EventSectionDivider variant="chevron" />

          {/* TESTIMONIALS */}
          <FadeContent blur delay={80}>
            <TestimonialsExperience />
          </FadeContent>

          {/* NEW DIVIDER: TESTIMONIALS → INSTAGRAM */}
          <EventSectionDivider variant="scanner" />

          {/* INSTAGRAM SHOWCASE */}
          <FadeContent blur gray delay={80}>
            <InstagramShowcase />
          </FadeContent>

          {/* ORIGINAL DIVIDER: INSTAGRAM → CONTACT */}
          <BouncerProtectionDivider />

          {/* VISITOR UPLOAD MODAL */}
          {uploadOpen && (
            <div
              className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-black/90 p-3 backdrop-blur-md sm:p-6"
              onClick={(event) => {
                if (event.target === event.currentTarget) closeUpload();
              }}
            >
              <div className="relative my-auto max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-[#D6A62C]/30 bg-[#111111] text-white shadow-[0_0_80px_rgba(214,166,44,0.12)]">
                <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-[#111111]/95 px-5 py-5 backdrop-blur sm:px-8">
                  <div>
                    <p className="text-[10px] font-bold tracking-[0.3em] text-[#E6B325]">
                      SALEM BOUNCERS
                    </p>

                    <h2 className="mt-1 text-xl font-bold sm:text-2xl">
                      Team Application
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={closeUpload}
                    aria-label="Close application form"
                    className="grid h-10 w-10 place-items-center rounded-full border border-white/10 text-xl text-stone-300 transition hover:border-[#E6B325] hover:text-[#E6B325]"
                  >
                    ×
                  </button>
                </div>

                <div className="p-5 sm:p-8">
                  {submitted ? (
                    <div className="py-12 text-center">
                      <div className="mx-auto grid h-20 w-20 place-items-center rounded-full border border-green-500/30 bg-green-500/10 text-4xl text-green-400">
                        ✓
                      </div>

                      <h3 className="mt-6 text-2xl font-bold text-white">
                        Application Ready!
                      </h3>

                      <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-stone-400">
                        Your frontend demo submission was successful. Once the
                        backend is connected, your application can be securely
                        uploaded for review by the Salem Bouncers team.
                      </p>

                      <div className="mx-auto mt-6 max-w-sm rounded-xl border border-[#E6B325]/20 bg-[#E6B325]/5 p-4">
                        <p className="text-sm font-bold text-[#E6B325]">
                          DEMO STATUS: PENDING
                        </p>

                        <p className="mt-1 text-xs text-stone-400">
                          No information or files have been sent to a server
                          yet.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={closeUpload}
                        className="mt-8 rounded-xl bg-[#E6B325] px-8 py-3 font-bold text-black transition hover:bg-[#F5D477]"
                      >
                        CLOSE
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="mb-7 rounded-xl border border-[#E6B325]/20 bg-[#E6B325]/5 p-4">
                        <p className="text-sm font-semibold text-[#E6B325]">
                          Become a part of our team
                        </p>

                        <p className="mt-1 text-xs leading-6 text-stone-400">
                          Fill in your details and upload your profile photo.
                          An entrance video is optional.
                        </p>
                      </div>

                      <form onSubmit={handleSubmit} className="space-y-7">
                        {/* PERSONAL DETAILS */}
                        <div>
                          <h3 className="mb-4 text-sm font-bold tracking-widest text-[#E6B325]">
                            01 — PERSONAL INFORMATION
                          </h3>

                          <div className="grid gap-4 sm:grid-cols-2">
                            <div className="sm:col-span-2">
                              <label className="mb-2 block text-xs font-semibold text-stone-300">
                                Full Name *
                              </label>

                              <input
                                required
                                value={form.name}
                                onChange={(e) =>
                                  updateForm("name", e.target.value)
                                }
                                placeholder="Enter your full name"
                                className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-sm text-white outline-none transition placeholder:text-stone-600 focus:border-[#E6B325]"
                              />
                            </div>

                            <div>
                              <label className="mb-2 block text-xs font-semibold text-stone-300">
                                Gender *
                              </label>

                              <select
                                required
                                value={form.gender}
                                onChange={(e) =>
                                  updateForm("gender", e.target.value)
                                }
                                className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-sm text-white outline-none focus:border-[#E6B325]"
                              >
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                                <option value="Other">Other</option>
                              </select>
                            </div>

                            <div>
                              <label className="mb-2 block text-xs font-semibold text-stone-300">
                                Age *
                              </label>

                              <input
                                required
                                type="number"
                                min="18"
                                max="70"
                                value={form.age}
                                onChange={(e) =>
                                  updateForm("age", e.target.value)
                                }
                                placeholder="Your age"
                                className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-sm text-white outline-none focus:border-[#E6B325]"
                              />
                            </div>

                            <div>
                              <label className="mb-2 block text-xs font-semibold text-stone-300">
                                Mobile Number *
                              </label>

                              <input
                                required
                                type="tel"
                                value={form.mobile}
                                onChange={(e) =>
                                  updateForm("mobile", e.target.value)
                                }
                                placeholder="Enter mobile number"
                                className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-sm text-white outline-none focus:border-[#E6B325]"
                              />
                            </div>

                            <div>
                              <label className="mb-2 block text-xs font-semibold text-stone-300">
                                Email Address
                              </label>

                              <input
                                type="email"
                                value={form.email}
                                onChange={(e) =>
                                  updateForm("email", e.target.value)
                                }
                                placeholder="your@email.com"
                                className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-sm text-white outline-none focus:border-[#E6B325]"
                              />
                            </div>

                            <div className="sm:col-span-2">
                              <label className="mb-2 block text-xs font-semibold text-stone-300">
                                Location *
                              </label>

                              <input
                                required
                                value={form.location}
                                onChange={(e) =>
                                  updateForm("location", e.target.value)
                                }
                                placeholder="City / District"
                                className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-sm text-white outline-none focus:border-[#E6B325]"
                              />
                            </div>
                          </div>
                        </div>

                        {/* PROFESSIONAL DETAILS */}
                        <div>
                          <h3 className="mb-4 text-sm font-bold tracking-widest text-[#E6B325]">
                            02 — PROFESSIONAL DETAILS
                          </h3>

                          <div className="grid gap-4 sm:grid-cols-2">
                            <div className="sm:col-span-2">
                              <label className="mb-2 block text-xs font-semibold text-stone-300">
                                Applying For *
                              </label>

                              <select
                                required
                                value={form.category}
                                onChange={(e) =>
                                  updateForm("category", e.target.value)
                                }
                                className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-sm text-white outline-none focus:border-[#E6B325]"
                              >
                                <option value="">Select category</option>
                                <option value="Male Bouncer">Male Bouncer</option>
                                <option value="Female Bouncer">
                                  Female Bouncer
                                </option>
                                <option value="VIP Protection">
                                  VIP Protection
                                </option>
                                <option value="Event Security">
                                  Event Security
                                </option>
                                <option value="Security Supervisor">
                                  Security Supervisor
                                </option>
                              </select>
                            </div>

                            <div>
                              <label className="mb-2 block text-xs font-semibold text-stone-300">
                                Experience
                              </label>

                              <select
                                value={form.experience}
                                onChange={(e) =>
                                  updateForm("experience", e.target.value)
                                }
                                className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-sm text-white outline-none focus:border-[#E6B325]"
                              >
                                <option value="">Select experience</option>
                                <option value="Fresher">Fresher</option>
                                <option value="1-2 years">1–2 years</option>
                                <option value="3-5 years">3–5 years</option>
                                <option value="5-10 years">5–10 years</option>
                                <option value="10+ years">10+ years</option>
                              </select>
                            </div>

                            <div>
                              <label className="mb-2 block text-xs font-semibold text-stone-300">
                                Height (cm)
                              </label>

                              <input
                                type="number"
                                min="100"
                                max="250"
                                value={form.height}
                                onChange={(e) =>
                                  updateForm("height", e.target.value)
                                }
                                placeholder="Example: 180"
                                className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-sm text-white outline-none focus:border-[#E6B325]"
                              />
                            </div>

                            <div>
                              <label className="mb-2 block text-xs font-semibold text-stone-300">
                                Weight (kg)
                              </label>

                              <input
                                type="number"
                                min="30"
                                max="250"
                                value={form.weight}
                                onChange={(e) =>
                                  updateForm("weight", e.target.value)
                                }
                                placeholder="Example: 85"
                                className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-sm text-white outline-none focus:border-[#E6B325]"
                              />
                            </div>

                            <div className="sm:col-span-2">
                              <label className="mb-2 block text-xs font-semibold text-stone-300">
                                About Yourself
                              </label>

                              <textarea
                                rows={4}
                                value={form.introduction}
                                onChange={(e) =>
                                  updateForm("introduction", e.target.value)
                                }
                                placeholder="Tell us about your experience, skills and professional background..."
                                className="w-full resize-y rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-sm text-white outline-none placeholder:text-stone-600 focus:border-[#E6B325]"
                              />
                            </div>
                          </div>
                        </div>

                        {/* UPLOAD FILES */}
                        <div>
                          <h3 className="mb-4 text-sm font-bold tracking-widest text-[#E6B325]">
                            03 — UPLOAD YOUR MEDIA
                          </h3>

                          <div className="grid gap-5 sm:grid-cols-2">
                            <div>
                              <label className="mb-2 block text-xs font-semibold text-stone-300">
                                Profile Photo *
                              </label>

                              <label className="flex min-h-[190px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-[#D6A62C]/40 bg-[#1b1b1b] p-4 text-center transition hover:border-[#E6B325]">
                                {photoPreview ? (
                                  <img
                                    src={photoPreview}
                                    alt="Profile preview"
                                    className="h-40 w-full rounded-lg object-cover"
                                  />
                                ) : (
                                  <>
                                    <span className="text-4xl">📸</span>
                                    <span className="mt-3 text-sm font-bold text-white">
                                      Upload Profile Photo
                                    </span>
                                    <span className="mt-1 text-xs text-stone-500">
                                      JPG, PNG or WEBP · Max 10 MB
                                    </span>
                                  </>
                                )}

                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) =>
                                    handlePhoto(e.target.files?.[0])
                                  }
                                />
                              </label>

                              {photo && (
                                <p className="mt-2 break-all text-xs text-green-400">
                                  ✓ {photo.name}
                                </p>
                              )}
                            </div>

                            <div>
                              <label className="mb-2 block text-xs font-semibold text-stone-300">
                                Entrance Video (Optional)
                              </label>

                              <label className="flex min-h-[190px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-[#D6A62C]/40 bg-[#1b1b1b] p-4 text-center transition hover:border-[#E6B325]">
                                {videoPreview ? (
                                  <video
                                    src={videoPreview}
                                    controls
                                    className="h-40 w-full rounded-lg bg-black object-contain"
                                  />
                                ) : (
                                  <>
                                    <span className="text-4xl">🎬</span>
                                    <span className="mt-3 text-sm font-bold text-white">
                                      Upload Entrance Video
                                    </span>
                                    <span className="mt-1 text-xs text-stone-500">
                                      MP4, WEBM or MOV · Max 100 MB
                                    </span>
                                  </>
                                )}

                                <input
                                  type="file"
                                  accept="video/*"
                                  className="hidden"
                                  onChange={(e) =>
                                    handleVideo(e.target.files?.[0])
                                  }
                                />
                              </label>

                              {video && (
                                <p className="mt-2 break-all text-xs text-green-400">
                                  ✓ {video.name}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>

                        {error && (
                          <div
                            role="alert"
                            className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300"
                          >
                            {error}
                          </div>
                        )}

                        <div className="border-t border-white/10 pt-6">
                          <p className="mb-5 text-xs leading-6 text-stone-500">
                            By submitting, you confirm that the information and
                            media you provide belong to you or that you have
                            permission to share them. This frontend demo does
                            not upload files to a server.
                          </p>

                          <button
                            type="submit"
                            className="w-full rounded-xl bg-gradient-to-r from-[#D6A62C] to-[#F5D477] px-6 py-4 text-sm font-extrabold tracking-widest text-black shadow-lg transition hover:-translate-y-1 hover:shadow-[0_10px_35px_rgba(230,179,37,0.25)]"
                          >
                            SUBMIT APPLICATION →
                          </button>

                          <button
                            type="button"
                            onClick={closeUpload}
                            className="mt-3 w-full rounded-xl border border-white/10 px-6 py-3 text-sm font-semibold text-stone-400 transition hover:border-white/30 hover:text-white"
                          >
                            CANCEL
                          </button>
                        </div>
                      </form>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
}