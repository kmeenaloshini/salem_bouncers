
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useApplications } from "@/context/ApplicationsContext";
import { useAdminAuth } from "@/context/AdminAuthContext";
import LogoutButton from "@/components/admin/LogoutButton";

const NAV = [
  { href: "/customer", title: "Customer Home page", icon: "⌂", external: true },
  { href: "dashboard", title: "Dashboard", icon: "◈" },
  { href: "bookings", title: "Bookings", icon: "▤" },
  { href: "enquiries", title: "Enquiries", icon: "✦" },
  { href: "staff", title: "Staff", icon: "♙" },
  { href: "gallery", title: "Gallery", icon: "✧" },
  { href: "hire", title: "Hire", icon: "✥" },
  { href: "availability", title: "Availability", icon: "▦" },
  { href: "services", title: "Services", icon: "✧" },
  { href: "customers", title: "Customers", icon: "♧" },
  { href: "finance", title: "Commission & Pay", icon: "₹" },
  { href: "reports", title: "Reports", icon: "◫" },
];

interface SidebarProps {
  open: boolean;
  onToggle: () => void;
}

export default function Sidebar({ open, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const { pendingCount } = useApplications();
  const { admin } = useAdminAuth();

  const isSuperAdmin = admin?.role === "SUPER_ADMIN";

  const displayName = isSuperAdmin
    ? "Super Admin"
    : admin?.name?.trim() || "Admin";

  const avatar = isSuperAdmin
    ? "S"
    : displayName.charAt(0).toUpperCase();

  const navigation = [
    ...NAV,
    ...(isSuperAdmin
      ? [
          {
            href: "admins",
            title: "Manage Admins",
            icon: "♛",
          },
        ]
      : []),
  ];

  useEffect(() => {
    if (!open) return;

    const menu = document.getElementById("admin-sidebar-menu");

    if (menu) {
      menu.scrollTop = 0;
    }
  }, [open]);

  return (
    <>
      {/* MOBILE BACKDROP */}
      <div
        onClick={onToggle}
        className={`fixed inset-x-0 bottom-0 top-16 z-[100] bg-black/60 backdrop-blur-sm transition-opacity duration-300 lg:hidden ${
          open
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        }`}
      />

      {/* SIDEBAR */}
      <aside
        className={`fixed left-0 top-16 bottom-0 z-[110] flex flex-col border-r border-[#E9A12A]/30 bg-gradient-to-b from-[#263B3C] via-[#20363B] to-[#182B40] text-white shadow-[10px_0_60px_rgba(0,0,0,0.4)] transition-all duration-500 ease-in-out ${
          open
            ? "w-[285px] translate-x-0 lg:w-72"
            : "w-[285px] -translate-x-full lg:w-20 lg:translate-x-0"
        }`}
      >
        {/* SIDEBAR HEADING */}
        <div className="flex h-[72px] shrink-0 items-center justify-center border-b border-[#E9A12A]/25 bg-[#263B3C]/70 px-4">
          {open ? (
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-[3px] text-[#E9A12A]">
                Admin Navigation
              </p>

              <p className="mt-1 text-[9px] uppercase tracking-[2px] text-white/65">
                Salem Bouncers
              </p>
            </div>
          ) : (
            <span className="text-xl font-bold text-[#E9A12A]">SB</span>
          )}
        </div>

        {/* QUICK TIP */}
        {open && (
          <div className="mx-3 mt-3 flex shrink-0 items-center gap-3 rounded-xl border border-[#E9A12A]/25 bg-[#E9A12A]/10 px-3 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E9A12A]/20 text-[#E9A12A]">
              <span className="text-xl">☝</span>
            </span>

            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[1.5px] text-[#E9A12A]">
                Quick Tip
              </p>

              <p className="mt-1 text-[10px] leading-relaxed text-white/75">
                Tap the header logo to open or close this menu.
              </p>
            </div>
          </div>
        )}

        {/* NAVIGATION */}
        <nav
          id="admin-sidebar-menu"
          onWheel={(event) => event.stopPropagation()}
          className="admin-sidebar-scroll min-h-0 flex-1 space-y-2 overflow-y-auto overflow-x-hidden px-3 py-5"
          style={{
            scrollbarWidth: "thin",
            scrollbarColor: "#E9A12A #263B3C",
            WebkitOverflowScrolling: "touch",
          }}
        >
          {navigation.map((item) => {
            const href = "external" in item && item.external
              ? item.href
              : `/admin/${item.href}`;

            const isExternal = "external" in item && item.external;

            const isActive = isExternal
              ? pathname === item.href
              : item.href === "dashboard"
                ? pathname === "/admin" ||
                  pathname === "/admin/dashboard"
                : pathname === href ||
                  pathname.startsWith(`${href}/`);

            return (
              <Link
                key={item.href}
                href={href}
                title={!open ? item.title : undefined}
                onClick={() => {
                  if (window.innerWidth < 1024) {
                    onToggle();
                  }
                }}
                className={`group relative flex h-[52px] items-center gap-4 rounded-xl px-4 transition-all duration-300 ${
                  isActive
                    ? "border border-[#E9A12A]/60 bg-[#E9A12A] text-[#252525] shadow-[inset_3px_0_0_#FFFFFF,0_4px_18px_rgba(233,161,42,0.2)]"
                    : "border border-transparent text-white/80 hover:border-[#E9A12A]/30 hover:bg-[#E9A12A]/15 hover:text-[#FFD47A]"
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center text-xl transition-all duration-300 ${
                    isActive
                      ? "text-[#252525]"
                      : "text-white/75 group-hover:text-[#E9A12A]"
                  }`}
                >
                  {item.icon}
                </span>

                {open && (
                  <span className="flex min-w-0 flex-1 items-center justify-between">
                    <span className="truncate text-[12px] font-semibold tracking-wide">
                      {item.title}
                    </span>

                    {item.href === "hire" && pendingCount > 0 && (
                      <span className="ml-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#252525] px-1.5 text-[10px] font-bold text-[#E9A12A]">
                        {pendingCount}
                      </span>
                    )}
                  </span>
                )}

                {!open && item.href === "hire" && pendingCount > 0 && (
                  <span className="absolute right-2 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E9A12A] px-1 text-[9px] font-bold text-[#252525]">
                    {pendingCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* LOGGED-IN ADMIN PROFILE */}
        <div className="shrink-0 border-t border-[#E9A12A]/25 p-3">
          <div
            className={`flex items-center rounded-xl border border-[#E9A12A]/25 bg-[#E9A12A]/10 p-2 ${
              open ? "gap-3" : "justify-center"
            }`}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F3C66D] to-[#B77A20] text-lg font-extrabold text-[#252525] shadow-[0_0_15px_rgba(233,161,42,0.2)]">
              {avatar}
            </div>

            {open && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-white">
                  {displayName}
                </p>

                <p className="mt-1 text-[9px] uppercase tracking-[1.5px] text-[#E9A12A]">
                  {isSuperAdmin ? "SUPER ADMIN" : "ADMIN"}
                </p>
              </div>
            )}
          </div>

          {/* LOGOUT */}
          <LogoutButton
            title={!open ? "Logout" : undefined}
            className={`mt-3 flex h-10 w-full items-center rounded-lg text-xs font-semibold text-white/70 transition-all duration-300 hover:bg-red-500/15 hover:text-red-300 disabled:opacity-50 ${
              open ? "gap-3 px-4" : "justify-center"
            }`}
          >
            <>
              <span className="text-lg">↪</span>
              {open && <span>Logout</span>}
            </>
          </LogoutButton>
        </div>
      </aside>

      {/* SIDEBAR OPEN / CLOSE BUTTON */}
      <button
        type="button"
        onClick={onToggle}
        aria-label={open ? "Collapse sidebar" : "Expand sidebar"}
        title={open ? "Collapse sidebar" : "Expand sidebar"}
        className={`fixed top-[76px] z-[130] flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#E9A12A] bg-[#263B3C] text-[#E9A12A] shadow-[0_0_15px_rgba(233,161,42,0.3)] transition-all duration-500 hover:scale-110 hover:bg-[#E9A12A] hover:text-[#252525] ${
          open
            ? "left-[270px] lg:left-[274px]"
            : "left-3 lg:left-[66px]"
        }`}
      >
        <span
          className={`text-2xl font-bold leading-none transition-transform duration-500 ${
            open ? "rotate-0" : "rotate-180"
          }`}
        >
          ‹
        </span>
      </button>
    </>
  );
}
