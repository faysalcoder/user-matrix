// src/components/dashboard/HodPanel.jsx
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import useUser from "../../hooks/useUser";
import useWing from "../../hooks/useWing";
import RecentRaciWork from "./RecentRaciWork";
import RecentNotices from "./RecentNotices";

/**
 * HodPanel dashboard
 *
 * - Header shows "Head of {wing} Dashboard"
 * - Profile card, RACI card, Notices
 * - Minimal management CTAs
 */
export default function HodPanel({
  user: userProp = null,
  tasks: tasksProp = null,
  notices: noticesProp = null,
  stats: statsProp = null,
  upcoming: upcomingProp = null,
}) {
  const { user: userFromHook, fetchMe } = useUser();
  const { getWing } = useWing();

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

  useEffect(() => {
    if (userProp) setUser(userProp);
    else if (userFromHook) setUser(userFromHook);
  }, [userProp, userFromHook]);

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
    else setWingDetail(null);

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // date helpers (same as TopManagementPanel)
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
    (user && (user.name || user.full_name || user.display_name)) || "HOD";
  const email = (user && (user.email || "")) || "";
  const avatar =
    (user &&
      (user.avatarUrl || user.avatar || user.profile_img || user.avatar_url)) ||
    null;

  // wing label
  const wingLabel =
    (wingDetail && (wingDetail.name || wingDetail.title || wingDetail.label)) ||
    user?.wing_name ||
    user?.wingTitle ||
    (typeof user?.wing === "string" ? user.wing : null) ||
    null;

  // title: "Head of {wing name} Dashboard" or fallback
  const headerTitle = wingLabel
    ? `Head of ${wingLabel} Dashboard`
    : "HOD Dashboard";

  // tasks/stats/upcoming: prefer props -> user fields -> defaults
  const tasks = tasksProp ||
    user?.recent_tasks || [
      {
        id: 1,
        title: "Review department SOPs",
        due: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
        status: "open",
      },
      {
        id: 2,
        title: "Approve leave requests",
        due: new Date(Date.now() + 1000 * 60 * 60 * 24 * 2).toISOString(),
        status: "in-progress",
      },
    ];

  const stats = statsProp || {
    pendingApprovals: 6,
    activeProjects: 4,
    teamMembers: 18,
  };

  const upcoming = upcomingProp || [
    {
      id: 1,
      title: "Weekly HOD Sync",
      start: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
      location: "HOD Conference Room",
    },
  ];

  // handle RACI task click
  const handleRaciTaskClick = (task) => {
    console.log("HOD RACI task clicked:", task);
  };

  return (
    <div className="container-fluid hodpanel-root">
      {/* Header */}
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
            <h3 className="mb-0 greeting">{headerTitle}</h3>
            <div className="small text-muted">
              <span>
                Oversee wing operations — approvals & team coordination.
              </span>
            </div>
          </div>
        </div>

        {/* CTAs */}
        <div className="d-flex align-items-center gap-2 cta-group">
          <Link
            to="/help-desk/my-tickets/create"
            className="btn cta-primary"
            role="button"
            aria-label="Create Ticket"
            title="Create Ticket"
          >
            <span className="cta-icon" aria-hidden>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 5v14M5 12h14"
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
            to="/meeting-room-booking"
            className="btn cta-outline"
            role="button"
            aria-label="Schedule Meeting"
            title="Schedule Meeting"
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
                  d="M8 3v4M16 3v4M3 11h18"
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

      {/* Grid: Profile / RACI / Notices */}
      <div className="row g-3 mb-4 align-items-stretch">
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
                  <i className="fas fa-user me-1" /> Profile
                </Link>
                <Link
                  to="/account"
                  className="btn btn-outline-secondary btn-sm"
                >
                  <i className="fas fa-cog me-1" /> Settings
                </Link>
              </div>

              <div className="d-flex gap-2 flex-wrap justify-content-center mb-3">
                {wingLoading ? (
                  <span className="badge badge-wing">Loading wing…</span>
                ) : wingError ? (
                  <span className="badge badge-wing">Wing unavailable</span>
                ) : wingLabel ? (
                  <span className="badge badge-wing" title={wingLabel}>
                    <i className="fas fa-building me-1" />
                    {wingLabel}
                  </span>
                ) : null}
              </div>

              <div className="small text-muted mt-2">
                <i className="fas fa-clock me-1" />
                Last login:{" "}
                {new Date().toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-md-4">
          <RecentRaciWork
            maxItems={4}
            showViewAll={true}
            compact={false}
            onTaskClick={handleRaciTaskClick}
            tasks={tasks}
          />
        </div>

        <div className="col-12 col-md-4">
          <RecentNotices notices={noticesProp} />
        </div>
      </div>

      {/* Optional: upcoming meetings (compact) */}
      {/* <div className="row g-3">
        <div className="col-12 col-md-6">
          <div className="card shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <div>
                  <h6 className="mb-0" style={{ fontWeight: 700 }}>
                    <i className="fas fa-calendar-check me-2 text-primary" />
                    Upcoming
                  </h6>
                  <p className="text-muted small mb-0">
                    Next events for your wing
                  </p>
                </div>
                <Link to="/meetings" className="small text-decoration-none">
                  See all
                </Link>
              </div>

              {upcoming.length === 0 ? (
                <div className="text-center text-muted py-4">
                  <i className="fas fa-calendar-times fa-2x opacity-50 mb-3" />
                  <p>No upcoming meetings</p>
                  <Link
                    to="/meeting-room-booking"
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
                      style={{ borderBottom: "1px solid rgba(0,0,0,.08)" }}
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
                              <i className="fas fa-clock me-1" />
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

        <div className="col-12 col-md-6">
          <div className="card shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <div>
                  <h6 className="mb-0" style={{ fontWeight: 700 }}>
                    <i className="fas fa-tools me-2 text-success" />
                    Quick Actions
                  </h6>
                  <p className="text-muted small mb-0">Common HOD tasks</p>
                </div>
              </div>

              <div className="row g-2">
                <div className="col-6">
                  <Link
                    to="/approvals/pending"
                    className="card quick-action-card text-decoration-none"
                  >
                    <div className="card-body text-center">
                      <i className="fas fa-check-circle fa-2x mb-2" />
                      <h6 className="mb-1">Pending Approvals</h6>
                      <p className="small text-muted mb-0">Review requests</p>
                    </div>
                  </Link>
                </div>

                <div className="col-6">
                  <Link
                    to="/team"
                    className="card quick-action-card text-decoration-none"
                  >
                    <div className="card-body text-center">
                      <i className="fas fa-users fa-2x mb-2" />
                      <h6 className="mb-1">Team</h6>
                      <p className="small text-muted mb-0">Manage members</p>
                    </div>
                  </Link>
                </div>

                <div className="col-6">
                  <Link
                    to="/reports"
                    className="card quick-action-card text-decoration-none"
                  >
                    <div className="card-body text-center">
                      <i className="fas fa-file-alt fa-2x mb-2" />
                      <h6 className="mb-1">Reports</h6>
                      <p className="small text-muted mb-0">View reports</p>
                    </div>
                  </Link>
                </div>

                <div className="col-6">
                  <Link
                    to="/sop"
                    className="card quick-action-card text-decoration-none"
                  >
                    <div className="card-body text-center">
                      <i className="fas fa-book fa-2x mb-2" />
                      <h6 className="mb-1">SOPs</h6>
                      <p className="small text-muted mb-0">
                        Manage SOP adoption
                      </p>
                    </div>
                  </Link>
                </div>
              </div>

              <div className="mt-4 pt-3 border-top">
                <h6 className="mb-2">Recent Actions</h6>
                <ul className="list-unstyled small text-muted">
                  <li className="mb-2">
                    <i className="fas fa-check-circle text-success me-2" />
                    Reviewed leave approvals
                    <span className="float-end text-muted">3 hours ago</span>
                  </li>
                  <li className="mb-2">
                    <i className="fas fa-file-signature text-info me-2" />
                    Signed departmental memo
                    <span className="float-end text-muted">Yesterday</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div> */}

      {/* Styles (kept consistent with TopManagementPanel) */}
      <style jsx="true">{`
        .hodpanel-root {
          padding: 20px;

          margin: 0 auto;
        }

        .header-row {
          gap: 12px;
        }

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
            rgba(99, 102, 241, 0.06),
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

        .cta-group {
          gap: 10px;
        }
        .btn {
          border-radius: 10px;
          font-weight: 700;
        }

        .cta-primary {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          background: linear-gradient(180deg, #10b981, #059669);
          color: white;
          padding: 10px 14px;
          border: none;
          text-decoration: none;
        }

        .cta-outline {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          padding: 10px 14px;
          border: 1px solid #e5e7eb;
          background: white;
          color: #111827;
          text-decoration: none;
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
        .badge-wing {
          background: rgba(0, 97, 242, 0.08);
          color: #0048b2;
        }

        .quick-action-card {
          border: 1px solid #e9ecef;
          border-radius: 8px;
          transition: all 0.2s;
          height: 100%;
          background: white;
        }
        .quick-action-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 5px 15px rgba(0, 0, 0, 0.06);
          border-color: #4f46e5;
        }

        @media (max-width: 768px) {
          .cta-group {
            flex-direction: column;
            align-items: stretch;
            gap: 8px;
            width: 100%;
          }
          .cta-primary,
          .cta-outline {
            width: 100%;
            justify-content: center;
          }
          .header-row {
            flex-direction: column;
            align-items: flex-start;
            gap: 12px;
          }
          .hodpanel-root {
            padding: 15px;
          }
        }

        @media (max-width: 576px) {
          .quick-action-card .fa-2x {
            font-size: 1.5rem;
          }
        }
      `}</style>
    </div>
  );
}
