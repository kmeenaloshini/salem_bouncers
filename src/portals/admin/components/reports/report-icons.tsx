import type { ReactNode } from "react";

/**
 * Line icons used by the Reports screen (the shared bookings Icon set has no rupee, wallet or chart glyphs).
 * Each icon is 24x24, stroke-based and inherits the current text colour.
 */
const PATHS: Record<string, ReactNode> = {
  calendar: <path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4" />,
  rupee: <path d="M7 5h10M7 9h10M7 5c5 0 7 1.5 7 4s-2 4-7 4l7 6" />,
  coins: (
    <>
      <ellipse cx="9" cy="7" rx="6" ry="3" />
      <path d="M3 7v5c0 1.7 2.7 3 6 3s6-1.3 6-3V7M3 12v5c0 1.7 2.7 3 6 3 2 0 3.7-.5 4.8-1.3M15 10.5c3 .2 6 1.3 6 3v5c0 1.7-2.7 3-6 3" />
    </>
  ),
  wallet: <path d="M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2zM16 14.500h.01" />,
  users: <path d="M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20a6.500 6.500 0 0 1 13 0M16 4.200a3.500 3.500 0 0 1 0 6.600M18 14.200a6.500 6.500 0 0 1 3.500 5.800" />,
  inbox: <path d="M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5" />,
  trend: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />,
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  pie: <path d="M12 3v9h9a9 9 0 1 1-9-9zM15 3.500A9 9 0 0 1 20.500 9H15z" />,
  receipt: <path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" />,
  percent: <path d="M19 5L5 19M7.500 9a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM16.500 18a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3z" />,
  shield: <path d="M12 3l7 3v5c0 4.500-3 8.300-7 10-4-1.700-7-5.500-7-10V6z" />,
  clock: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2" />,
  layers: <path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5" />,
  list: <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />,
  scale: <path d="M12 4v16M7 20h10M5 8h14M5 8l-3 7a3.500 3.500 0 0 0 6 0zM19 8l-3 7a3.500 3.500 0 0 0 6 0z" />,
  arrowUp: <path d="M12 19V5M6 11l6-6 6 6" />,
  arrowDown: <path d="M12 5v14M6 13l6 6 6-6" />,
  download: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />,
};

export type ReportIconName = keyof typeof PATHS;

export function RIcon({ n, size = 20, className }: { n: ReportIconName; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {PATHS[n]}
    </svg>
  );
}
