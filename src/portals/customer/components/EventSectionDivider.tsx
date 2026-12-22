
"use client";

import { useEffect, useState } from "react";

type DividerVariant =
  | "shield"
  | "soundwave"
  | "spotlight"
  | "chevron"
  | "scanner"
  | "ember";

type EventSectionDividerProps = {
  variant: DividerVariant;
  className?: string;
};

export default function EventSectionDivider({
  variant,
  className = "",
}: EventSectionDividerProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div
      className={`event-divider event-divider-${variant} ${className}`}
      aria-hidden="true"
    >
      <div className="event-divider-line event-divider-left" />
      <div className="event-divider-center">

        {variant === "shield" && (
          <div className="shield-symbol">
            <span>◆</span>
          </div>
        )}

        {variant === "soundwave" && (
          <div className="soundwave">
            {Array.from({ length: 31 }).map((_, i) => (
              <span
                key={i}
                style={{
                  animationDelay: `${i * 0.045}s`,
                  height: `${12 + Math.abs(15 - i) * -0.65 + ((i * 17) % 13)}px`,
                }}
              />
            ))}
          </div>
        )}

        {variant === "spotlight" && (
          <div className="spotlight-symbol">
            <span />
            <span />
            <span />
          </div>
        )}

        {variant === "chevron" && (
          <div className="chevrons">
            <span>‹</span>
            <span>◆</span>
            <span>›</span>
          </div>
        )}

        {variant === "scanner" && (
          <div className="scanner-symbol">
            <span />
          </div>
        )}

        {variant === "ember" && (
          <div className="ember-symbol">
            {mounted &&
              Array.from({ length: 18 }).map((_, i) => (
                <span
                  key={i}
                  style={{
                    left: `${(i * 37) % 100}%`,
                    animationDelay: `${(i % 9) * 0.35}s`,
                  }}
                />
              ))}
          </div>
        )}

      </div>
      <div className="event-divider-line event-divider-right" />
    </div>
  );
}