"use client";

import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { CONTACT } from "@/data/mock";
import { BUSINESS_PHONE_DISPLAY, BUSINESS_PHONE_TEL } from "@/config/site";
import {
  CONSENT_TEXT,
  DEFAULT_COUNTRY_ISO,
  ENQUIRY_LIMITS,
  HONEYPOT_FIELD,
} from "@/lib/enquiry-constants";
import {
  EnquiryApiError,
  generateIdempotencyKey,
  submitEnquiry,
} from "@/lib/api/enquiry-client";
import {
  DEFAULT_COUNTRY,
  getCountryOptions,
  isPlausibleNumber,
  type CountryOption,
} from "@/lib/phone-countries";
import type { EnquiryRequestBody } from "@/types/enquiry-api";

const HERO_PHOTO_SRC = "/images/contact-hero.png";
const SERIF = 'Georgia, "Times New Roman", serif';

const HAS_ADDRESS = Boolean(CONTACT.address?.trim());

const MAPS_QUERY = HAS_ADDRESS ? encodeURIComponent(CONTACT.address) : "";

const DIRECTIONS_URL = HAS_ADDRESS
  ? `https://www.google.com/maps/search/?api=1&query=${MAPS_QUERY}`
  : undefined;

const MAP_EMBED_URL = HAS_ADDRESS
  ? `https://maps.google.com/maps?q=${MAPS_QUERY}&z=15&output=embed`
  : undefined;

type AnimationState = "idle" | "animating" | "success";

/* =========================================
   SECTION REVEAL HOOK
========================================= */

function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (
      !("IntersectionObserver" in window) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 },
    );

    observer.observe(node);

    return () => observer.disconnect();
  }, []);

  return { ref, visible };
}

/* =========================================
   CONTACT COMPONENT
========================================= */

