// src/components/dashboard/TopManagementPanel.jsx
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import useUser from "../../hooks/useUser";
import useWing from "../../hooks/useWing";
import useSubwing from "../../hooks/useSubwing";
import RecentRaciWork from "./RecentRaciWork";
import RecentNotices from "./RecentNotices";

/**
 * TopManagementPanel dashboard
 *
 * - Shows profile, wing badges
 * - Prominent RACI card + Notices
 * - Management-specific CTAs and stats
 */
export default function TopManagementPanel({
  user: userProp = null,
  tasks: tasksProp = null,
  notices: noticesProp = null,
  stats: statsProp = null,
  upcoming: upcomingProp = null,
}) {
  // hooks
  const { user: userFromHook, fetchMe, loading: userLoading } = useUser();
  const { getWing } = useWing();

  // local user (prop > hook)
  const [user, setUser] = useState(userProp || userFromHook || null);

  // wing detail state
  const [wingDetail, setWingDetail] = useState(null);
  const [wingLoading, setWingLoading] = useState(false);
  const [wingError, setWingError] = useState(null);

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

  // load wing when user changes
  useEffect(() => {
    let mounted = true;

    async function load() {
      setWingError(null);

      const wingId = user?.wing_id ?? user?.wingId ?? user?.wing?.id ?? null;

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
    }

    if (user) load();
    else {
      setWingDetail(null);
    }

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // date helpers
  function formatBigDate(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    const dd = String(d.getDate()).padStart(2, "0");
    const monthNames = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const mon = monthNames[d.getMonth()].toLowerCase();
    const yyyy = d.getFullYear();
    return `${dd} ${mon} ${yyyy}`;
  }

  function formatTime(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    if (hours === 0) hours = 12;
    return `${String(hours).padStart(2, "0")}:${minutes} ${ampm}`;
  }

  // flexible fields & fallbacks
  const name =
    (user && (user.name || user.full_name || user.display_name)) || "Manager";
  const email = (user && (user.email || "")) || "";
  const avatar =
    (user &&
      (user.avatarUrl || user.avatar || user.profile_img || user.avatar_url)) ||
    null;
  const roleLabel =
    (user &&
      (user.role_label || user.designation || (user.roles && user.roles[0]))) ||
    "Top Management";

  const wingLabel =
    (wingDetail && (wingDetail.name || wingDetail.title || wingDetail.label)) ||
    user?.wing_name ||
    user?.wingTitle ||
    (typeof user?.wing === "string" ? user.wing : null) ||
    null;

  // tasks/stats/upcoming: prefer props -> user fields -> defaults
  const tasks = tasksProp ||
    user?.recent_tasks || [
      {
        id: 1,
        title: "Review Q4 Financial Report",
        due: new Date(Date.now() + 1000 * 60 * 60 * 24 * 2).toISOString(),
        status: "in-progress",
      },
      {
        id: 2,
        title: "Approve Annual Budget",
        due: new Date(Date.now() + 1000 * 60 * 60 * 24 * 5).toISOString(),
        status: "open",
      },
      {
        id: 3,
        title: "Strategic Planning Meeting",
        due: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString(),
        status: "open",
      },
    ];

  const stats = statsProp || {
    pendingApprovals: 12,
    activeProjects: 8,
    teamMembers: 45,
    kpis: 92,
  };

  const upcoming = upcomingProp || [
    {
      id: 1,
      title: "Board Meeting - Quarterly Review",
      start: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
      location: "Board Room - Floor 15",
    },
    {
      id: 2,
      title: "Executive Committee Meeting",
      start: new Date(Date.now() + 1000 * 60 * 60 * 24 * 3).toISOString(),
      location: "Executive Suite",
    },
    {
      id: 3,
      title: "Stakeholder Presentation",
      start: new Date(Date.now() + 1000 * 60 * 60 * 24 * 5).toISOString(),
      location: "Conference Hall A",
    },
  ];

  // Handle RACI task click
  const handleRaciTaskClick = (task) => {
    console.log("RACI task clicked:", task);
  };

  return (
    <div className="container-fluid managementpanel-root">
      {/* Header with large CTAs */}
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
            <h3 className="mb-0 greeting">{roleLabel} Dashboard</h3>
            <div className="small text-muted">
              <span>Strategic oversight — approvals, management.</span>
            </div>
          </div>
        </div>

        {/* Top-level call-to-action buttons */}
        <div className="d-flex align-items-center gap-2 cta-group">
          {/* Primary CTA: Create Strategic Meeting */}

          {/* Secondary CTA: Create Ticket */}
          <Link
            to="/help-desk/my-tickets/create"
            className="btn cta-review-approvals"
            role="button"
            aria-label="Create Ticket"
            title="Create Ticket"
          >
            <span className="cta-icon" aria-hidden>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="cta-text">Create Ticket</span>
          </Link>

          <Link
            to="/meeting-room-booking?type=strategic"
            className="btn cta-strategic-meeting"
            role="button"
            aria-label="Schedule Strategic Meeting"
            title="Schedule Strategic Meeting"
          >
            <span className="cta-icon" aria-hidden>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <rect
                  x="3"
                  y="5"
                  width="18"
                  height="16"
                  rx="2"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
                <path
                  d="M16 3v4M8 3v4M3 11h18M8 15h8"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="cta-text">Create Meeting</span>
          </Link>
        </div>
      </div>

      {/* Top grid: Profile / RACI / Notices */}
      <div className="row g-3 mb-4 align-items-stretch">
        {/* Profile */}
        <div className="col-12 col-md-4">
          <div className="card profile-card shadow-sm h-100">
            <div className="card-body text-center">
              <div className="mb-3">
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
                  to="/account"
                  className="btn btn-outline-secondary btn-sm"
                >
                  <i className="fas fa-cog me-1"></i>
                  Settings
                </Link>
              </div>
              <div className="d-flex gap-2 flex-wrap justify-content-center mb-3">
                {wingLoading ? (
                  <span className="badge badge-wing">Loading wing…</span>
                ) : wingError ? (
                  <span className="badge badge-wing">Wing unavailable</span>
                ) : wingLabel ? (
                  <span className="badge badge-wing" title={wingLabel}>
                    <i className="fas fa-building me-1"></i>
                    {wingLabel}
                  </span>
                ) : null}
                {/* <span className="badge badge-management">
                  <i className="fas fa-star me-1"></i>
                  {roleLabel}
                </span> */}
              </div>
              <div className="small text-muted mt-2">
                <i className="fas fa-clock me-1"></i>
                Last login:{" "}
                {new Date().toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </div>
            </div>
          </div>
        </div>

        {/* RACI Dashboard */}
        <div className="col-12 col-md-4">
          <RecentRaciWork
            maxItems={3}
            showViewAll={true}
            compact={false}
            onTaskClick={handleRaciTaskClick}
          />
        </div>

        {/* Notices */}
        <div className="col-12 col-md-4">
          <RecentNotices notices={noticesProp} />
        </div>
      </div>

      {/* Stats Cards for Management */}
      {/* <div className="row g-3 mb-4">
        <div className="col-12 col-md-3">
          <div className="card stat-card shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex align-items-center mb-2">
                <div className="stat-icon me-3">
                  <i className="fas fa-clipboard-check text-primary"></i>
                </div>
                <div>
                  <small className="text-muted">Pending Approvals</small>
                  <div className="h4 mb-0" style={{ fontWeight: 700 }}>
                    {stats.pendingApprovals}
                  </div>
                </div>
              </div>
              <div className="small text-muted">Awaiting your review</div>
              <Link
                to="/approvals/pending"
                className="small text-decoration-none d-block mt-2"
              >
                Review now <i className="fas fa-arrow-right ms-1"></i>
              </Link>
            </div>
          </div>
        </div>
        <div className="col-12 col-md-3">
          <div className="card stat-card shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex align-items-center mb-2">
                <div className="stat-icon me-3">
                  <i className="fas fa-project-diagram text-success"></i>
                </div>
                <div>
                  <small className="text-muted">Active Projects</small>
                  <div className="h4 mb-0" style={{ fontWeight: 700 }}>
                    {stats.activeProjects}
                  </div>
                </div>
              </div>
              <div className="small text-muted">Under your oversight</div>
              <Link
                to="/projects"
                className="small text-decoration-none d-block mt-2"
              >
                View projects <i className="fas fa-arrow-right ms-1"></i>
              </Link>
            </div>
          </div>
        </div>
        <div className="col-12 col-md-3">
          <div className="card stat-card shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex align-items-center mb-2">
                <div className="stat-icon me-3">
                  <i className="fas fa-users text-warning"></i>
                </div>
                <div>
                  <small className="text-muted">Team Members</small>
                  <div className="h4 mb-0" style={{ fontWeight: 700 }}>
                    {stats.teamMembers}
                  </div>
                </div>
              </div>
              <div className="small text-muted">In your organization</div>
              <Link
                to="/organization/teams"
                className="small text-decoration-none d-block mt-2"
              >
                Manage teams <i className="fas fa-arrow-right ms-1"></i>
              </Link>
            </div>
          </div>
        </div>
        <div className="col-12 col-md-3">
          <div className="card stat-card shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex align-items-center mb-2">
                <div className="stat-icon me-3">
                  <i className="fas fa-chart-line text-danger"></i>
                </div>
                <div>
                  <small className="text-muted">KPI Score</small>
                  <div className="h4 mb-0" style={{ fontWeight: 700 }}>
                    {stats.kpis}%
                  </div>
                </div>
              </div>
              <div className="small text-muted">Performance metrics</div>
              <Link
                to="/analytics/kpis"
                className="small text-decoration-none d-block mt-2"
              >
                View analytics <i className="fas fa-arrow-right ms-1"></i>
              </Link>
            </div>
          </div>
        </div>
      </div> */}

      {/* Executive Meetings & Management Tools */}
      {/* <div className="row g-3">
        <div className="col-lg-6">
          <div className="card shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <div>
                  <h6 className="mb-0" style={{ fontWeight: 700 }}>
                    <i className="fas fa-briefcase me-2 text-primary"></i>
                    Executive Meetings
                  </h6>
                  <p className="text-muted small mb-0">
                    Strategic meetings and board sessions
                  </p>
                </div>
                <Link
                  to="/executive/meetings"
                  className="small text-decoration-none"
                >
                  See all
                </Link>
              </div>

              {upcoming.length === 0 ? (
                <div className="text-center text-muted py-4">
                  <i className="fas fa-calendar-times fa-2x opacity-50 mb-3"></i>
                  <p>No upcoming executive meetings</p>
                  <Link
                    to="/meeting-room-booking?type=strategic"
                    className="btn btn-sm btn-primary"
                  >
                    Schedule Meeting
                  </Link>
                </div>
              ) : (
                <div className="list-group list-group-flush">
                  {upcoming.map((m) => (
                    <div
                      key={m.id}
                      className="list-group-item border-0 px-0 py-3"
                      style={{ borderBottom: "1px solid rgba(0,0,0,.125)" }}
                    >
                      <div className="d-flex align-items-center">
                        <div
                          className="me-3 text-center"
                          style={{ minWidth: 80 }}
                        >
                          <div className="small text-muted">Date</div>
                          <div className="fw-bold" style={{ fontSize: 14 }}>
                            {formatBigDate(m.start)}
                          </div>
                        </div>
                        <div className="flex-grow-1">
                          <div style={{ fontWeight: 700 }} className="mb-1">
                            {m.title}
                          </div>
                          <div className="d-flex justify-content-between align-items-center">
                            <small className="text-muted">
                              <i className="fas fa-clock me-1"></i>
                              {formatTime(m.start)} • {m.location}
                            </small>
                            <div>
                              <Link
                                to={`/meeting/${m.id}/details`}
                                className="btn btn-sm btn-outline-primary me-2"
                              >
                                Details
                              </Link>
                              <Link
                                to={`/meeting/${m.id}`}
                                className="btn btn-sm btn-primary"
                              >
                                Join
                              </Link>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="card shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <div>
                  <h6 className="mb-0" style={{ fontWeight: 700 }}>
                    <i className="fas fa-tools me-2 text-success"></i>
                    Management Tools
                  </h6>
                  <p className="text-muted small mb-0">
                    Quick access to executive functions
                  </p>
                </div>
              </div>

              <div className="row g-2">
                <div className="col-6">
                  <Link
                    to="/reports/financial"
                    className="card quick-action-card text-decoration-none"
                  >
                    <div className="card-body text-center">
                      <i className="fas fa-file-invoice-dollar fa-2x text-primary mb-2"></i>
                      <h6 className="mb-1">Financial Reports</h6>
                      <p className="small text-muted mb-0">View & analyze</p>
                    </div>
                  </Link>
                </div>
                <div className="col-6">
                  <Link
                    to="/organization/structure"
                    className="card quick-action-card text-decoration-none"
                  >
                    <div className="card-body text-center">
                      <i className="fas fa-sitemap fa-2x text-success mb-2"></i>
                      <h6 className="mb-1">Org Structure</h6>
                      <p className="small text-muted mb-0">
                        Manage teams & roles
                      </p>
                    </div>
                  </Link>
                </div>
                <div className="col-6">
                  <Link
                    to="/strategic/planning"
                    className="card quick-action-card text-decoration-none"
                  >
                    <div className="card-body text-center">
                      <i className="fas fa-chess-board fa-2x text-warning mb-2"></i>
                      <h6 className="mb-1">Strategic Planning</h6>
                      <p className="small text-muted mb-0">Long-term goals</p>
                    </div>
                  </Link>
                </div>
                <div className="col-6">
                  <Link
                    to="/performance/reviews"
                    className="card quick-action-card text-decoration-none"
                  >
                    <div className="card-body text-center">
                      <i className="fas fa-chart-bar fa-2x text-info mb-2"></i>
                      <h6 className="mb-1">Performance</h6>
                      <p className="small text-muted mb-0">Team metrics</p>
                    </div>
                  </Link>
                </div>
              </div>

              <div className="mt-4 pt-3 border-top">
                <h6 className="mb-2">Recent Executive Actions</h6>
                <ul className="list-unstyled small text-muted">
                  <li className="mb-2">
                    <i className="fas fa-check-circle text-success me-2"></i>
                    Approved Q3 budget proposal
                    <span className="float-end text-muted">2 hours ago</span>
                  </li>
                  <li className="mb-2">
                    <i className="fas fa-file-signature text-info me-2"></i>
                    Signed off on new policy
                    <span className="float-end text-muted">Yesterday</span>
                  </li>
                  <li>
                    <i className="fas fa-users text-primary me-2"></i>
                    Conducted leadership review
                    <span className="float-end text-muted">2 days ago</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div> */}

      {/* Styles */}
      <style jsx="true">{`
        .managementpanel-root {
          padding: 20px;
          max-width: 1400px;
          margin: 0 auto;
        }

        .header-row {
          gap: 12px;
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
            rgba(99, 102, 241, 0.08),
            rgba(16, 185, 129, 0.04)
          );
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
          color: #374151;
          font-size: 18px;
        }
        .greeting {
          font-weight: 800;
          color: #1a202c;
        }

        /* CTA group */
        .cta-group {
          gap: 10px;
        }
        .btn {
          border-radius: 10px;
          font-weight: 800;
        }

        /* Strategic Meeting CTA (primary emphasis) */
        .cta-strategic-meeting {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          background: linear-gradient(180deg, #4f46e5, #4338ca);
          color: white;
          padding: 12px 18px;
          border: none;
          box-shadow: 0 10px 30px rgba(79, 70, 229, 0.14);
          text-decoration: none;
        }
        .cta-strategic-meeting .cta-icon svg {
          stroke: white;
        }
        .cta-strategic-meeting:hover {
          transform: translateY(-3px);
        }

        /* Review Approvals CTA (secondary emphasis) */
        .cta-review-approvals {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          background: linear-gradient(180deg, #10b981, #059669);
          color: white;
          padding: 12px 18px;
          border: none;
          box-shadow: 0 10px 30px rgba(16, 185, 129, 0.12);
          text-decoration: none;
        }
        .cta-review-approvals .cta-icon svg {
          stroke: white;
        }
        .cta-review-approvals:hover {
          transform: translateY(-3px);
        }

        .cta-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 20px;
          height: 20px;
        }
        .cta-text {
          display: inline-block;
        }

        /* Profile card */
        .profile-card {
          text-align: center;
          border-radius: 12px;
          border: none;
          background: linear-gradient(135deg, #f8fafc, #f1f5f9);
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

        .badge {
          font-weight: 700;
          border-radius: 999px;
          padding: 6px 10px;
          font-size: 0.75rem;
        }
        .badge-management {
          background: linear-gradient(135deg, #8b5cf6, #7c3aed);
          color: white;
        }
        .badge-wing {
          background: rgba(0, 97, 242, 0.12);
          color: #0048b2;
        }

        /* Stats cards */
        .stat-card {
          border-radius: 10px;
          border: none;
          transition: transform 0.2s;
          background: linear-gradient(135deg, #ffffff, #f8fafc);
        }
        .stat-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 25px rgba(0, 0, 0, 0.1) !important;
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
        .stat-card .stat-icon {
          background: rgba(var(--color-rgb), 0.1);
        }

        /* Quick action cards */
        .quick-action-card {
          border: 1px solid #e9ecef;
          border-radius: 8px;
          transition: all 0.2s;
          height: 100%;
          background: white;
        }
        .quick-action-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 5px 15px rgba(0, 0, 0, 0.1);
          border-color: #4f46e5;
        }

        /* Executive badge */
        .badge-executive {
          background: linear-gradient(135deg, #f59e0b, #d97706);
          color: white;
        }

        /* Responsive adjustments */
        @media (max-width: 768px) {
          .cta-group {
            flex-direction: column;
            align-items: stretch;
            gap: 8px;
            width: 100%;
          }
          .cta-strategic-meeting,
          .cta-review-approvals {
            width: 100%;
            justify-content: center;
          }
          .header-row {
            flex-direction: column;
            align-items: flex-start;
            gap: 12px;
          }
          .managementpanel-root {
            padding: 15px;
          }
        }

        @media (max-width: 576px) {
          .stat-icon {
            width: 40px;
            height: 40px;
            font-size: 1.25rem;
          }
          .quick-action-card .fa-2x {
            font-size: 1.5rem;
          }
        }
      `}</style>
    </div>
  );
}
