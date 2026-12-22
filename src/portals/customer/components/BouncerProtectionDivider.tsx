
"use client";

import { useEffect, useRef } from "react";

export default function BouncerProtectionDivider() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    const section = sectionRef.current;

    if (!video || !section) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            if (video.readyState === 0) {
              video.load();
            }

            video.play().catch((error) => {
              console.warn("Bouncer divider video playback failed:", error);
            });
          } else {
            video.pause();
          }
        });
      },
      {
        threshold: 0.1,
        rootMargin: "100px 0px",
      }
    );

    observer.observe(section);

    return () => {
      observer.disconnect();
      video.pause();
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className="bouncer-divider relative w-full overflow-hidden"
    >
      <div className="bouncer-divider-video relative w-full">
        <video
          ref={videoRef}
          src="/videos/bouncer-chain.mp4"
          muted
          loop
          playsInline
          preload="none"
          autoPlay
          aria-label="Salem Bouncers forming a protective human chain"
          className="bouncer-chain-video"
        />

        <div className="bouncer-gold-light" />
        <div className="bouncer-top-line" />
        <div className="bouncer-bottom-line" />
      </div>

      <style jsx>{`
        .bouncer-divider {
          position: relative;
          width: 100vw;
          margin-left: calc(50% - 50vw);
          overflow: hidden;
          background: #080808;
          isolation: isolate;
        }

        .bouncer-divider-video {
          position: relative;
          width: 100%;
          height: clamp(280px, 35vw, 450px);
          overflow: hidden;
          background: #080808;
        }

        .bouncer-chain-video {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          display: block;
          object-fit: cover;
          object-position: center 35%;
          opacity: 1;
        }

        .bouncer-gold-light {
          position: absolute;
          inset: 0;
          pointer-events: none;
          background: linear-gradient(
            110deg,
            transparent 25%,
            rgba(230, 179, 37, 0.08) 45%,
            rgba(255, 230, 160, 0.2) 50%,
            rgba(230, 179, 37, 0.08) 55%,
            transparent 75%
          );
          background-size: 220% 100%;
          animation: goldSweep 7s ease-in-out infinite;
        }

        .bouncer-top-line,
        .bouncer-bottom-line {
          position: absolute;
          left: 0;
          width: 100%;
          height: 1px;
          background: linear-gradient(
            90deg,
            transparent,
            rgba(230, 179, 37, 0.8),
            transparent
          );
          pointer-events: none;
        }

        .bouncer-top-line {
          top: 0;
        }

        .bouncer-bottom-line {
          bottom: 0;
        }

        @keyframes goldSweep {
          0%, 100% {
            background-position: 100% 0;
            opacity: 0.3;
          }

          50% {
            background-position: 0% 0;
            opacity: 1;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .bouncer-gold-light {
            animation: none;
          }
        }
      `}</style>
    </section>
  );
}
