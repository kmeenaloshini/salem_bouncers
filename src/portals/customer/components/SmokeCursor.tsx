
"use client";

import SplashCursor from "@/portals/customer/ui/SplashCursor";

export default function SmokeCursor() {
  return (
    <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
      <SplashCursor
        colors={["#E6B325", "#B8860B", "#FAF9F6"]}
        rainbow={false}
        colorSpeed={1}
        intensity={1}
        size={1.6}
        force={1}
        swirl={3}
        trail={2.5}
        momentum={1}
        shading={1}
        quality="high"
        clickSplash={false}
        intro={false}
        contained
        theme="dark"
        zIndex={0}
      />
    </div>
  );
}
