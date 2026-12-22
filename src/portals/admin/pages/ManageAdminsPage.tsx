
"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Admin = {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
};

export default function ManageAdminsPage() {
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  const [editingAdmin, setEditingAdmin] = useState<Admin | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    email: "",
    status: "ACTIVE",
    password: "",
  });

  const fetchAdmins = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/admin/admins", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result?.error?.message || "Unable to load admin accounts."
        );
      }

      const list = Array.isArray(result?.data)
        ? result.data
        : result?.data?.admins ?? result?.admins ?? [];

      setAdmins(list);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAdmins();
  }, [fetchAdmins]);

  const totalAdmins = admins.length;
  const activeAdmins = admins.filter((admin) => admin.isActive).length;
  const inactiveAdmins = totalAdmins - activeAdmins;

  const formatDate = (date: string) => {
    if (!date) return "-";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const openEdit = (admin: Admin) => {
    setEditingAdmin(admin);
    setEditForm({
      name: admin.name,
      email: admin.email,
      status: admin.isActive ? "ACTIVE" : "INACTIVE",
      password: "",
    });
    setError("");
    setSuccess("");
  };

  const handleEdit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!editingAdmin) return;

    if (!editForm.name.trim() || !editForm.email.trim()) {
      setError("Name and email are required.");
      return;
    }

    if (editForm.password && editForm.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const body: {
        name: string;
        email: string;
        status: string;
        password?: string;
      } = {
        name: editForm.name.trim(),
        email: editForm.email.trim(),
        status: editForm.status,
      };

      if (editForm.password) {
        body.password = editForm.password;
      }

      const response = await fetch(
        `/api/admin/admins/${editingAdmin.id}`,
        {
          method: "PATCH",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result?.error?.message || "Unable to update admin."
        );
      }

      setEditingAdmin(null);
      setSuccess("Admin account updated successfully.");
      await fetchAdmins();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update admin."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (admin: Admin) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${admin.name}'s admin account?`
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      const response = await fetch(
        `/api/admin/admins/${admin.id}`,
        {
          method: "DELETE",
          credentials: "same-origin",
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result?.error?.message || "Unable to delete admin."
        );
      }

      setSuccess("Admin account deleted successfully.");
      await fetchAdmins();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete admin."
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F4EF] p-4 md:p-7">
      {/* Back Button */}
      <div className="mb-5">
        <Link
          href="/admin/dashboard"
          className="inline-flex items-center gap-2 rounded-lg border border-[#E6DCC4] bg-white px-4 py-2.5 text-sm font-semibold text-[#263B3C] shadow-sm transition hover:border-[#B77A20] hover:bg-[#FBFAF6]"
        >
          <span className="text-lg">←</span>
          Back to Dashboard
        </Link>
      </div>

      {/* Header */}
      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[2px] text-[#A77A25]">
            Admin Management
          </p>

          <h1 className="text-2xl font-bold text-[#263B3C] md:text-3xl">
            Manage Admins
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Manage your Salem Bouncers administrator accounts.
          </p>
        </div>

        <Link
          href="/admin/admins/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#263B3C] px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#B77A20]"
        >
          <span className="text-lg">+</span>
          Add New Admin
        </Link>
      </div>

      {/* Messages */}
      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          {success}
        </div>
      )}

      {/* Summary Cards */}
      <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E6DCC4] bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-gray-500">Total Admins</p>
          <h2 className="mt-3 text-3xl font-bold text-[#263B3C]">
            {loading ? "..." : totalAdmins}
          </h2>
        </div>

        <div className="rounded-2xl border border-[#E6DCC4] bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-gray-500">Active Admins</p>
          <h2 className="mt-3 text-3xl font-bold text-green-600">
            {loading ? "..." : activeAdmins}
          </h2>
        </div>

        <div className="rounded-2xl border border-[#E6DCC4] bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-gray-500">Inactive Admins</p>
          <h2 className="mt-3 text-3xl font-bold text-red-500">
            {loading ? "..." : inactiveAdmins}
          </h2>
        </div>
      </div>

      {/* Edit Form */}
      {editingAdmin && (
        <form
          onSubmit={handleEdit}
          className="mb-7 rounded-2xl border border-[#E6DCC4] bg-white p-5 shadow-sm md:p-7"
        >
          <h2 className="mb-5 text-lg font-bold text-[#263B3C]">
            Edit Admin Account
          </h2>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-semibold text-[#263B3C]">
                Full Name
              </label>
              <input
                value={editForm.name}
                onChange={(e) =>
                  setEditForm({ ...editForm, name: e.target.value })
                }
                required
                className="w-full rounded-xl border border-[#D8C9A5] px-4 py-3 text-sm outline-none focus:border-[#B77A20]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-[#263B3C]">
                Email Address
              </label>
              <input
                type="email"
                value={editForm.email}
                onChange={(e) =>
                  setEditForm({ ...editForm, email: e.target.value })
                }
                required
                className="w-full rounded-xl border border-[#D8C9A5] px-4 py-3 text-sm outline-none focus:border-[#B77A20]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-[#263B3C]">
                Account Status
              </label>
              <select
                value={editForm.status}
                onChange={(e) =>
                  setEditForm({ ...editForm, status: e.target.value })
                }
                className="w-full rounded-xl border border-[#D8C9A5] px-4 py-3 text-sm outline-none focus:border-[#B77A20]"
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-[#263B3C]">
                New Password (Optional)
              </label>
              <input
                type="password"
                value={editForm.password}
                onChange={(e) =>
                  setEditForm({ ...editForm, password: e.target.value })
                }
                placeholder="Leave empty to keep current password"
                className="w-full rounded-xl border border-[#D8C9A5] px-4 py-3 text-sm outline-none focus:border-[#B77A20]"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={() => setEditingAdmin(null)}
              className="rounded-xl border border-gray-300 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-100"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#263B3C] px-6 py-3 text-sm font-bold text-white hover:bg-[#B77A20] disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      )}

      {/* Admin Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E6DCC4] bg-white shadow-sm">
        <div className="border-b border-[#EEE7D8] bg-[#FBFAF6] px-5 py-5">
          <h2 className="font-bold text-[#263B3C]">
            Administrator Accounts
          </h2>
          <p className="mt-1 text-xs text-gray-500">
            All registered administrators.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-[#F8F6EF] text-xs uppercase tracking-wider text-gray-500">
              <tr>
                <th className="px-5 py-4">Admin</th>
                <th className="px-5 py-4">Email</th>
                <th className="px-5 py-4">Created</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Role</th>
                <th className="px-5 py-4">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#EEE7D8]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-gray-500">
                    Loading admin accounts...
                  </td>
                </tr>
              ) : admins.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-gray-500">
                    No admin accounts found.
                  </td>
                </tr>
              ) : (
                admins.map((admin) => (
                  <tr key={admin.id} className="transition hover:bg-[#FBFAF6]">
                    <td className="px-5 py-4 font-semibold text-[#263B3C]">
                      {admin.name}
                    </td>

                    <td className="px-5 py-4 text-gray-600">
                      {admin.email}
                    </td>

                    <td className="px-5 py-4 text-gray-500">
                      {formatDate(admin.createdAt)}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          admin.isActive
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-600"
                        }`}
                      >
                        {admin.isActive ? "ACTIVE" : "INACTIVE"}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span className="rounded-full bg-[#E9B325]/20 px-3 py-1 text-xs font-bold text-[#8B6508]">
                        {admin.role}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(admin)}
                          className="rounded-lg border border-[#D8C9A5] px-3 py-2 text-xs font-semibold text-[#263B3C] hover:bg-[#FBF8F0]"
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(admin)}
                          className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="mt-4 text-xs text-gray-400">
        Admin accounts are loaded directly from the database.
      </p>
    </div>
  );
}
