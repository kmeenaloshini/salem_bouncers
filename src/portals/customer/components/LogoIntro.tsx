"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

type LogoIntroProps = {
  onComplete?: () => void;
};

// Play once per browser page session.
// Replay after a full browser reload.
let logoIntroAlreadyPlayed = false;

const INTRO_VIDEO =
  "/videos/salem-bouncers-logo-optimized.mp4";

export default function LogoIntro({
  onComplete,
}: LogoIntroProps) {
  const [showIntro, setShowIntro] = useState(true);
  const [exiting, setExiting] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);

  const finishedRef = useRef(false);
  const effectStartedRef = useRef(false);
  const callbackRef = useRef(onComplete);

  const finishTimerRef =
    useRef<ReturnType<typeof setTimeout> | null>(null);

  const stallTimerRef =
    useRef<ReturnType<typeof setTimeout> | null>(null);

  const watchdogTimerRef =
    useRef<ReturnType<typeof setTimeout> | null>(null);

  const previousScrollRestoration =
    useRef<"auto" | "manual" | null>(null);

  useEffect(() => {
    callbackRef.current = onComplete;
  }, [onComplete]);

  // Handle browser reload and client-side navigation.
  useLayoutEffect(() => {
    if (effectStartedRef.current) return;

    effectStartedRef.current = true;

    if (logoIntroAlreadyPlayed) {
      setShowIntro(false);
      callbackRef.current?.();
      return;
    }

    logoIntroAlreadyPlayed = true;

    previousScrollRestoration.current =
      window.history.scrollRestoration;

    window.history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
  }, []);

  // Clear buffering timer.
  const clearStallTimer = useCallback(() => {
    if (stallTimerRef.current) {
      clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  }, []);

  // Finish intro while keeping the screen black.
  const finishIntro = useCallback(() => {
    if (finishedRef.current) return;

    finishedRef.current = true;

    clearStallTimer();

    if (watchdogTimerRef.current) {
      clearTimeout(watchdogTimerRef.current);
      watchdogTimerRef.current = null;
    }

    // Fade out only the video.
    // The black background remains fully visible.
    setExiting(true);

    videoRef.current?.pause();

    finishTimerRef.current = setTimeout(() => {
      // Notify the parent only after the black transition
      // is complete. The parent can now mount the next scene.
      setShowIntro(false);
      callbackRef.current?.();
      finishTimerRef.current = null;
    }, 800);
  }, [clearStallTimer]);

  // Detect prolonged video buffering.
  const handleStall = useCallback(() => {
    if (finishedRef.current) return;

    clearStallTimer();

    stallTimerRef.current = setTimeout(() => {
      const video = videoRef.current;

      if (
        video &&
        !video.paused &&
        !video.ended &&
        video.readyState < 3
      ) {
        console.warn(
          "Intro video buffering for too long. Closing intro safely."
        );

        finishIntro();
      }

      stallTimerRef.current = null;
    }, 12000);
  }, [clearStallTimer, finishIntro]);

  // Lock scrolling and start video.
  useEffect(() => {
    if (!showIntro) return;

    const previousBodyOverflow =
      document.body.style.overflow;

    const previousHtmlOverflow =
      document.documentElement.style.overflow;

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const video = videoRef.current;

    if (video && !finishedRef.current) {
      watchdogTimerRef.current = setTimeout(() => {
        console.warn("Intro playback timeout.");
        finishIntro();
      }, 25000);

      video.play().catch((error) => {
        console.error(
          "Intro video playback failed:",
          error
        );

        finishIntro();
      });
    }

    return () => {
      document.body.style.overflow =
        previousBodyOverflow;

      document.documentElement.style.overflow =
        previousHtmlOverflow;
    };
  }, [showIntro, finishIntro]);

  // Clean up all timers and media.
  useEffect(() => {
    return () => {
      if (finishTimerRef.current) {
        clearTimeout(finishTimerRef.current);
      }

      if (watchdogTimerRef.current) {
        clearTimeout(watchdogTimerRef.current);
      }

      if (stallTimerRef.current) {
        clearTimeout(stallTimerRef.current);
      }

      videoRef.current?.pause();

      if (previousScrollRestoration.current !== null) {
        window.history.scrollRestoration =
          previousScrollRestoration.current;
      }
    };
  }, []);

  if (!showIntro) return null;

  return (
    <div
      className="fixed inset-0 z-[100000] h-[100dvh] w-full overflow-hidden bg-black"
    >
      {/* Video fades out, but the black background never disappears. */}
      <video
        ref={videoRef}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-800 ${
          exiting ? "opacity-0" : "opacity-100"
        }`}
        src={INTRO_VIDEO}
        autoPlay
        muted
        playsInline
        preload="auto"
        onPlaying={clearStallTimer}
        onCanPlay={clearStallTimer}
        onWaiting={handleStall}
        onStalled={handleStall}
        onEnded={finishIntro}
        onError={() => {
          console.error(
            "Intro video could not load:",
            INTRO_VIDEO
          );

          finishIntro();
        }}
      />

      {!exiting && (
        <>
          <div className="pointer-events-none absolute inset-0 bg-black/10" />

          <button
            type="button"
            onClick={finishIntro}
            className="absolute right-6 top-6 z-20 border border-[#E6B325]/50 px-5 py-2 text-[10px] font-bold tracking-[0.3em] text-[#F5D477] transition hover:bg-[#E6B325] hover:text-black"
          >
            SKIP INTRO →
          </button>

          <div className="pointer-events-none absolute bottom-10 left-0 right-0 text-center">
            <p className="text-[10px] tracking-[0.45em] text-[#F5D477]">
              SALEM BOUNCERS
            </p>

            <p className="mt-2 text-[9px] tracking-[0.25em] text-white/60">
              THE EXPERIENCE BEGINS
            </p>
          </div>
        </>
      )}
    </div>
  );
}