export default function Contact() {
  const [animationState, setAnimationState] = useState<AnimationState>("idle");

  const [detailsOpen, setDetailsOpen] = useState(false);

  /* REAL SUBMISSION STATE */
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  /* COUNTRY SELECTOR (default +91) */
  const [countryIso, setCountryIso] = useState(DEFAULT_COUNTRY_ISO);
  const [countries, setCountries] = useState<CountryOption[]>([DEFAULT_COUNTRY]);
  const selectedCountry =
    countries.find((country) => country.iso === countryIso) ?? DEFAULT_COUNTRY;

  /* HERO IMAGE LOADING STATE */
  const [heroPhotoLoaded, setHeroPhotoLoaded] = useState(false);
  const [heroPhotoFailed, setHeroPhotoFailed] = useState(false);

  /* One idempotency key per logical submission (reused on retries of identical content). */
  const idempotencyRef = useRef<{ key: string; signature: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const submittingRef = useRef(false);

  const formRef = useRef<HTMLFormElement>(null);

  const formReveal = useReveal<HTMLDivElement>();
  const footerReveal = useReveal<HTMLDivElement>();

  useEffect(() => {
    /* Full country list is built on the client after hydration. */
    setCountries(getCountryOptions());

    return () => {
      abortRef.current?.abort();
    };
  }, []);

  /* =========================================
     FORM HANDLERS
  ========================================= */

  const handleFormChange = () => {
    if (animationState === "success") {
      setAnimationState("idle");
    }
    if (submitError) setSubmitError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (submittingRef.current) return;

    const form = event.currentTarget;

    if (!form.reportValidity()) return;

    const data = new FormData(form);
    const text = (name: string) => String(data.get(name) ?? "").trim();

    const payload: EnquiryRequestBody = {
      fullName: text("name"),
      countryIso,
      mobileNumber: text("phone"),
      email: text("email") || undefined,
      message: text("message") || undefined,
      consent: data.get("consent") === "on",
      website: String(data.get(HONEYPOT_FIELD) ?? ""),
    };

    /* Friendly pre-check only; the server validates again. */
    if (!isPlausibleNumber(payload.mobileNumber, countryIso)) {
      setFieldErrors({
        mobileNumber: "Enter a valid mobile number for the selected country.",
      });
      setSubmitError(null);
      return;
    }

    /* Same content => same key (safe retry). Edited content => new key. */
    const signature = JSON.stringify(payload);
    if (idempotencyRef.current?.signature !== signature) {
      idempotencyRef.current = { key: generateIdempotencyKey(), signature };
    }
    const { key } = idempotencyRef.current;

    submittingRef.current = true;
    setAnimationState("animating");
    setSubmitError(null);
    setFieldErrors({});
    setSuccessMessage(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await submitEnquiry(payload, key, controller.signal);

      setSuccessMessage(result.message);
      setAnimationState("success");

      form.reset();
      setCountryIso(DEFAULT_COUNTRY_ISO);
      setDetailsOpen(false);
      idempotencyRef.current = null;
    } catch (error) {
      if (controller.signal.aborted) return;

      setAnimationState("idle");

      if (error instanceof EnquiryApiError) {
        setFieldErrors(error.fieldErrors);
        if (error.fieldErrors.message) setDetailsOpen(true);

        const waitHint =
          error.code === "RATE_LIMITED" && error.retryAfterSeconds
            ? ` Please try again in about ${Math.max(
                1,
                Math.ceil(error.retryAfterSeconds / 60),
              )} minute(s).`
            : "";
        setSubmitError(
          Object.keys(error.fieldErrors).length > 0
            ? "Please correct the highlighted fields and try again."
            : `${error.message}${waitHint}`,
        );
      } else {
        setSubmitError("Something went wrong. Please try again.");
      }
    } finally {
      submittingRef.current = false;
      abortRef.current = null;
    }
  };

  /* =========================================
     HERO IMAGE HANDLERS

     The text animation is triggered only
     after the image has loaded or failed.
  ========================================= */

  const handleHeroImageLoad = () => {
    setHeroPhotoLoaded(true);
  };

  const handleHeroImageError = () => {
    setHeroPhotoFailed(true);
    setHeroPhotoLoaded(true);
  };

  return (
    <>
      <style jsx>{`
        /* =========================================
           ANIMATIONS
        ========================================= */

        @keyframes heroTextReveal {
          from {
            opacity: 0;
            transform: translateY(28px);
          }

          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes goldTrace {
          from {
            stroke-dashoffset: 1000;
          }

          to {
            stroke-dashoffset: 0;
          }
        }

        @keyframes goldShimmer {
          0% {
            transform: translateX(-150%) skewX(-20deg);
          }

          100% {
            transform: translateX(250%) skewX(-20deg);
          }
        }

        @keyframes buttonPress {
          to {
            transform: translateY(2px) scale(0.985);
          }
        }

        @keyframes labelFade {
          to {
            opacity: 0;
            transform: translateY(-5px);
          }
        }

        @keyframes checkDraw {
          to {
            stroke-dashoffset: 0;
          }
        }

        @keyframes successAppear {
          from {
            opacity: 0;
            transform: translateY(6px);
          }

          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes pinArrive {
          0% {
            opacity: 0;
            transform: translateY(-12px) scale(0.8);
          }

          70% {
            opacity: 1;
            transform: translateY(3px) scale(1.05);
          }

          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        /* =========================================
           IMPORTANT HERO ANIMATION FIX

           1. Hero container never animates.
           2. Image never animates.
           3. Text remains hidden until image loads.
           4. Individual text elements animate once.
        ========================================= */

        .hero-content {
          opacity: 1;
          visibility: visible;
          transform: none;
          animation: none !important;
        }

        /* Prevent text from appearing before image */

        .hero-section:not(.hero-ready) .hero-animate {
          opacity: 0;
          visibility: hidden;
          transform: translateY(28px);
          animation: none !important;
        }

        /* Start individual text animations after image */

        .hero-section.hero-ready .hero-animate {
          visibility: visible;
          animation-name: heroTextReveal;
          animation-duration: 850ms;
          animation-timing-function: cubic-bezier(0.2, 0.7, 0.2, 1);
          animation-fill-mode: both;
          animation-iteration-count: 1;
        }

        /* Text animation sequence */

        .hero-section.hero-ready .hero-label {
          animation-delay: 0ms;
        }

        .hero-section.hero-ready .hero-heading {
          animation-delay: 130ms;
        }

        .hero-section.hero-ready .hero-subtitle {
          animation-delay: 260ms;
        }

        .hero-section.hero-ready .hero-description {
          animation-delay: 380ms;
        }

        .hero-section.hero-ready .hero-trust {
          animation-delay: 500ms;
        }

        /* Enquiry card stays independent */

        .contact-card {
          opacity: 1;
          visibility: visible;
          transform: none;
          animation: none !important;
        }

        /* =========================================
           GOLD LINE ANIMATION
        ========================================= */

        .gold-trace {
          stroke-dasharray: 1000;
          stroke-dashoffset: 1000;
          animation: goldTrace 2.5s 300ms ease-in-out forwards;
        }

        .section-reveal {
          opacity: 1;
          transform: none;
          transition: none;
        }

        .section-reveal.visible {
          opacity: 1;
          transform: none;
        }

        /* =========================================
           HERO SECTION
        ========================================= */

        .hero-section {
          position: relative;
          isolation: isolate;
          min-height: 650px;
          background: #080706;
          overflow: hidden;
        }

        .hero-image {
          position: absolute;
          inset: 0;
          z-index: -2;
          overflow: hidden;
        }

        .hero-overlay {
          position: absolute;
          inset: 0;
          z-index: -1;
          pointer-events: none;
          background: rgba(0, 0, 0, 0.3);
        }

        /* Background image must remain static */

        .hero-image img {
          transform: none !important;
          animation: none !important;
          transition: none !important;
        }

        .hero-wave {
          position: absolute;
          left: 0;
          bottom: -1px;
          z-index: 10;
          display: block;
          width: 100%;
          height: 155px;
          pointer-events: none;
          overflow: visible;
        }

        /* =========================================
           WHITE ENQUIRY CARD
        ========================================= */

        .contact-section {
          position: relative;
          z-index: 20;
          margin-top: -85px;
          padding: 0 30px;
          background: transparent;
        }

        .contact-card {
          position: relative;
          isolation: isolate;
          overflow: hidden;
          max-width: 1500px;
          margin: 0 auto;
          border: 1px solid rgba(184, 134, 11, 0.25);
          border-radius: 42px;
          background: #ffffff;

          box-shadow:
            0 -12px 38px rgba(0, 0, 0, 0.15),
            0 25px 75px rgba(0, 0, 0, 0.17),
            inset 0 1px 0 #ffffff;
        }

        .contact-card::before {
          content: "";
          position: absolute;
          inset: 0;
          z-index: -1;
          pointer-events: none;

          background: radial-gradient(
            ellipse at 50% 0%,
            rgba(226, 185, 105, 0.035),
            transparent 55%
          );
        }

        .input-shell {
          transition:
            border-color 180ms ease,
            box-shadow 180ms ease,
            background-color 180ms ease;
        }

        .input-shell:focus-within {
          border-color: #c58b18;
          background: #ffffff;
          box-shadow: 0 0 0 3px rgba(230, 179, 37, 0.13);
        }

        .details-panel {
          display: grid;
          grid-template-rows: 0fr;
          transition: grid-template-rows 350ms cubic-bezier(0.2, 0.7, 0.2, 1);
        }

        .details-panel.open {
          grid-template-rows: 1fr;
        }

        .details-panel > div {
          overflow: hidden;
        }

        .location-divider {
          border-left: 1px solid #e6d8bd;
        }

        .pin-arrive {
          animation: pinArrive 650ms 500ms ease both;
        }

        /* =========================================
           GOLD SEND BUTTON
        ========================================= */

        .send-button {
          position: relative;
          isolation: isolate;
          overflow: hidden;
          min-height: 65px;
          border: 1px solid #d69b16;

          background: linear-gradient(110deg, #d69b16, #f6d982 48%, #d69b16);

          box-shadow:
            0 10px 25px -12px rgba(143, 99, 10, 0.65),
            inset 0 1px 0 rgba(255, 255, 255, 0.6);

          transition:
            transform 200ms ease,
            box-shadow 200ms ease;
        }

        .send-button:not(:disabled):hover {
          transform: translateY(-3px);

          box-shadow:
            0 14px 30px -12px rgba(143, 99, 10, 0.7),
            inset 0 1px 0 rgba(255, 255, 255, 0.6);
        }

        .send-button:not(:disabled):active {
          transform: translateY(2px) scale(0.985);
        }

        .send-button:focus-visible {
          outline: 3px solid rgba(184, 134, 11, 0.45);
          outline-offset: 4px;
        }

        .send-button:disabled {
          cursor: wait;
        }

        .liquid-layer {
          position: absolute;
          inset: 0;
          z-index: 0;
          overflow: hidden;
          border-radius: inherit;
          pointer-events: none;
          opacity: 0;
        }

        .liquid-layer::before {
          content: "";
          position: absolute;
          inset: 0;
          width: 160%;

          border-radius: 42% 58% 53% 47% / 12% 12% 88% 88%;

          background: linear-gradient(
            105deg,
            #9b6a09,
            #d49b17 17%,
            #ffe7a0 34%,
            #d6a02a 51%,
            #f5d77d 69%,
            #a8750d 86%,
            #e6b325
          );
        }

        .liquid-layer::after {
          content: "";
          position: absolute;
          top: -30%;
          left: -20%;
          width: 25%;
          height: 160%;

          background: linear-gradient(
            90deg,
            transparent,
            rgba(255, 255, 255, 0.6),
            transparent
          );

          opacity: 0;
        }

        .send-button.animating {
          animation: buttonPress 150ms ease-in forwards;
        }

        .send-button.animating .liquid-layer {
          opacity: 1;
        }

        .send-button.animating .liquid-layer::before {
          animation: goldShimmer 800ms 150ms ease forwards;
        }

        .send-button.animating .liquid-layer::after {
          animation: goldShimmer 600ms 450ms ease forwards;
        }

        .send-button.animating .button-label {
          display: none;
        }

        .send-button.success {
          background: linear-gradient(
            115deg,
            #bd8511,
            #f5d77d 28%,
            #e6b325 55%,
            #c08b18 78%,
            #f1d47a
          );

          cursor: default;
        }

        .send-button.success .liquid-layer {
          opacity: 1;
        }

        .send-button.success .button-label {
          display: none;
        }

        .success-content {
          position: relative;
          z-index: 2;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          color: #111111;
          animation: successAppear 350ms ease both;
        }

        .check-path {
          fill: none;
          stroke: #111111;
          stroke-width: 3;
          stroke-linecap: round;
          stroke-linejoin: round;
          stroke-dasharray: 30;
          stroke-dashoffset: 30;
          animation: checkDraw 400ms 50ms ease forwards;
        }

        /* =========================================
           FOOTER
        ========================================= */
        .contact-footer {
          position: relative;
          border-top: 1px solid rgba(230, 179, 37, 0.38);
          border-bottom: 1px solid rgba(230, 179, 37, 0.28);
        }

        .email-link {
          position: relative;
          transition:
            background-color 250ms ease,
            border-color 250ms ease,
            box-shadow 250ms ease,
            transform 250ms ease;
        }

        .email-link:hover {
          transform: translateY(-3px);
          background: #1d1911;
          border-color: #e6b325;
          box-shadow: 0 12px 30px rgba(0, 0, 0, 0.4);
        }

        .email-link:focus-visible {
          outline: 2px solid #e6b325;
          outline-offset: 4px;
        }

        /* =========================================
           RESPONSIVE
        ========================================= */

        @media (max-width: 1023px) {
          .hero-section {
            min-height: 590px;
          }

          .hero-wave {
            height: 125px;
          }

          .contact-section {
            margin-top: -70px;
          }

          .location-divider {
            border-left: 0;
            border-top: 1px solid #e6d8bd;
            padding-top: 30px;
          }
        }

        @media (max-width: 767px) {
          .hero-section {
            min-height: 570px;
          }

          .hero-wave {
            height: 105px;
          }

          .contact-section {
            margin-top: -55px;
            padding: 0 14px;
          }

          .contact-card {
            border-radius: 25px;
          }
        }

        /* =========================================
           REDUCED MOTION
        ========================================= */

        @media (prefers-reduced-motion: reduce) {
          .hero-animate {
            animation: none !important;
            opacity: 1 !important;
            visibility: visible !important;
            transform: none !important;
          }

          .hero-content {
            animation: none !important;
            transform: none !important;
          }

          .hero-image img {
            animation: none !important;
            transform: none !important;
          }

          .gold-trace {
            animation: none !important;
            stroke-dashoffset: 0 !important;
          }

          .section-reveal {
            opacity: 1 !important;
            transform: none !important;
            transition: none !important;
          }

          .send-button,
          .input-shell,
          .details-panel,
          .email-link {
            transition: none !important;
          }

          .send-button.animating {
            animation: none !important;
          }

          .send-button.animating .liquid-layer {
            opacity: 0;
          }

          .send-button.animating .button-label {
            animation: none !important;
            opacity: 1;
          }

          .check-path {
            animation: none !important;
            stroke-dashoffset: 0;
          }

          .success-content {
            animation: none !important;
          }
        }
      `}</style>

      {/* =========================================
          HERO SECTION
      ========================================= */}

      <section
        className={`hero-section text-white ${
          heroPhotoLoaded ? "hero-ready" : ""
        }`}
      >
        {/* BACKGROUND IMAGE */}

        {!heroPhotoFailed && (
          <div className="hero-image">
            <Image
              src={HERO_PHOTO_SRC}
              alt="Professional Salem Bouncers security personnel"
              fill
              priority
              sizes="100vw"
              className="object-cover object-[65%_10%]"
              onLoad={handleHeroImageLoad}
              onError={handleHeroImageError}
            />
          </div>
        )}

        {/* DARK OVERLAY */}

        <div className="hero-overlay" />

        {/* =========================================
            HERO CONTENT

            Container stays static.
            Only individual text elements animate.
        ========================================= */}

        <div className="hero-content relative z-10 mx-auto flex min-h-[570px] max-w-[1500px] items-center px-6 pb-32 pt-16 sm:px-10 lg:min-h-[650px] lg:px-16">
          <div className="max-w-[760px]">
            {/* SMALL HEADING */}

            <p className="hero-animate hero-label flex items-center gap-4 text-xs font-bold uppercase tracking-[0.38em] text-[#F1CC75] sm:text-sm">
              <span className="h-px w-12 bg-[#E6B325]" />
              Get in touch
              <span className="h-px w-12 bg-[#E6B325]" />
            </p>

            {/* MAIN HEADING */}

            <h1
              className="hero-animate hero-heading mt-5 whitespace-nowrap text-[clamp(3.5rem,8vw,8rem)] font-normal leading-[0.95] tracking-[-0.055em] text-[#FAF9F6]"
              style={{ fontFamily: SERIF }}
            >
              Contact <span className="text-[#E6B325]">Us</span>
            </h1>

            {/* SUBTITLE */}

            <p
              className="hero-animate hero-subtitle mt-5 text-2xl italic text-white sm:text-4xl"
              style={{ fontFamily: SERIF }}
            >
              Your Safety. Our Priority.
            </p>

            {/* DESCRIPTION */}

            <p className="hero-animate hero-description mt-5 max-w-lg text-sm leading-7 text-white/90 sm:text-base">
              Have questions or need security services?
              <br />
              We&apos;re here to help. Reach out to us anytime.
            </p>

            {/* TRUST FEATURES */}

            <div className="hero-animate hero-trust mt-8 flex flex-wrap items-center gap-x-7 gap-y-5 text-white">
              {/* TRUSTED SECURITY */}

              <div className="flex items-center gap-3">
                <svg
                  width="39"
                  height="42"
                  viewBox="0 0 40 44"
                  fill="none"
                  className="text-[#E6B325]"
                  aria-hidden="true"
                >
                  <path
                    d="M20 2L35 8V20C35 30 28 37 20 42C12 37 5 30 5 20V8L20 2Z"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  />

                  <path
                    d="M12 21L18 27L29 15"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  />
                </svg>

                <span className="text-sm leading-5">
                  Trusted
                  <br />
                  Security
                </span>
              </div>

              <span className="hidden h-10 w-px bg-[#E6B325]/50 sm:block" />

              {/* 24/7 SUPPORT */}

              <div className="flex items-center gap-3">
                <svg
                  width="40"
                  height="40"
                  viewBox="0 0 40 40"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle
                    cx="20"
                    cy="20"
                    r="16"
                    stroke="#E6B325"
                    strokeWidth="2.5"
                  />

                  <path
                    d="M20 10V21L28 26"
                    stroke="#E6B325"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </svg>

                <span className="text-sm leading-5">
                  24/7
                  <br />
                  Support
                </span>
              </div>

              <span className="hidden h-10 w-px bg-[#E6B325]/50 sm:block" />

              {/* PROFESSIONAL TEAM */}

              <div className="flex items-center gap-3">
                <svg
                  width="44"
                  height="40"
                  viewBox="0 0 44 40"
                  fill="#E6B325"
                  aria-hidden="true"
                >
                  <circle cx="22" cy="10" r="7" />
                  <circle cx="8" cy="15" r="5" />
                  <circle cx="36" cy="15" r="5" />

                  <path d="M10 36V29C10 22 15 18 22 18C29 18 34 22 34 29V36H10Z" />

                  <path d="M0 35V28C0 23 3 20 8 20C10 20 12 21 13 22C10 25 9 29 9 35H0Z" />

                  <path d="M44 35V28C44 23 41 20 36 20C34 20 32 21 31 22C34 25 35 29 35 35H44Z" />
                </svg>

                <span className="text-sm leading-5">
                  Professional
                  <br />
                  Team
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* =========================================
            GOLD HERO WAVE
        ========================================= */}

        <svg
          aria-hidden="true"
          viewBox="0 0 1600 155"
          preserveAspectRatio="none"
          className="hero-wave"
        >
          <defs>
            <linearGradient
              id="goldWaveGradient"
              x1="0"
              y1="0"
              x2="1600"
              y2="0"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#C18A16" />
              <stop offset="45%" stopColor="#F4C34D" />
              <stop offset="100%" stopColor="#D49B22" />
            </linearGradient>
          </defs>

          <path
            d="
              M0 55
              C230 120 440 135 650 105
              C900 70 1160 15 1400 12
              C1480 10 1540 10 1600 10
              L1600 155
              L0 155
              Z
            "
            fill="#080706"
            opacity="0.15"
          />

          <path
            d="
              M0 55
              C230 120 440 135 650 105
              C900 70 1160 15 1400 12
              C1480 10 1540 10 1600 10
            "
            fill="none"
            stroke="url(#goldWaveGradient)"
            strokeWidth="4"
            pathLength="1000"
            className="gold-trace"
          />

          <path
            d="
              M0 67
              C230 132 440 147 650 117
              C900 82 1160 27 1400 24
              C1480 22 1540 22 1600 22
            "
            fill="none"
            stroke="#C18A16"
            strokeWidth="2"
          />

          <path
            d="
              M0 78
              C230 143 440 158 650 128
              C900 93 1160 38 1400 35
              C1480 33 1540 33 1600 33
            "
            fill="none"
            stroke="#F6D987"
            strokeWidth="1.5"
            opacity="0.8"
          />
        </svg>
      </section>

      {/* =========================================
          WHITE ENQUIRY CARD
      ========================================= */}

      <section className="contact-section">
        <div className="contact-card p-5 sm:p-8 lg:px-10 lg:py-9">
          <div className="grid gap-9 lg:grid-cols-[1.5fr_1fr] lg:gap-0">
            {/* =====================================
                LEFT: ENQUIRY FORM
            ===================================== */}

            <div
              ref={formReveal.ref}
              className={`section-reveal min-w-0 ${
                formReveal.visible ? "visible" : ""
              } lg:pr-10`}
            >
              <div className="relative pl-6">
                <span className="absolute left-0 top-1 h-[65px] w-[7px] rounded-full bg-gradient-to-b from-[#E9B83F] to-[#B8860B] shadow-[0_2px_8px_rgba(184,134,11,.25)]" />

                <h2
                  className="text-3xl font-bold tracking-tight text-[#171411] sm:text-4xl lg:text-[42px]"
                  style={{ fontFamily: SERIF }}
                >
                  Send Us an Enquiry
                </h2>

                <p className="mt-2 text-sm leading-6 text-[#51483B] sm:text-base">
                  Fill in the details below and we&apos;ll get back to you
                  shortly.
                </p>
              </div>

              {/* FORM */}

              <form
                ref={formRef}
                onSubmit={handleSubmit}
                onChange={handleFormChange}
                className="mt-7"
              >
                {/* NAME AND PHONE */}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="min-w-0">
                    <label className="input-shell flex h-[56px] min-w-0 items-center gap-4 rounded-2xl border border-[#E2D7C5] bg-white px-5">
                      <svg
                        width="21"
                        height="21"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#27231D"
                        strokeWidth="1.7"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="8" r="4" />
                        <path d="M4 21C4 16.5 7.5 14 12 14C16.5 14 20 16.5 20 21" />
                      </svg>

                      <input
                        name="name"
                        type="text"
                        required
                        minLength={ENQUIRY_LIMITS.fullNameMin}
                        maxLength={ENQUIRY_LIMITS.fullNameMax}
                        autoComplete="name"
                        aria-label="Full name"
                        aria-invalid={Boolean(fieldErrors.fullName)}
                        placeholder="Full Name"
                        className="w-full min-w-0 bg-transparent text-sm text-[#171411] outline-none placeholder:text-[#777065]"
                      />
                    </label>
                    {fieldErrors.fullName && (
                      <p className="mt-1 px-2 text-xs text-[#B42318]">
                        {fieldErrors.fullName}
                      </p>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="input-shell flex h-[56px] min-w-0 items-center gap-3 rounded-2xl border border-[#E2D7C5] bg-white pl-4 pr-5">
                      {/* COUNTRY CODE: visible label on top of a transparent native select */}
                      <div className="relative flex h-9 shrink-0 items-center gap-1 rounded-lg bg-[#F7F1E3] px-2.5 text-sm font-semibold text-[#171411]">
                        <span aria-hidden="true">
                          {selectedCountry.iso} {selectedCountry.dialCode}
                        </span>
                        <span aria-hidden="true" className="text-[10px] text-[#8A6A1F]">
                          ▾
                        </span>
                        <select
                          aria-label="Country calling code"
                          value={countryIso}
                          onChange={(event) => setCountryIso(event.target.value)}
                          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                        >
                          {countries.map((country) => (
                            <option key={country.iso} value={country.iso}>
                              {country.name} ({country.dialCode})
                            </option>
                          ))}
                        </select>
                      </div>

                      <input
                        name="phone"
                        type="tel"
                        inputMode="tel"
                        required
                        maxLength={ENQUIRY_LIMITS.mobileInputMax}
                        autoComplete="tel-national"
                        aria-label="Mobile number"
                        aria-invalid={Boolean(fieldErrors.mobileNumber)}
                        placeholder="Mobile Number"
                        className="w-full min-w-0 bg-transparent text-sm text-[#171411] outline-none placeholder:text-[#777065]"
                      />
                    </div>
                    {fieldErrors.mobileNumber && (
                      <p className="mt-1 px-2 text-xs text-[#B42318]">
                        {fieldErrors.mobileNumber}
                      </p>
                    )}
                    {fieldErrors.countryIso && (
                      <p className="mt-1 px-2 text-xs text-[#B42318]">
                        {fieldErrors.countryIso}
                      </p>
                    )}
                  </div>
                </div>

                {/* EMAIL (OPTIONAL) */}

                <div className="mt-3">
                  <label className="input-shell flex h-[56px] min-w-0 items-center gap-4 rounded-2xl border border-[#E2D7C5] bg-white px-5">
                    <svg
                      width="21"
                      height="21"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#27231D"
                      strokeWidth="1.7"
                      aria-hidden="true"
                    >
                      <rect x="3" y="5" width="18" height="14" rx="2" />
                      <path d="M3 7L12 13L21 7" />
                    </svg>

                    <input
                      name="email"
                      type="email"
                      maxLength={ENQUIRY_LIMITS.emailMax}
                      autoComplete="email"
                      aria-label="Email address"
                      aria-invalid={Boolean(fieldErrors.email)}
                      placeholder="Email Address (optional)"
                      className="w-full min-w-0 bg-transparent text-sm text-[#171411] outline-none placeholder:text-[#777065]"
                    />
                  </label>
                  {fieldErrors.email && (
                    <p className="mt-1 px-2 text-xs text-[#B42318]">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                {/* HONEYPOT: hidden from people, bots tend to fill it in */}

                <div
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    left: "-10000px",
                    width: 1,
                    height: 1,
                    overflow: "hidden",
                  }}
                >
                  <label>
                    Leave this field empty
                    <input
                      type="text"
                      name={HONEYPOT_FIELD}
                      tabIndex={-1}
                      autoComplete="off"
                      defaultValue=""
                    />
                  </label>
                </div>

                {/* OPTIONAL DETAILS */}

                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => setDetailsOpen((open) => !open)}
                    aria-expanded={detailsOpen}
                    aria-controls="contact-details-panel"
                    className="flex min-h-[56px] w-full items-center gap-4 rounded-2xl border border-[#E2D7C5] bg-white px-5 text-left transition-colors hover:bg-[#FFFAEF]"
                  >
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-[#15130F] text-lg text-[#E6B325]">
                      {detailsOpen ? "−" : "+"}
                    </span>

                    <span className="text-sm text-[#171411]">
                      Additional Message (Optional)
                    </span>
                  </button>

                  <div
                    id="contact-details-panel"
                    className={`details-panel ${detailsOpen ? "open" : ""}`}
                  >
                    <div>
                      <textarea
                        name="message"
                        rows={4}
                        maxLength={ENQUIRY_LIMITS.messageMax}
                        aria-label="Additional message"
                        aria-invalid={Boolean(fieldErrors.message)}
                        placeholder="Tell us more about your security requirements..."
                        className="input-shell mt-3 w-full resize-y rounded-2xl border border-[#E2D7C5] bg-white px-5 py-4 text-sm text-[#171411] outline-none placeholder:text-[#777065]"
                      />
                      {fieldErrors.message && (
                        <p className="mt-1 px-2 text-xs text-[#B42318]">
                          {fieldErrors.message}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* CONSENT (REQUIRED) */}

                <div className="mt-4">
                  <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-[#51483B]">
                    <input
                      type="checkbox"
                      name="consent"
                      required
                      aria-invalid={Boolean(fieldErrors.consent)}
                      className="mt-1 h-4 w-4 shrink-0 accent-[#B8860B]"
                    />
                    <span>
                      {CONSENT_TEXT}{" "}
                      <span aria-hidden="true" className="text-[#B42318]">
                        *
                      </span>
                    </span>
                  </label>
                  {fieldErrors.consent && (
                    <p className="mt-1 text-xs text-[#B42318]">
                      {fieldErrors.consent}
                    </p>
                  )}
                </div>

                {/* SEND BUTTON */}

                <div className="mt-7 flex flex-col items-center gap-4 sm:flex-row sm:gap-5">
                  <span className="hidden h-px flex-1 bg-gradient-to-r from-transparent via-[#C18A16] to-[#C18A16] sm:block" />

                  <button
                    type="submit"
                    disabled={animationState === "animating"}
                    aria-label={
                      animationState === "animating"
                        ? "Sending enquiry"
                        : animationState === "success"
                          ? "Enquiry sent"
                          : "Send enquiry"
                    }
                    className={`send-button inline-flex w-full min-w-[260px] items-center justify-center gap-5 rounded-full px-8 py-3 text-base font-bold text-[#171411] sm:w-auto ${
                      animationState === "animating"
                        ? "animating"
                        : animationState === "success"
                          ? "success"
                          : ""
                    }`}
                  >
                    <span aria-hidden="true" className="liquid-layer" />

                    <span className="button-label relative z-[2] inline-flex items-center gap-5">
                      Send Enquiry
                      <span className="grid h-10 w-10 place-items-center rounded-full bg-[#080706] text-2xl text-[#E6B325]">
                        →
                      </span>
                    </span>

                    {animationState === "animating" && (
                      <span className="success-content">
                        <svg
                          aria-hidden="true"
                          width="22"
                          height="22"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#111111"
                          strokeWidth="3"
                          strokeLinecap="round"
                          className="animate-spin motion-reduce:animate-none"
                        >
                          <path d="M12 3a9 9 0 1 0 9 9" />
                        </svg>

                        <span>Sending…</span>
                      </span>
                    )}

                    {animationState === "success" && (
                      <span className="success-content">
                        <svg
                          aria-hidden="true"
                          width="24"
                          height="24"
                          viewBox="0 0 24 24"
                        >
                          <path className="check-path" d="M5 12.5L10 17L19 7" />
                        </svg>

                        <span>Enquiry Sent</span>
                      </span>
                    )}
                  </button>

                  <span className="hidden h-px flex-1 bg-gradient-to-l from-transparent via-[#C18A16] to-[#C18A16] sm:block" />
                </div>

                {/* SUBMISSION STATUS */}

                <div
                  role="status"
                  aria-live="polite"
                  aria-atomic="true"
                  className="mt-4"
                >
                  {successMessage && (
                    <div className="rounded-xl border border-[#B8860B]/30 bg-[#FFF8E8] px-4 py-3 text-sm leading-6 text-[#5B461C]">
                      <p className="font-semibold">✓ Enquiry received</p>

                      <p className="mt-1">{successMessage}</p>
                    </div>
                  )}

                  {submitError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-[#B42318]/30 bg-[#FEF3F2] px-4 py-3 text-sm leading-6 text-[#7A271A]"
                    >
                      <p className="font-semibold">
                        We could not send your enquiry
                      </p>
                      <p className="mt-1">{submitError}</p>
                    </div>
                  )}
                </div>
              </form>
            </div>

            {/* =====================================
                RIGHT: LOCATION
            ===================================== */}

            <div className="location-divider min-w-0 lg:pl-10">
              {/* LOCATION HEADING */}

              <div className="flex items-center gap-5">
                <svg
                  width="54"
                  height="60"
                  viewBox="0 0 54 60"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M27 2C12 2 3 13 3 27C3 42 27 59 27 59C27 59 51 42 51 27C51 13 42 2 27 2Z"
                    fill="#D9A62F"
                  />

                  <circle cx="27" cy="26" r="9" fill="#FFFFFF" />
                </svg>

                <div>
                  <p
                    className="text-xl font-semibold text-[#B8860B] sm:text-2xl"
                    style={{ fontFamily: SERIF }}
                  >
                    Our Location
                  </p>

                  <h2
                    className="text-4xl leading-none text-[#171411] sm:text-5xl"
                    style={{ fontFamily: SERIF }}
                  >
                    Visit Us
                  </h2>
                </div>
              </div>

              {/* ADDRESS */}

              <div className="mt-7 flex gap-4">
                <svg
                  width="22"
                  height="25"
                  viewBox="0 0 24 24"
                  fill="#171411"
                  aria-hidden="true"
                >
                  <path d="M12 2C7.6 2 4 5.6 4 10C4 16 12 23 12 23S20 16 20 10C20 5.6 16.4 2 12 2ZM12 13A3 3 0 1 1 12 7A3 3 0 0 1 12 13Z" />
                </svg>

                <p className="text-sm leading-6 text-[#29251F] sm:text-base">
                  {CONTACT.address || "Location details coming soon."}
                </p>
              </div>

              {/* GOOGLE MAP */}

              <div className="relative mt-5 overflow-hidden rounded-2xl border border-[#E0D3BC] bg-[#E9E3D7] shadow-sm">
                {HAS_ADDRESS && MAP_EMBED_URL ? (
                  <iframe
                    title="Salem Bouncers location map"
                    src={MAP_EMBED_URL}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-[190px] w-full border-0 sm:h-[220px]"
                  />
                ) : (
                  <div className="grid h-[190px] place-items-center px-5 text-center text-sm text-[#5D5549]">
                    Map will appear when a verified address is available.
                  </div>
                )}
              </div>

              {/* DIRECTIONS */}

              {DIRECTIONS_URL && (
                <a
                  href={DIRECTIONS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex items-center gap-4 rounded-full border border-[#B8860B] bg-[#080706] px-8 py-3.5 text-sm font-semibold text-white shadow-[0_8px_20px_-10px_rgba(0,0,0,.5)] transition-all duration-200 hover:-translate-y-1 hover:bg-[#242019]"
                >
                  Get Directions
                  <span className="text-xl text-[#E6B325]">→</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* CONTACT STRIP - ONE COMPLETE CARD */}

      <section className=" px-5 py-5 sm:px-8 sm:py-6">
        <div
          ref={footerReveal.ref}
          className={`section-reveal mx-auto w-full max-w-[1500px] rounded-2xl border border-[#E6B325]/45 bg-[#15130F] px-5 py-7 shadow-[0_15px_40px_rgba(0,0,0,0.4)] sm:px-8 lg:px-10 ${
            footerReveal.visible ? "visible" : ""
          }`}
        >
          <div className="grid grid-cols-1 items-center gap-6 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.35fr_1.2fr] lg:gap-7">
            {/* 1. IMMEDIATE ASSISTANCE */}

            <div className="flex items-center justify-center gap-3 sm:justify-start">
              <svg
                width="34"
                height="34"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#E6B325"
                strokeWidth="1.6"
                className="shrink-0"
                aria-hidden="true"
              >
                <rect x="2" y="4" width="20" height="16" rx="2" />
                <path d="M3 6L12 13L21 6" />
              </svg>

              <span className="text-sm text-[#F1CC75]">
                Need immediate assistance?
              </span>
            </div>

            {/* 2. CONVERSATION */}

            <div className="flex items-center justify-center">
              <p
                className="text-center text-sm text-white"
                style={{ fontFamily: SERIF }}
              >
                Let&apos;s start a conversation.
              </p>
            </div>

            {/* 3. EMAIL */}

            <a
              href={`mailto:${CONTACT.email}`}
              className="email-link group flex min-w-0 items-center gap-3 rounded-xl border border-[#E6B325]/40 bg-[#080706] px-4 py-4 transition-all duration-300 hover:-translate-y-1 hover:border-[#E6B325] hover:bg-[#1D1911]"
            >
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-[#E6B325]/40 bg-[#E6B325]/10">
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#E6B325"
                  strokeWidth="1.6"
                  aria-hidden="true"
                >
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="M3 6L12 13L21 6" />
                </svg>
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#E6B325]">
                  EMAIL US
                </p>

                <p className="mt-1 break-all text-sm font-semibold text-white">
                  {CONTACT.email}
                </p>
              </div>

              <span className="shrink-0 text-lg text-[#E6B325] transition-transform group-hover:translate-x-1">
                →
              </span>
            </a>


            <a
              href={BUSINESS_PHONE_TEL ?? undefined}
              aria-disabled={BUSINESS_PHONE_TEL ? undefined : true}
              className="email-link group flex min-w-0 items-center gap-3 rounded-xl border border-[#E6B325]/40 bg-[#080706] px-4 py-4 transition-all duration-300 hover:-translate-y-1 hover:border-[#E6B325] hover:bg-[#1D1911]"
            >
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-[#E6B325]/40 bg-[#E6B325]/10">
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#E6B325"
                  strokeWidth="1.6"
                  aria-hidden="true"
                >
                  <path d="M22 16.9V20A2 2 0 0 1 19.8 22C9.6 21 3 14.4 2 4.2A2 2 0 0 1 4 2H7.1A2 2 0 0 1 9 3.7L10 7a2 2 0 0 1-.5 2.1L8 10.6A16 16 0 0 0 13.4 16L15 14.5A2 2 0 0 1 17 14L20.3 15A2 2 0 0 1 22 16.9Z" />
                </svg>
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#E6B325]">
                  CALL US
                </p>

                <p className="mt-1 break-all text-sm font-semibold text-white">
                  {BUSINESS_PHONE_TEL
                    ? BUSINESS_PHONE_DISPLAY
                    : "Phone number coming soon"}
                </p>
              </div>

              <span className="shrink-0 text-lg text-[#E6B325] transition-transform group-hover:translate-x-1">
                →
              </span>
            </a>
          </div>
        </div>
      </section>

      {/* ACTUAL FOOTER */}

      <footer className="bg-[#191A1E] text-white">
        {/* Keep your existing actual footer content here */}
      </footer>
    </>
  );
}
