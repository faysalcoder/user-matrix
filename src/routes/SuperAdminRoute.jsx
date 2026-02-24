// src/routes/SuperAdminRoute.jsx
import React from "react";
import { Navigate } from "react-router-dom";
import useAuth from "../hooks/useAuth";

/**
 * SuperAdminRoute
 *
 * Usage:
 * <SuperAdminRoute>
 *   <DashboardLayout><ManageUsers/></DashboardLayout>
 * </SuperAdminRoute>
 *
 * Behavior:
 * - If auth is still loading -> shows a small loading placeholder.
 * - If not authenticated -> redirect to /login
 * - If authenticated but role !== 0 -> redirect to /unauthorized
 * - If authenticated and role === 0 -> render children
 */
export default function SuperAdminRoute({ children }) {
  // useAuth expected to return an object like { user, loading, ... }
  const auth = useAuth() || {};
  const authUser = auth.user ?? auth?.userData ?? null;
  const loading = auth.loading ?? false;

  // Determine role in a tolerant way
  const roleVal =
    authUser?.role ?? authUser?.user?.role ?? authUser?.role_id ?? undefined;
  const roleNumber = roleVal !== undefined ? Number(roleVal) : undefined;

  if (loading) {
    // You can replace with your app's loading overlay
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

  // If not logged in, redirect to login
  if (!authUser) {
    return <Navigate to="/login" replace />;
  }

  // Only allow role === 0 (super admin)
  if (roleNumber !== 0) {
    return <Navigate to="/unauthorized" replace />;
  }

  // OK — render children
  return <>{children}</>;
}
