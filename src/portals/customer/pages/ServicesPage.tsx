"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SERVICES, PACKAGES, STAFF } from "@/data/mock";

const cardImages = [
  "/images/vip-security.jpg",
  "/images/wedding-security.jpg",
  "/images/stage-decoration.jpg",
  "/images/event-security.jpg",
  "/images/welcome-staff.jpg",
  "/images/personal-security.jpg",
];

const cardStyle = `
.sbx-services-page {
  --lux-gold: #bd9859;
  --lux-ink: #263440;
  --scroll-progress: 0%;
  position: relative;
  overflow: clip;
}

.sbx-services-page .sbx-explore-service-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: auto;
  padding: 10px 16px;
  border: 1px solid #bd9859;
  border-radius: 30px;
  background: linear-gradient(135deg,#bd9859,#ead9b8);
  color: #263440;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: .6px;
  transition: all .3s ease;
}

.sbx-services-page .sbx-luxe-card:hover .sbx-explore-service-btn {
  transform: translateY(-3px);
  background: #263440;
  color: #fff;
  box-shadow: 0 8px 20px rgba(189,152,89,.3);
}

.sbx-scroll-progress {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 99999;
  width: var(--scroll-progress);
  height: 3px;
  background: linear-gradient(90deg,#bd9859,#f5e4bd,#bd9859);
  box-shadow: 0 0 12px rgba(189,152,89,.55);
  pointer-events: none;
}

/* HERO */
.sbx-services-page .sbx-services-hero.sbx-new-showcase {
  min-height: 440px !important;
  height: auto !important;
  padding: 30px 5% !important;
  gap: 25px !important;
}

.sbx-services-page .sbx-showcase-content h1 {
  font-size: clamp(38px,4.5vw,62px) !important;
  line-height: 1.06 !important;
}

.sbx-services-page .sbx-showcase-visual {
  min-height: 320px !important;
  height: 320px !important;
}

.sbx-services-page .sbx-showcase-image-wrap {
  width: 270px !important;
  height: 300px !important;
  max-width: 100% !important;
  max-height: 300px !important;
  animation: sbx-hero-float 6s ease-in-out infinite;
}

.sbx-services-page .sbx-showcase-image {
  display: block !important;
  width: 100% !important;
  height: 100% !important;
  object-fit: contain !important;
  object-position: center !important;
}

.sbx-services-page .sbx-showcase-service-name {
  font-size: clamp(24px,2.8vw,36px) !important;
}

@keyframes sbx-hero-float {
  0%,100% { transform: translateY(0); }
  50% { transform: translateY(-10px); }
}

.sbx-services-page .sbx-showcase-glow {
  animation: sbx-glow-pulse 7s ease-in-out infinite alternate;
}

@keyframes sbx-glow-pulse {
  from { transform: scale(.92); opacity: .55; }
  to { transform: scale(1.12); opacity: 1; }
}

.sbx-services-page .sbx-showcase-orbit-one {
  animation: sbx-orbit-turn 24s linear infinite;
}

.sbx-services-page .sbx-showcase-orbit-two {
  animation: sbx-orbit-turn 32s linear infinite reverse;
}

@keyframes sbx-orbit-turn {
  to { transform: rotate(360deg); }
}

/* HERO LEFT: PREMIUM SERVICE HIGHLIGHTS */
.sbx-services-page .sbx-hero-trust-stack {
  position: absolute !important;
  left: 2% !important;
  bottom: 8px !important;
  z-index: 8 !important;
  display: grid !important;
  gap: 8px !important;
  width: 205px !important;
  max-width: 46% !important;
  pointer-events: none !important;
}

.sbx-services-page .sbx-hero-trust-item {
  display: flex !important;
  align-items: center !important;
  gap: 9px !important;
  padding: 9px 11px !important;
  border: 1px solid rgba(189,152,89,.28) !important;
  border-radius: 13px !important;
  background: rgba(255,255,255,.78) !important;
  -webkit-backdrop-filter: blur(13px) !important;
  backdrop-filter: blur(13px) !important;
  box-shadow: 0 8px 22px rgba(38,52,64,.09) !important;
  animation: sbx-trust-float 5s ease-in-out infinite;
}

.sbx-services-page .sbx-hero-trust-item:nth-child(2) {
  animation-delay: .7s;
}

.sbx-services-page .sbx-hero-trust-item:nth-child(3) {
  animation-delay: 1.4s;
}

.sbx-services-page .sbx-hero-trust-icon {
  display: grid !important;
  flex: 0 0 29px !important;
  width: 29px !important;
  height: 29px !important;
  place-items: center !important;
  border-radius: 9px !important;
  background: linear-gradient(145deg,#fff7e8,#ead9b8) !important;
  color: #9a753e !important;
  font-size: 17px !important;
}

.sbx-services-page .sbx-hero-trust-item strong {
  display: block !important;
  color: #263440 !important;
  font-size: 9px !important;
  line-height: 1.25 !important;
  letter-spacing: .45px !important;
}

.sbx-services-page .sbx-hero-trust-item small {
  display: block !important;
  margin-top: 3px !important;
  color: #71808b !important;
  font-size: 9px !important;
  line-height: 1.25 !important;
}

@keyframes sbx-trust-float {
  0%,100% { transform: translateY(0); }
  50% { transform: translateY(-5px); }
}

/* REVEAL */
.sbx-services-page .sbx-reveal {
  opacity: 0;
  filter: blur(7px);
  clip-path: inset(0 0 8% 0);
  transition: opacity .8s ease,filter .8s ease,clip-path .9s ease;
}

.sbx-services-page .sbx-reveal.is-visible {
  opacity: 1;
  filter: blur(0);
  clip-path: inset(0 0 0 0);
}

/* CAROUSEL */
.sbx-services-page .sbx-3d-carousel {
  position: relative !important;
  display: block !important;
  width: min(1260px,98%) !important;
  max-width: 1260px !important;
  height: 510px !important;
  margin: 25px auto 45px !important;
  padding: 10px 0 20px !important;
  overflow: hidden !important;
  perspective: 1500px !important;
  touch-action: pan-y !important;
  isolation: isolate !important;
  border: 1px solid rgba(255,255,255,.9) !important;
  border-radius: 30px !important;
  background:
    radial-gradient(ellipse at 14% 18%,rgba(119,202,231,.34),transparent 35%),
    radial-gradient(ellipse at 88% 78%,rgba(212,177,111,.3),transparent 38%),
    linear-gradient(135deg,#fff,#eaf4f8 58%,#f7f0e3) !important;
  box-shadow:
    inset 0 1px 0 #fff,
    0 20px 55px rgba(74,112,132,.13),
    0 5px 22px rgba(189,152,89,.1) !important;
}

.sbx-services-page .sbx-3d-carousel::before,
.sbx-services-page .sbx-3d-carousel::after {
  content: "";
  position: absolute;
  z-index: 0;
  pointer-events: none;
  border-radius: 50%;
  filter: blur(2px);
}

.sbx-services-page .sbx-3d-carousel::before {
  width: 250px;
  height: 250px;
  top: -120px;
  left: -65px;
  background: radial-gradient(circle,rgba(112,203,237,.35),transparent 70%);
  animation: sbx-glass-orb-a 9s ease-in-out infinite alternate;
}

.sbx-services-page .sbx-3d-carousel::after {
  width: 280px;
  height: 280px;
  right: -100px;
  bottom: -160px;
  background: radial-gradient(circle,rgba(226,190,126,.35),transparent 70%);
  animation: sbx-glass-orb-b 11s ease-in-out infinite alternate;
}

@keyframes sbx-glass-orb-a {
  to { transform: translate(75px,55px) scale(1.15); }
}

@keyframes sbx-glass-orb-b {
  to { transform: translate(-80px,-45px) scale(1.18); }
}

/* SERVICE CARDS */
.sbx-services-page .sbx-3d-carousel .sbx-luxe-card {
  position: absolute !important;
  top: 25px !important;
  left: 50% !important;
  width: min(420px,36%) !important;
  height: 460px !important;
  min-height: 460px !important;
  margin: 0 !important;
  padding: 12px !important;
  display: flex !important;
  flex-direction: column !important;
  overflow: hidden !important;
  isolation: isolate !important;
  border: 1px solid rgba(255,255,255,.95) !important;
  border-radius: 19px !important;
  background: linear-gradient(145deg,rgba(255,255,255,.88),rgba(255,255,255,.56) 50%,rgba(232,244,249,.75)) !important;
  -webkit-backdrop-filter: blur(20px) saturate(1.4) !important;
  backdrop-filter: blur(20px) saturate(1.4) !important;
  box-shadow:
    inset 0 1px 0 #fff,
    0 15px 35px rgba(61,91,108,.15),
    0 0 0 1px rgba(189,152,89,.12) !important;
  transform:
    translateX(calc(-50% + var(--carousel-x,0px)))
    rotateY(var(--carousel-rotate,0deg))
    scale(var(--carousel-scale,.7)) !important;
  transform-origin: center center !important;
  transform-style: preserve-3d !important;
  animation: none !important;
  translate: none !important;
  opacity: var(--carousel-opacity,0) !important;
  transition:
    transform .8s cubic-bezier(.2,.75,.25,1),
    opacity .55s ease,
    box-shadow .45s ease,
    border-color .45s ease !important;
  will-change: transform,opacity;
  backface-visibility: hidden;
}

.sbx-services-page .sbx-3d-carousel .sbx-luxe-card:hover {
  border-color: #bd9859 !important;
  box-shadow:
    0 22px 48px rgba(55,104,129,.2),
    0 0 25px rgba(110,203,235,.2),
    0 0 0 1px rgba(189,152,89,.25) !important;
}

.sbx-services-page .sbx-3d-carousel .sbx-luxe-card::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 1;
  border-radius: inherit;
  background: linear-gradient(135deg,rgba(255,255,255,.45),transparent 45%,rgba(189,152,89,.08));
  pointer-events: none;
}

.sbx-services-page .sbx-3d-carousel .sbx-luxe-card::after {
  content: "";
  position: absolute;
  inset: -70% -120%;
  z-index: 2;
  pointer-events: none;
  background: linear-gradient(112deg,transparent 42%,rgba(255,255,255,.6) 49%,rgba(255,255,255,.08) 54%,transparent 61%);
  transform: translateX(-65%) rotate(8deg);
  animation: sbx-glass-sheen 7s ease-in-out infinite;
}

@keyframes sbx-glass-sheen {
  0%,48% { transform: translateX(-65%) rotate(8deg); opacity: 0; }
  58% { opacity: .9; }
  78%,100% { transform: translateX(65%) rotate(8deg); opacity: 0; }
}

.sbx-services-page .sbx-3d-carousel .sbx-luxe-card-main {
  position: relative !important;
  z-index: 3 !important;
  display: flex !important;
  flex: 1 !important;
  flex-direction: column !important;
  width: 100% !important;
  min-width: 0 !important;
  padding: 0 !important;
  gap: 12px !important;
  border: 0 !important;
  outline: 0 !important;
  background: transparent !important;
  color: #263440 !important;
  text-align: left !important;
  cursor: pointer !important;
}

.sbx-services-page .sbx-luxe-number {
  position: absolute !important;
  top: 13px !important;
  left: 13px !important;
  z-index: 5 !important;
  display: grid !important;
  place-items: center !important;
  width: 31px !important;
  height: 31px !important;
  border: 1px solid rgba(255,255,255,.9) !important;
  border-radius: 50% !important;
  background: rgba(255,255,255,.95) !important;
  color: #98733d !important;
  font-size: 11px !important;
  font-weight: 800 !important;
  box-shadow: 0 4px 14px rgba(0,0,0,.12) !important;
  animation: sbx-number-float 3s ease-in-out infinite;
}

@keyframes sbx-number-float {
  0%,100% { transform: translateY(0); }
  50% { transform: translateY(-4px); }
}

/* IMAGES */
.sbx-services-page .sbx-3d-carousel .sbx-luxe-image {
  position: relative !important;
  display: block !important;
  flex: 0 0 245px !important;
  width: 100% !important;
  height: 245px !important;
  min-height: 245px !important;
  max-height: 245px !important;
  padding: 0 !important;
  overflow: hidden !important;
  border: 1px solid rgba(255,255,255,.95) !important;
  border-radius: 13px !important;
  background: #edf3f5 !important;
  box-shadow: 0 7px 18px rgba(60,100,120,.1) !important;
}

.sbx-services-page .sbx-3d-carousel .sbx-luxe-image img {
  position: absolute !important;
  inset: 0 !important;
  display: block !important;
  width: 100% !important;
  height: 100% !important;
  min-width: 100% !important;
  min-height: 100% !important;
  max-width: none !important;
  max-height: none !important;
}

.sbx-services-page .sbx-3d-carousel .sbx-luxe-image .sbx-luxe-image-backdrop {
  z-index: 0 !important;
  object-fit: cover !important;
  object-position: center !important;
  transform: scale(1.12) !important;
  filter: blur(15px) brightness(.82) saturate(1.12) !important;
  opacity: .72 !important;
}

.sbx-services-page .sbx-3d-carousel .sbx-luxe-image .sbx-luxe-image-main {
  z-index: 1 !important;
  object-fit: contain !important;
  object-position: center center !important;
  background: transparent !important;
  transform: scale(1) !important;
  filter: saturate(1.08) contrast(1.05) !important;
  transition: transform .7s ease,filter .5s ease !important;
}

.sbx-services-page .sbx-3d-carousel .sbx-luxe-card:hover .sbx-luxe-image .sbx-luxe-image-main {
  transform: scale(1.035) !important;
  filter: saturate(1.16) contrast(1.08) !important;
}

/* HEADING */
.sbx-services-page .sbx-luxe-heading {
  display: flex !important;
  align-items: center !important;
  gap: 9px !important;
  min-height: 37px !important;
  padding: 0 3px !important;
}

.sbx-services-page .sbx-luxe-icon {
  display: grid !important;
  flex: 0 0 34px !important;
  width: 34px !important;
  height: 34px !important;
  place-items: center !important;
  border: 1px solid #e7d5b2 !important;
  border-radius: 10px !important;
  background: linear-gradient(145deg,#fff,#f5eddf) !important;
  color: #a47d42 !important;
  font-size: 17px !important;
  transition: transform .35s ease,box-shadow .35s ease !important;
}

.sbx-services-page .sbx-luxe-card:hover .sbx-luxe-icon {
  transform: translateY(-3px) rotate(-7deg) scale(1.07);
  box-shadow: 0 7px 16px rgba(189,152,89,.2);
}

.sbx-services-page .sbx-luxe-title {
  display: block !important;
  color: #263440 !important;
  font-size: 14px !important;
  line-height: 1.3 !important;
  font-weight: 800 !important;
  letter-spacing: -.2px !important;
  overflow-wrap: anywhere !important;
}

.sbx-services-page .sbx-luxe-description {
  display: block !important;
  padding: 0 4px 3px !important;
  color: #65717a !important;
  font-size: 12px !important;
  line-height: 1.5 !important;
  text-align: left !important;
}

/* ARROWS */
.sbx-services-page .sbx-carousel-arrow {
  position: absolute !important;
  top: 44% !important;
  z-index: 30 !important;
  display: grid !important;
  place-items: center !important;
  width: 40px !important;
  height: 40px !important;
  border: 1px solid rgba(255,255,255,.95) !important;
  border-radius: 50% !important;
  background: rgba(255,255,255,.72) !important;
  backdrop-filter: blur(14px) !important;
  color: #8d6935 !important;
  font-size: 24px !important;
  cursor: pointer !important;
}

.sbx-services-page .sbx-carousel-arrow:hover {
  transform: scale(1.1) !important;
  background: #bd9859 !important;
  color: #fff !important;
}

.sbx-services-page .sbx-carousel-arrow-prev { left: 12px !important; }
.sbx-services-page .sbx-carousel-arrow-next { right: 12px !important; }

/* DOTS */
.sbx-services-page .sbx-carousel-dots {
  position: absolute !important;
  right: 0 !important;
  bottom: 9px !important;
  left: 0 !important;
  z-index: 31 !important;
  display: flex !important;
  justify-content: center !important;
  align-items: center !important;
  gap: 9px !important;
}

.sbx-services-page .sbx-carousel-dot {
  width: 8px !important;
  height: 8px !important;
  padding: 0 !important;
  border: 0 !important;
  border-radius: 20px !important;
  background: #d8d0c2 !important;
  cursor: pointer !important;
  transition: width .3s ease,background .3s ease !important;
}

.sbx-services-page .sbx-carousel-dot.is-active {
  width: 25px !important;
  background: #bd9859 !important;
}

/* SELECTED SERVICE + PACKAGES */
.sbx-services-page .sbx-selected-service {
  scroll-margin-top: 35px;
}

.sbx-services-page .sbx-pricing-card {
  transform-style: preserve-3d;
  transition: transform .45s ease,box-shadow .45s ease,border-color .4s ease;
}

.sbx-services-page .sbx-pricing-card:hover {
  transform: translateY(-8px);
  box-shadow: 0 22px 45px rgba(35,45,55,.13);
  border-color: rgba(189,152,89,.65);
}

.sbx-services-page .sbx-package-row {
  transition: transform .3s ease,background .3s ease;
}

.sbx-services-page .sbx-package-row:hover {
  transform: translateX(6px);
}

.sbx-services-page .sbx-staff-item {
  padding: 12px 14px;
  margin: 9px 0;
  border: 1px solid rgba(189,152,89,.2);
  border-radius: 12px;
  background: rgba(255,255,255,.65);
}

.sbx-services-page .sbx-staff-item strong {
  display: block;
  color: #263440;
  font-size: 14px;
}

.sbx-services-page .sbx-staff-item small {
  display: block;
  margin-top: 4px;
  color: #71808b;
  font-size: 12px;
}

.sbx-services-page .sbx-staff-price {
  display: inline-block;
  margin-top: 5px;
  color: #98733d;
  font-weight: 800;
}

.sbx-services-page .sbx-no-staff {
  padding: 14px;
  border-radius: 12px;
  background: rgba(255,255,255,.65);
  color: #65717a;
  font-size: 13px;
}

/* CTA */
.sbx-services-page .sbx-services-cta {
  position: relative;
  isolation: isolate;
  overflow: hidden;
}

.sbx-services-page .sbx-services-cta::before {
  content: "";
  position: absolute;
  z-index: -1;
  width: 340px;
  height: 340px;
  right: -100px;
  top: -160px;
  border-radius: 50%;
  background: radial-gradient(circle,rgba(189,152,89,.2),transparent 70%);
  animation: sbx-cta-orb 8s ease-in-out infinite alternate;
  pointer-events: none;
}

@keyframes sbx-cta-orb {
  to { transform: translate(-70px,90px) scale(1.15); }
}

/* TABLET */
@media (max-width: 900px) {
  .sbx-services-page .sbx-3d-carousel {
    height: 480px !important;
    width: 96% !important;
  }

  .sbx-services-page .sbx-3d-carousel .sbx-luxe-card {
    width: min(360px,45%) !important;
    height: 415px !important;
    min-height: 415px !important;
  }

  .sbx-services-page .sbx-3d-carousel .sbx-luxe-image {
    flex-basis: 215px !important;
    height: 215px !important;
    min-height: 215px !important;
    max-height: 215px !important;
  }

  .sbx-services-page .sbx-services-hero.sbx-new-showcase {
    min-height: 400px !important;
    padding: 25px 4% !important;
  }

  .sbx-services-page .sbx-showcase-visual {
    min-height: 280px !important;
    height: 280px !important;
  }

  .sbx-services-page .sbx-showcase-image-wrap {
    width: 230px !important;
    height: 260px !important;
  }
}

/* MOBILE */
@media (max-width: 560px) {
  .sbx-services-page .sbx-3d-carousel {
    width: 100% !important;
    height: 430px !important;
    margin: 18px auto 35px !important;
    border-radius: 22px !important;
  }

  .sbx-services-page .sbx-3d-carousel .sbx-luxe-card {
    top: 17px !important;
    width: 76% !important;
    height: 370px !important;
    min-height: 370px !important;
  }

  .sbx-services-page .sbx-3d-carousel .sbx-luxe-image {
    flex-basis: 185px !important;
    height: 185px !important;
    min-height: 185px !important;
    max-height: 185px !important;
  }

  .sbx-services-page .sbx-luxe-title {
    font-size: 13px !important;
  }

  .sbx-services-page .sbx-luxe-description {
    font-size: 10.5px !important;
  }

  .sbx-services-page .sbx-carousel-arrow {
    top: 43% !important;
    width: 34px !important;
    height: 34px !important;
    font-size: 21px !important;
  }

  .sbx-services-page .sbx-carousel-arrow-prev { left: 5px !important; }
  .sbx-services-page .sbx-carousel-arrow-next { right: 5px !important; }

  .sbx-services-page .sbx-services-hero.sbx-new-showcase {
    min-height: auto !important;
    height: auto !important;
    padding: 25px 20px 30px !important;
  }

  .sbx-services-page .sbx-showcase-visual {
    min-height: 245px !important;
    height: 245px !important;
  }

  .sbx-services-page .sbx-showcase-image-wrap {
    width: 205px !important;
    height: 225px !important;
  }

  .sbx-services-page .sbx-hero-trust-stack {
    left: 0 !important;
    bottom: -4px !important;
    width: 175px !important;
    max-width: 48% !important;
    gap: 5px !important;
  }

  .sbx-services-page .sbx-hero-trust-item {
    padding: 7px 8px !important;
    gap: 6px !important;
  }

  .sbx-services-page .sbx-hero-trust-item strong {
    font-size: 8px !important;
  }

  .sbx-services-page .sbx-hero-trust-item small {
    font-size: 8px !important;
  }

  .sbx-services-page .sbx-showcase-content h1 {
    font-size: 39px !important;
  }
}

/* CLEAN HERO LAYOUT — replaces the overlapping floating trust cards */
.sbx-services-page .sbx-services-hero.sbx-new-showcase {
  position: relative !important;
  display: grid !important;
  grid-template-columns: minmax(0, 1.02fr) minmax(360px, .98fr) !important;
  align-items: center !important;
  gap: clamp(28px, 4vw, 64px) !important;
  width: min(1240px, 94%) !important;
  min-height: 0 !important;
  height: auto !important;
  margin: 28px auto 42px !important;
  padding: clamp(28px, 4vw, 52px) !important;
  border: 1px solid rgba(189,152,89,.22) !important;
  border-radius: 30px !important;
  background: linear-gradient(125deg,rgba(255,255,255,.97),rgba(239,247,250,.94) 58%,rgba(250,245,235,.96)) !important;
  box-shadow: 0 22px 65px rgba(38,52,64,.09), inset 0 1px 0 #fff !important;
  overflow: hidden !important;
}
.sbx-services-page .sbx-showcase-content {
  position: relative !important;
  z-index: 5 !important;
  width: 100% !important;
  min-width: 0 !important;
  max-width: 590px !important;
  margin: 0 !important;
}
.sbx-services-page .sbx-showcase-content h1 {
  margin: 14px 0 18px !important;
  font-size: clamp(40px,5vw,66px) !important;
  line-height: 1.02 !important;
  overflow-wrap: normal !important;
}
.sbx-services-page .sbx-hero-description,
.sbx-services-page .sbx-showcase-description {
  max-width: 520px !important;
  line-height: 1.7 !important;
}
.sbx-services-page .sbx-showcase-dropdown {
  position: relative !important;
  width: min(100%, 430px) !important;
  margin-top: 10px !important;
}
.sbx-services-page .sbx-showcase-dropdown select {
  display: block !important;
  width: 100% !important;
  min-height: 52px !important;
  padding: 0 48px 0 17px !important;
  appearance: none !important;
  -webkit-appearance: none !important;
  border: 1px solid rgba(189,152,89,.48) !important;
  border-radius: 13px !important;
  background: rgba(255,255,255,.94) !important;
  color: #263440 !important;
  font: inherit !important;
  cursor: pointer !important;
  box-shadow: 0 8px 22px rgba(38,52,64,.06) !important;
}
.sbx-services-page .sbx-dropdown-arrow {
  position: absolute !important;
  top: 50% !important;
  right: 18px !important;
  width: 10px !important;
  height: 10px !important;
  border-right: 2px solid #98733d !important;
  border-bottom: 2px solid #98733d !important;
  transform: translateY(-70%) rotate(45deg) !important;
  pointer-events: none !important;
}
.sbx-services-page .sbx-showcase-visual {
  position: relative !important;
  z-index: 2 !important;
  display: grid !important;
  grid-template-columns: repeat(3,minmax(0,1fr)) !important;
  align-items: stretch !important;
  justify-items: stretch !important;
  gap: 12px !important;
  width: 100% !important;
  min-width: 0 !important;
  min-height: 0 !important;
  height: auto !important;
  padding: 12px 0 0 !important;
  overflow: visible !important;
}
.sbx-services-page .sbx-showcase-image-wrap {
  position: relative !important;
  grid-column: 1 / -1 !important;
  justify-self: center !important;
  width: min(100%, 330px) !important;
  height: clamp(250px, 29vw, 340px) !important;
  max-width: 100% !important;
  max-height: none !important;
  margin: 0 auto !important;
  overflow: hidden !important;
  border: 1px solid rgba(189,152,89,.35) !important;
  border-radius: 26px !important;
  background: linear-gradient(145deg,#edf5f8,#fff8ec) !important;
  box-shadow: 0 18px 42px rgba(38,52,64,.14), 0 0 0 8px rgba(255,255,255,.72) !important;
}
.sbx-services-page .sbx-showcase-image {
  display: block !important;
  width: 100% !important;
  height: 100% !important;
  object-fit: contain !important;
  object-position: center !important;
}
.sbx-services-page .sbx-showcase-floating-label {
  position: relative !important;
  grid-column: 1 / -1 !important;
  inset: auto !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 10px !important;
  width: fit-content !important;
  max-width: 100% !important;
  margin: 0 auto 2px !important;
  padding: 10px 16px !important;
  border: 1px solid rgba(189,152,89,.32) !important;
  border-radius: 999px !important;
  background: rgba(255,255,255,.9) !important;
  box-shadow: 0 8px 22px rgba(38,52,64,.08) !important;
}
.sbx-services-page .sbx-hero-trust-stack {
  position: relative !important;
  inset: auto !important;
  z-index: 4 !important;
  grid-column: 1 / -1 !important;
  display: grid !important;
  grid-template-columns: repeat(3,minmax(0,1fr)) !important;
  gap: 10px !important;
  width: 100% !important;
  max-width: none !important;
  margin: 2px 0 0 !important;
  pointer-events: auto !important;
}
.sbx-services-page .sbx-hero-trust-item {
  min-width: 0 !important;
  min-height: 72px !important;
  padding: 12px !important;
  animation: sbx-trust-float 5s ease-in-out infinite !important;
}
.sbx-services-page .sbx-hero-trust-item strong { font-size: 9px !important; }
.sbx-services-page .sbx-hero-trust-item small { font-size: 9px !important; }

@media (max-width: 900px) {
  .sbx-services-page .sbx-services-hero.sbx-new-showcase {
    grid-template-columns: minmax(0,1fr) minmax(280px,.9fr) !important;
    gap: 24px !important;
    width: 96% !important;
  }
  .sbx-services-page .sbx-showcase-visual { gap: 8px !important; }
  .sbx-services-page .sbx-hero-trust-stack { grid-template-columns: 1fr !important; }
  .sbx-services-page .sbx-hero-trust-item { min-height: 54px !important; }
}
@media (max-width: 640px) {
  .sbx-services-page .sbx-services-hero.sbx-new-showcase {
    grid-template-columns: minmax(0,1fr) !important;
    gap: 26px !important;
    width: calc(100% - 24px) !important;
    margin: 14px auto 30px !important;
    padding: 25px 18px !important;
    border-radius: 22px !important;
  }
  .sbx-services-page .sbx-showcase-content { max-width: none !important; }
  .sbx-services-page .sbx-showcase-content h1 { font-size: clamp(38px,11vw,52px) !important; }
  .sbx-services-page .sbx-showcase-visual {
    grid-template-columns: minmax(0,1fr) !important;
    gap: 10px !important;
  }
  .sbx-services-page .sbx-showcase-image-wrap {
    width: min(100%,290px) !important;
    height: 260px !important;
  }
  .sbx-services-page .sbx-showcase-floating-label { flex-wrap: wrap !important; }
  .sbx-services-page .sbx-hero-trust-stack {
    grid-template-columns: 1fr !important;
    gap: 8px !important;
  }
  .sbx-services-page .sbx-hero-trust-item {
    min-height: 58px !important;
    padding: 10px 12px !important;
  }
}

/* FULL SCREEN HERO — SHOW EVERYTHING ON FIRST VIEW */
.sbx-services-page {
  padding-top: 0 !important;
}

.sbx-services-page .sbx-services-hero.sbx-new-showcase {
  box-sizing: border-box !important;
  width: min(1240px, calc(100% - 40px)) !important;
  height: calc(100svh - 105px) !important;
  min-height: 620px !important;
  max-height: 790px !important;
  margin: 12px auto 20px !important;
  padding: 24px 38px !important;

  display: grid !important;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, .95fr) !important;
  align-items: center !important;
  gap: 30px !important;
  overflow: hidden !important;
}

.sbx-services-page .sbx-showcase-content {
  min-width: 0 !important;
  max-width: 570px !important;
  align-self: center !important;
}

.sbx-services-page .sbx-showcase-content h1 {
  font-size: clamp(38px, 4vw, 56px) !important;
  line-height: 1 !important;
  margin: 10px 0 12px !important;
}

.sbx-services-page .sbx-hero-description {
  font-size: 14px !important;
  line-height: 1.5 !important;
  margin-bottom: 10px !important;
}

.sbx-services-page .sbx-showcase-dropdown {
  width: 100% !important;
  max-width: 430px !important;
}

.sbx-services-page .sbx-showcase-dropdown select {
  min-height: 48px !important;
}

.sbx-services-page .sbx-selected-preview {
  margin-top: 10px !important;
}

.sbx-services-page .sbx-showcase-service-name {
  font-size: clamp(25px, 2.5vw, 34px) !important;
  line-height: 1.08 !important;
  margin: 8px 0 !important;
}

.sbx-services-page .sbx-showcase-description {
  display: -webkit-box !important;
  -webkit-box-orient: vertical !important;
  -webkit-line-clamp: 2 !important;
  overflow: hidden !important;
  font-size: 13px !important;
  line-height: 1.45 !important;
  margin-bottom: 10px !important;
}

.sbx-services-page .sbx-showcase-visual {
  min-width: 0 !important;
  height: auto !important;
  min-height: 0 !important;
  display: grid !important;
  grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
  align-content: center !important;
  gap: 9px !important;
  overflow: visible !important;
}

.sbx-services-page .sbx-showcase-image-wrap {
  grid-column: 1 / -1 !important;
  width: min(100%, 290px) !important;
  height: clamp(220px, 27vh, 275px) !important;
  margin: 0 auto !important;
}

.sbx-services-page .sbx-showcase-floating-label {
  grid-column: 1 / -1 !important;
  margin: 0 auto !important;
}

.sbx-services-page .sbx-hero-trust-stack {
  position: relative !important;
  inset: auto !important;
  grid-column: 1 / -1 !important;
  display: grid !important;
  grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
  width: 100% !important;
  max-width: none !important;
  gap: 8px !important;
  margin-top: 4px !important;
}

.sbx-services-page .sbx-hero-trust-item {
  min-width: 0 !important;
  min-height: 58px !important;
  padding: 8px !important;
}

/* SHORT DESKTOP SCREENS */
@media (min-width: 641px) and (max-height: 760px) {
  .sbx-services-page .sbx-services-hero.sbx-new-showcase {
    height: auto !important;
    min-height: 0 !important;
    max-height: none !important;
    padding: 20px 30px !important;
  }

  .sbx-services-page .sbx-showcase-image-wrap {
    height: 205px !important;
  }
}

/* MOBILE */
@media (max-width: 640px) {
  .sbx-services-page .sbx-services-hero.sbx-new-showcase {
    width: calc(100% - 24px) !important;
    height: auto !important;
    min-height: 0 !important;
    max-height: none !important;
    margin: 12px auto 25px !important;
    padding: 22px 16px !important;
    grid-template-columns: 1fr !important;
    gap: 22px !important;
  }

  .sbx-services-page .sbx-showcase-visual {
    grid-template-columns: 1fr !important;
  }

  .sbx-services-page .sbx-showcase-image-wrap {
    width: min(100%, 280px) !important;
    height: 245px !important;
  }

  .sbx-services-page .sbx-hero-trust-stack {
    grid-template-columns: 1fr !important;
  }
}


/* ACCESSIBILITY */
@media (prefers-reduced-motion: reduce) {
  .sbx-services-page *,
  .sbx-services-page *::before,
  .sbx-services-page *::after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    scroll-behavior: auto !important;
    transition-duration: .01ms !important;
  }

  .sbx-services-page .sbx-reveal {
    opacity: 1;
    filter: none;
    clip-path: none;
  }
}
  .sbx-services-page .sbx-services-cta .sbx-gold-button {
  position: relative !important;
  z-index: 5 !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  min-height: 52px !important;
  padding: 14px 30px !important;
  background: linear-gradient(135deg, #bd9859, #f1d9a5) !important;
  color: #263440 !important;
  font-size: 14px !important;
  font-weight: 900 !important;
  letter-spacing: 1.2px !important;
  line-height: 1.4 !important;
  text-shadow: 0 1px 0 rgba(255,255,255,.45) !important;
  border: 1px solid #a98243 !important;
  border-radius: 30px !important;
  opacity: 1 !important;
  visibility: visible !important;
  overflow: visible !important;
  box-shadow: 0 8px 24px rgba(189,152,89,.3) !important;
}

.sbx-services-page .sbx-services-cta .sbx-gold-button span {
  display: inline-block !important;
  width: 8px !important;
  height: 8px !important;
  border-top: 2px solid #263440 !important;
  border-right: 2px solid #263440 !important;
  transform: rotate(45deg) !important;
}

/* HERO BANNER VIDEO ONLY */
.sbx-services-page .sbx-banner-video-card {
  grid-column: 1 / -1 !important;
  justify-self: center !important;
  width: min(100%, 360px) !important;
  height: 480px !important;
  max-width: 100% !important;
  margin: 0 auto !important;
  overflow: hidden !important;
  border: 1px solid rgba(189,152,89,.55) !important;
  border-radius: 26px !important;
  background: #101820 !important;
  box-shadow: 0 18px 45px rgba(20,35,45,.18) !important;
}

.sbx-services-page .sbx-banner-video {
  display: block !important;
  width: 100% !important;
  height: 100% !important;
  object-fit: cover !important;
  object-position: center !important;
  background: #101820 !important;
}

@media (max-width: 640px) {
  .sbx-services-page .sbx-banner-video-card {
    width: min(100%, 300px) !important;
    height: 420px !important;
    border-radius: 22px !important;
  }
}`;


