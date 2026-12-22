
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AddAdminPage() {
  const router = useRouter();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    status: "ACTIVE",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    setForm((previous) => ({
      ...previous,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (
      !form.name.trim() ||
      !form.email.trim() ||
      !form.password ||
      !form.confirmPassword
    ) {
      setError("Please fill in all required fields.");
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(form.email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    if (form.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch("/api/admin/admins", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          status: form.status,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        const message =
          result?.error?.message ||
          "Unable to create admin account.";

        const fieldErrors = result?.error?.fieldErrors;

        if (fieldErrors && typeof fieldErrors === "object") {
          const firstError = Object.values(fieldErrors)
            .flat()
            .find((value) => typeof value === "string");

          if (firstError) {
            throw new Error(String(firstError));
          }
        }

        throw new Error(message);
      }

      setSuccess("Admin account created successfully!");

      setForm({
        name: "",
        email: "",
        password: "",
        confirmPassword: "",
        status: "ACTIVE",
      });

      router.push("/admin/admins");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while creating admin."
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-[#D8C9A5] bg-white px-4 py-3 text-sm text-[#263B3C] outline-none transition focus:border-[#B77A20] focus:ring-2 focus:ring-[#E9A12A]/20";

  return (
    <div className="min-h-screen bg-[#F5F4EF] p-4 md:p-7">
      {/* Heading */}
      <div className="mb-7">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[2px] text-[#A77A25]">
          <span>Admin Management</span>
          <span>/</span>
          <span>New Admin</span>
        </div>

        <h1 className="text-2xl font-bold text-[#263B3C] md:text-3xl">
          Add New Admin
        </h1>

        <p className="mt-2 text-sm text-gray-500">
          Create a separate administrator account for Salem Bouncers.
        </p>
      </div>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="mx-auto max-w-4xl overflow-hidden rounded-2xl border border-[#E6DCC4] bg-white shadow-sm"
      >
        {/* Form Header */}
        <div className="border-b border-[#EEE7D8] bg-[#FBFAF6] px-5 py-5 md:px-8">
          <h2 className="font-bold text-[#263B3C]">
            Admin Account Details
          </h2>

          <p className="mt-1 text-xs text-gray-500">
            Enter the new administrator's information.
          </p>
        </div>

        {/* Form Fields */}
        <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-2 md:p-8">
          {/* Name */}
          <div>
            <label className="mb-2 block text-sm font-semibold text-[#263B3C]">
              Full Name *
            </label>

            <input
              type="text"
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Enter full name"
              maxLength={120}
              required
              className={inputClass}
            />
          </div>

          {/* Email */}
          <div>
            <label className="mb-2 block text-sm font-semibold text-[#263B3C]">
              Email Address *
            </label>

            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="admin@example.com"
              maxLength={254}
              required
              className={inputClass}
            />
          </div>

          {/* Status */}
          <div>
            <label className="mb-2 block text-sm font-semibold text-[#263B3C]">
              Account Status
            </label>

            <select
              name="status"
              value={form.status}
              onChange={handleChange}
              className={inputClass}
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>

          {/* Password */}
          <div>
            <label className="mb-2 block text-sm font-semibold text-[#263B3C]">
              Password *
            </label>

            <input
              type={showPassword ? "text" : "password"}
              name="password"
              value={form.password}
              onChange={handleChange}
              placeholder="Minimum 8 characters"
              minLength={8}
              required
              className={inputClass}
            />
          </div>

          {/* Confirm Password */}
          <div>
            <label className="mb-2 block text-sm font-semibold text-[#263B3C]">
              Confirm Password *
            </label>

            <input
              type={showPassword ? "text" : "password"}
              name="confirmPassword"
              value={form.confirmPassword}
              onChange={handleChange}
              placeholder="Re-enter password"
              minLength={8}
              required
              className={inputClass}
            />
          </div>

          {/* Show Password */}
          <div className="flex items-center">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-600">
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(e) => setShowPassword(e.target.checked)}
                className="accent-[#B77A20]"
              />
              Show passwords
            </label>
          </div>

          {/* Role */}
          <div className="rounded-xl border border-[#E9D9B5] bg-[#FBF8F0] p-4 md:col-span-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#263B3C]">
                  Administrator Role
                </p>

                <p className="mt-1 text-xs text-gray-500">
                  New accounts will always be created as Admin, not Super Admin.
                </p>
              </div>

              <span className="rounded-full bg-[#E9B325]/20 px-4 py-1.5 text-xs font-bold text-[#8B6508]">
                ADMIN
              </span>
            </div>
          </div>

          {/* Messages */}
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600 md:col-span-2">
              {error}
            </div>
          )}

          {success && (
            <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700 md:col-span-2">
              {success}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col-reverse justify-end gap-3 border-t border-[#EEE7D8] bg-[#FBFAF6] p-5 sm:flex-row md:px-8">
          <button
            type="button"
            onClick={() => router.push("/admin/admins")}
            disabled={loading}
            className="rounded-xl border border-gray-300 px-6 py-3 text-sm font-semibold text-gray-600 transition hover:bg-gray-100 disabled:opacity-60"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-[#263B3C] px-7 py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#B77A20] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Creating..." : "Create Admin →"}
          </button>
        </div>
      </form>
    </div>
  );
}
