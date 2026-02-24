// src/components/dashboard/AdminPanel.jsx
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import useUser from "../../hooks/useUser";
import useWing from "../../hooks/useWing";
import useSubwing from "../../hooks/useSubwing";
import RecentRaciWork from "./RecentRaciWork";
import RecentNotices from "./RecentNotices";
import RecentHelpDesk from "./RecentHelpDesk";

/**
 * AdminPanel - mirrors UserPanel look & feel but for admin tasks
 *
 * Props:
 *  - user (optional)
 *  - tasks, notices, stats, upcoming (optional)
 */
export default function AdminPanel({
  user: userProp = null,
  tasks: tasksProp = null,
  notices: noticesProp = null,
  stats: statsProp = null,
  upcoming: upcomingProp = null,
}) {
  // hooks
  const { user: userFromHook, fetchMe, loading: userLoading } = useUser();
  const { getWing } = useWing();
  const { getSubwing } = useSubwing();

  // local user (prop > hook)
  const [user, setUser] = useState(userProp || userFromHook || null);

  // wing/subwing detail state
  const [wingDetail, setWingDetail] = useState(null);
  const [subwingDetail, setSubwingDetail] = useState(null);
  const [wingLoading, setWingLoading] = useState(false);
  const [subwingLoading, setSubwingLoading] = useState(false);
  const [wingError, setWingError] = useState(null);
  const [subwingError, setSubwingError] = useState(null);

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

  // date helpers (used for upcoming meetings section)
  function shortMonthLower(date) {
    const months = [
      "jan",
      "feb",
      "mar",
      "apr",
      "may",
      "jun",
      "jul",
      "aug",
      "sep",
      "oct",
      "nov",
      "dec",
    ];
    return months[date.getMonth()];
  }
  function formatBigDate(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    const dd = String(d.getDate()).padStart(2, "0");
    const mon = shortMonthLower(d);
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
    (user && (user.name || user.full_name || user.display_name)) || "Admin";
  const email = (user && (user.email || "")) || "";
  const avatar =
    (user &&
      (user.avatarUrl || user.avatar || user.profile_img || user.avatar_url)) ||
    null;
  const roleLabel =
    (user && (user.role_label || user.role || (user.roles && user.roles[0]))) ||
    "Admin";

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

  // tasks/stats/upcoming: prefer props -> user fields -> defaults
  const tasks = tasksProp ||
    user?.recent_tasks || [
      {
        id: 1,
        title: "Review open tickets",
        due: new Date(Date.now() + 1000 * 60 * 60 * 24 * 1).toISOString(),
        status: "open",
      },
      {
        id: 2,
        title: "Approve room registration",
        due: new Date(Date.now() + 1000 * 60 * 60 * 24 * 4).toISOString(),
        status: "in-progress",
      },
      {
        id: 3,
        title: "Publish SOP: Visitor policy",
        due: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString(),
        status: "open",
      },
    ];
  const stats = statsProp || {
    wings: 12,
    rooms: 8,
    pendingBookings: 4,
    forms: 23,
  };
  const upcoming = upcomingProp || [];

  // Handle RACI task click (optional)
  const handleRaciTaskClick = (task) => {
    console.log("RACI task clicked:", task);
  };

  return (
    <div className="container-fluid adminpanel-root">
      {/* Header with large CTAs (matching UserPanel) */}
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
            <h3 className="mb-0 greeting">Admin Dashboard</h3>
            <div className="small text-muted">
              <span>Admin workspace — manage tickets, meetings, and more.</span>
            </div>
          </div>
        </div>

        {/* Top-level call-to-action buttons (same as user panel) */}
        <div className="d-flex align-items-center gap-2 cta-group">
          {/* Primary CTA: Create a ticket (left) */}
          <Link
            to="/help-desk/my-tickets/create"
            className="btn cta-create-ticket"
            role="button"
            aria-label="Create a ticket"
            title="Create a ticket"
          >
            <span className="cta-icon" aria-hidden>
              {/* ticket icon */}
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                  d="M21 10V7a2 2 0 0 0-2-2h-3"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M3 14v3a2 2 0 0 0 2 2h3"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M21 7l-9 5-9-5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="cta-text">Create a ticket</span>
          </Link>

          {/* Secondary CTA: Book a meeting (right) */}
          <Link
            to="/meeting-room-booking"
            className="btn cta-book-meeting"
            role="button"
            aria-label="Book a meeting"
            title="Book a meeting"
          >
            <span className="cta-icon" aria-hidden>
              {/* calendar icon */}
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
                  d="M16 3v4M8 3v4M3 11h18"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="cta-text">Book a meeting</span>
          </Link>
        </div>
      </div>

      {/* Top grid: Profile / RACI / Notices (exactly like user panel but admin-focused) */}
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
                {subwingLoading ? (
                  <span className="badge badge-subwing">Loading subwing…</span>
                ) : subwingError ? (
                  <span className="badge badge-subwing">
                    Subwing unavailable
                  </span>
                ) : subwingLabel ? (
                  <span className="badge badge-subwing" title={subwingLabel}>
                    <i className="fas fa-layer-group me-1"></i>
                    {subwingLabel}
                  </span>
                ) : null}
              </div>
              <div className="small text-muted mt-2">
                <i className="fas fa-clock me-1"></i>
                Last active:{" "}
                {new Date().toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </div>
            </div>
          </div>
        </div>

        {/* RACI Dashboard block (RecentRaciWork component) */}
        <div className="col-12 col-md-4">
          <RecentRaciWork
            maxItems={3}
            showViewAll={true}
            compact={false}
            onTaskClick={handleRaciTaskClick}
          />
        </div>
        <div className="col-12 col-md-4">
          <RecentHelpDesk
            maxItems={3}
            showViewAll={true}
            compact={false}
            onTaskClick={handleRaciTaskClick}
          />
        </div>

        {/* Notices - exact same component used in UserPanel */}
        <div className="col-12 col-md-4">
          <RecentNotices notices={noticesProp} />
        </div>
      </div>

      {/* Stats Cards */}
      {/* <div className="row g-3 mb-4">
        <div className="col-12 col-md-3">
          <div className="card stat-card shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex align-items-center mb-2">
                <div className="stat-icon me-3">
                  <i className="fas fa-building text-primary"></i>
                </div>
                <div>
                  <small className="text-muted">Wings</small>
                  <div className="h4 mb-0" style={{ fontWeight: 700 }}>
                    {stats.wings}
                  </div>
                </div>
              </div>
              <div className="small text-muted">Manage domains</div>
              <Link
                to="/admin/wings"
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
                <div className="stat-icon me-3">
                  <i className="fas fa-door-open text-success"></i>
                </div>
                <div>
                  <small className="text-muted">Rooms</small>
                  <div className="h4 mb-0" style={{ fontWeight: 700 }}>
                    {stats.rooms}
                  </div>
                </div>
              </div>
              <div className="small text-muted">Meeting rooms</div>
              <Link
                to="/admin/rooms"
                className="small text-decoration-none d-block mt-2"
              >
                Manage rooms <i className="fas fa-arrow-right ms-1"></i>
              </Link>
            </div>
          </div>
        </div>

        <div className="col-12 col-md-3">
          <div className="card stat-card shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex align-items-center mb-2">
                <div className="stat-icon me-3">
                  <i className="fas fa-calendar-check text-warning"></i>
                </div>
                <div>
                  <small className="text-muted">Pending Bookings</small>
                  <div className="h4 mb-0" style={{ fontWeight: 700 }}>
                    {stats.pendingBookings}
                  </div>
                </div>
              </div>
              <div className="small text-muted">Approve or decline</div>
              <Link
                to="/admin/bookings"
                className="small text-decoration-none d-block mt-2"
              >
                View bookings <i className="fas fa-arrow-right ms-1"></i>
              </Link>
            </div>
          </div>
        </div>

        <div className="col-12 col-md-3">
          <div className="card stat-card shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex align-items-center mb-2">
                <div className="stat-icon me-3">
                  <i className="fas fa-file-alt text-danger"></i>
                </div>
                <div>
                  <small className="text-muted">Forms & SOPs</small>
                  <div className="h4 mb-0" style={{ fontWeight: 700 }}>
                    {stats.forms}
                  </div>
                </div>
              </div>
              <div className="small text-muted">Publish & review</div>
              <Link
                to="/admin/forms"
                className="small text-decoration-none d-block mt-2"
              >
                Manage forms <i className="fas fa-arrow-right ms-1"></i>
              </Link>
            </div>
          </div>
        </div>
      </div> */}

      {/* Meetings & Quick Actions */}
      {/* <div className="row g-3">
        <div className="col-lg-6">
          <div className="card shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <div>
                  <h6 className="mb-0" style={{ fontWeight: 700 }}>
                    <i className="fas fa-video me-2 text-primary"></i>
                    Upcoming Meetings
                  </h6>
                  <p className="text-muted small mb-0">
                    Your scheduled meetings
                  </p>
                </div>
                <Link
                  to="/manage-meetings"
                  className="small text-decoration-none"
                >
                  See all
                </Link>
              </div>

              {upcoming.length === 0 ? (
                <div className="text-center text-muted py-4">
                  <i className="fas fa-calendar-times fa-2x opacity-50 mb-3"></i>
                  <p>No upcoming meetings</p>
                  <Link
                    to="/meeting-room-booking"
                    className="btn btn-sm btn-primary"
                  >
                    Book a Meeting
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
                              {formatTime(m.start)} • {m.location || "Virtual"}
                            </small>
                            <div>
                              <Link
                                to="/meeting-room-booking"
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
                    <i className="fas fa-rocket me-2 text-success"></i>
                    Quick Actions
                  </h6>
                  <p className="text-muted small mb-0">
                    Get things done quickly
                  </p>
                </div>
              </div>

              <div className="row g-2">
                <div className="col-6">
                  <Link
                    to="/admin/wings/create"
                    className="card quick-action-card text-decoration-none"
                  >
                    <div className="card-body text-center">
                      <i className="fas fa-building fa-2x text-primary mb-2"></i>
                      <h6 className="mb-1">Create Wing</h6>
                      <p className="small text-muted mb-0">Add a new wing</p>
                    </div>
                  </Link>
                </div>
                <div className="col-6">
                  <Link
                    to="/admin/rooms/create"
                    className="card quick-action-card text-decoration-none"
                  >
                    <div className="card-body text-center">
                      <i className="fas fa-door-open fa-2x text-success mb-2"></i>
                      <h6 className="mb-1">Add Room</h6>
                      <p className="small text-muted mb-0">
                        Register meeting room
                      </p>
                    </div>
                  </Link>
                </div>
                <div className="col-6">
                  <Link
                    to="/admin/users"
                    className="card quick-action-card text-decoration-none"
                  >
                    <div className="card-body text-center">
                      <i className="fas fa-user-plus fa-2x text-warning mb-2"></i>
                      <h6 className="mb-1">Manage Users</h6>
                      <p className="small text-muted mb-0">Invite or remove</p>
                    </div>
                  </Link>
                </div>
                <div className="col-6">
                  <Link
                    to="/admin/reports"
                    className="card quick-action-card text-decoration-none"
                  >
                    <div className="card-body text-center">
                      <i className="fas fa-chart-bar fa-2x text-info mb-2"></i>
                      <h6 className="mb-1">Reports</h6>
                      <p className="small text-muted mb-0">View analytics</p>
                    </div>
                  </Link>
                </div>
              </div>

              <div className="mt-4 pt-3 border-top">
                <h6 className="mb-2">Recent Admin Activity</h6>
                <ul className="list-unstyled small text-muted">
                  <li className="mb-2">
                    <i className="fas fa-check-circle text-success me-2"></i>
                    Approved Q1 budget report
                    <span className="float-end text-muted">2 hours ago</span>
                  </li>
                  <li className="mb-2">
                    <i className="fas fa-user-shield text-info me-2"></i>
                    Added new wing: Operations
                    <span className="float-end text-muted">Yesterday</span>
                  </li>
                  <li>
                    <i className="fas fa-file-signature text-primary me-2"></i>
                    Published SOP: Security policy
                    <span className="float-end text-muted">2 days ago</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div> */}

      {/* Styles (kept consistent with UserPanel) */}
      <style jsx="true">{`
        .adminpanel-root {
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
        }

        /* CTA group */
        .cta-group {
          gap: 10px;
        }
        .btn {
          border-radius: 10px;
          font-weight: 800;
        }

        /* Create a ticket CTA (primary emphasis left) */
        .cta-create-ticket {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          background: linear-gradient(180deg, #ff5a5f, #e04348);
          color: white;
          padding: 12px 18px;
          border: none;
          box-shadow: 0 10px 30px rgba(224, 67, 72, 0.14);
          text-decoration: none;
        }
        .cta-create-ticket .cta-icon svg {
          stroke: white;
        }
        .cta-create-ticket:hover {
          transform: translateY(-3px);
        }

        /* Book a meeting CTA (secondary emphasis right) */
        .cta-book-meeting {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          background: linear-gradient(180deg, #06a56a, #059057);
          color: white;
          padding: 12px 18px;
          border: none;
          box-shadow: 0 10px 30px rgba(5, 144, 87, 0.12);
          text-decoration: none;
        }
        .cta-book-meeting .cta-icon svg {
          stroke: white;
        }
        .cta-book-meeting:hover {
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
        }
        .profile-avatar-img {
          width: 96px;
          height: 96px;
          object-fit: cover;
          border-radius: 999px;
        }
        .profile-avatar-fallback {
          width: 96px;
          height: 96px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(
            135deg,
            rgba(99, 102, 241, 0.12),
            rgba(16, 185, 129, 0.06)
          );
          font-weight: 700;
          font-size: 24px;
          color: #374151;
          border-radius: 999px;
        }
        .profile-name {
          font-weight: 800;
          margin-top: 6px;
        }

        .badge {
          font-weight: 700;
          border-radius: 999px;
          padding: 6px 10px;
          font-size: 0.75rem;
        }
        .badge-role {
          background: rgba(0, 0, 0, 0.06);
          color: #111827;
        }
        .badge-wing {
          background: rgba(0, 97, 242, 0.12);
          color: #0048b2;
        }
        .badge-subwing {
          background: rgba(16, 185, 129, 0.12);
          color: #0f9a6f;
        }

        /* Stats cards */
        .stat-card {
          border-radius: 10px;
          border: none;
          transition: transform 0.2s;
        }
        .stat-card:hover {
          transform: translateY(-2px);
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
        }
        .quick-action-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 5px 15px rgba(0, 0, 0, 0.1);
          border-color: var(--primary);
        }

        /* RACI card */
        .raci-card {
          border-radius: 12px;
        }
        .raci-title {
          font-weight: 800;
        }
        .raci-primary-btn {
          display: inline-block;
          margin-top: 6px;
          background: #0061f2;
          color: #fff;
          padding: 8px 12px;
          border-radius: 8px;
          font-weight: 800;
          text-decoration: none;
          box-shadow: 0 8px 22px rgba(0, 97, 242, 0.12);
        }
        .raci-primary-btn:hover {
          transform: translateY(-2px);
          color: #fff;
          text-decoration: none;
        }

        /* Notices */
        .notice-card {
          border-radius: 12px;
          border: none;
        }

        /* Responsive adjustments */
        @media (max-width: 768px) {
          .cta-group {
            flex-direction: column;
            align-items: stretch;
            gap: 8px;
            width: 100%;
          }
          .cta-create-ticket,
          .cta-book-meeting {
            width: 100%;
            justify-content: center;
          }
          .header-row {
            flex-direction: column;
            align-items: flex-start;
            gap: 12px;
          }
          .adminpanel-root {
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
