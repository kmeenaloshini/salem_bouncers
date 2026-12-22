"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { AuthApiError, loginAdmin } from "@/lib/api/auth-client";
import { resolveSafeAdminNext } from "@/lib/auth-redirect";

/* Palette: Royal Gold #E6B325 · Deep Gold #B8860B · Pure Black #111111 · Charcoal #292929 · Ash Grey #D6D6D6 · Ivory #FAF9F6 */

const ICONS = {
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A9.8 9.8 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4M6.1 6.1C3.6 7.8 2 12 2 12s3.5 7 10 7c1.6 0 3-.4 4.2-1" />,
  shield: <><path d="M12 3 4 6v6c0 4.5 3.2 8 8 9 4.8-1 8-4.5 8-9V6z" /><path d="m9 12 2 2 4-4" /></>,
  alert: <><path d="M12 3 2 20h20z" /><path d="M12 10v4M12 17.5v.01" /></>,
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  arrowLeft: <path d="M19 12H5M11 6l-6 6 6 6" />,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
  inbox: <><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z" /></>,
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
} satisfies Record<string, ReactNode>;

function Icon({ name, className = "h-5 w-5" }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      {ICONS[name]}
    </svg>
  );
}

const FEATURES: { icon: keyof typeof ICONS; title: string; text: string }[] = [
  { icon: "calendar", title: "Bookings & assignments", text: "Review requests, share quotations and assign your team." },
  { icon: "inbox", title: "Enquiries & customers", text: "Follow every message through to resolution." },
  { icon: "chart", title: "Staff, payments & reports", text: "Live revenue, commission and payout insights." },
];

const FIELD_BASE =
  "h-12 w-full rounded-xl border bg-[#FAF9F6] pl-11 text-base font-medium text-[#111111] outline-none transition placeholder:font-normal placeholder:text-[#292929]/45 focus:bg-white focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm";
