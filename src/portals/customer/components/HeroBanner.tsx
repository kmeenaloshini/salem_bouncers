
"use client";

import React from "react";
import ParticleText from "@/portals/customer/components/ParticleText";

export default function HeroBanner() {
  const particleHeadingStyle: React.CSSProperties = {
    width: "100%",
    height: "100%",
    minHeight: 0,
    textAlign: "left",
  };

  const headingProps = {
    highlightMode: "gradient" as const,
    shape: "circle" as const,
    intro: "gather" as const,
    trigger: "mount" as const,
    fontSize: "clamp(28px, 6vw, 82px)",
    fontWeight: 900,
    fontFamily: "inherit",
    glow: false,
    clickBurst: false,
    pointerRepel: 0,
    idleDrift: 0,
    density: 3,
    particleSize: 2.2,
    className: "sb-particle-text",
    style: particleHeadingStyle,
  };

  return (
    <section className="sb-hero">
      {/* BACKGROUND VIDEO */}
      <video
        className="sb-background"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
      >
        <source
          src="/videos/bouncer-scroll.mp4"
          type="video/mp4"
        />
        Your browser does not support HTML5 video.
      </video>

      {/* CINEMATIC OVERLAYS */}
      <div className="sb-overlay" />
      <div className="sb-gold-glow" />
      <div className="sb-light-streak" />

      {/* BACKGROUND GOLD PARTICLES */}
      <div className="sb-particles">
        {Array.from({ length: 25 }).map((_, i) => (
          <span
            key={i}
            style={{
              left: `${(i * 37) % 100}%`,
              top: `${(i * 19) % 100}%`,
              animationDelay: `${(i % 8) * 0.7}s`,
              animationDuration: `${5 + (i % 5)}s`,
            }}
          />
        ))}
      </div>

      {/* HERO CONTENT */}
      <div className="sb-hero-content">
        <div className="sb-eyebrow">
          <span className="sb-line" />
          <span>PREMIUM SECURITY SERVICES</span>
        </div>

        <h1 className="sb-heading">
          <span className="sb-particle-line">
            <ParticleText
              {...headingProps}
              text="YOUR EVENT."
              color="#FAF9F6"
              highlightColor="#E6B325"
              scatter={140}
              gatherDuration={1900}
              stagger={250}
            />
          </span>

          <span className="sb-particle-line">
            <ParticleText
              {...headingProps}
              text="OUR PRESENCE."
              color="#E6B325"
              highlightColor="#FFF1B0"
              scatter={150}
              gatherDuration={2100}
              stagger={400}
            />
          </span>

          <span className="sb-particle-line">
            <ParticleText
              {...headingProps}
              text="TOTAL SECURITY."
              color="#FAF9F6"
              highlightColor="#E6B325"
              scatter={140}
              gatherDuration={1900}
              stagger={550}
            />
          </span>
        </h1>

        <div className="sb-heading-underline" />

        <p className="sb-description">
          Professional Protection. Premium Presence.
          <br />
          Unforgettable Events.
        </p>

        <p className="sb-sub-description">
          Experience uncompromising security with trained professionals
          dedicated to protecting what matters most.
        </p>

        <div className="sb-buttons">
          <a href="#contact" className="sb-primary-btn">
            BOOK SECURITY <span>↗</span>
          </a>

          <a href="#services" className="sb-secondary-btn">
            EXPLORE SERVICES <span>→</span>
          </a>
        </div>

        <div className="sb-trust">
          <span>✦</span>
          STRENGTH
          <i />
          DISCIPLINE
          <i />
          SECURITY
        </div>
      </div>

      <div className="sb-side-label">
        SALEM BOUNCERS
        <span>EST. PROFESSIONAL SECURITY</span>
      </div>

      <a href="#services" className="sb-scroll">
        <span>SCROLL TO EXPLORE</span>
        <div className="sb-scroll-line" />
      </a>

      <style jsx>{`
        .sb-hero,
        .sb-hero * {
          box-sizing: border-box;
        }

        .sb-hero {
          min-height: 760px;
          height: 100svh;
          max-height: 1050px;
          width: 100%;
          max-width: 100%;
          position: relative;
          overflow: hidden;
          overflow: clip;
          display: flex;
          align-items: center;
          background: #111111;
          color: #faf9f6;
          isolation: isolate;
        }

        .sb-background {
          position: absolute;
          inset: 0;
          z-index: 0;
          display: block;
          width: 100%;
          height: 100%;
          max-width: 100%;
          object-fit: cover;
          object-position: center 38%;
          transform: scale(1.02);
          animation:
            backgroundReveal 2s ease-out forwards,
            backgroundDrift 18s ease-in-out infinite alternate;
          pointer-events: none;
        }

        .sb-overlay {
          position: absolute;
          inset: 0;
          z-index: 1;
          background:
            linear-gradient(
              90deg,
              rgba(10, 10, 10, 0.98) 0%,
              rgba(10, 10, 10, 0.91) 37%,
              rgba(10, 10, 10, 0.57) 68%,
              rgba(10, 10, 10, 0.36) 100%
            ),
            linear-gradient(
              0deg,
              #111111 0%,
              transparent 35%,
              rgba(0, 0, 0, 0.3) 100%
            );
          pointer-events: none;
        }

        .sb-gold-glow {
          position: absolute;
          z-index: 1;
          width: min(550px, 80vw);
          height: min(550px, 80vw);
          right: 5%;
          top: 5%;
          background: radial-gradient(
            circle,
            rgba(230, 179, 37, 0.17),
            transparent 70%
          );
          pointer-events: none;
          animation: glowPulse 5s ease-in-out infinite alternate;
        }

        .sb-light-streak {
          position: absolute;
          top: 0;
          left: -40%;
          width: 25%;
          max-width: 300px;
          height: 100%;
          pointer-events: none;
          z-index: 2;
          background: linear-gradient(
            90deg,
            transparent,
            rgba(230, 179, 37, 0.035),
            transparent
          );
          transform: skewX(-18deg);
          animation: lightSweep 9s ease-in-out infinite;
        }

        .sb-particles {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          overflow: hidden;
          pointer-events: none;
          z-index: 2;
        }

        .sb-particles span {
          position: absolute;
          width: 3px;
          height: 3px;
          border-radius: 50%;
          background: #e6b325;
          box-shadow: 0 0 12px #e6b325;
          opacity: 0;
          animation: particleFloat 7s infinite ease-in-out;
        }

        .sb-hero-content {
          width: 100%;
          max-width: 1450px;
          margin: 0 auto;
          padding: 90px 5% 75px;
          position: relative;
          z-index: 3;
          min-width: 0;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          text-align: left;
        }

        .sb-eyebrow {
          display: flex;
          align-items: center;
          gap: 15px;
          color: #e6b325;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 5px;
          margin-bottom: 22px;
          animation: slideUp 1s 0.2s both;
        }

        .sb-line {
          flex: 0 0 36px;
          height: 1px;
          background: #e6b325;
        }

        .sb-heading {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          justify-content: flex-start;
          width: min(720px, 58%);
          max-width: 720px;
          font-size: clamp(38px, 6vw, 82px);
          font-weight: 900;
          line-height: 1.08;
          letter-spacing: -3px;
          margin: 0;
          padding: 0;
          text-align: left;
        }

        .sb-particle-line {
          display: block;
          width: 100%;
          max-width: 100%;
          height: clamp(65px, 7.5vw, 105px);
          min-height: 0;
          position: relative;
          overflow: visible;
          margin: 0;
          padding: 0;
          text-align: left;
        }

        :global(.sb-hero .particle-text.sb-particle-text) {
          position: relative;
          display: block;
          width: 100%;
          height: 100%;
          min-height: 0;
          overflow: visible;
          isolation: isolate;
          margin: 0;
          padding: 0;
          text-align: left;
        }

        :global(.sb-hero .particle-text__canvas) {
          position: absolute;
          inset: 0;
          display: block;
          width: 100%;
          height: 100%;
        }

        :global(.sb-hero .particle-text__sr) {
          position: absolute;
          width: 1px;
          height: 1px;
          padding: 0;
          margin: -1px;
          overflow: hidden;
          clip: rect(0, 0, 0, 0);
          white-space: nowrap;
          border: 0;
        }

        .sb-heading-underline {
          width: 105px;
          height: 3px;
          background: linear-gradient(
            90deg,
            #b8860b,
            #fff1b0,
            #e6b325
          );
          margin: 22px 0 20px;
          box-shadow: 0 0 15px rgba(230, 179, 37, 0.5);
          animation: expandLine 1.2s 1.8s both;
        }

        .sb-description {
          color: #faf9f6;
          font-size: clamp(17px, 2vw, 23px);
          font-weight: 600;
          line-height: 1.6;
          margin: 0;
          text-align: left;
          animation: slideUp 1s 1.9s both;
        }

        .sb-sub-description {
          color: #d6d6d6;
          font-size: 14px;
          line-height: 1.9;
          max-width: 470px;
          margin: 13px 0 28px;
          text-align: left;
          animation: slideUp 1s 2.1s both;
        }

        .sb-buttons {
          display: flex;
          justify-content: flex-start;
          align-items: center;
          gap: 16px;
          flex-wrap: wrap;
          animation: slideUp 1s 2.3s both;
        }

        .sb-primary-btn,
        .sb-secondary-btn {
          min-height: 54px;
          padding: 0 28px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 20px;
          text-decoration: none;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 1.5px;
          transition: all 0.35s ease;
        }

        .sb-primary-btn {
          color: #111111;
          background: #e6b325;
          border: 1px solid #e6b325;
          position: relative;
          overflow: hidden;
        }

        .sb-primary-btn::before {
          content: "";
          position: absolute;
          top: 0;
          left: -100%;
          width: 70%;
          height: 100%;
          background: linear-gradient(
            90deg,
            transparent,
            rgba(255, 255, 255, 0.5),
            transparent
          );
          transform: skewX(-20deg);
          transition: left 0.6s ease;
        }

        .sb-primary-btn:hover::before {
          left: 140%;
        }

        .sb-primary-btn:hover {
          background: #faf9f6;
          border-color: #faf9f6;
          transform: translateY(-5px);
          box-shadow: 0 10px 35px rgba(230, 179, 37, 0.3);
        }

        .sb-primary-btn span,
        .sb-secondary-btn span {
          font-size: 17px;
          transition: transform 0.3s ease;
        }

        .sb-primary-btn:hover span {
          transform: translate(4px, -4px);
        }

        .sb-secondary-btn {
          color: #faf9f6;
          border: 1px solid rgba(230, 179, 37, 0.7);
          background: rgba(17, 17, 17, 0.35);
        }

        .sb-secondary-btn:hover {
          color: #e6b325;
          background: rgba(230, 179, 37, 0.1);
          transform: translateY(-5px);
        }

        .sb-secondary-btn:hover span {
          transform: translateX(5px);
        }

        .sb-trust {
          display: flex;
          align-items: center;
          justify-content: flex-start;
          gap: 15px;
          margin-top: 35px;
          color: #d6d6d6;
          font-size: 10px;
          letter-spacing: 2px;
          font-weight: 700;
          animation: slideUp 1s 2.5s both;
        }

        .sb-trust span {
          color: #e6b325;
          font-size: 19px;
        }

        .sb-trust i {
          height: 13px;
          width: 1px;
          background: #b8860b;
        }

        .sb-side-label {
          position: absolute;
          right: 30px;
          bottom: 110px;
          writing-mode: vertical-rl;
          color: #e6b325;
          font-size: 10px;
          letter-spacing: 4px;
          display: flex;
          gap: 15px;
          align-items: center;
          z-index: 3;
        }

        .sb-side-label span {
          color: #d6d6d6;
          font-size: 8px;
        }

        .sb-scroll {
          position: absolute;
          bottom: 28px;
          left: 50%;
          transform: translateX(-50%);
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
          text-decoration: none;
          color: #d6d6d6;
          font-size: 9px;
          letter-spacing: 3px;
          z-index: 3;
        }

        .sb-scroll-line {
          height: 36px;
          width: 1px;
          background: #e6b325;
          transform-origin: top;
          animation: scrollLine 1.6s infinite;
        }

        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(25px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes expandLine {
          from {
            width: 0;
            opacity: 0;
          }
          to {
            width: 105px;
            opacity: 1;
          }
        }

        @keyframes particleFloat {
          0% {
            opacity: 0;
            transform: translateY(20px) scale(0.5);
          }
          30% {
            opacity: 0.8;
          }
          100% {
            opacity: 0;
            transform: translateY(-110px) scale(1.5);
          }
        }

        @keyframes glowPulse {
          from {
            opacity: 0.4;
            transform: scale(0.8);
          }
          to {
            opacity: 1;
            transform: scale(1.2);
          }
        }

        @keyframes backgroundReveal {
          from {
            opacity: 0.3;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes backgroundDrift {
          from {
            transform: scale(1.02);
          }
          to {
            transform: scale(1.08);
          }
        }

        @keyframes lightSweep {
          0% {
            left: -40%;
            opacity: 0;
          }
          15% {
            opacity: 1;
          }
          45% {
            left: 120%;
            opacity: 0;
          }
          100% {
            left: 120%;
            opacity: 0;
          }
        }

        @keyframes scrollLine {
          0%,
          100% {
            transform: scaleY(0.4);
            opacity: 0.4;
          }
          50% {
            transform: scaleY(1);
            opacity: 1;
          }
        }

        @media (max-width: 768px) {
          .sb-hero {
            min-height: 720px;
            height: auto;
            max-height: none;
          }

          .sb-background {
            object-position: 63% center;
          }

          .sb-overlay {
            background:
              linear-gradient(
                90deg,
                rgba(10, 10, 10, 0.95),
                rgba(10, 10, 10, 0.73)
              ),
              linear-gradient(
                0deg,
                #111111 0%,
                transparent 50%
              );
          }

          .sb-hero-content {
            padding: 135px 6% 115px;
            align-items: flex-start;
            text-align: left;
          }

          .sb-heading {
            width: 85%;
            max-width: 600px;
            font-size: clamp(34px, 7.5vw, 58px);
            letter-spacing: -2px;
          }

          .sb-particle-line {
            height: clamp(58px, 9vw, 75px);
          }

          .sb-eyebrow {
            font-size: 9px;
            letter-spacing: 3px;
            gap: 9px;
          }

          .sb-line {
            flex-basis: 22px;
          }

          .sb-side-label {
            display: none;
          }

          .sb-trust {
            margin-top: 38px;
            gap: 9px;
            font-size: 8px;
            letter-spacing: 1px;
          }

          .sb-sub-description {
            max-width: 380px;
          }
        }

        @media (max-width: 480px) {
          .sb-hero {
            min-height: 690px;
          }

          .sb-hero-content {
            padding: 125px 6% 110px;
          }

          .sb-heading {
            width: 100%;
            max-width: 100%;
            font-size: clamp(28px, 8.1vw, 38px);
            letter-spacing: -1.4px;
            line-height: 1.15;
          }

          .sb-particle-line {
            height: 48px;
          }

          .sb-description {
            font-size: 16px;
          }

          .sb-sub-description {
            font-size: 12px;
          }

          .sb-buttons {
            flex-direction: column;
            align-items: stretch;
            width: 100%;
          }

          .sb-primary-btn,
          .sb-secondary-btn {
            width: 100%;
          }

          .sb-trust {
            flex-wrap: wrap;
          }

          .sb-scroll {
            bottom: 15px;
          }

          .sb-eyebrow {
            letter-spacing: 2px;
            font-size: 8px;
          }
        }

        @media (max-width: 360px) {
          .sb-heading {
            font-size: 27px;
            letter-spacing: -1.2px;
          }

          .sb-particle-line {
            height: 43px;
          }

          .sb-hero-content {
            padding-left: 5%;
            padding-right: 5%;
          }

          .sb-trust {
            gap: 7px;
            font-size: 7px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .sb-hero *,
          .sb-hero *::before,
          .sb-hero *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            scroll-behavior: auto !important;
          }
        }
      `}</style>
    </section>
  );
}