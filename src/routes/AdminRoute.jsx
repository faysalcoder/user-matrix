// src/routes/AdminRoute.jsx
import React from "react";
import { Navigate } from "react-router-dom";
import useAuth from "../hooks/useAuth";

/**
 * AdminRoute
 *
 * Usage:
 * <AdminRoute>
 *   <DashboardLayout><SomeAdminPage/></DashboardLayout>
 * </AdminRoute>
 *
 * Behavior:
 * - If auth is still loading -> shows a small loading placeholder.
 * - If not authenticated -> redirect to /login
 * - If authenticated but role is not admin (1) or superadmin (0) -> redirect to /unauthorized
 * - If authenticated and role is 0 or 1 -> render children
 *
 * This component tolerantly reads role from several possible shapes on the auth user:
 *  auth.user.role, auth.user.role_id, auth.userData.role, etc.
 */
export default function AdminRoute({ children, allowedRoles = [0, 1] }) {
  const auth = useAuth() || {};
  const authUser = auth.user ?? auth.userData ?? auth.userInfo ?? null;
  const loading = auth.loading ?? false;

  // tolerant role extraction
  const roleVal =
    authUser?.role ??
    authUser?.role_id ??
    authUser?.user?.role ??
    authUser?.user?.role_id ??
    undefined;

  const roleNumber =
    roleVal !== undefined && roleVal !== null ? Number(roleVal) : undefined;

  if (loading) {
    // small centered loading indicator (matches your SuperAdminRoute style)
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "40vh",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <svg
            width="36"
            height="36"
            viewBox="0 0 38 38"
            xmlns="http://www.w3.org/2000/svg"
            style={{ marginBottom: 8 }}
          >
            <g
              transform="translate(1 1)"
              strokeWidth="2"
              fill="none"
              fillRule="evenodd"
            >
              <circle
                strokeOpacity="0.25"
                stroke="#0d6efd"
                cx="18"
                cy="18"
                r="18"
              />
              <path d="M36 18c0-9.94-8.06-18-18-18" stroke="#0d6efd">
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  from="0 18 18"
                  to="360 18 18"
                  dur="1s"
                  repeatCount="indefinite"
                />
              </path>
            </g>
          </svg>
          <div style={{ fontWeight: 600 }}>Checking permissions…</div>
        </div>
      </div>
    );
  }

  // not logged in -> redirect to login
  if (!authUser) {
    return <Navigate to="/login" replace />;
  }

  // allow if roleNumber is one of allowedRoles
  if (roleNumber === undefined || !allowedRoles.includes(roleNumber)) {
    return <Navigate to="/unauthorized" replace />;
  }

  // OK — render children
  return <>{children}</>;
}
