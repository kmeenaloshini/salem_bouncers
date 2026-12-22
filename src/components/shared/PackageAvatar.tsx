"use client";

import { useEffect, useState } from "react";
import { cn } from "@/utils/cn";

type AvatarSize = "sm" | "md" | "lg";

const SIZE_CLASSES: Record<AvatarSize, string> = {
  sm: "h-9 w-9 text-sm",
  md: "h-12 w-12 text-lg",
  lg: "h-16 w-16 text-2xl",
};

/**
 * Extracts a clean uppercase initial from a package name, falling back to "P"
 * when the name is empty or whitespace-only.
 */
export function getPackageInitial(name: string | null | undefined): string {
  const trimmed = (name ?? "").trim();
  if (!trimmed) return "P";
  const firstChar = Array.from(trimmed)[0];
  return firstChar ? firstChar.toUpperCase() : "P";
}

export default function PackageAvatar({
  name,
  imageUrl,
  size = "md",
  className,
}: {
  name: string;
  imageUrl?: string | null;
  size?: AvatarSize;
  className?: string;
}) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [imageUrl]);

  const showImage = Boolean(imageUrl) && !imgError;

  return (
    <div
      aria-label={name.trim() ? `${name.trim()} avatar` : "Package avatar"}
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#E6B325]/60 bg-gradient-to-br from-[#2A2419] via-[#171511] to-[#111111] font-heading font-semibold text-[#F7E3A1] shadow-sm select-none",
        SIZE_CLASSES[size],
        className,
      )}
    >
      {showImage ? (
        <img
          src={imageUrl!}
          alt={name.trim() || "Package"}
          className="h-full w-full object-cover"
          onError={() => setImgError(true)}
        />
      ) : (
        <span>{getPackageInitial(name)}</span>
      )}
    </div>
  );
}