export default function Services() {
  const [i, setI] = useState(0);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [dragStartX, setDragStartX] = useState<number | null>(null);

  const s = SERVICES[i] ?? SERVICES[0];

  const selectedStaff = STAFF.filter(
    (person) => person.service === s?.name
  );

  /* AUTO CAROUSEL */
  useEffect(() => {
    if (SERVICES.length < 2) return;

    const timer = window.setInterval(() => {
      setCarouselIndex((current) => (current + 1) % SERVICES.length);
    }, 3600);

    return () => window.clearInterval(timer);
  }, []);

  /* SCROLL REVEAL + PROGRESS */
  useEffect(() => {
    const page = document.querySelector<HTMLElement>(".sbx-services-page");
    if (!page) return;

    const revealElements = page.querySelectorAll(".sbx-reveal");

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.08,
        rootMargin: "0px 0px -45px 0px",
      }
    );

    revealElements.forEach((element) => observer.observe(element));

    let ticking = false;

    const updateProgress = () => {
      if (ticking) return;

      ticking = true;

      window.requestAnimationFrame(() => {
        const scrollTop = window.scrollY;
        const scrollHeight =
          document.documentElement.scrollHeight - window.innerHeight;

        const progress =
          scrollHeight > 0
            ? Math.min(100, Math.max(0, (scrollTop / scrollHeight) * 100))
            : 0;

        page.style.setProperty("--scroll-progress", `${progress}%`);
        ticking = false;
      });
    };

    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress);

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, []);

  const exploreService = (index: number) => {
    setI(index);
    setCarouselIndex(index);

    window.setTimeout(() => {
      document
        .getElementById("selected-service-details")
        ?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
    }, 100);
  };

  if (!s) return null;

  return (
    <main className="sbx-services-page sbx-premium-page">
      <style>{cardStyle}</style>

      <div className="sbx-scroll-progress" aria-hidden="true" />

      <div className="sbx-live-background" aria-hidden="true">
        <div className="sbx-bg-glow sbx-bg-glow-one" />
        <div className="sbx-bg-glow sbx-bg-glow-two" />
        <div className="sbx-bg-wave sbx-bg-wave-one" />
        <div className="sbx-bg-wave sbx-bg-wave-two" />

        <div className="sbx-bg-orbit sbx-bg-orbit-one">
          <span />
        </div>

        <div className="sbx-bg-orbit sbx-bg-orbit-two">
          <span />
        </div>

        <div className="sbx-bg-sphere sbx-bg-sphere-one" />
        <div className="sbx-bg-sphere sbx-bg-sphere-two" />
        <div className="sbx-bg-sphere sbx-bg-sphere-three" />

        <div className="sbx-bg-particles">
          {Array.from({ length: 22 }).map((_, index) => (
            <i
              key={index}
              style={{ "--particle-index": index } as React.CSSProperties}
          />
          ))}
        </div>
      </div>

      {/* PREMIUM HERO */}
      <section className="sbx-services-hero sbx-new-showcase">
        <div className="sbx-showcase-glow" />

        <div className="sbx-showcase-content">
          <span className="sbx-services-eyebrow">
            SALEM BOUNCERS PREMIUM EVENT SERVICES
          </span>

          <h1>
            EXPERIENCE
            <br />
            <span>EXCELLENCE.</span>
          </h1>

          <p className="sbx-hero-description">
            Professional security and event management
            services, designed around your event needs.
          </p>

          <label
            className="sbx-showcase-label"
            htmlFor="service-showcase-select"
          >
            EXPLORE OUR SERVICES
          </label>

          <div className="sbx-showcase-dropdown">
            <select
              id="service-showcase-select"
              value={i}
              onChange={(event) => setI(Number(event.target.value))}
            >
              {SERVICES.map((service, index) => (
                <option key={service.name} value={index}>
                  {service.name}
                </option>
              ))}
            </select>

            <span className="sbx-dropdown-arrow" />
          </div>

          <div className="sbx-selected-preview" key={i}>
            <span className="sbx-preview-line" />

            <h2 className="sbx-showcase-service-name">{s.name}</h2>

            <p className="sbx-showcase-description">{s.text}</p>
          </div>

          <Link href="/customer/booking" className="sbx-gold-button">
            BOOK OUR SERVICES <span />
          </Link>
        </div>

        <div className="sbx-showcase-visual">
          <div className="sbx-showcase-orbit sbx-showcase-orbit-one" />
          <div className="sbx-showcase-orbit sbx-showcase-orbit-two" />

          <div className="sbx-banner-video-card">
            <video
              className="sbx-banner-video"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              aria-label="Salem Bouncers promotional video"
            >
              <source
                src="/videos/salem-bouncers-banner.mp4"
                type="video/mp4"
              />
              Your browser does not support video.
            </video>
          </div>

          <div className="sbx-showcase-floating-label">
            <span>0{i + 1}</span>
            <strong>{s.name}</strong>
            <small>SALEM BOUNCERS</small>
          </div>

          <div className="sbx-hero-trust-stack" aria-label="Our service highlights">
            <div className="sbx-hero-trust-item">
              <span className="sbx-hero-trust-icon">✦</span>
              <span>
                <strong>PROFESSIONAL TEAM</strong>
                <small>Trained event personnel</small>
              </span>
            </div>
            <div className="sbx-hero-trust-item">
              <span className="sbx-hero-trust-icon">⬡</span>
              <span>
                <strong>PREMIUM SECURITY</strong>
                <small>Reliable event protection</small>
              </span>
            </div>
            <div className="sbx-hero-trust-item">
              <span className="sbx-hero-trust-icon">◇</span>
              <span>
                <strong>EVENT SUPPORT</strong>
                <small>Service built around you</small>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* INTRO */}
      <section className="sbx-services-intro sbx-reveal">
        <span className="sbx-section-label">WHAT WE OFFER</span>

        <h2>
          OUR PREMIUM <span>SERVICES</span>
        </h2>

        <p>
          Reliable professionals and tailored support for
          weddings, corporate events and special occasions.
        </p>
      </section>

      {/* SIX SERVICE CARDS */}
      <section
        className="sbx-services-grid sbx-premium-grid sbx-luxe-grid sbx-3d-carousel"
        aria-label="Our six services"
        onPointerDown={(event) => setDragStartX(event.clientX)}
        onPointerUp={(event) => {
          if (dragStartX === null) return;

          const distance = event.clientX - dragStartX;

          if (distance < -45) {
            setCarouselIndex(
              (current) => (current + 1) % SERVICES.length
            );
          } else if (distance > 45) {
            setCarouselIndex(
              (current) =>
                (current - 1 + SERVICES.length) % SERVICES.length
            );
          }

          setDragStartX(null);
        }}
        onPointerCancel={() => setDragStartX(null)}
      >
        <button
          type="button"
          className="sbx-carousel-arrow sbx-carousel-arrow-prev"
          aria-label="Previous service"
          onClick={() =>
            setCarouselIndex(
              (current) =>
                (current - 1 + SERVICES.length) % SERVICES.length
            )
          }
        >
          ‹
        </button>

        <button
          type="button"
          className="sbx-carousel-arrow sbx-carousel-arrow-next"
          aria-label="Next service"
          onClick={() =>
            setCarouselIndex(
              (current) => (current + 1) % SERVICES.length
            )
          }
        >
          ›
        </button>

        {SERVICES.map((service, index) => {
          const rawOffset = index - carouselIndex;
          const halfLength = SERVICES.length / 2;

          const offset =
            rawOffset > halfLength
              ? rawOffset - SERVICES.length
              : rawOffset < -halfLength
                ? rawOffset + SERVICES.length
                : rawOffset;

          const distance = Math.abs(offset);

          const scale =
            distance === 0 ? 1 : distance === 1 ? 0.78 : 0.62;

          return (
            <article
              key={service.name}
              className={`sbx-luxe-card ${
                i === index ? "sbx-service-active" : ""
              }`}
              style={
                {
                  "--carousel-x": `${offset * 325}px`,
                  "--carousel-rotate": `${offset * -20}deg`,
                  "--carousel-scale": scale,
                  "--carousel-opacity": distance <= 1 ? 1 : 0,
                  zIndex: 20 - distance,
                  pointerEvents: distance <= 1 ? "auto" : "none",
                } as React.CSSProperties
              }
            >
              <span className="sbx-luxe-number">
                0{index + 1}
              </span>

              <button
                type="button"
                className="sbx-luxe-card-main"
                onClick={() => exploreService(index)}
                aria-pressed={i === index}
              >
                <span className="sbx-luxe-image">
                  <img
                    className="sbx-luxe-image-backdrop"
                    src={cardImages[index % cardImages.length]}
                    alt=""
                    aria-hidden="true"
                    loading={index < 3 ? "eager" : "lazy"}
                    draggable={false}
                  />
                  <img
                    className="sbx-luxe-image-main"
                    src={cardImages[index % cardImages.length]}
                    alt={service.name}
                    loading={index < 3 ? "eager" : "lazy"}
                    draggable={false}
                  />
                </span>

                <span className="sbx-luxe-heading">
                  <span className="sbx-luxe-icon">
                    {service.icon}
                  </span>

                  <span className="sbx-luxe-title">
                    {service.name}
                  </span>
                </span>

                <span className="sbx-luxe-description">
                  {service.text}
                </span>

                <span className="sbx-explore-service-btn">
                  EXPLORE SERVICE →
                </span>
              </button>
            </article>
          );
        })}

        <div className="sbx-carousel-dots" aria-label="Choose a service">
          {SERVICES.map((service, index) => (
            <button
              key={service.name}
              type="button"
              className={`sbx-carousel-dot ${
                carouselIndex === index ? "is-active" : ""
              }`}
              aria-label={`Show service ${index + 1}: ${service.name}`}
              aria-current={
                carouselIndex === index ? "true" : undefined
              }
              onClick={() => {
                setCarouselIndex(index);
                setI(index);
              }}
            />
          ))}
        </div>
      </section>

      {/* SELECTED SERVICE DETAILS */}
      <section
        id="selected-service-details"
        className="sbx-selected-service sbx-reveal"
      >
        <div className="sbx-selected-heading">
          <span className="sbx-section-label">SERVICE DETAILS</span>

          <h2>{s.name}</h2>
          <p>{s.text}</p>
        </div>

        <div className="sbx-pricing-grid">
          {/* FIRST CARD: SERVICE + STAFF */}
          <article className="sbx-pricing-card sbx-reveal">
            <span className="sbx-pricing-number">01</span>
            <span className="sbx-pricing-tag">SELECTED SERVICE</span>

            <h3>{s.name}</h3>

            <p>{s.text}</p>

            <h4>Available Staff</h4>

            {selectedStaff.length > 0 ? (
              <div className="sbx-staff-list">
                {selectedStaff.map((person) => (
                  <div className="sbx-staff-item" key={person.id}>
                    <strong>{person.name}</strong>

                    <small>
                      {person.spec} · {person.exp} years experience
                    </small>

                    <small>
                      {person.loc} · {person.lang}
                    </small>

                    <span className="sbx-staff-price">
                      ₹{person.price}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="sbx-no-staff">
                Staff details for this service will be shared
                after your enquiry.
              </p>
            )}

            <Link href="/customer/booking" className="sbx-pricing-link">
              BOOK THIS SERVICE
            </Link>
          </article>

          {/* SECOND CARD: PACKAGES */}
          <article className="sbx-pricing-card sbx-pricing-featured sbx-reveal">
            <span className="sbx-pricing-number">02</span>
            <span className="sbx-pricing-tag">SERVICE PACKAGES</span>

            <h3>{s.name} Packages</h3>

            <p>
              Choose a package according to your event type
              and service requirements.
            </p>

            <div className="sbx-package-list">
              {PACKAGES.map((packageItem) => (
                <div className="sbx-package-row" key={packageItem.name}>
                  <div>
                    <strong>{packageItem.name}</strong>
                    <small>{packageItem.detail}</small>
                  </div>

                  <span>{packageItem.price}</span>
                </div>
              ))}
            </div>

            <Link href="/customer/booking" className="sbx-pricing-link">
              CHOOSE PACKAGE
            </Link>
          </article>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="sbx-services-cta sbx-reveal">
        <span className="sbx-section-label">PLAN YOUR NEXT EVENT</span>

        <h2>
          LET'S MAKE YOUR EVENT
          <span> EXTRAORDINARY.</span>
        </h2>

        <p>
          Tell us about your event. Our team will help you
          find the right service for your requirements.
        </p>

        <Link href="/customer/booking" className="sbx-gold-button">
          START YOUR BOOKING <span />
        </Link>
      </section>
    </main>
  );
}