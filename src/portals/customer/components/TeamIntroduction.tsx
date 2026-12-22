
"use client";

import { useEffect, useState } from "react";

const teamMembers = [
  {
    id: 1,
    number: "01",
    name: "Team Member 01",
    role: "Head of Security",
    image: "https://gauravsecurity.com/img/croud.png",
    description:
      "Leading our team with discipline, responsibility and professional security experience. Dedicated to maintaining high standards of safety and protection.",
    experience: "Leadership & Security Management",
  },
  {
    id: 2,
    number: "02",
    name: "Team Member 02",
    role: "VIP Protection",
    image: "https://activespartans.com/images/bouncer.png",
    description:
      "Dedicated to professional personal protection and VIP security services. Focused on privacy, awareness and dependable protection.",
    experience: "VIP & Personal Protection",
  },
  {
    id: 3,
    number: "03",
    name: "Team Member 03",
    role: "Elite Bouncer",
    image: "https://bouncerprotectionforce.odoo.com/web/image/563-d0d88dd4/ChatGPT%20Image%20Aug%2012%2C%202025%2C%2004_20_31%20PM.webp",
    description:
      "Providing dependable security with strength, alertness and discipline. Ready to handle challenging assignments professionally.",
    experience: "Venue & Entry Security",
  },
  {
    id: 4,
    number: "04",
    name: "Team Member 04",
    role: "Event Security",
    image: "https://static.wixstatic.com/media/ffc353_4cedca3f2b1348feb37f1fe5df5e85ed~mv2.webp/v1/fill/w_740%2Ch_530%2Cal_c%2Cq_85%2Cenc_avif%2Cquality_auto/Entertainment%20%26%20Art%20Security%20Security%20Guard.webp",
    description:
      "Maintaining a safe and organised environment at events. Supporting event organisers and guests with professional security assistance.",
    experience: "Event & Venue Security",
  },
  {
    id: 5,
    number: "05",
    name: "Team Member 05",
    role: "Lady Bouncer",
    image: "https://assets.st-note.com/production/uploads/images/213417502/d03b4b0d20eb78defaafb69f0bb2a03d.png",
    description:
      "Providing professional female security support with confidence, awareness and care. Helping create a safe and comfortable environment for guests.",
    experience: "Female Security Services",
  },
  {
    id: 6,
    number: "06",
    name: "Team Member 06",
    role: "Personal Security",
    image: "https://backend.home-staff.org/attachments/867/ojtueR23AQMc873A5wFZrfrrf.png",
    description:
      "Focused on individual safety, privacy and professional protection. Providing attentive support for personal security assignments.",
    experience: "Personal Protection",
  },
  {
    id: 7,
    number: "07",
    name: "Team Member 07",
    role: "Crowd Management",
    image: "https://westbengalsecurityservice.com/_next/image?q=75&url=%2F_next%2Fstatic%2Fmedia%2Fbodyguard.a0661b05.png&w=3840",
    description:
      "Helping events remain organised, controlled and secure. Supporting safe movement and crowd coordination.",
    experience: "Crowd & Event Management",
  },
  {
    id: 8,
    number: "08",
    name: "Team Member 08",
    role: "Security Officer",
    image: "https://www.campseg.com/img/latest-project/seguranca_eletronica.jpg",
    description:
      "Committed to alertness, teamwork and reliable security service. Focused on professional conduct and safety procedures.",
    experience: "Security Operations",
  },
  {
    id: 9,
    number: "09",
    name: "Team Member 09",
    role: "Event Protection",
    image: "https://assets.castingprod.com/generated-images/43600988-122a-42b2-968a-4ad176a9e577.png",
    description:
      "Supporting safe and smooth event experiences for every guest. Working with the event team to maintain a secure environment.",
    experience: "Event Protection",
  },
  {
    id: 10,
    number: "10",
    name: "Team Member 10",
    role: "Elite Security",
    image: "https://vigilanttiger.com/content/uploads/2019/09/security-stillframe.jpg",
    description:
      "Bringing professionalism, discipline and dedication to every assignment. Committed to dependable security and teamwork.",
    experience: "Professional Security Services",
  },
];