const FIELD_OK = "border-[#D6D6D6] focus:border-[#B8860B] focus:ring-[#E6B325]/25";
const FIELD_ERR = "border-[#B8860B] bg-[#E6B325]/10 ring-4 ring-[#E6B325]/20 focus:border-[#B8860B] focus:ring-[#E6B325]/30";

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [ready, setReady] = useState(false);

  const destination = resolveSafeAdminNext(searchParams.get("next"));

  /* Gentle entrance animation (skipped for users who prefer reduced motion via the motion-reduce classes). */
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const trimmedEmail = email.trim();
    const nextFieldErrors: Record<string, string> = {};
    if (!trimmedEmail) {
      nextFieldErrors.email = "Enter your email address.";
    }
    if (!password) {
      nextFieldErrors.password = "Enter your password.";
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError("Please correct the highlighted fields and try again.");
      return;
    }

    setBusy(true);
    setError("");
    setFieldErrors({});

    try {
      await loginAdmin({ email: trimmedEmail, password });
      router.replace(destination);
      router.refresh();
    } catch (caught) {
      if (caught instanceof AuthApiError) {
        setFieldErrors(caught.fieldErrors);
        setError(caught.message);
      } else {
        setError("Sign-in failed. Please try again.");
      }
      setBusy(false);
    }
  }

  const trackCapsLock = (e: KeyboardEvent<HTMLInputElement>) => setCapsLock(e.getModifierState("CapsLock"));
  const reveal = (extra: string) =>
    `transition-all duration-700 ease-out motion-reduce:transition-none ${ready ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"} ${extra}`;

  return (
    <main className="relative min-h-screen bg-[#FAF9F6] text-[#111111] lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* ───────── Brand panel ───────── */}
      <aside className="relative overflow-hidden bg-[#111111] px-6 pb-16 pt-7 text-[#FAF9F6] sm:px-10 md:pb-28 md:pt-12 lg:flex lg:min-h-screen lg:flex-col lg:justify-between lg:px-12 lg:pb-10 lg:pt-12 xl:px-16">
        <span aria-hidden="true" className="pointer-events-none absolute -right-32 -top-36 h-96 w-96 rounded-full border border-[#E6B325]/20" />
        <span aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-64 w-64 rounded-full border border-[#E6B325]/30" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-40 -left-24 h-96 w-96 rounded-full border border-[#E6B325]/15" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-32 left-1/4 h-80 w-80 animate-pulse rounded-full bg-[#E6B325]/10 blur-3xl motion-reduce:animate-none" />

        <div className={reveal("relative flex items-center gap-4 lg:flex-col lg:items-start lg:gap-7")}>
          {/* The PNG has wide transparent margins, so this box is cropped to the shield itself. */}
          <div className="relative aspect-[0.84] h-20 shrink-0 sm:h-24 lg:h-56">
            <Image
              src="/videos/images/salem-bouncers-logo.png"
              alt="Salem Bouncers"
              width={936}
              height={624}
              priority
              className="absolute left-1/2 top-0 h-full w-auto max-w-none -translate-x-1/2 drop-shadow-[0_0_22px_rgba(230,179,37,0.45)]"
            />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#E6B325]">Admin control centre</p>
            <p className="mt-1 font-display text-2xl font-bold uppercase leading-none tracking-[1.5px] sm:text-3xl lg:text-4xl">
              Salem <span className="text-[#E6B325]">Bouncers</span>
            </p>
          </div>
        </div>

        <div className={reveal("relative mt-8 hidden delay-150 md:block lg:mt-0")}>
          <h2 className="max-w-md text-3xl normal-case leading-tight tracking-normal [font-family:inherit] xl:text-4xl">
            Run every booking, enquiry and shift from <span className="text-[#E6B325]">one place.</span>
          </h2>
          <ul className="mt-8 hidden space-y-5 lg:block">
            {FEATURES.map((f) => (
              <li key={f.title} className="flex items-start gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#292929] text-[#E6B325] ring-1 ring-[#E6B325]/40">
                  <Icon name={f.icon} />
                </span>
                <div>
                  <p className="font-bold">{f.title}</p>
                  <p className="text-sm text-[#D6D6D6]">{f.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative hidden text-xs text-[#D6D6D6]/70 lg:block">© Salem Bouncers · RK Events. Authorized personnel only.</p>
      </aside>

      {/* ───────── Sign-in form ───────── */}
      <section className="relative flex justify-center px-4 pb-10 sm:px-8 lg:items-center lg:px-12">
        <div className={reveal("relative -mt-9 w-full max-w-md delay-100 md:-mt-16 md:max-w-lg lg:mt-0 lg:max-w-md")}>
          <form
            onSubmit={handleSubmit}
            noValidate
            className="relative overflow-hidden rounded-3xl border border-[#D6D6D6] bg-white p-6 shadow-[0_28px_60px_-28px_rgba(17,17,17,0.45),0_2px_6px_rgba(17,17,17,0.06)] sm:p-9"
          >
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#B8860B] via-[#E6B325] to-[#B8860B]" />

            <div className="flex items-center gap-4">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#111111] text-[#E6B325] shadow-lg shadow-black/20 ring-1 ring-[#E6B325]/50">
                <Icon name="shield" className="h-7 w-7" />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#B8860B]">Secure access</p>
                <h1 className="text-2xl leading-tight sm:text-3xl">
                  Admin <span className="text-[#B8860B]">Login</span>
                </h1>
              </div>
            </div>
            <p className="mt-4 text-sm text-[#292929]/80">Sign in to manage bookings, enquiries, staff and reports.</p>

            {error && (
              <div role="alert" className="mt-5 flex items-start gap-3 rounded-xl border border-[#111111] border-l-4 border-l-[#E6B325] bg-[#111111] px-4 py-3 text-sm font-semibold text-[#FAF9F6]">
                <Icon name="alert" className="mt-0.5 h-[18px] w-[18px] text-[#E6B325]" />
                <span className="min-w-0 break-words">{error}</span>
              </div>
            )}

            <div className="mt-6 space-y-5">
              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#292929]/80" htmlFor="admin-email">
                  Email
                </label>
                <div className="relative">
                  <Icon name="mail" className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#B8860B]" />
                  <input
                    id="admin-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    required
                    disabled={busy}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? "admin-email-error" : undefined}
                    placeholder="you@company.com"
                    className={`${FIELD_BASE} pr-4 ${fieldErrors.email ? FIELD_ERR : FIELD_OK}`}
                  />
                </div>
                {fieldErrors.email && (
                  <p id="admin-email-error" className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#111111]">
                    <Icon name="alert" className="h-4 w-4 text-[#B8860B]" />
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#292929]/80" htmlFor="admin-password">
                  Password
                </label>
                <div className="relative">
                  <Icon name="lock" className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#B8860B]" />
                  <input
                    id="admin-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    disabled={busy}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={trackCapsLock}
                    onKeyUp={trackCapsLock}
                    onBlur={() => setCapsLock(false)}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? "admin-password-error" : capsLock ? "admin-caps-hint" : undefined}
                    placeholder="Enter your password"
                    className={`${FIELD_BASE} pr-12 ${fieldErrors.password ? FIELD_ERR : FIELD_OK}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-[#292929]/70 transition hover:bg-[#D6D6D6]/50 hover:text-[#111111] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B325]"
                  >
                    <Icon name={showPassword ? "eyeOff" : "eye"} className="h-[18px] w-[18px]" />
                  </button>
                </div>
                {fieldErrors.password && (
                  <p id="admin-password-error" className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#111111]">
                    <Icon name="alert" className="h-4 w-4 text-[#B8860B]" />
                    {fieldErrors.password}
                  </p>
                )}
                {capsLock && !fieldErrors.password && (
                  <p id="admin-caps-hint" className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#292929]">
                    <Icon name="alert" className="h-4 w-4 text-[#B8860B]" />
                    Caps Lock is on
                  </p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="group mt-7 inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-gradient-to-b from-[#E6B325] to-[#B8860B] text-sm font-bold text-[#111111] shadow-lg shadow-[#B8860B]/30 transition duration-300 hover:-translate-y-0.5 hover:brightness-105 hover:shadow-xl hover:shadow-[#B8860B]/35 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#E6B325]/40 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              {busy ? (
                <>
                  <span aria-hidden="true" className="h-[18px] w-[18px] animate-spin rounded-full border-2 border-[#111111]/30 border-t-[#111111]" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in
                  <Icon name="arrowRight" className="h-[18px] w-[18px] transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none" />
                </>
              )}
            </button>

            <div className="mt-6 flex flex-col items-start justify-between gap-3 border-t border-[#D6D6D6] pt-5 sm:flex-row sm:items-center">
              <p className="flex items-center gap-2 text-xs text-[#292929]/80">
                <Icon name="lock" className="h-4 w-4 text-[#B8860B]" />
                Authorized Salem Bouncers administrators only.
              </p>
              <Link href="/" className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-bold text-[#111111] underline decoration-[#E6B325] decoration-2 underline-offset-4 transition hover:text-[#B8860B]">
                <Icon name="arrowLeft" className="h-3.5 w-3.5" />
                Back to website
              </Link>
            </div>
          </form>
        </div>
      </section>
    </main>
  );
}