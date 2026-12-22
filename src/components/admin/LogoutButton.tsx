
"use client";

import { useState } from "react";

interface LogoutButtonProps {
  className?: string;
  title?: string;
  children: React.ReactNode;
}

export default function LogoutButton({
  className,
  title,
  children,
}: LogoutButtonProps) {
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    if (loading) return;

    setLoading(true);

    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Logout failed");
      }

      window.location.replace("/admin/login");
    } catch (error) {
      console.error("Logout error:", error);
      setLoading(false);
      alert("Unable to logout. Please try again.");
    }
  }

  return (
    <button
      type="button"
      title={title}
      onClick={handleLogout}
      disabled={loading}
      className={className}
    >
      {loading ? "Logging out..." : children}
    </button>
  );
}
