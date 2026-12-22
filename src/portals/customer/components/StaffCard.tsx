"use client";
 
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Staff } from "@/types";
import { inr } from "@/utils/format";
import BouncerEntrance from "@/portals/customer/components/3d/BouncerEntrance";
 
export default function StaffCard({
  s,
  onView,
}: {
  s: Staff;
  onView?: (s: Staff) => void;
}) {
  const router = useRouter();
  const cardRef = useRef<HTMLDivElement>(null);
 
  const [visible, setVisible] = useState(false);
  const [showEntrance, setShowEntrance] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);
  const [imageError, setImageError] = useState(false);
 
  const initials = s.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
 
  useEffect(() => {
    const element = cardRef.current;
    if (!element) return;
 
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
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
      { threshold: 0.18 }
    );
 
    observer.observe(element);
 
    return () => observer.disconnect();
  }, []);
 
  const handleSelect = () => {
    if (isNavigating || showEntrance) return;
 
    setIsNavigating(true);
    setShowEntrance(true);
  };
 
  const handleEntranceComplete = useCallback(() => {
    const bookingUrl = `/customer/booking?staff=${encodeURIComponent(
      s.name
    )}`;
 
    router.push(bookingUrl);
  }, [router, s.name]);
 
  return (
    <>
      <div
        ref={cardRef}
        className={`superstar-card ${visible ? "is-visible" : ""}`}
      >
        <video
          className="superstar-fire"
          src="/videos/fire-border.webm"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
        />
 
        <div className="fire-glow" />
 
        <div className="superstar-content">
          <div className="championship-header">
            <div className="featured-label">
              <span className="live-dot" />
              <span>FEATURED SUPERSTAR</span>
            </div>
 
            <div className="model-badge">{s.model}</div>
          </div>
 
          {/* STAFF IMAGE */}
          <div className="superstar-portrait">
            <div className="portrait-background" />
 
            {!imageError && s.image ? (
              <Image
                src={s.image}
                alt={`${s.name} - Salem Bouncers`}
                fill
                sizes="(max-width: 480px) 100vw, (max-width: 1024px) 50vw, 25vw"
                className="staff-photo"
                onError={() => setImageError(true)}
                priority={typeof s.id === "number" && s.id <= 4}
              />
            ) : (
              <span className="portrait-initials">{initials}</span>
            )}
 
            <div className="portrait-image-overlay" />
 
            <div className="portrait-ring" />
            <div className="portrait-light" />
 
            <div className="portrait-bottom">
              <span>SALEM</span>
              <strong>BOUNCERS</strong>
            </div>
 
            <div className="portrait-corner top-left" />
            <div className="portrait-corner top-right" />
            <div className="portrait-corner bottom-left" />
            <div className="portrait-corner bottom-right" />
          </div>
 
          <div className="superstar-identity">
            <div className="fighter-kicker">
              PROFESSIONAL SECURITY ATHLETE
            </div>
 
            <h3>{s.name}</h3>
 
            <div className="fighter-divider">
              <span />
              <strong>VS</strong>
              <span />
            </div>
 
            <p>{s.service}</p>
          </div>
 
          <div className="superstar-stats">
            <div className="stat-item">
              <strong>{s.height}</strong>
              <span>HEIGHT</span>
              <small>CM</small>
            </div>
 
            <div className="stat-item">
              <strong>{s.weight}</strong>
              <span>WEIGHT</span>
              <small>KG</small>
            </div>
 
            <div className="stat-item">
              <strong>{s.exp}</strong>
              <span>EXPERIENCE</span>
              <small>YEARS</small>
            </div>
          </div>
 
          <div className="fighter-details">
            <span>{s.gender}</span>
            <span>{s.spec}</span>
            <span>{s.lang}</span>
            <span>📍 {s.loc}</span>
          </div>
 
          <div className="superstar-footer">
            <div className="fighter-price">
              <span>FIGHT NIGHT / EVENT PRICE</span>
              <strong>{inr(s.price)}</strong>
            </div>
 
            <div className="fighter-buttons">
              {onView && (
                <button
                  type="button"
                  onClick={() => onView(s)}
                  className="profile-btn"
                >
                  PROFILE
                </button>
              )}
 
              <button
                type="button"
                onClick={handleSelect}
                disabled={isNavigating}
                className="select-btn"
              >
                {isNavigating ? "ENTERING..." : "SELECT"}
                <span>↗</span>
              </button>
            </div>
          </div>
 
          <div className="superstar-bottom-line">
            OFFICIAL SALEM BOUNCERS ROSTER
          </div>
        </div>
 
        <style jsx>{`
          .superstar-card {
            position: relative;
            isolation: isolate;
            overflow: hidden;
            padding: 13px;
            border-radius: 17px;
            background: #080605;
            opacity: 0;
            transform: translateY(65px) scale(0.88);
            filter: blur(8px);
            transition:
              opacity 0.8s ease,
              transform 0.85s cubic-bezier(0.16, 1, 0.3, 1),
              filter 0.8s ease;
            will-change: transform, opacity;
          }
 
          .superstar-card.is-visible {
            opacity: 1;
            transform: translateY(0) scale(1);
            filter: blur(0);
            animation: entranceImpact 0.9s ease both;
          }
 
          @keyframes entranceImpact {
            0% { box-shadow: 0 0 0 transparent; }
            65% {
              box-shadow:
                0 0 35px rgba(255, 80, 0, 0.3),
                0 0 65px rgba(255, 160, 20, 0.15);
            }
            100% { box-shadow: 0 0 15px rgba(255, 100, 0, 0.12); }
          }
 
          .superstar-card:hover {
            transform: translateY(-8px) scale(1.015);
            z-index: 5;
          }
 
          .superstar-fire {
            position: absolute;
            z-index: 0;
            inset: 0;
            width: 100%;
            height: 100%;
            object-fit: fill;
            pointer-events: none;
            opacity: 0.95;
            mix-blend-mode: screen;
            filter: saturate(1.4) brightness(1.15);
            transition: filter 0.4s ease, opacity 0.4s ease;
          }
 
          .superstar-card:hover .superstar-fire {
            opacity: 1;
            filter:
              saturate(2.2)
              brightness(1.8)
              contrast(1.2)
              drop-shadow(0 0 8px #ff4d00);
          }
 
          .fire-glow {
            position: absolute;
            z-index: 0;
            inset: 0;
            border-radius: inherit;
            pointer-events: none;
            box-shadow:
              inset 0 0 12px rgba(255, 87, 0, 0.55),
              0 0 12px rgba(255, 76, 0, 0.2);
            transition: box-shadow 0.4s ease;
          }
 
          .superstar-card:hover .fire-glow {
            box-shadow:
              inset 0 0 22px rgba(255, 87, 0, 0.85),
              0 0 25px rgba(255, 76, 0, 0.7),
              0 0 50px rgba(255, 120, 0, 0.3);
          }
 
          .superstar-content {
            position: relative;
            z-index: 1;
            padding: 13px;
            border: 1px solid rgba(255, 177, 83, 0.35);
            border-radius: 9px;
            background:
              radial-gradient(
                ellipse at 50% 0%,
                rgba(112, 37, 10, 0.3),
                transparent 55%
              ),
              linear-gradient(155deg, #20110b, #0b0908 60%, #130b08);
            color: #fff;
          }
 
          .championship-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 7px;
            margin-bottom: 13px;
          }
 
          .featured-label {
            display: flex;
            align-items: center;
            gap: 7px;
            color: #ffc16e;
            font-size: 9px;
            font-weight: 1000;
            letter-spacing: 1.5px;
          }
 
          .live-dot {
            width: 7px;
            height: 7px;
            flex-shrink: 0;
            border-radius: 50%;
            background: #ff421b;
            box-shadow: 0 0 12px #ff421b;
            animation: livePulse 1s infinite alternate;
          }
 
          @keyframes livePulse {
            to { opacity: 0.45; box-shadow: 0 0 3px #ff421b; }
          }
 
          .model-badge {
            padding: 5px 8px;
            border: 1px solid #a76d2e;
            border-radius: 3px;
            background: rgba(255, 165, 58, 0.08);
            color: #ffd28b;
            font-size: 9px;
            font-weight: 900;
          }
 
          /* PORTRAIT */
 
          .superstar-portrait {
            position: relative;
            display: grid;
            height: 210px;
            overflow: hidden;
            place-items: center;
            border: 1px solid rgba(255, 157, 55, 0.55);
            border-radius: 6px;
            background: #130906;
            isolation: isolate;
          }
 
          .portrait-background {
            position: absolute;
            z-index: -2;
            inset: 0;
            background:
              radial-gradient(
                ellipse at 50% 40%,
                #85320f 0%,
                #421809 35%,
                #1b0c08 70%,
                #080605 100%
              );
          }
 
          .staff-photo {
            z-index: 0;
            object-fit: cover;
            object-position: center 25%;
            transition: transform 0.7s ease, filter 0.5s ease;
          }
 
          .superstar-card:hover .staff-photo {
            transform: scale(1.08);
            filter: brightness(1.12) contrast(1.08);
          }
 
          .portrait-image-overlay {
            position: absolute;
            z-index: 1;
            inset: 0;
            pointer-events: none;
            background:
              linear-gradient(
                to top,
                rgba(8, 6, 5, 0.96),
                rgba(8, 6, 5, 0.08) 42%,
                rgba(8, 6, 5, 0.08)
              ),
              linear-gradient(
                90deg,
                rgba(255, 155, 50, 0.08),
                transparent 40%,
                rgba(255, 155, 50, 0.08)
              );
          }
 
          .portrait-ring {
            position: absolute;
            z-index: 2;
            width: 175px;
            height: 175px;
            border: 1px solid rgba(255, 191, 101, 0.35);
            border-radius: 50%;
            box-shadow:
              0 0 20px rgba(255, 100, 0, 0.2),
              inset 0 0 25px rgba(255, 100, 0, 0.2);
            animation: ringRotate 12s linear infinite;
            pointer-events: none;
          }
 
          @keyframes ringRotate {
            to { transform: rotate(360deg); }
          }
 
          .portrait-light {
            position: absolute;
            z-index: 2;
            width: 150px;
            height: 150px;
            border-radius: 50%;
            background: #ff5700;
            filter: blur(65px);
            opacity: 0.35;
            transition: opacity 0.4s ease;
            pointer-events: none;
          }
 
          .superstar-card:hover .portrait-light {
            opacity: 0.65;
          }
 
          .portrait-initials {
            position: relative;
            z-index: 2;
            color: #fff0d2;
            font-size: clamp(65px, 8vw, 88px);
            font-weight: 1000;
            font-style: italic;
            letter-spacing: -6px;
            text-shadow:
              0 3px 0 #8c320c,
              0 0 15px #ff5a00,
              0 0 35px rgba(255, 91, 0, 0.7);
          }
 
          .portrait-bottom {
            position: absolute;
            z-index: 3;
            right: 0;
            bottom: 0;
            left: 0;
            display: flex;
            justify-content: center;
            gap: 5px;
            padding: 20px 8px 9px;
            background: linear-gradient(transparent, #080605);
            color: #ffcf89;
            font-size: 9px;
            letter-spacing: 3px;
            pointer-events: none;
          }
 
          .portrait-bottom strong { color: #fff; }
 
          .portrait-corner {
            position: absolute;
            z-index: 4;
            width: 18px;
            height: 18px;
            border-color: #ffb94e;
            border-style: solid;
            pointer-events: none;
          }
 
          .top-left {
            top: 7px; left: 7px;
            border-width: 2px 0 0 2px;
          }
 
          .top-right {
            top: 7px; right: 7px;
            border-width: 2px 2px 0 0;
          }
 
          .bottom-left {
            bottom: 7px; left: 7px;
            border-width: 0 0 2px 2px;
          }
 
          .bottom-right {
            right: 7px; bottom: 7px;
            border-width: 0 2px 2px 0;
          }
 
          /* IDENTITY */
 
          .superstar-identity {
            padding: 16px 2px 12px;
            text-align: center;
          }
 
          .fighter-kicker {
            color: #e58a36;
            font-size: 9px;
            font-weight: 900;
            letter-spacing: 2px;
          }
 
          .superstar-identity h3 {
            margin-top: 5px;
            color: #fff4e5;
            font-size: clamp(22px, 2.2vw, 27px);
            font-weight: 1000;
            line-height: 1.15;
            letter-spacing: 0.5px;
            text-transform: uppercase;
            text-shadow: 0 2px 12px rgba(255, 120, 20, 0.3);
            overflow-wrap: anywhere;
          }
 
          .fighter-divider {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 12px;
            margin: 10px 0 7px;
          }
 
          .fighter-divider span {
            width: 48px;
            height: 1px;
            background: linear-gradient(90deg, transparent, #d68a39);
          }
 
          .fighter-divider span:last-child {
            transform: rotate(180deg);
          }
 
          .fighter-divider strong {
            color: #ff9e42;
            font-size: 10px;
            font-style: italic;
          }
 
          .superstar-identity p {
            color: #ffc477;
            font-size: 12px;
            font-weight: 600;
          }
 
          /* STATISTICS */
 
          .superstar-stats {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            border-top: 1px solid rgba(255, 166, 71, 0.3);
            border-bottom: 1px solid rgba(255, 166, 71, 0.3);
            background: rgba(255, 106, 0, 0.07);
          }
 
          .stat-item {
            display: flex;
            min-width: 0;
            flex-direction: column;
            align-items: center;
            gap: 3px;
            padding: 12px 3px;
          }
 
          .stat-item + .stat-item {
            border-left: 1px solid rgba(255, 166, 71, 0.2);
          }
 
          .stat-item strong {
            color: #ffd18a;
            font-size: 22px;
            font-weight: 1000;
            text-shadow: 0 0 12px rgba(255, 128, 0, 0.35);
          }
 
          .stat-item span {
            color: #e4c6a5;
            font-size: 8px;
            font-weight: 900;
            letter-spacing: 1px;
            text-align: center;
          }
 
          .stat-item small {
            color: #a88a71;
            font-size: 8px;
            font-weight: 800;
          }
 
          /* DETAILS */
 
          .fighter-details {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
            margin-top: 13px;
          }
 
          .fighter-details span {
            padding: 6px 8px;
            border: 1px solid rgba(255, 174, 83, 0.22);
            border-radius: 3px;
            background: rgba(255, 255, 255, 0.025);
            color: #e3cdb9;
            font-size: 10px;
            font-weight: 600;
          }
 
          /* FOOTER */
 
          .superstar-footer {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            margin-top: 15px;
            padding-top: 13px;
            border-top: 1px solid rgba(255, 166, 71, 0.25);
          }
 
          .fighter-price {
            display: flex;
            min-width: 0;
            flex-direction: column;
            gap: 3px;
          }
 
          .fighter-price span {
            color: #b9a28d;
            font-size: 8px;
            font-weight: 800;
            letter-spacing: 0.7px;
          }
 
          .fighter-price strong {
            color: #ffd18a;
            font-size: 21px;
            font-weight: 1000;
          }
 
          .fighter-buttons {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
          }
 
          .profile-btn,
          .select-btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
            padding: 10px 11px;
            border-radius: 3px;
            font-size: 9px;
            font-weight: 1000;
            letter-spacing: 0.7px;
            cursor: pointer;
            text-decoration: none;
            transition: all 0.3s ease;
          }
 
          .profile-btn {
            border: 1px solid #a36b36;
            background: transparent;
            color: #ffd29a;
          }
 
          .select-btn {
            border: 1px solid #ffbd54;
            background: linear-gradient(135deg, #ffcb65, #e85a08);
            color: #170b04;
            box-shadow: 0 3px 12px rgba(255, 111, 0, 0.15);
          }
 
          .select-btn:disabled {
            cursor: wait;
            opacity: 0.7;
            transform: none;
          }
 
          .select-btn span { font-size: 13px; }
 
          .profile-btn:hover,
          .select-btn:not(:disabled):hover {
            transform: translateY(-3px);
            box-shadow: 0 0 17px rgba(255, 116, 0, 0.55);
          }
 
          .superstar-bottom-line {
            margin-top: 13px;
            padding-top: 9px;
            border-top: 1px solid rgba(255, 166, 71, 0.12);
            color: #95745b;
            font-size: 8px;
            font-weight: 900;
            letter-spacing: 2px;
            text-align: center;
          }
 
          @media (max-width: 480px) {
            .superstar-card { padding: 11px; }
            .superstar-content { padding: 10px; }
            .superstar-portrait { height: 185px; }
            .fighter-buttons { width: 100%; }
            .fighter-buttons button { flex: 1; }
            .superstar-identity h3 { font-size: 22px; }
          }
 
          @media (prefers-reduced-motion: reduce) {
            .superstar-card,
            .superstar-card.is-visible,
            .superstar-fire,
            .portrait-ring,
            .live-dot,
            .portrait-initials {
              animation: none !important;
              transition: none !important;
              transform: none !important;
              filter: none;
            }
 
            .superstar-card { opacity: 1; }
          }
        `}</style>
      </div>
 
      {showEntrance && (
        <BouncerEntrance
          staffName={s.name}
          gender={s.gender}
          onComplete={handleEntranceComplete}
        />
      )}
    </>
  );
}