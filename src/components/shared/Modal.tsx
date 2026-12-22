"use client";
import { useEffect } from "react";
import { cn } from "@/utils/cn";

type Props = {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  size?: "md" | "lg" | "xl";
  variant?: "default" | "luxury";
  children: React.ReactNode;
};

const SIZE_CLASSES = {
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-3xl",
} as const;

export default function Modal({
  open,
  onClose,
  title,
  subtitle,
  size = "md",
  variant = "default",
  children,
}: Props) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [open, onClose]);

  if (!open) return null;

  const isLuxury = variant === "luxury";

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/65 p-3 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          "max-h-[92vh] w-full overflow-y-auto rounded-2xl shadow-2xl",
          SIZE_CLASSES[size],
          isLuxury
            ? "border border-[#E6B325]/45 bg-[#FAF5E9]"
            : "bg-white p-5",
        )}
      >
        {isLuxury ? (
          <div className="sticky top-0 z-20 flex items-start justify-between gap-4 border-b border-[#E6B325]/35 bg-gradient-to-r from-[#111111] via-[#1B1813] to-[#111111] px-5 py-4 text-[#FFFDF8] sm:px-6">
            <div>
              <h2 className="font-heading text-lg font-semibold tracking-tight text-[#F7E3A1] sm:text-xl">
                {title}
              </h2>
              {subtitle && (
                <p className="mt-0.5 text-xs text-[#E7DFC9]/80">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-lg border border-[#E6B325]/30 bg-[#1F1B14] px-2.5 py-1 text-sm font-medium text-[#F7E3A1] transition hover:border-[#E6B325] hover:bg-[#2C251A]"
            >
              ✕
            </button>
          </div>
        ) : (
          <div className="mb-3 flex items-start justify-between gap-4">
            <h2 className="text-xl">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded px-2 text-xl text-stone-500 hover:bg-stone-100"
            >
              ✕
            </button>
          </div>
        )}
        <div className={isLuxury ? "p-4 sm:p-6" : ""}>{children}</div>
      </div>
    </div>
  );
}
