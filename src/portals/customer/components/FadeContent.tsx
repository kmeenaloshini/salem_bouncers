
"use client";

import { useEffect, useRef, useState } from "react";

type FadeContentProps = {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  blur?: boolean;
  gray?: boolean;
};

export default function FadeContent({
  children,
  className = "",
  delay = 0,
  blur = true,
  gray = false,
}: FadeContentProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(element);
        }
      },
      {
        threshold: 0.12,
        rootMargin: "0px 0px -50px 0px",
      }
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        filter: visible
          ? "blur(0px) grayscale(0%)"
          : `blur(${blur ? "12px" : "0px"}) grayscale(${gray ? "100%" : "0%"})`,
        transform: visible
          ? "translate3d(0, 0, 0)"
          : "translate3d(0, 45px, 0)",
        transition: `
          opacity 1s ease ${delay}ms,
          filter 1.2s ease ${delay}ms,
          transform 1s cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms
        `,
        willChange: visible ? "auto" : "opacity, filter, transform",
      }}
    >
      {children}
    </div>
  );
}
