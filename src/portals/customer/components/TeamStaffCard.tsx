
"use client";

import { useEffect, useState } from "react";
import type { Staff } from "@/types";

export default function TeamStaffCard({ s }: { s: Staff }) {
  const [showProfile, setShowProfile] = useState(false);

  const closeProfile = () => setShowProfile(false);

  useEffect(() => {
    if (!showProfile) return;

    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeProfile();
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = oldOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [showProfile]);

  const initials = s.name
    .split(" ")
    .map((word) => word.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const image = s.model?.trim();

  return (
    <>
      {/* STAFF CARD */}

      <button
        type="button"
        className="editorial-card"
        onClick={() => setShowProfile(true)}
        aria-label={`View ${s.name} profile`}
      >
        <div className="card-top">
          <span>SALEM BOUNCERS</span>
          <span>NO. {String(s.id).padStart(2, "0")}</span>
        </div>

        <div className="card-photo">
          {image ? (
            <img src={image} alt={s.name} />
          ) : (
            <div className="card-placeholder">{initials}</div>
          )}

          <span className="photo-tag">PROFESSIONAL TEAM</span>
        </div>

        <div className="card-information">
          <p className="card-service">{s.service}</p>
          <h3>{s.name}</h3>
          <div className="card-separator" />

          <div className="card-footer">
            <span>{s.exp} YEARS EXPERIENCE</span>
            <span className="card-arrow">↗</span>
          </div>
        </div>
      </button>

      {/* PROFILE POPUP */}

      {showProfile && (
        <div
          className="profile-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeProfile();
          }}
        >
          <div
            className="profile-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`${s.name} profile`}
          >
            <button
              type="button"
              className="close-button"
              onClick={closeProfile}
              aria-label="Close profile"
            >
              ×
            </button>

            {/* LEFT IMAGE */}

            <div className="profile-left">
              <div className="portrait-heading">SALEM BOUNCERS</div>

              <div className="portrait-frame">
                {image ? (
                  <img src={image} alt={s.name} />
                ) : (
                  <div className="profile-placeholder">{initials}</div>
                )}
              </div>

              <div className="portrait-footer">
                <span>OFFICIAL TEAM PROFILE</span>
                <span>NO. {s.id}</span>
              </div>
            </div>

            {/* RIGHT DETAILS */}

            <div className="profile-right">
              <p className="profile-label">
                MEET OUR PROFESSIONAL TEAM
              </p>

              <h2>{s.name}</h2>
              <p className="profile-service">{s.service}</p>
              <div className="profile-divider" />

              <p className="profile-description">
                A dedicated professional committed to discipline,
                responsibility and reliable security services for
                every event.
              </p>

              <div className="details-grid">
                <div className="detail-item">
                  <span>EXPERIENCE</span>
                  <strong>{s.exp} Years</strong>
                </div>

                <div className="detail-item">
                  <span>GENDER</span>
                  <strong>{s.gender || "Not specified"}</strong>
                </div>

                <div className="detail-item">
                  <span>HEIGHT</span>
                  <strong>{s.height ? `${s.height} cm` : "Not specified"}</strong>
                </div>

                <div className="detail-item">
                  <span>WEIGHT</span>
                  <strong>{s.weight ? `${s.weight} kg` : "Not specified"}</strong>
                </div>

                <div className="detail-item">
                  <span>LOCATION</span>
                  <strong>{s.loc || "Not specified"}</strong>
                </div>

                <div className="detail-item">
                  <span>SERVICE</span>
                  <strong>{s.service}</strong>
                </div>
              </div>

              <div className="extra-detail">
                <span>SPECIALIZATION</span>
                <p>{s.spec || "Professional Security Services"}</p>
              </div>

              <div className="extra-detail">
                <span>LANGUAGES</span>
                <p>{s.lang || "Not specified"}</p>
              </div>

              {s.mobile && (
                <div className="extra-detail">
                  <span>MOBILE</span>
                  <p>{s.mobile}</p>
                </div>
              )}

              {s.email && (
                <div className="extra-detail">
                  <span>EMAIL</span>
                  <p>{s.email}</p>
                </div>
              )}

              <a
                href={`/customer/booking?staff=${encodeURIComponent(String(s.id))}`}
                className="booking-button"
              >
                <span>BOOK THIS PROFESSIONAL</span>
                <span>↗</span>
              </a>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        /* BLACK AND GOLD STAFF CARD */

        .editorial-card {
          position: relative;
          display: block;
          width: 100%;
          padding: 12px;
          overflow: hidden;
          color: #faf9f6;
          text-align: left;
          background: #111111;
          border: 1px solid #8a681d;
          cursor: pointer;
          transition: transform 0.3s ease, border-color 0.3s ease;
        }

        .editorial-card:hover {
          transform: translateY(-6px);
          border-color: #e6b325;
        }

        .card-top {
          display: flex;
          justify-content: space-between;
          padding: 7px 3px 14px;
          color: #e6b325;
          font-size: 9px;
          letter-spacing: 2px;
        }

        .card-photo {
          position: relative;
          width: 100%;
          height: 290px;
          overflow: hidden;
          background: #222;
          border: 1px solid #59451c;
        }

        .card-photo img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center 30%;
          transition: transform 0.4s ease;
        }

        .editorial-card:hover .card-photo img {
          transform: scale(1.04);
        }

        .card-placeholder,
        .profile-placeholder {
          display: flex;
          width: 100%;
          height: 100%;
          align-items: center;
          justify-content: center;
          color: #e6b325;
          background: #292929;
          font-family: Georgia, serif;
          font-size: 65px;
        }

        .photo-tag {
          position: absolute;
          bottom: 12px;
          left: 12px;
          padding: 8px 10px;
          color: #111;
          background: #e6b325;
          font-size: 8px;
          letter-spacing: 2px;
        }

        .card-information {
          padding: 19px 5px 8px;
        }

        .card-service {
          margin: 0 0 9px;
          color: #e6b325;
          font-size: 10px;
          letter-spacing: 2px;
          text-transform: uppercase;
        }

        .card-information h3 {
          margin: 0;
          color: #faf9f6;
          font-family: Georgia, serif;
          font-size: 27px;
          font-weight: 400;
          line-height: 1.2;
        }

        .card-separator {
          height: 1px;
          margin: 18px 0;
          background: #80601e;
        }

        .card-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          color: #c7b989;
          font-size: 9px;
          letter-spacing: 1.5px;
        }

        .card-arrow {
          color: #e6b325;
          font-size: 23px;
          transition: transform 0.3s ease;
        }

        .editorial-card:hover .card-arrow {
          transform: translate(4px, -4px);
        }

        .editorial-card::before,
        .editorial-card::after {
          position: absolute;
          z-index: 2;
          width: 24px;
          height: 24px;
          content: "";
          pointer-events: none;
        }

        .editorial-card::before {
          top: 5px;
          left: 5px;
          border-top: 2px solid #e6b325;
          border-left: 2px solid #e6b325;
        }

        .editorial-card::after {
          right: 5px;
          bottom: 5px;
          border-right: 2px solid #e6b325;
          border-bottom: 2px solid #e6b325;
        }

        /* POPUP */

        .profile-overlay {
          position: fixed;
          inset: 0;
          z-index: 999999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          overflow-y: auto;
          background: rgba(0, 0, 0, 0.86);
          backdrop-filter: blur(8px);
          isolation: isolate;
        }

        .profile-modal {
          position: relative;
          display: grid;
          grid-template-columns: 0.85fr 1.15fr;
          width: 90%;
          max-width: 850px;
          max-height: 80vh;
          min-height: 480px;
          overflow-y: auto;
          background: #111111;
          border: 1px solid #8a681d;
          box-shadow: 0 25px 90px #000;
          animation: popupOpen 0.3s ease;
        }

        @keyframes popupOpen {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .close-button {
          position: absolute;
          top: 12px;
          right: 13px;
          z-index: 10;
          width: 38px;
          height: 38px;
          color: #e6b325;
          background: #292929;
          border: 1px solid #8a681d;
          font-size: 27px;
          cursor: pointer;
        }

        .close-button:hover {
          color: #fff;
          background: #8a681d;
        }

        /* LEFT PORTRAIT */

        .profile-left {
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding: 25px;
          background: #191919;
        }

        .portrait-heading {
          margin-bottom: 13px;
          color: #e6b325;
          font-size: 10px;
          letter-spacing: 3px;
        }

        .portrait-frame {
          height: 390px;
          padding: 8px;
          border: 1px solid #a58a48;
        }

        .portrait-frame img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center 30%;
        }

        .portrait-footer {
          display: flex;
          justify-content: space-between;
          margin-top: 13px;
          color: #c7b989;
          font-size: 8px;
          letter-spacing: 1px;
        }

        /* RIGHT DETAILS */

        .profile-right {
          padding: 48px 32px 28px;
          color: #faf9f6;
        }

        .profile-label {
          margin: 0 0 14px;
          color: #e6b325;
          font-size: 9px;
          letter-spacing: 2px;
        }

        .profile-right h2 {
          margin: 0;
          color: #faf9f6;
          font-family: Georgia, serif;
          font-size: clamp(28px, 3vw, 42px);
          font-weight: 400;
          line-height: 1.1;
        }

        .profile-service {
          margin-top: 10px;
          color: #e6b325;
          font-size: 11px;
          letter-spacing: 1.5px;
          text-transform: uppercase;
        }

        .profile-divider {
          width: 55px;
          height: 2px;
          margin: 18px 0;
          background: #e6b325;
        }

        .profile-description {
          color: #bbb;
          font-size: 12px;
          line-height: 1.7;
        }

        .details-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 15px 12px;
          margin: 22px 0;
        }

        .detail-item {
          display: flex;
          flex-direction: column;
          gap: 6px;
          padding-bottom: 9px;
          border-bottom: 1px solid #59451c;
        }

        .detail-item span,
        .extra-detail span {
          color: #c7b989;
          font-size: 8px;
          letter-spacing: 1.5px;
        }

        .detail-item strong {
          color: #faf9f6;
          font-size: 12px;
          font-weight: 500;
          overflow-wrap: anywhere;
        }

        .extra-detail {
          margin-top: 13px;
        }

        .extra-detail p {
          margin-top: 6px;
          color: #ddd;
          font-size: 12px;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .booking-button {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-top: 20px;
          padding: 14px 16px;
          color: #111;
          background: #e6b325;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 1.5px;
          text-decoration: none;
          transition: background 0.3s ease;
        }

        .booking-button:hover {
          background: #faf9f6;
        }

        .booking-button span:last-child {
          font-size: 18px;
        }

        /* RESPONSIVE */

        @media (max-width: 760px) {
          .card-photo {
            height: 240px;
          }

          .profile-overlay {
            align-items: flex-start;
            padding: 12px;
          }

          .profile-modal {
            grid-template-columns: 1fr;
            width: 100%;
            max-width: 480px;
            max-height: none;
            min-height: auto;
          }

          .profile-left {
            padding: 22px;
          }

          .portrait-frame {
            height: 330px;
          }

          .profile-right {
            padding: 30px 23px;
          }

          .profile-right h2 {
            font-size: 34px;
          }
        }

        @media (max-width: 380px) {
          .details-grid {
            grid-template-columns: 1fr;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .editorial-card,
          .card-photo img,
          .profile-modal {
            animation: none;
            transition: none;
          }
        }
      `}</style>
    </>
  );
}