
"use client";

import TeamIntroVideo from "./TeamIntroVideo";
import TeamsHero from "./TeamsHero";

export default function TeamVideoBackground() {
  return (
    <div className="team-video-wrapper">

      {/* ONE CONTINUOUS BACKGROUND VIDEO */}
      <video
        className="team-shared-video"
        src="/Videos/IntroVideo.mp4"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
      />

      {/* SHARED DARK OVERLAY */}
      <div className="team-shared-overlay" />

      {/* INTRO SECTION */}
      <TeamIntroVideo />

      {/* HERO SECTION */}
      <TeamsHero />

    </div>
  );
}
