
"use client";

const particles = Array.from({ length: 35 }, (_, i) => ({
  id: i,
  left: `${(i * 37) % 100}%`,
  delay: `${(i % 9) * -1.7}s`,
  duration: `${9 + (i % 8) * 2}s`,
  size: `${2 + (i % 3)}px`,
}));

export default function CommentsBackground() {
  return (
    <div className="comments-bg" aria-hidden="true">
      <div className="comments-bg__base" />
      <div className="comments-bg__spotlight" />
      <div className="comments-bg__wave comments-bg__wave--one" />
      <div className="comments-bg__wave comments-bg__wave--two" />
      <div className="comments-bg__glow" />

      <div className="comments-bg__particles">
        {particles.map((particle) => (
          <span
            key={particle.id}
            className="comments-bg__particle"
            style={{
              left: particle.left,
              animationDelay: particle.delay,
              animationDuration: particle.duration,
              width: particle.size,
              height: particle.size,
            }}
          />
        ))}
      </div>
    </div>
  );
}
