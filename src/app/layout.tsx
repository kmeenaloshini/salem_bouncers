
import type { Metadata } from "next";
import "@/styles/globals.css";
import { ApplicationsProvider } from "@/context/ApplicationsContext";
import localFont from "next/font/local";
import { cn } from "@/lib/utils";

const inter = localFont({
  src: [
    {
      path: "./fonts/inter-latin-400.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/inter-latin-500.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "./fonts/inter-latin-600.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "./fonts/inter-latin-700.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-inter",
  display: "swap",
  fallback: ["system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
});

const manrope = localFont({
  src: [
    {
      path: "./fonts/manrope-latin-500.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "./fonts/manrope-latin-600.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "./fonts/manrope-latin-700.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-manrope",
  display: "swap",
  fallback: ["system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
});

const dmSans = localFont({
  src: [
    {
      path: "./fonts/dm-sans-latin-400.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/dm-sans-latin-500.woff2",
      weight: "500",
      style: "normal",
    },
  ],
  variable: "--font-dm-sans",
  display: "swap",
  fallback: ["system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
});

const spaceGrotesk = localFont({
  src: [
    {
      path: "./fonts/space-grotesk-latin-400.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/space-grotesk-latin-500.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "./fonts/space-grotesk-latin-600.woff2",
      weight: "600",
      style: "normal",
    },
  ],
  variable: "--font-space-grotesk",
  display: "swap",
  fallback: ["system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
});

export const metadata: Metadata = {
  title: "Salem Bouncers – Bouncers & Event Management in Salem",
  description:
    "Book celebrity & VIP bouncers, lady bouncers, welcome girls, PSO, wedding events and stage decoration in Salem, Tamil Nadu.",
  icons: {
    icon: "/videos/images/salem-bouncers-logo.png",
    shortcut: "/videos/images/salem-bouncers-logo.png",
    apple: "/videos/images/salem-bouncers-logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={cn(
        "font-sans",
        inter.variable,
        manrope.variable,
        dmSans.variable,
        spaceGrotesk.variable
      )}
    >
      <body className={inter.className}>
        <ApplicationsProvider>
          {children}
        </ApplicationsProvider>
      </body>
    </html>
  );
}
