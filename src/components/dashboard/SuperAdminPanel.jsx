// src/components/dashboard/SuperAdminPanel.jsx
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import useUser from "../../hooks/useUser";
import useWing from "../../hooks/useWing";
import useSubwing from "../../hooks/useSubwing";
import useRaci from "../../hooks/useRaci"; // added
import RecentRaciWork from "./RecentRaciWork";
import RecentNotices from "./RecentNotices";
import RecentHelpDesk from "./RecentHelpDesk";

/**
 * SuperAdminPanel - Full system control dashboard with access to all operations
 * Based on navigation menu items for role 0
 */
export default function SuperAdminPanel({
  user: userProp = null,
  tasks: tasksProp = null,
  notices: noticesProp = null,
  stats: statsProp = null,
}) {
  // hooks
  const {
    user: userFromHook,
    fetchMe,
    loading: userLoading,
    fetchUsers,
  } = useUser();
  const { getWing, listWings } = useWing();
  const { getSubwing, fetchSubwings } = useSubwing();
  const { fetchList: fetchRaciList } = useRaci();

  // local user (prop > hook)
  const [user, setUser] = useState(userProp || userFromHook || null);

  // wing/subwing detail state
  const [wingDetail, setWingDetail] = useState(null);
  const [subwingDetail, setSubwingDetail] = useState(null);
  const [wingLoading, setWingLoading] = useState(false);
  const [subwingLoading, setSubwingLoading] = useState(false);
  const [wingError, setWingError] = useState(null);
  const [subwingError, setSubwingError] = useState(null);

  // stats state
  const [totalUsers, setTotalUsers] = useState(0);
  const [totalWings, setTotalWings] = useState(0);
  const [totalSubwings, setTotalSubwings] = useState(0);
  const [totalRaciInvolvedInProgress, setTotalRaciInvolvedInProgress] =
    useState(0);
  const [statsLoading, setStatsLoading] = useState(false);

  // fetch authenticated user if needed
  useEffect(() => {
    if (!userProp && !userFromHook) {
      fetchMe().catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // sync user when props or hook change
  useEffect(() => {
    if (userProp) setUser(userProp);
    else if (userFromHook) setUser(userFromHook);
  }, [userProp, userFromHook]);

  // load wing/subwing when user changes
  useEffect(() => {
    let mounted = true;

    async function load() {
      setWingError(null);
      setSubwingError(null);

      const wingId = user?.wing_id ?? user?.wingId ?? user?.wing?.id ?? null;
      const subwingId =
        user?.subw_id ?? user?.subwId ?? user?.subwing?.id ?? null;

      if (wingId) {
        setWingLoading(true);
        try {
          const w = await getWing(wingId);
          if (!mounted) return;
          setWingDetail(w || null);
        } catch (err) {
          if (!mounted) return;
          setWingError(err?.message || "Failed to load wing");
          setWingDetail(null);
        } finally {
          if (mounted) setWingLoading(false);
        }
      } else {
        setWingDetail(null);
      }

      if (subwingId) {
        setSubwingLoading(true);
        try {
          const s = await getSubwing(subwingId);
          if (!mounted) return;
          setSubwingDetail(s || null);
        } catch (err) {
          if (!mounted) return;
          setSubwingError(err?.message || "Failed to load subwing");
          setSubwingDetail(null);
        } finally {
          if (mounted) setSubwingLoading(false);
        }
      } else {
        setSubwingDetail(null);
      }
    }

    if (user) load();
    else {
      setWingDetail(null);
      setSubwingDetail(null);
    }

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // fetch stats
  useEffect(() => {
    let mounted = true;

    async function fetchStats() {
      setStatsLoading(true);
      try {
        // Total users
        const usersRes = await fetchUsers({ limit: 1000 }); // adjust limit as needed
        const usersArray = usersRes?.data || usersRes || [];
        if (mounted) setTotalUsers(usersArray.length);

        // Total wings
        const wingsRes = await listWings({ limit: 1000 });
        const wingsArray = Array.isArray(wingsRes)
          ? wingsRes
          : wingsRes?.data || [];
        if (mounted) setTotalWings(wingsArray.length);

        // Total subwings
        const subwingsRes = await fetchSubwings({ limit: 1000 });
        const subwingsArray = Array.isArray(subwingsRes)
          ? subwingsRes
          : subwingsRes?.data || [];
        if (mounted) setTotalSubwings(subwingsArray.length);

        // RACI tasks where user is involved and status is "In Progress"
        if (user?.id) {
          const raciRes = await fetchRaciList({ limit: 1000 });
          const raciArray = Array.isArray(raciRes)
            ? raciRes
            : raciRes?.data || [];

          // Helper to check if user is involved in a RACI item
          const isUserInvolved = (item) => {
            const userId = user.id;
            // Common fields that may hold user involvement
            const fieldsToCheck = [
              item.responsible_user_id,
              item.accountable_user_id,
              item.assigned_to,
              item.user_id,
            ];
            if (fieldsToCheck.includes(userId)) return true;

            // Check arrays (consulted/informed)
            if (
              Array.isArray(item.consulted_user_ids) &&
              item.consulted_user_ids.includes(userId)
            )
              return true;
            if (
              Array.isArray(item.informed_user_ids) &&
              item.informed_user_ids.includes(userId)
            )
              return true;
            if (Array.isArray(item.user_ids) && item.user_ids.includes(userId))
              return true;

            return false;
          };

          const involvedInProgress = raciArray.filter(
            (item) =>
              isUserInvolved(item) &&
              String(item.status || "").toLowerCase() === "in progress",
          );
          if (mounted)
            setTotalRaciInvolvedInProgress(involvedInProgress.length);
        }
      } catch (err) {
        console.error("Failed to fetch stats:", err);
      } finally {
        if (mounted) setStatsLoading(false);
      }
    }

    if (user?.id) {
      fetchStats();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // flexible fields & fallbacks
  const name =
    (user && (user.name || user.full_name || user.display_name)) ||
    "Super Admin";
  const email = (user && (user.email || "")) || "";
  const avatar =
    (user &&
      (user.avatarUrl || user.avatar || user.profile_img || user.avatar_url)) ||
    null;
  const roleLabel =
    (user && (user.role_label || user.role || (user.roles && user.roles[0]))) ||
    "Super Administrator";

  const wingLabel =
    (wingDetail && (wingDetail.name || wingDetail.title || wingDetail.label)) ||
    user?.wing_name ||
    user?.wingTitle ||
    (typeof user?.wing === "string" ? user.wing : null) ||
    null;

  const subwingLabel =
    (subwingDetail &&
      (subwingDetail.name || subwingDetail.title || subwingDetail.label)) ||
    user?.subwing_name ||
    user?.subw_name ||
    (typeof user?.subwing === "string" ? user.subwing : null) ||
    null;

  // tasks/stats: prefer props -> computed stats -> defaults
  const tasks = tasksProp ||
    user?.recent_tasks || [
      {
        id: 1,
        title: "Review new user registrations",
        due: new Date(Date.now() + 1000 * 60 * 60 * 24 * 1).toISOString(),
        status: "open",
      },
      {
        id: 2,
        title: "Approve wing creation request",
        due: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
        status: "pending",
      },
      {
        id: 3,
        title: "Update system email templates",
        due: new Date(Date.now() + 1000 * 60 * 60 * 24 * 3).toISOString(),
        status: "in-progress",
      },
    ];

  const stats = statsProp || {
    totalUsers: totalUsers || 0,
    activeWings: totalWings || 0,
    pendingApprovals: 8, // kept as placeholder
    openTickets: totalSubwings || 0, // renamed semantically, but we'll change label
    activeRaciTasks: totalRaciInvolvedInProgress || 0,
    totalNotices: 18, // placeholder
  };

  // Handle RACI task click
  const handleRaciTaskClick = (task) => {
    console.log("SuperAdmin RACI task clicked:", task);
  };

  // Super Admin operations from navigation menu
  const superAdminOperations = [
    {
      key: "manage-users",
      title: "Manage Users",
      icon: "users",
      to: "/manage-users",
      color: "#3B82F6",
    },
    {
      key: "manage-wings",
      title: "Manage Wing & Subwing",
      icon: "building",
      to: "/manage-wings",
      color: "#10B981",
    },
    {
      key: "manage-locations",
      title: "Manage Locations",
      icon: "map-marker-alt",
      to: "/manage-locations",
      color: "#8B5CF6",
    },
    {
      key: "manage-notices",
      title: "Manage Notices",
      icon: "bell",
      to: "/manage-notices",
      color: "#F59E0B",
    },
    {
      key: "manage-raci",
      title: "Manage RACI",
      icon: "project-diagram",
      to: "/raci/manage",
      color: "#EF4444",
    },
    {
      key: "manage-helpdesk-members",
      title: "Manage Help Desk Members",
      icon: "headset",
      to: "/manage-helpdesk-members",
      color: "#06B6D4",
    },
    {
      key: "manage-meetings",
      title: "Manage Meetings",
      icon: "calendar",
      to: "/manage-meetings",
      color: "#8B5CF6",
    },
    {
      key: "manage-sops",
      title: "Manage SOPs",
      icon: "file-contract",
      to: "/manage-sops",
      color: "#84CC16",
    },
    {
      key: "manage-forms",
      title: "Manage Forms",
      icon: "file-lines",
      to: "/manage-forms",
      color: "#EC4899",
    },
  ];

  // Recent system actions specific to Super Admin operations
  const recentActions = [
    {
      icon: "user-plus",
      title: "Added new admin user",
      time: "2 hours ago",
      color: "#10B981",
    },
    {
      icon: "building",
      title: "Created new wing",
      time: "Yesterday",
      color: "#3B82F6",
    },
    {
      icon: "bell",
      title: "Published system notice",
      time: "2 days ago",
      color: "#F59E0B",
    },
    {
      icon: "project-diagram",
      title: "Updated RACI matrix",
      time: "3 days ago",
      color: "#EF4444",
    },
  ];

  return (
    <div className="container-fluid superadminpanel-root">
      {/* Header with Super Admin badge */}
      <div className="d-flex align-items-center justify-content-between mb-4 header-row">
        <div className="d-flex align-items-center">
          <div className="avatar-wrap me-3" title={name}>
            {avatar ? (
              <img src={avatar} alt={`${name} avatar`} className="avatar-img" />
            ) : (
              <div className="avatar-fallback">
                {String(name)
                  .split(" ")
                  .map((s) => s[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase()}
              </div>
            )}
          </div>
          <div>
            <div className="d-flex align-items-center gap-2 mb-1">
              <h3 className="mb-0 greeting">Super Admin Dashboard</h3>
              <span className="badge badge-superadmin">
                <i className="fas fa-crown me-1"></i>
                FULL ACCESS
              </span>
            </div>
            <div className="small text-muted">
              <span>
                Full system control — Manage users, wings, RACI, and all system
                operations.
              </span>
            </div>
          </div>
        </div>

        {/* Top-level call-to-action buttons */}
        <div className="d-flex align-items-center gap-2 cta-group">
          {/* Primary CTA: Manage Users */}
          <Link
            to="/manage-users"
            className="btn cta-primary"
            role="button"
            aria-label="Manage Users"
            title="Manage Users"
          >
            <span className="cta-icon" aria-hidden>
              <i className="fas fa-user-plus"></i>
            </span>
            <span className="cta-text">Manage Users</span>
          </Link>

          {/* Secondary CTA: System Overview */}
          <Link
            to="/manage-wings"
            className="btn cta-secondary"
            role="button"
            aria-label="Manage Wings"
            title="Manage Wings"
          >
            <span className="cta-icon" aria-hidden>
              <i className="fas fa-building"></i>
            </span>
            <span className="cta-text">Manage Wings</span>
          </Link>
        </div>
      </div>

      {/* Top grid: Profile / RACI / Notices */}
      <div className="row g-3 mb-4 align-items-stretch">
        {/* Profile with Super Admin badge */}
        <div className="col-12 col-md-4">
          <div className="card profile-card shadow-sm h-100">
            <div className="card-body text-center">
              <div className="mb-3 position-relative">
                {avatar ? (
                  <img
                    src={avatar}
                    alt={`${name} avatar`}
                    className="profile-avatar-img"
                  />
                ) : (
                  <div className="profile-avatar-fallback">
                    {String(name)
                      .split(" ")
                      .map((s) => s[0])
                      .slice(0, 2)
                      .join("")
                      .toUpperCase()}
                  </div>
                )}
                <div className="superadmin-badge">
                  <i className="fas fa-crown"></i>
                </div>
              </div>
              <h5 className="mb-0 profile-name">{name}</h5>
              {email ? (
                <div className="small text-muted mb-2">{email}</div>
              ) : null}
              <div className="d-flex gap-2 justify-content-center mb-3">
                <Link to="/account" className="btn btn-outline-primary btn-sm">
                  <i className="fas fa-user me-1"></i>
                  Profile
                </Link>
                <Link
                  to="/manage-users"
                  className="btn btn-outline-secondary btn-sm"
                >
                  <i className="fas fa-cog me-1"></i>
                  System Control
                </Link>
              </div>
              <div className="d-flex gap-2 flex-wrap justify-content-center mb-3">
                <span className="badge badge-superadmin">
                  <i className="fas fa-crown me-1"></i>
                  SUPER ADMIN
                </span>
                {wingLabel && (
                  <span className="badge badge-wing" title={wingLabel}>
                    <i className="fas fa-building me-1"></i>
                    {wingLabel}
                  </span>
                )}
              </div>
              <div className="small text-muted mt-2">
                <i className="fas fa-clock me-1"></i>
                Last login: {new Date().toLocaleString()}
              </div>
            </div>
          </div>
        </div>

        {/* Recent RACI Work */}
        <div className="col-12 col-md-4">
          <RecentRaciWork
            maxItems={4}
            showViewAll={true}
            compact={false}
            onTaskClick={handleRaciTaskClick}
            title="Pending RACI Approvals"
            subtitle="Tasks requiring your action"
          />
        </div>

        {/* Recent Notices */}
        <div className="col-12 col-md-4">
          <RecentNotices
            notices={noticesProp}
            title="Latest System Notices"
            subtitle="Recent announcements"
            showManageLink={true}
            manageLink="/manage-notices"
          />
        </div>
      </div>

      {/* System Stats Cards */}
      <div className="row g-3 mb-4">
        <div className="col-12 col-md-3">
          <div className="card stat-card shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex align-items-center mb-2">
                <div
                  className="stat-icon me-3"
                  style={{ backgroundColor: "rgba(59, 130, 246, 0.1)" }}
                >
                  <i className="fas fa-users text-primary"></i>
                </div>
                <div>
                  <small className="text-muted">Total Users</small>
                  <div className="h4 mb-0" style={{ fontWeight: 700 }}>
                    {stats.totalUsers}
                  </div>
                </div>
              </div>
              <div className="small text-muted">Registered in system</div>
              <Link
                to="/manage-users"
                className="small text-decoration-none d-block mt-2"
              >
                Manage users <i className="fas fa-arrow-right ms-1"></i>
              </Link>
            </div>
          </div>
        </div>

        <div className="col-12 col-md-3">
          <div className="card stat-card shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex align-items-center mb-2">
                <div
                  className="stat-icon me-3"
                  style={{ backgroundColor: "rgba(16, 185, 129, 0.1)" }}
                >
                  <i className="fas fa-building text-success"></i>
                </div>
                <div>
                  <small className="text-muted">Active Wings</small>
                  <div className="h4 mb-0" style={{ fontWeight: 700 }}>
                    {stats.activeWings}
                  </div>
                </div>
              </div>
              <div className="small text-muted">Departments/Units</div>
              <Link
                to="/manage-wings"
                className="small text-decoration-none d-block mt-2"
              >
                Manage wings <i className="fas fa-arrow-right ms-1"></i>
              </Link>
            </div>
          </div>
        </div>

        <div className="col-12 col-md-3">
          <div className="card stat-card shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex align-items-center mb-2">
                <div
                  className="stat-icon me-3"
                  style={{ backgroundColor: "rgba(239, 68, 68, 0.1)" }}
                >
                  <i className="fas fa-sitemap text-danger"></i>{" "}
                  {/* Changed icon */}
                </div>
                <div>
                  <small className="text-muted">Active Subwings</small>{" "}
                  {/* Changed label */}
                  <div className="h4 mb-0" style={{ fontWeight: 700 }}>
                    {stats.openTickets}{" "}
                    {/* Reusing openTickets key for subwings count */}
                  </div>
                </div>
              </div>
              <div className="small text-muted">Subwings / Units</div>{" "}
              {/* Changed description */}
              <Link
                to="/manage-wings" // Updated link to wing management
                className="small text-decoration-none d-block mt-2"
              >
                Manage subwings <i className="fas fa-arrow-right ms-1"></i>
              </Link>
            </div>
          </div>
        </div>

        <div className="col-12 col-md-3">
          <div className="card stat-card shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex align-items-center mb-2">
                <div
                  className="stat-icon me-3"
                  style={{ backgroundColor: "rgba(139, 92, 246, 0.1)" }}
                >
                  <i className="fas fa-tasks text-purple"></i>
                </div>
                <div>
                  <small className="text-muted">RACI Tasks</small>
                  <div className="h4 mb-0" style={{ fontWeight: 700 }}>
                    {stats.activeRaciTasks}
                  </div>
                </div>
              </div>
              <div className="small text-muted">My in-progress tasks</div>{" "}
              {/* Changed description */}
              <Link
                to="/raci/manage"
                className="small text-decoration-none d-block mt-2"
              >
                Manage RACI <i className="fas fa-arrow-right ms-1"></i>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Super Admin Operations Grid */}
      <div className="row g-3 mb-4">
        <div className="col-12">
          <div className="card shadow-sm">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-4">
                <div>
                  <h5 className="mb-0" style={{ fontWeight: 700 }}>
                    <i className="fas fa-tools me-2 text-primary"></i>
                    Super Admin Operations
                  </h5>
                  <p className="text-muted small mb-0">
                    Full system control and management
                  </p>
                </div>
                <div className="small text-muted">
                  Role:{" "}
                  <span className="fw-bold text-purple">
                    Super Administrator
                  </span>
                </div>
              </div>

              <div className="row g-3">
                {superAdminOperations.map((op) => (
                  <div key={op.key} className="col-12 col-md-6 col-lg-4">
                    <Link
                      to={op.to}
                      className="card operation-card text-decoration-none h-100"
                      style={{ borderLeftColor: op.color }}
                    >
                      <div className="card-body">
                        <div className="d-flex align-items-center">
                          <div
                            className="operation-icon me-3"
                            style={{
                              backgroundColor: op.color + "20",
                              color: op.color,
                            }}
                          >
                            <i className={`fas fa-${op.icon}`}></i>
                          </div>
                          <div className="flex-grow-1">
                            <h6 className="mb-1 fw-bold">{op.title}</h6>
                            <p className="small text-muted mb-0">
                              {op.key.includes("users") &&
                                "Add, edit, or remove system users"}
                              {op.key.includes("wings") &&
                                "Manage wings and subwings"}
                              {op.key.includes("locations") &&
                                "Manage physical locations"}
                              {op.key.includes("notices") &&
                                "Create and publish notices"}
                              {op.key.includes("raci") &&
                                "Configure RACI matrix"}
                              {op.key.includes("helpdesk") &&
                                "Manage help desk team"}
                              {op.key.includes("meetings") &&
                                "Manage meeting rooms"}
                              {op.key.includes("sops") &&
                                "Manage Standard Operating Procedures"}
                              {op.key.includes("forms") && "Manage all forms"}
                            </p>
                          </div>
                          <div className="ms-2 text-muted">
                            <i className="fas fa-chevron-right"></i>
                          </div>
                        </div>
                      </div>
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activities & Quick Help Desk */}

      {/* Styles */}
      <style jsx="true">{`
        .superadminpanel-root {
          padding: 20px;
          max-width: 1400px;
          margin: 0 auto;
        }

        .header-row {
          gap: 12px;
        }

        /* Super Admin specific styles */
        .badge-superadmin {
          background: linear-gradient(135deg, #8b5cf6, #7c3aed);
          color: white;
          font-weight: 800;
          border-radius: 999px;
          padding: 6px 12px;
          font-size: 0.75rem;
        }

        /* Avatar / header */
        .avatar-wrap {
          width: 64px;
          height: 64px;
          border-radius: 12px;
          overflow: hidden;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(
            135deg,
            rgba(139, 92, 246, 0.12),
            rgba(124, 58, 237, 0.08)
          );
          border: 2px solid rgba(139, 92, 246, 0.3);
        }
        .avatar-img {
          width: 64px;
          height: 64px;
          object-fit: cover;
          border-radius: 10px;
        }
        .avatar-fallback {
          width: 64px;
          height: 64px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-weight: 700;
          color: #8b5cf6;
          font-size: 18px;
        }
        .greeting {
          font-weight: 800;
          color: #1a202c;
        }

        /* CTA buttons */
        .cta-group {
          gap: 10px;
        }
        .cta-primary {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          background: linear-gradient(180deg, #8b5cf6, #7c3aed);
          color: white;
          padding: 12px 18px;
          border: none;
          border-radius: 10px;
          font-weight: 700;
          box-shadow: 0 10px 30px rgba(139, 92, 246, 0.2);
          text-decoration: none;
        }
        .cta-primary:hover {
          transform: translateY(-3px);
          color: white;
        }
        .cta-secondary {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          background: linear-gradient(180deg, #10b981, #059669);
          color: white;
          padding: 12px 18px;
          border: none;
          border-radius: 10px;
          font-weight: 700;
          box-shadow: 0 10px 30px rgba(16, 185, 129, 0.2);
          text-decoration: none;
        }
        .cta-secondary:hover {
          transform: translateY(-3px);
          color: white;
        }
        .cta-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 20px;
          height: 20px;
        }

        /* Profile card */
        .profile-card {
          text-align: center;
          border-radius: 12px;
          border: none;
          background: linear-gradient(135deg, #f8fafc, #f1f5f9);
          position: relative;
        }
        .superadmin-badge {
          position: absolute;
          bottom: 0;
          right: 50%;
          transform: translateX(50%);
          background: linear-gradient(135deg, #8b5cf6, #7c3aed);
          color: white;
          width: 32px;
          height: 32px;
          border-radius: 999px;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 3px solid white;
        }
        .profile-avatar-img {
          width: 96px;
          height: 96px;
          object-fit: cover;
          border-radius: 999px;
          border: 3px solid #e2e8f0;
        }
        .profile-avatar-fallback {
          width: 96px;
          height: 96px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, #6366f1, #10b981);
          font-weight: 700;
          font-size: 24px;
          color: white;
          border-radius: 999px;
          border: 3px solid #e2e8f0;
        }
        .profile-name {
          font-weight: 800;
          margin-top: 6px;
          color: #1e293b;
        }

        /* Stats cards */
        .stat-card {
          border-radius: 10px;
          border: none;
          transition: transform 0.2s;
        }
        .stat-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1) !important;
        }
        .stat-icon {
          width: 48px;
          height: 48px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.5rem;
        }

        /* Operation cards */
        .operation-card {
          border: 1px solid #e9ecef;
          border-radius: 10px;
          border-left-width: 4px;
          transition: all 0.2s;
          background: white;
        }
        .operation-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1);
          border-color: #dee2e6;
          text-decoration: none;
        }
        .operation-icon {
          width: 48px;
          height: 48px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.25rem;
        }

        /* Recent Actions */
        .recent-actions-list {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .action-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px;
          background: #f8fafc;
          border-radius: 8px;
          transition: background-color 0.2s;
          cursor: pointer;
        }
        .action-item:hover {
          background: #f1f5f9;
        }
        .action-icon {
          width: 40px;
          height: 40px;
          background: white;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1rem;
        }
        .action-content {
          flex: 1;
        }
        .action-title {
          font-weight: 600;
          font-size: 0.9rem;
          margin-bottom: 2px;
          color: #1e293b;
        }
        .action-time {
          font-size: 0.75rem;
          color: #64748b;
        }
        .action-arrow {
          color: #94a3b8;
        }

        /* Badges */
        .badge {
          font-weight: 700;
          border-radius: 999px;
          padding: 6px 10px;
          font-size: 0.75rem;
        }
        .badge-wing {
          background: rgba(0, 97, 242, 0.12);
          color: #0048b2;
        }
        .text-purple {
          color: #8b5cf6;
        }

        /* Responsive adjustments */
        @media (max-width: 768px) {
          .cta-group {
            flex-direction: column;
            align-items: stretch;
            gap: 8px;
            width: 100%;
          }
          .cta-primary,
          .cta-secondary {
            width: 100%;
            justify-content: center;
          }
          .header-row {
            flex-direction: column;
            align-items: flex-start;
            gap: 12px;
          }
          .superadminpanel-root {
            padding: 15px;
          }
        }

        @media (max-width: 576px) {
          .operation-icon {
            width: 40px;
            height: 40px;
            font-size: 1rem;
          }
          .stat-icon {
            width: 40px;
            height: 40px;
            font-size: 1.25rem;
          }
        }
      `}</style>
    </div>
  );
}