type TeamMember = (typeof teamMembers)[number];

export default function TeamIntroduction() {
  const [selectedMember, setSelectedMember] =
    useState<TeamMember | null>(null);

  const [paused, setPaused] = useState(false);
  const [reverse, setReverse] = useState(false);

  // Close popup using Escape key and prevent background scrolling.
  useEffect(() => {
    if (!selectedMember) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedMember(null);
      }
    };

    document.addEventListener("keydown", handleEscape);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [selectedMember]);

  const openProfile = (member: TeamMember) => {
    setSelectedMember(member);
    setPaused(true);
  };

  const closeProfile = () => {
    setSelectedMember(null);
    setPaused(false);
  };

  return (
    <section
      id="team-introduction"
      className="team-intro-section"
    >
      {/* BACKGROUND GLOW */}
      <div className="team-glow team-glow-one" />
      <div className="team-glow team-glow-two" />

      <div className="team-intro-container">

        {/* SECTION HEADING */}
        <div className="team-intro-heading">
          <span className="team-eyebrow">
            STRENGTH · DISCIPLINE · TEAMWORK
          </span>

          <h2>
            INTRODUCING <span>OUR TEAM</span>
          </h2>

          <p>
            Meet the professionals behind your safety and protection.
          </p>

          <div className="team-heading-line" />
        </div>

        {/* TEAM CAROUSEL */}
        <div className="team-carousel-shell">
          <div
            className={`team-marquee ${
              paused ? "is-paused" : ""
            } ${reverse ? "is-reversed" : ""}`}
          >
            <div className="team-track">

              {/* ORIGINAL CARDS */}
              <div className="team-card-group">
                {teamMembers.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    className="team-card team-card-button"
                    onClick={() => openProfile(member)}
                    aria-label={`View ${member.name} profile`}
                  >
                    <div className="team-card-inner">

                      <div className="team-card-face team-card-front">
                        <div className="team-card-border" />
                        <div className="team-card-shine" />

                        <span className="team-card-number">
                          {member.number}
                        </span>

                        {/* PROFILE IMAGE */}
                        <div className="team-card-image">
                          <img
                            src={member.image}
                            alt={`${member.role} profile`}
                            loading="lazy"
                          />

                          <div className="team-image-overlay" />

                          <span className="team-image-caption">
                            {member.role}
                          </span>
                        </div>

                        {/* PROFILE INFORMATION */}
                        <div className="team-card-info">
                          <span className="team-card-label">
                            SALEM BOUNCERS
                          </span>

                          <h3>{member.name}</h3>

                          <p>{member.role}</p>
                        </div>

                        <span className="team-card-hint">
                          VIEW PROFILE <span>↗</span>
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              {/* DUPLICATE CARDS FOR INFINITE CAROUSEL */}
              <div
                className="team-card-group"
                aria-hidden="true"
              >
                {teamMembers.map((member) => (
                  <div
                    key={`duplicate-${member.id}`}
                    className="team-card"
                  >
                    <div className="team-card-inner">
                      <div className="team-card-face team-card-front">
                        <div className="team-card-border" />
                        <div className="team-card-shine" />

                        <span className="team-card-number">
                          {member.number}
                        </span>

                        <div className="team-card-image">
                          <img
                            src={member.image}
                            alt=""
                            loading="lazy"
                          />

                          <div className="team-image-overlay" />

                          <span className="team-image-caption">
                            {member.role}
                          </span>
                        </div>

                        <div className="team-card-info">
                          <span className="team-card-label">
                            SALEM BOUNCERS
                          </span>

                          <h3>{member.name}</h3>

                          <p>{member.role}</p>
                        </div>

                        <span className="team-card-hint">
                          TEAM PROFILE
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

            </div>
          </div>
        </div>

        {/* CAROUSEL CONTROLS */}
        <div className="team-carousel-controls">

          <button
            type="button"
            onClick={() => setReverse((current) => !current)}
          >
            <span className="team-arrow">←</span>
            REVERSE
          </button>

          <button
            type="button"
            className="team-play-button"
            onClick={() => setPaused((current) => !current)}
          >
            {paused ? "▶ PLAY" : "Ⅱ PAUSE"}
          </button>

          <button
            type="button"
            onClick={() => setReverse((current) => !current)}
          >
            NEXT
            <span className="team-arrow">→</span>
          </button>

        </div>
      </div>

      {/* =====================================
          TEAM MEMBER PROFILE POPUP MODAL
      ===================================== */}
      {selectedMember && (
        <div
          className="team-modal-overlay"
          onClick={closeProfile}
        >
          <div
            className="team-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="team-modal-name"
            onClick={(event) => event.stopPropagation()}
          >
            {/* CLOSE BUTTON */}
            <button
              type="button"
              className="team-modal-close"
              onClick={closeProfile}
              aria-label="Close profile"
            >
              ×
            </button>

            {/* LEFT: PROFILE IMAGE */}
            <div className="team-modal-image">
              <img
                src={selectedMember.image}
                alt={`${selectedMember.name} - ${selectedMember.role}`}
              />

              <div className="team-modal-image-overlay" />

              <span className="team-modal-image-number">
                {selectedMember.number}
              </span>

              <span className="team-modal-image-caption">
                SALEM BOUNCERS
              </span>
            </div>

            {/* RIGHT: PROFILE DETAILS */}
            <div className="team-modal-content">

              <span className="team-modal-label">
                OUR PROFESSIONAL TEAM
              </span>

              <h2 id="team-modal-name">
                {selectedMember.name}
              </h2>

              <h3>{selectedMember.role}</h3>

              <div className="team-modal-line" />

              <p className="team-modal-description">
                {selectedMember.description}
              </p>

              <div className="team-modal-experience">
                <span>AREA OF EXPERTISE</span>
                <strong>{selectedMember.experience}</strong>
              </div>

              <div className="team-modal-footer">
                <span>
                  STRENGTH · DISCIPLINE · TRUST
                </span>

                <span>
                  PROFILE {selectedMember.number}
                </span>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* =====================================
          COMPONENT CSS
      ===================================== */}
      <style jsx>{`

        /* MAIN SECTION */

        .team-intro-section {
          position: relative;
          isolation: isolate;
          width: 100%;
          padding: 55px 0 40px;
          overflow: hidden;
          color: #faf9f6;

          background:
            radial-gradient(
              ellipse at 50% 48%,
              #29251b 0%,
              transparent 48%
            ),
            linear-gradient(
              135deg,
              #111111 0%,
              #202020 48%,
              #111111 100%
            );
        }

        .team-intro-container {
          position: relative;
          z-index: 2;
          width: 100%;
        }

        /* BACKGROUND GLOW */

        .team-glow {
          position: absolute;
          z-index: -1;
          width: 380px;
          height: 380px;
          border-radius: 50%;
          background: #e6b325;
          filter: blur(100px);
          opacity: 0.13;
          pointer-events: none;
        }

        .team-glow-one {
          top: 15%;
          left: -180px;
        }

        .team-glow-two {
          right: -180px;
          bottom: 0;
        }

        /* HEADING */

        .team-intro-heading {
          padding: 0 20px;
          margin-bottom: 30px;
          text-align: center;
        }

        .team-eyebrow {
          color: #e6b325;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 4px;
        }

        .team-intro-heading h2 {
          margin-top: 10px;
          font-size: clamp(27px, 4vw, 43px);
          line-height: 1.15;
          font-weight: 800;
          letter-spacing: 2px;
        }

        .team-intro-heading h2 span {
          color: #e6b325;
        }

        .team-intro-heading p {
          margin-top: 10px;
          color: #bdbdbd;
          font-size: 13px;
          letter-spacing: 0.5px;
        }

        .team-heading-line {
          width: 65px;
          height: 2px;
          margin: 18px auto 0;
          background: linear-gradient(
            90deg,
            transparent,
            #e6b325,
            transparent
          );
        }

        /* CAROUSEL */

        .team-carousel-shell {
          width: 100%;
          overflow: hidden;
          padding: 10px 0 20px;
        }

        .team-marquee {
          width: 100%;
          overflow: hidden;
        }

        .team-track {
          display: flex;
          width: max-content;
          gap: 22px;
          animation: team-scroll 65s linear infinite;
          will-change: transform;
        }

        .team-marquee.is-paused .team-track {
          animation-play-state: paused;
        }

        .team-marquee.is-reversed .team-track {
          animation-direction: reverse;
        }

        .team-card-group {
          display: flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 22px;
        }

        /* INDIVIDUAL CARD */

        .team-card {
          position: relative;
          display: block;
          flex: 0 0 250px;
          width: 250px;
          height: 500px;
          padding: 0;
          border: 0;
          border-radius: 17px;
          background: transparent;
          text-align: left;
        }

        .team-card-button {
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }

        .team-card-inner {
          position: relative;
          width: 100%;
          height: 100%;
        }

        .team-card-face {
          position: absolute;
          inset: 0;
          overflow: hidden;
          border: 1px solid rgba(230, 179, 37, 0.8);
          border-radius: 17px;

          background:
            linear-gradient(
              145deg,
              rgba(255, 255, 255, 0.12),
              transparent 35%
            ),
            linear-gradient(
              160deg,
              #393939,
              #171717 70%,
              #252016
            );

          box-shadow:
            0 12px 35px rgba(0, 0, 0, 0.4),
            inset 0 0 22px rgba(230, 179, 37, 0.07);
        }

        .team-card-border {
          position: absolute;
          z-index: 5;
          inset: 7px;
          border: 1px solid rgba(230, 179, 37, 0.3);
          border-radius: 12px;
          pointer-events: none;
        }

        .team-card-shine {
          position: absolute;
          z-index: 4;
          top: -30%;
          left: -90%;
          width: 65%;
          height: 160%;
          transform: rotate(22deg);

          background: linear-gradient(
            90deg,
            transparent,
            rgba(255, 255, 255, 0.22),
            transparent
          );

          transition: left 900ms ease;
          pointer-events: none;
        }

        .team-card-button:hover .team-card-shine {
          left: 140%;
        }

        .team-card-button:hover .team-card-face {
          border-color: #e6b325;
          box-shadow:
            0 0 25px rgba(230, 179, 37, 0.2),
            0 15px 35px rgba(0, 0, 0, 0.5);
        }

        .team-card-number {
          position: absolute;
          z-index: 6;
          top: 19px;
          left: 19px;
          color: #e6b325;
          font-size: 18px;
          font-weight: 800;
          letter-spacing: 2px;
        }

        /* CARD PROFILE PHOTO */

        .team-card-image {
          position: absolute;
          inset: 54px 14px 164px;
          overflow: hidden;
          border: 1px solid rgba(230, 179, 37, 0.35);
          border-radius: 10px;

          background:
            radial-gradient(
              circle at 50% 35%,
              #555044,
              transparent 55%
            ),
            linear-gradient(145deg, #303030, #141414);
        }

        .team-card-image img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
          transition: transform 700ms ease;
        }

        .team-card-button:hover .team-card-image img {
          transform: scale(1.04);
        }

        .team-image-overlay {
          position: absolute;
          inset: 0;

          background: linear-gradient(
            to top,
            rgba(0, 0, 0, 0.82),
            rgba(0, 0, 0, 0.02) 70%
          );
        }

        .team-image-caption {
          position: absolute;
          right: 12px;
          bottom: 12px;
          left: 12px;
          color: #f5d77d;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.5px;
          text-transform: uppercase;
          text-align: center;
        }

        /* CARD INFORMATION */

        .team-card-info {
          position: absolute;
          right: 18px;
          bottom: 52px;
          left: 18px;
          z-index: 6;

          min-height: 78px;
          display: flex;
          flex-direction: column;
          justify-content: center;

          padding: 8px 0;
          border-top: 1px solid rgba(230, 179, 37, 0.35);
          text-align: left;
        }

        .team-card-label {
          color: #e6b325;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 2px;
        }

        .team-card-info h3 {
          margin-top: 6px;
          color: #faf9f6;
          font-size: 19px;
          font-weight: 800;
          line-height: 1.2;
          overflow-wrap: anywhere;
        }

        .team-card-info p {
          margin-top: 5px;
          color: #d2bd80;
          font-size: 11px;
          line-height: 1.35;
          letter-spacing: 0.8px;
        }

        .team-card-hint {
          position: absolute;
          z-index: 6;
          right: 18px;
          bottom: 19px;
          left: 18px;

          color: #b6a26c;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 1.5px;
        }

        .team-card-hint span {
          color: #e6b325;
          font-size: 13px;
        }

        /* CAROUSEL CONTROLS */

        .team-carousel-controls {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 25px;
          padding: 5px 16px 0;
        }

        .team-carousel-controls button {
          display: flex;
          align-items: center;
          gap: 9px;

          color: #e6b325;
          background: transparent;
          border: 1px solid rgba(230, 179, 37, 0.35);
          border-radius: 30px;
          padding: 10px 16px;

          font-size: 10px;
          font-weight: 700;
          letter-spacing: 1.5px;

          transition: all 250ms ease;
          cursor: pointer;
        }

        .team-carousel-controls button:hover {
          color: #111111;
          background: #e6b325;
          box-shadow: 0 0 20px rgba(230, 179, 37, 0.25);
        }

        .team-carousel-controls .team-play-button {
          min-width: 105px;
          justify-content: center;
          background: rgba(230, 179, 37, 0.1);
        }

        .team-arrow {
          font-size: 17px;
        }

        /* =====================================
           POPUP MODAL
        ===================================== */

        .team-modal-overlay {
          position: fixed;
          inset: 0;
          z-index: 9999;

          display: flex;
          align-items: center;
          justify-content: center;

          padding: 20px;

          background: rgba(0, 0, 0, 0.86);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);

          animation: modalFadeIn 0.3s ease;
        }

        .team-modal {
          position: relative;

          display: grid;
          grid-template-columns: 0.9fr 1.1fr;

          width: min(760px, 100%);
          max-height: 85vh;
          overflow: auto;

          border: 1px solid #e6b325;
          border-radius: 18px;

          background: linear-gradient(
            145deg,
            #292929,
            #111111
          );

          box-shadow:
            0 0 45px rgba(230, 179, 37, 0.2),
            0 25px 80px rgba(0, 0, 0, 0.65);

          animation: modalSlideIn 0.35s ease;
        }

        /* MODAL CLOSE */

        .team-modal-close {
          position: absolute;
          top: 12px;
          right: 15px;
          z-index: 10;

          display: flex;
          align-items: center;
          justify-content: center;

          width: 38px;
          height: 38px;

          border: 1px solid rgba(230, 179, 37, 0.6);
          border-radius: 50%;

          color: #e6b325;
          background: #111111;

          font-size: 26px;
          line-height: 1;

          cursor: pointer;
          transition: all 250ms ease;
        }

        .team-modal-close:hover {
          color: #111111;
          background: #e6b325;
          transform: rotate(90deg);
        }

        /* MODAL IMAGE */

        .team-modal-image {
          position: relative;
          min-height: 380px;
          overflow: hidden;
          background: #1b1b1b;
        }

        .team-modal-image img {
          display: block;
          width: 100%;
          height: 100%;
          min-height: 380px;
          object-fit: cover;
          object-position: center;
        }

        .team-modal-image-overlay {
          position: absolute;
          inset: 0;

          background: linear-gradient(
            to top,
            rgba(0, 0, 0, 0.85),
            transparent 60%
          );
        }

        .team-modal-image-number {
          position: absolute;
          top: 22px;
          left: 22px;

          color: #e6b325;
          font-size: 22px;
          font-weight: 800;
          letter-spacing: 2px;
        }

        .team-modal-image-caption {
          position: absolute;
          bottom: 25px;
          left: 22px;

          color: #f5d77d;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 3px;
        }

        /* MODAL PROFILE DETAILS */

        .team-modal-content {
          display: flex;
          flex-direction: column;
          justify-content: center;

          padding: 42px 30px;
        }

        .team-modal-label {
          color: #e6b325;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 2px;
        }

        .team-modal-content h2 {
          margin-top: 18px;
          color: #faf9f6;
          font-size: 30px;
          font-weight: 800;
          line-height: 1.2;
        }

        .team-modal-content h3 {
          margin-top: 9px;
          color: #e6b325;
          font-size: 15px;
          font-weight: 700;
          letter-spacing: 1px;
        }

        .team-modal-line {
          width: 55px;
          height: 2px;
          margin: 22px 0;
          background: #e6b325;
        }

        .team-modal-description {
          color: #d6d6d6;
          font-size: 13px;
          line-height: 1.9;
        }

        .team-modal-experience {
          display: flex;
          flex-direction: column;
          gap: 8px;

          margin-top: 25px;
          padding: 15px;

          border: 1px solid rgba(230, 179, 37, 0.3);
          border-radius: 9px;

          background: rgba(230, 179, 37, 0.06);
        }

        .team-modal-experience span {
          color: #b6a26c;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 2px;
        }

        .team-modal-experience strong {
          color: #f5d77d;
          font-size: 12px;
          font-weight: 600;
        }

        .team-modal-footer {
          display: flex;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;

          margin-top: 30px;
          padding-top: 16px;

          border-top: 1px solid rgba(230, 179, 37, 0.25);
        }

        .team-modal-footer span {
          color: #a9945b;
          font-size: 8px;
          font-weight: 700;
          letter-spacing: 1px;
        }

        /* MODAL ANIMATIONS */

        @keyframes modalFadeIn {
          from {
            opacity: 0;
          }

          to {
            opacity: 1;
          }
        }

        @keyframes modalSlideIn {
          from {
            opacity: 0;
            transform: translateY(25px) scale(0.97);
          }

          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        /* CAROUSEL ANIMATION */

        @keyframes team-scroll {
          from {
            transform: translateX(0);
          }

          to {
            transform: translateX(-50%);
          }
        }

        /* TABLET */

        @media (max-width: 768px) {
          .team-modal {
            width: min(650px, 100%);
          }

          .team-modal-content {
            padding: 35px 24px;
          }

          .team-modal-content h2 {
            font-size: 25px;
          }
        }

        /* MOBILE */

        @media (max-width: 600px) {
          .team-intro-section {
            padding: 32px 0 27px;
          }

          .team-intro-heading {
            margin-bottom: 20px;
          }

          .team-eyebrow {
            font-size: 9px;
            letter-spacing: 2px;
          }

          .team-intro-heading p {
            font-size: 11px;
          }

          .team-card {
            flex-basis: 220px;
            width: 220px;
            height: 440px;
          }

          .team-track,
          .team-card-group {
            gap: 15px;
          }

          .team-card-image {
            inset: 50px 13px 145px;
          }

          .team-card-info {
            right: 16px;
            bottom: 48px;
            left: 16px;
            min-height: 72px;
          }

          .team-card-info h3 {
            font-size: 17px;
          }

          .team-card-info p {
            font-size: 10px;
          }

          .team-carousel-controls {
            gap: 8px;
          }

          .team-carousel-controls button {
            padding: 9px 11px;
            font-size: 9px;
          }

          /* MOBILE POPUP */

          .team-modal-overlay {
            padding: 14px;
          }

          .team-modal {
            display: flex;
            flex-direction: column;

            width: min(390px, 100%);
            max-height: 88vh;
            overflow-y: auto;
          }

          .team-modal-image {
            flex: 0 0 250px;
            height: 250px;
            min-height: 250px;
          }

          .team-modal-image img {
            height: 250px;
            min-height: 250px;
            object-position: center 30%;
          }

          .team-modal-content {
            padding: 25px 22px;
          }

          .team-modal-content h2 {
            margin-top: 12px;
            font-size: 24px;
          }

          .team-modal-content h3 {
            font-size: 13px;
          }

          .team-modal-line {
            margin: 16px 0;
          }

          .team-modal-description {
            font-size: 12px;
          }

          .team-modal-footer {
            margin-top: 20px;
          }
        }

        /* REDUCED MOTION */

        @media (prefers-reduced-motion: reduce) {
          .team-track {
            animation-duration: 120s;
          }

          .team-modal-overlay,
          .team-modal {
            animation: none;
          }
        }

      `}</style>
    </section>
  );
}