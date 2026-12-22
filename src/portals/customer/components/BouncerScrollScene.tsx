
"use client";

import { useEffect, useRef } from "react";

type BouncerScrollSceneProps = {
  enabled?: boolean;
  onReady?: () => void;
  onComplete?: () => void;
};

export default function BouncerScrollScene({
  enabled = false,
  onReady,
  onComplete,
}: BouncerScrollSceneProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const onReadyRef = useRef(onReady);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (!enabled) return;

    const section = sectionRef.current;
    const video = videoRef.current;

    if (!section || !video) return;

    let isReady = false;
    let readyNotified = false;
    let completed = false;
    let autoScrollCancelled = false;
    let cancelled = false;

    let maxProgress = 0;
    let startTime = 0;
    let startScroll = 0;
    let endScroll = 0;
    let lastSeekTarget = -1;

    let autoFrame: number | null = null;
    let startFrame: number | null = null;
    let updateFrame: number | null = null;
    let completionFrame: number | null = null;

    const AUTO_SCROLL_DURATION = 5500;
    const SEEK_THRESHOLD = 0.06;

    const notifyReady = () => {
      if (readyNotified) return;

      readyNotified = true;
      onReadyRef.current?.();
    };

    const stopAutomaticScroll = () => {
      autoScrollCancelled = true;

      if (autoFrame !== null) {
        cancelAnimationFrame(autoFrame);
        autoFrame = null;
      }

      if (startFrame !== null) {
        cancelAnimationFrame(startFrame);
        startFrame = null;
      }
    };

    /*
     * Complete the cinematic scene.
     * HomePage exclusively handles the transition lock
     * and resets the page to the Hero Banner.
     */
    const finishScene = () => {
      if (completed) return;

      completed = true;

      stopAutomaticScroll();

      if (updateFrame !== null) {
        cancelAnimationFrame(updateFrame);
        updateFrame = null;
      }

      video.pause();

      if (Number.isFinite(video.duration) && video.duration > 0) {
        video.currentTime = Math.max(0, video.duration - 0.001);
      }

      completionFrame = requestAnimationFrame(() => {
        completionFrame = requestAnimationFrame(() => {
          completionFrame = null;

          if (cancelled) return;

          onCompleteRef.current?.();
        });
      });
    };

    const updateVideo = () => {
      updateFrame = null;

      if (!isReady || completed) return;

      if (!Number.isFinite(video.duration) || video.duration <= 0) {
        return;
      }

      const rect = section.getBoundingClientRect();
      const distance = section.offsetHeight - window.innerHeight;

      if (distance <= 0) return;

      const progress = Math.max(
        0,
        Math.min(1, -rect.top / distance)
      );

      maxProgress = Math.max(maxProgress, progress);

      const targetTime = maxProgress * video.duration;

      if (video.seeking) return;

      if (
        Math.abs(targetTime - lastSeekTarget) > SEEK_THRESHOLD &&
        Math.abs(video.currentTime - targetTime) > SEEK_THRESHOLD
      ) {
        lastSeekTarget = targetTime;
        video.currentTime = targetTime;
      }

      if (maxProgress >= 0.999) {
        finishScene();
      }
    };

    const requestUpdate = () => {
      if (completed || updateFrame !== null) return;

      updateFrame = requestAnimationFrame(updateVideo);
    };

    const handleSeeked = () => {
      if (!completed) {
        requestUpdate();
      }
    };

    const animateAutomaticScroll = (time: number) => {
      if (autoScrollCancelled || completed || cancelled) return;

      if (!startTime) startTime = time;

      const elapsed = time - startTime;

      const progress = Math.min(
        elapsed / AUTO_SCROLL_DURATION,
        1
      );

      const eased =
        progress < 0.5
          ? 4 * progress * progress * progress
          : 1 - Math.pow(-2 * progress + 2, 3) / 2;

      const nextScroll =
        startScroll + (endScroll - startScroll) * eased;

      window.scrollTo(0, nextScroll);

      requestUpdate();

      if (progress < 1) {
        autoFrame = requestAnimationFrame(animateAutomaticScroll);
      } else {
        window.scrollTo(0, endScroll);

        maxProgress = 1;

        if (
          Number.isFinite(video.duration) &&
          video.duration > 0
        ) {
          video.pause();
          video.currentTime = Math.max(
            0,
            video.duration - 0.001
          );
        }

        autoFrame = null;
        finishScene();
      }
    };

    const beginAutomaticScroll = () => {
      if (!isReady || autoScrollCancelled || completed) return;

      startFrame = requestAnimationFrame(() => {
        startFrame = null;

        if (autoScrollCancelled || completed || cancelled) {
          return;
        }

        startScroll = window.scrollY;

        endScroll =
          section.offsetTop +
          section.offsetHeight -
          window.innerHeight;

        if (endScroll <= startScroll) {
          finishScene();
          return;
        }

        startTime = 0;

        autoFrame = requestAnimationFrame(
          animateAutomaticScroll
        );
      });
    };

    const handleVideoReady = () => {
      if (isReady || completed) return;

      isReady = true;

      video.pause();

      try {
        video.currentTime = 0;
        lastSeekTarget = 0;
      } catch {
        // Browser will use the first available frame.
      }

      notifyReady();

      requestUpdate();
      beginAutomaticScroll();
    };

    const handleVideoError = () => {
      if (completed) return;

      notifyReady();
      finishScene();
    };

    const handleUserInput = () => {
      if (autoFrame !== null || startFrame !== null) {
        stopAutomaticScroll();
      }
    };

    const handleUserScroll = () => {
      requestUpdate();
    };

    const handleResize = () => {
      requestUpdate();
    };

    video.addEventListener("loadeddata", handleVideoReady);
    video.addEventListener("error", handleVideoError);
    video.addEventListener("seeked", handleSeeked);

    window.addEventListener("scroll", handleUserScroll, {
      passive: true,
    });

    window.addEventListener("resize", handleResize);

    window.addEventListener("wheel", handleUserInput, {
      passive: true,
    });

    window.addEventListener("touchstart", handleUserInput, {
      passive: true,
    });

    window.addEventListener("keydown", handleUserInput);

    if (video.readyState >= 2) {
      handleVideoReady();
    }

    return () => {
      cancelled = true;

      stopAutomaticScroll();

      if (updateFrame !== null) {
        cancelAnimationFrame(updateFrame);
      }

      if (completionFrame !== null) {
        cancelAnimationFrame(completionFrame);
      }

      video.removeEventListener("loadeddata", handleVideoReady);
      video.removeEventListener("error", handleVideoError);
      video.removeEventListener("seeked", handleSeeked);

      window.removeEventListener("scroll", handleUserScroll);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("wheel", handleUserInput);
      window.removeEventListener("touchstart", handleUserInput);
      window.removeEventListener("keydown", handleUserInput);

      video.pause();
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <section
      ref={sectionRef}
      className="relative h-[350vh] bg-black"
      aria-label="Salem Bouncers cinematic entrance"
    >
      <div className="sticky top-0 flex h-screen w-full items-center justify-center overflow-hidden bg-black">
        <video
          ref={videoRef}
          src="/videos/bouncer-scroll.mp4"
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          controls={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />

        <div className="pointer-events-none absolute inset-0 bg-black/20" />

        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/80 to-transparent" />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/90 to-transparent" />

        <div className="pointer-events-none absolute bottom-9 left-0 right-0 z-10 flex flex-col items-center text-center">
          <div className="mb-3 h-9 w-6 rounded-full border border-[#E6B325]/80 p-1">
            <div className="mx-auto h-2 w-1 animate-bounce rounded-full bg-[#E6B325]" />
          </div>

          <p className="text-[10px] font-bold tracking-[0.4em] text-[#F5D477] sm:text-xs">
            SCROLL TO EXPERIENCE
          </p>

          <p className="mt-2 text-[9px] tracking-[0.2em] text-white/60">
            SALEM BOUNCERS · PROFESSIONAL PROTECTION
          </p>
        </div>

        <div className="pointer-events-none absolute inset-3 border border-[#E6B325]/20 sm:inset-6" />
      </div>
    </section>
  );
}