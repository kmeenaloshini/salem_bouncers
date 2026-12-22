
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import "./TeamsHero.css";

const services = [
  {
    number: "01",
    title: "ELITE BOUNCERS",
    shortTitle: "Elite Bouncers",
    subtitle: "Professional strength. Disciplined protection.",
    image: "/teams/elite-bouncers.jpg",
  },
  {
    number: "02",
    title: "VIP PROTECTION",
    shortTitle: "VIP Protection",
    subtitle: "Personal security for VIPs and celebrities.",
    image: "/teams/vip-protection.jpg",
  },
  {
    number: "03",
    title: "EVENT SECURITY",
    shortTitle: "Event Security",
    subtitle: "Reliable security for every occasion.",
    image: "/teams/event-security.jpg",
  },
  {
    number: "04",
    title: "LADY BOUNCERS",
    shortTitle: "Lady Bouncers",
    subtitle: "Professional female security personnel.",
    image: "/teams/lady-bouncers.jpg",
  },
  {
    number: "05",
    title: "WEDDING SECURITY",
    shortTitle: "Wedding Security",
    subtitle: "Safe and seamless wedding celebrations.",
    image: "/teams/wedding-security.jpg",
  },
  {
    number: "06",
    title: "OUR TEAM",
    shortTitle: "Our Team",
    subtitle: "One team. One standard. Complete commitment.",
    image: "/teams/our-strength.jpg",
  },
];

export default function TeamHero() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;

    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % services.length);
    }, 4500);

    return () => window.clearInterval(timer);
  }, [paused]);

  const previousSlide = () => {
    setActive((current) => (current - 1 + services.length) % services.length);
  };

  const nextSlide = () => {
    setActive((current) => (current + 1) % services.length);
  };

  return (
    <section className="team-hero">
      {/* Animated background */}
      <div className="hero-motion-bg" />
      <div className="hero-grid" />
      <div className="hero-particles" />

      <div className="hero-3d-world">
        <div className="hero-orbit orbit-one" />
        <div className="hero-orbit orbit-two" />
        <div className="hero-orbit orbit-three" />
        <div className="hero-energy-core" />
      </div>

      <div className="hero-light-streak streak-one" />
      <div className="hero-light-streak streak-two" />

      <div className="team-hero-layout">

        {/* LEFT — STORY */}
        <div className="hero-story-side">
          <div className="story-brand">
            <span className="story-brand-line" />
            <span>SALEM BOUNCERS</span>
            <span className="story-brand-line" />
          </div>

          <div className="story-heading">
            <span className="story-overline">
              STRENGTH · DISCIPLINE · TEAMWORK
            </span>

            <h1>
              MEET THE TEAM
              <span>BEHIND YOUR SECURITY</span>
            </h1>

            <div className="story-divider">
              <span />
              <i />
              <span />
            </div>

            <p className="story-message">
              Professional people.
              <strong> Powerful presence.</strong>
            </p>

            <p className="story-description">
              Reliable protection for every occasion.
            </p>
          </div>

          
        </div>

        {/* RIGHT — 3D SERVICE STORY */}
        <div
          className="hero-service-side"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
         

          <div className="carousel-area">
            <button
              className="carousel-arrow carousel-prev"
              onClick={previousSlide}
              aria-label="Previous service"
            >
              &#10094;
            </button>

            <div className="carousel-scene">
              <div
                className="carousel-ring"
                style={{
                  transform: `rotateY(-${active * 60}deg)`,
                }}
              >
                {services.map((service, index) => (
                  <article
                    key={service.number}
                    className={`service-slide ${
                      active === index ? "active-slide" : ""
                    }`}
                    style={{
                      transform: `rotateY(${index * 60}deg) translateZ(var(--carousel-depth))`,
                      backgroundImage: `
                        linear-gradient(
                          180deg,
                          rgba(17,17,17,.04) 10%,
                          rgba(17,17,17,.28) 48%,
                          rgba(17,17,17,.97) 100%
                        ),
                        url("${service.image}")
                      `,
                    }}
                  >
                    <div className="slide-top">
                      <span>{service.number}</span>
                      <span className="slide-status">SALEM BOUNCERS</span>
                    </div>

                    <div className="slide-details">
                      <span className="slide-category">
                        PROFESSIONAL SERVICES
                      </span>
                      <h2>{service.title}</h2>
                      <p>{service.subtitle}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            <button
              className="carousel-arrow carousel-next"
              onClick={nextSlide}
              aria-label="Next service"
            >
              &#10095;
            </button>
          </div>

          {/* Automatic rotation progress */}
          <div className="carousel-progress">
            <span key={active} className={paused ? "paused" : ""} />
          </div>

          <div className="carousel-indicators">
            {services.map((service, index) => (
              <button
                key={service.number}
                className={active === index ? "indicator active" : "indicator"}
                onClick={() => setActive(index)}
                aria-label={`Show ${service.shortTitle}`}
                aria-current={active === index ? "true" : undefined}
              />
            ))}
          </div>

         

          <div className="team-hero-actions">
            <a href="#team-members" className="hero-primary-btn">
              MEET OUR TEAM <span>↗</span>
            </a>

            <Link href="/" className="hero-secondary-btn">
              EXPLORE WEBSITE
            </Link>
          </div>
        </div>
      </div>

      {/* Scroll discovery */}
      <a href="#team-members" className="hero-scroll-cue">
        <span>SCROLL TO DISCOVER</span>
        <span className="scroll-line" />
      </a>
    </section>
  );
}