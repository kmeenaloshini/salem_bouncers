"use client";
import { useState } from "react";
import { AdminAuthProvider } from "@/context/AdminAuthContext";
import type { AdminUserProfile } from "@/lib/api/auth-client";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
// import EliteInsigniaCursor from "@/components/EliteInsigniaCursor";

export default function AdminLayout({
  children,
  initialAdmin = null,
}: {
  children: React.ReactNode;
  initialAdmin?: AdminUserProfile | null;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const toggleSidebar = () => {
    setSidebarOpen((previous) => !previous);
  };

  return (
    <AdminAuthProvider initialAdmin={initialAdmin}>
      <div className="fixed inset-0 z-0 h-dvh w-full overflow-hidden bg-[#E5E5E5]">
         {/* HEADER */}
      <div className="relative z-[120] h-[82px]">
        <Topbar onMenuToggle={toggleSidebar} />
      </div>

      {/* SIDEBAR */}
      <Sidebar
        open={sidebarOpen}
        onToggle={toggleSidebar}
      />
      {/* <EliteInsigniaCursor /> */}

          {/* MAIN CONTENT - GREY */}
          <main
        id="admin-dashboard-scroll"
        data-lenis-prevent
        className={`
          absolute bottom-0 right-0 z-0
          min-h-0 overflow-x-hidden overflow-y-auto
          bg-[#E5E5E5]
          p-4 sm:p-6 md:p-8
          transition-[left] duration-500 ease-in-out
          ${
            sidebarOpen
              ? "left-0 lg:left-72"
              : "left-0 lg:left-20"
          }
        `}
        style={{
          top: "82px",
          scrollbarWidth: "thin",
          scrollbarColor: "#C99700 #E5E5E5",
          WebkitOverflowScrolling: "touch",
        }}
      >
        {children}
      </main>
        </div>
      

    </AdminAuthProvider>
  );
}
