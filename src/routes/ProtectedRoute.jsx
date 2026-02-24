// src/routes/ProtectedRoute.jsx
import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import useAuth from "../hooks/useAuth";

/**
 * ProtectedRoute
 *
 * Props:
 *  - allowedRoles: array|null  -- if provided, user.role must match one of these
 *  - children: React node      -- optional, if you want to pass the protected element directly
 *  - gifSrc: string            -- optional path to the "checking" GIF (default: "/images/auth-checking.gif")
 *  - altText: string           -- optional alt text for accessibility
 *
 * Usage notes:
 *  - For CRA or Vite projects: put the GIF in `public/images/auth-checking.gif` (then use the default).
 *  - If you want the GIF bundled by the build system, import it and pass as <ProtectedRoute gifSrc={importedGif} />.
 */

export default function ProtectedRoute({
  allowedRoles = null,
  children = null,
  gifSrc = "/loading.gif",
  altText = "Checking authentication",
}) {
  const { token, user, loading } = useAuth();

  // Loading: show centered GIF + accessible text.
  // The JSX uses Tailwind utility classes if you have Tailwind.
  // It also provides inline styles as a fallback so it looks fine without Tailwind.
  if (loading) {
    return (
      <div
        className="items-center justify-center min-h-[100%] p-4 bg-white fixed inset-0"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "100vh",
          padding: 16,
          backgroundColor: "#ffffff",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
        }}
        aria-busy="true"
        aria-live="polite"
      >
        <div style={{ textAlign: "center" }}>
          <img
            src={gifSrc}
            alt={altText}
            // Tailwind size classes (optional) + inline fallback
            className="mx-auto w-24 h-24 object-contain"
            style={{ width: 96, height: 96, objectFit: "contain" }}
          />
          <p
            className="mt-2 text-sm text-gray-600"
            style={{ marginTop: 8, fontSize: 14, color: "#6b7280" }}
          >
            Loading
          </p>
        </div>
      </div>
    );
  }

  // Not logged in -> redirect to login
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  // Role check (if allowedRoles supplied)
  if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
    const userRole = user?.role ?? null;
    const has = allowedRoles.some((r) => String(r) === String(userRole));
    if (!has) return <Navigate to="/unauthorized" replace />;
  }

  // Render children (if provided) or nested routes via <Outlet />
  return children ? children : <Outlet />;
}
