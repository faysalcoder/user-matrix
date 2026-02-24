// src/pages/Dashboard.jsx
import React from "react";
import useAuth from "../hooks/useAuth";
import SuperAdminPanel from "../components/dashboard/SuperAdminPanel";
import AdminPanel from "../components/dashboard/AdminPanel";
import UserPanel from "../components/dashboard/UserPanel";
import HodPanel from "../components/dashboard/HodPanel";
import RoleNotAllowed from "../components/dashboard/RoleNotAllowed";
import DashboardLayout from "../layouts/DashboardLayout";
import TopManagementPanel from "../components/dashboard/TopManagementPanel";
// import RolePreview from "../components/dashboard/RolePreview"; // optional dev helper

export default function Dashboard() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border" role="status" />
        <div className="mt-2">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container py-5 text-center">
        <h4>Not signed in</h4>
        <p>Please login to access the dashboard.</p>
      </div>
    );
  }

  const role = String(user.role ?? user?.role ?? "2"); // default to '2' user

  // Role mapping:
  // 0 -> superadmin
  // 1 -> admin
  // 2 -> user
  // 3 -> hod
  return (
    <DashboardLayout>
      <div>
        <div className="container py-4">
          {/* Optional dev helper: preview as different roles (remove in production) */}
          {/* <div className="mb-3">
          <RolePreview />
        </div> */}

          {/* Render role-specific panel */}
          {role === "0" && (
            <SuperAdminPanel
              user={user}
              systemHealth={{
                database: "healthy",
                api: "healthy",
                storage: "healthy",
                uptime: "99.9%",
                activeUsers: 42,
              }}
              accessLevels={{
                users: "full",
                system: "full",
                data: "full",
                security: "full",
                billing: "full",
              }}
            />
          )}
          {role === "1" && <AdminPanel user={user} />}
          {role === "2" && <UserPanel user={user} />}
          {role === "3" && <HodPanel user={user} />}
          {role === "4" && <TopManagementPanel user={user} />}

          {/* If none matched, show fallback */}
          {!["0", "1", "2", "3", "4"].includes(role) && <RoleNotAllowed />}
        </div>
      </div>
    </DashboardLayout>
  );
}
