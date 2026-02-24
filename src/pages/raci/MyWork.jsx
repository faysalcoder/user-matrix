// src/pages/MyWork.jsx
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import feather from "feather-icons";
import useRaci from "../../hooks/useRaci";
import useWing from "../../hooks/useWing";
import useSubwing from "../../hooks/useSubwing";
import useUser from "../../hooks/useUser";
import useAuth from "../../hooks/useAuth";
import "../../styles/raci.css";

/* ---------- helpers ---------- */
function safeArray(x) {
  if (!x) return [];
  if (Array.isArray(x)) return x;
  if (Array.isArray(x.data)) return x.data;
  if (Array.isArray(x.rows)) return x.rows;
  if (Array.isArray(x.items)) return x.items;
  try {
    const found = Object.values(x).find((v) => Array.isArray(v));
    if (Array.isArray(found)) return found;
  } catch {}
  return [];
}

function normalizeRoleEntry(r) {
  if (!r) return null;
  const id = r.id ?? r._id ?? r.role_id ?? r.task_id ?? r.taskId ?? null;
  const raci_id = r.raci_id ?? r.raciId ?? r.task_id ?? r.taskId ?? null;
  const role =
    (r.role ?? r.r ?? r.letter ?? "").toString().toUpperCase().slice(0, 1) ||
    null;
  const user_id =
    r.user_id ?? r.userId ?? r.uid ?? r.user ?? r.employee_id ?? r.emp ?? null;
  if (!role || !user_id) return null;
  return {
    id: id != null ? String(id) : null,
    raci_id: raci_id != null ? String(raci_id) : null,
    role: role ? String(role) : null,
    user_id: user_id != null ? String(user_id) : null,
    raw: r,
  };
}

function dedupeRoles(arr = []) {
  const out = [];
  const seen = new Set();
  for (const r of arr || []) {
    if (!r || !r.role || !r.user_id) continue;
    const key = `${r.role}::${r.user_id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: r.id ?? null,
      raci_id: r.raci_id ?? r.raciId ?? null,
      role: String(r.role).toUpperCase().slice(0, 1),
      user_id: String(r.user_id),
      raw: r.raw ?? r,
    });
  }
  return out;
}

function extractDateTimeParts(value) {
  if (!value && value !== 0) return { date: "", time: "" };
  const s = String(value).trim();
  if (!s) return { date: "", time: "" };
  const m1 = s.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
  if (m1) {
    return { date: m1[1], time: m1[2].slice(0, 5) };
  }
  const m2 = s.match(/^(\d{4}-\d{2}-\d{2})$/);
  if (m2) return { date: m2[1], time: "" };
  const d = new Date(s);
  if (!isNaN(d)) {
    const datePart =
      d.getFullYear().toString().padStart(4, "0") +
      "-" +
      String(d.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(d.getDate()).padStart(2, "0");
    const timePart =
      String(d.getHours()).padStart(2, "0") +
      ":" +
      String(d.getMinutes()).padStart(2, "0");
    return { date: datePart, time: timePart };
  }
  return { date: "", time: "" };
}

function normalizeTaskRaw(raw) {
  if (!raw) return null;
  const t = { ...raw };

  t.id =
    t.id ?? t._id ?? t.raci_id ?? t.raciId ?? t.task_id ?? t.taskId ?? null;
  if (t.id !== null && t.id !== undefined) t.id = String(t.id);

  const startSource =
    t.start_datetime ?? t.start ?? t.startDate ?? t.start_date ?? null;
  const deadlineSource =
    t.deadline_datetime ??
    t.deadline ??
    t.deadlineDate ??
    t.deadline_date ??
    null;

  const sParts = extractDateTimeParts(startSource);
  const dParts = extractDateTimeParts(deadlineSource);

  t.start_date = t.start_date ? String(t.start_date).slice(0, 10) : sParts.date;
  t.start_time = t.start_time ? String(t.start_time).slice(0, 5) : sParts.time;

  t.deadline_date = t.deadline_date
    ? String(t.deadline_date).slice(0, 10)
    : dParts.date;
  t.deadline_time = t.deadline_time
    ? String(t.deadline_time).slice(0, 5)
    : dParts.time;

  let roles = [];
  if (Array.isArray(t.roles) && t.roles.length) {
    roles = t.roles.map(normalizeRoleEntry).filter(Boolean);
  } else if (Array.isArray(t.assignments) && t.assignments.length) {
    roles = t.assignments.map(normalizeRoleEntry).filter(Boolean);
  } else {
    const convert = [];
    (t.responsible || []).forEach((uid) =>
      convert.push({ id: `r_${uid}`, raci_id: t.id, role: "R", user_id: uid })
    );
    (t.accountable || []).forEach((uid) =>
      convert.push({ id: `a_${uid}`, raci_id: t.id, role: "A", user_id: uid })
    );
    (t.consulted || []).forEach((uid) =>
      convert.push({ id: `c_${uid}`, raci_id: t.id, role: "C", user_id: uid })
    );
    (t.informed || []).forEach((uid) =>
      convert.push({ id: `i_${uid}`, raci_id: t.id, role: "I", user_id: uid })
    );
    if (convert.length) roles = convert.map(normalizeRoleEntry).filter(Boolean);
  }
  t.roles = dedupeRoles(roles);

  t.wing_id =
    t.wing_id ??
    t.wingId ??
    (typeof t.wing === "object" ? (t.wing.id ?? t.wing._id) : t.wing) ??
    null;
  t.wing_name =
    t.wing_name ??
    t.wingName ??
    (typeof t.wing === "object"
      ? t.wing.name
      : typeof t.wing === "string"
        ? t.wing
        : null) ??
    null;

  t.subwing_id =
    t.subwing_id ??
    t.subwingId ??
    (typeof t.subwing === "object"
      ? (t.subwing.id ?? t.subwing._id)
      : t.subwing) ??
    t.subw_id ??
    null;
  t.subwing_name =
    t.subwing_name ??
    t.subwingName ??
    (typeof t.subwing === "object"
      ? t.subwing.name
      : typeof t.subwing === "string"
        ? t.subwing
        : null) ??
    null;

  if (t.wing_id !== null && t.wing_id !== undefined)
    t.wing_id = String(t.wing_id);
  if (t.subwing_id !== null && t.subwing_id !== undefined)
    t.subwing_id = String(t.subwing_id);

  return t;
}

function normalizeUser(u) {
  if (!u || typeof u !== "object") return null;
  const id =
    u.id ?? u._id ?? u.userId ?? u.uid ?? u.employee_id ?? u.emp ?? null;
  const name =
    u.name ??
    u.fullName ??
    u.full_name ??
    u.username ??
    u.displayName ??
    u.firstName ??
    u.first_name ??
    (id != null ? String(id) : "");
  const profile_img =
    u.profile_img ??
    u.avatar ??
    u.picture ??
    u.photo ??
    u.image ??
    u.profileImage ??
    u.picture_url ??
    u.avatar_url ??
    "";

  let wing_id =
    u.wing_id ?? u.wingId ?? u.wing?.id ?? u.wing?._id ?? u.wing ?? null;
  let wing_name =
    u.wing_name ??
    u.wingName ??
    u.wing?.name ??
    u.wing?.wing_name ??
    (typeof u.wing === "string" ? u.wing : null) ??
    null;

  return {
    __raw: u,
    id: id != null ? String(id) : null,
    name,
    profile_img,
    wing_id: wing_id != null ? String(wing_id) : null,
    wing_name: wing_name != null ? String(wing_name) : null,
  };
}

function preloadImage(url, timeoutMs = 5000) {
  return new Promise((resolve) => {
    if (!url) return resolve({ url, ok: false });
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      resolve({ url, ok: false });
    }, timeoutMs);

    const img = new Image();
    img.onload = () => {
      if (!timedOut) {
        clearTimeout(timer);
        if (img.decode) {
          img
            .decode()
            .then(() => resolve({ url, ok: true }))
            .catch(() => resolve({ url, ok: true }));
        } else {
          resolve({ url, ok: true });
        }
      }
    };
    img.onerror = () => {
      if (!timedOut) {
        clearTimeout(timer);
        resolve({ url, ok: false });
      }
    };
    try {
      img.src = url;
    } catch (e) {
      if (!timedOut) {
        clearTimeout(timer);
        resolve({ url, ok: false });
      }
    }
  });
}

/* ---------- toasts ---------- */
function useToasts() {
  const [toasts, setToasts] = useState([]);
  const push = (t) => {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const msg = { id, ...t };
    setToasts((s) => [msg, ...s]);
    setTimeout(() => setToasts((s) => s.filter((x) => x.id !== id)), 6000);
    return id;
  };
  const remove = (id) => setToasts((s) => s.filter((x) => x.id !== id));
  return { toasts, push, remove };
}

/* ---------- avatar helpers ---------- */
function initials(name) {
  return (name || "")
    .split(" ")
    .map((p) => p[0] || "")
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function colorFromString(s) {
  let h = 0;
  for (let i = 0; i < (s || "").length; i++)
    h = s.charCodeAt(i) + ((h << 5) - h);
  const c = (h & 0x00ffffff).toString(16).toUpperCase();
  return "#" + "00000".substring(0, 6 - c.length) + c;
}

/* ---------- Pagination Component ---------- */
function Pagination({ currentPage, totalPages, onPageChange }) {
  if (totalPages <= 1) return null;

  const pages = [];
  const maxVisiblePages = 5;

  let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
  let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

  if (endPage - startPage + 1 < maxVisiblePages) {
    startPage = Math.max(1, endPage - maxVisiblePages + 1);
  }

  // First page
  if (startPage > 1) {
    pages.push(
      <li key={1} className="page-item">
        <button className="page-link" onClick={() => onPageChange(1)}>
          1
        </button>
      </li>
    );
    if (startPage > 2) {
      pages.push(
        <li key="ellipsis1" className="page-item disabled">
          <span className="page-link">...</span>
        </li>
      );
    }
  }

  // Page numbers
  for (let i = startPage; i <= endPage; i++) {
    pages.push(
      <li key={i} className={`page-item ${currentPage === i ? "active" : ""}`}>
        <button className="page-link" onClick={() => onPageChange(i)}>
          {i}
        </button>
      </li>
    );
  }

  // Last page
  if (endPage < totalPages) {
    if (endPage < totalPages - 1) {
      pages.push(
        <li key="ellipsis2" className="page-item disabled">
          <span className="page-link">...</span>
        </li>
      );
    }
    pages.push(
      <li key={totalPages} className="page-item">
        <button className="page-link" onClick={() => onPageChange(totalPages)}>
          {totalPages}
        </button>
      </li>
    );
  }

  return (
    <nav aria-label="Tasks pagination">
      <ul className="pagination justify-content-center mb-0">
        <li className={`page-item ${currentPage === 1 ? "disabled" : ""}`}>
          <button
            className="page-link"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
          >
            <i className="fas fa-chevron-left me-1"></i>
            Previous
          </button>
        </li>
        {pages}
        <li
          className={`page-item ${currentPage === totalPages ? "disabled" : ""}`}
        >
          <button
            className="page-link"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
          >
            Next
            <i className="fas fa-chevron-right ms-1"></i>
          </button>
        </li>
      </ul>
    </nav>
  );
}

/* ---------- drawer component ---------- */
function TaskDrawer({
  isOpen,
  onClose,
  task,
  usersMap,
  authUser,
  onStatusChange,
  onAcceptHold,
  onRejectHold,
  canReviewHold,
}) {
  const drawerRef = useRef(null);
  const [isClosing, setIsClosing] = useState(false);

  // Close drawer when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (drawerRef.current && !drawerRef.current.contains(event.target)) {
        handleClose();
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  const handleClose = useCallback(() => {
    setIsClosing(true);
    setTimeout(() => {
      onClose();
      setIsClosing(false);
    }, 300);
  }, [onClose]);

  if (!isOpen || !task) return null;

  const getRoleUsers = (role) => {
    return (task.roles || [])
      .filter((r) => r.role === role)
      .map((r) => usersMap[r.user_id])
      .filter(Boolean);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "Not set";
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  const statusToClass = (status) => {
    if (!status) return "status-not-started";
    const key = String(status).toLowerCase();
    if (key.includes("progress")) return "status-in-progress";
    if (key.includes("completed") || key.includes("done"))
      return "status-completed";
    if (key.includes("overdue")) return "status-overdue";
    if (key.includes("hold")) return "status-on-hold";
    return "status-not-started";
  };

  const STATUS_OPTIONS = [
    "Not Started",
    "In Progress",
    "Completed",
    "On Hold",
    "Overdue",
  ];

  const isAccountable = (task, userId) => {
    if (!task || !Array.isArray(task.roles)) return false;
    return task.roles.some(
      (r) => r.role === "A" && String(r.user_id) === String(userId)
    );
  };

  const canEditStatus = isAccountable(task, authUser?.id);

  // Avatar component inside drawer:
  const Avatar = ({ user, size = 50, role }) => {
    const containerStyle = {
      display: "inline-flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 6,
      position: "relative",
      overflow: "visible",
      minWidth: size,
    };

    const avatarBoxStyle = {
      width: `${size}px`,
      height: `${size}px`,
      borderRadius: "50%",
      overflow: "hidden",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      background: "#ddd",
      position: "relative",
      flexShrink: 0,
    };

    const badgeSize = Math.max(18, Math.round(size * 0.32));
    const badgeStyle = {
      position: "absolute",
      bottom: -Math.round(badgeSize * 0.25),
      right: -Math.round(badgeSize * 0.25),
      minWidth: badgeSize,
      height: badgeSize,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      borderRadius: "999px",
      fontSize: Math.max(10, Math.round(size * 0.22)),
      lineHeight: "1",
      boxShadow: "0 2px 6px rgba(0,0,0,0.18)",
      padding: "0 6px",
      fontWeight: "700",
      zIndex: 30,
      background: "#6c757d",
      color: "#fff",
    };

    if (role === "R") {
      badgeStyle.background = "#0d6efd";
      badgeStyle.color = "#fff";
    } else if (role === "A") {
      badgeStyle.background = "#198754";
      badgeStyle.color = "#fff";
    } else if (role === "C") {
      badgeStyle.background = "#f59e0b";
      badgeStyle.color = "#000";
    } else if (role === "I") {
      badgeStyle.background = "#800080";
      badgeStyle.color = "#fff";
    }

    const isCurrentUser =
      authUser?.id && user && String(user.id) === String(authUser.id);

    return (
      <div className="drawer-avatar-container" style={containerStyle}>
        <div style={avatarBoxStyle}>
          {user?.profile_img ? (
            <img
              src={user.profile_img}
              alt={user.name}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
              onError={(e) => {
                e.target.style.display = "none";
              }}
            />
          ) : (
            <span
              style={{
                color: "#fff",
                fontWeight: 600,
                fontSize: `${Math.max(10, size * 0.3)}px`,
              }}
            >
              {initials(user?.name || "")}
            </span>
          )}
          {isCurrentUser && (
            <div
              style={{
                position: "absolute",
                top: "-1px",
                left: "-1px",
                right: "-1px",
                bottom: "-1px",
                border: "2px solid rgba(165,165,165,0.7)",
                borderRadius: "50%",
                pointerEvents: "none",
              }}
            />
          )}
        </div>

        <div style={badgeStyle}>{role}</div>

        <div
          className="user-name"
          style={{
            marginTop: 6,
            fontSize: 12,
            textAlign: "center",
            maxWidth: 110,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
          title={user?.name || "Unknown User"}
        >
          {user?.name || "Unknown User"}
        </div>
      </div>
    );
  };

  const roleGroups = [
    { role: "R", title: "Responsible", users: getRoleUsers("R") },
    { role: "A", title: "Accountable", users: getRoleUsers("A") },
    { role: "C", title: "Consulted", users: getRoleUsers("C") },
    { role: "I", title: "Informed", users: getRoleUsers("I") },
  ];

  // Calculate avatar size based on number of users
  const getAvatarSize = (userCount) => {
    if (userCount <= 2) return 60;
    if (userCount <= 4) return 55;
    if (userCount <= 6) return 50;
    return 45;
  };

  return (
    <>
      <div
        className={`drawer-overlay ${isOpen && !isClosing ? "open" : "closing"}`}
        onClick={handleClose}
      ></div>
      <div
        className={`task-drawer ${isOpen && !isClosing ? "open" : "closing"}`}
        ref={drawerRef}
      >
        <div className="drawer-content">
          <button className="drawer-close-left" onClick={handleClose}>
            <i className="fas fa-times"></i>
          </button>

          <div className="drawer-header">
            <div className="drawer-title">
              <h5>{task.title}</h5>
            </div>
            <div className="task-meta">
              <span className="wing-info">
                {task.wing_name} › {task.subwing_name}
              </span>
              <span className="deadline">
                Due: {formatDate(task.deadline_date)}
              </span>
            </div>
          </div>

          <div className="drawer-body">
            <div className="status-section">
              <label>Status</label>
              <div className="status-control">
                <span className={`status-badge ${statusToClass(task.status)}`}>
                  {task.status || "Not Started"}
                </span>
                {canEditStatus && (
                  <select
                    className="form-select form-select-sm status-select"
                    value={task.status || "Not Started"}
                    onChange={(e) => onStatusChange(task.id, e.target.value)}
                  >
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* On Hold Pending Review Section */}
            {task.status === "On Hold (Pending)" && canReviewHold(task) && (
              <div className="review-section">
                <h6>Hold Request Review</h6>
                <div className="hold-review-card">
                  <div className="hold-reason">
                    <strong>Hold Reason:</strong>
                    <div className="reason-text">
                      {task.hold_reason || "No reason provided"}
                    </div>
                  </div>
                  <div className="review-buttons">
                    <button
                      className="btn btn-success btn-sm"
                      onClick={() => onAcceptHold(task)}
                    >
                      Accept Hold
                    </button>
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => onRejectHold(task)}
                    >
                      Reject Hold
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="assignments-section">
              <h6>Team Assignments</h6>

              <div className="role-groups-compact">
                {roleGroups.map(({ role, title, users }) => {
                  const avatarSize = getAvatarSize(users.length);
                  return (
                    <div key={role} className="role-group-compact">
                      <div className="role-group-header-compact">
                        <span className="role-group-title-compact">
                          {title}
                        </span>
                        <span className="role-group-count-compact">
                          ({users.length})
                        </span>
                      </div>
                      <div className="role-group-users-compact">
                        {users.length > 0 ? (
                          users.map((user) => (
                            <Avatar
                              key={user.id}
                              user={user}
                              size={avatarSize}
                              role={role}
                            />
                          ))
                        ) : (
                          <div className="no-users-compact">No users</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {task.notes && (
              <div className="notes-section">
                <h6>Notes</h6>
                <div className="task-notes">{task.notes}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

/* ---------- Review Modal Component ---------- */
function ReviewModal({ isOpen, task, usersMap, onClose, onAccept, onReject }) {
  if (!isOpen || !task) return null;

  const formatDate = (dateStr) => {
    if (!dateStr) return "Not set";
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div
      className="modal show d-block"
      tabIndex="-1"
      role="dialog"
      style={{ background: "rgba(0,0,0,0.35)" }}
    >
      <div
        className="modal-dialog modal-dialog-centered modal-sm"
        role="document"
      >
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title">Review On Hold</h5>
            <button type="button" className="btn-close" onClick={onClose} />
          </div>
          <div className="modal-body">
            <div className="fw-semibold mb-2">{task.title}</div>
            <div className="small text-muted mb-2">
              {task.hold_reason ? (
                <>
                  <div>
                    <strong>Hold reason:</strong>
                  </div>
                  <div style={{ whiteSpace: "pre-wrap" }}>
                    {task.hold_reason}
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <strong>Notes:</strong>
                  </div>
                  <div style={{ whiteSpace: "pre-wrap" }}>
                    {task.notes || "No notes"}
                  </div>
                </>
              )}
            </div>
            <div className="small text-muted">
              Requested by:{" "}
              {(task.roles || [])
                .filter((r) => r.role === "A")
                .map((r) => usersMap[r.user_id]?.name || r.user_id)
                .join(", ") || "—"}
            </div>
            <div className="small text-muted">
              Due: {formatDate(task.deadline_date)}
            </div>
          </div>
          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-outline-danger"
              onClick={() => onReject(task)}
            >
              Deny
            </button>
            <button
              type="button"
              className="btn btn-success"
              onClick={() => onAccept(task)}
            >
              Accept
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- MyWork component ---------- */
export default function MyWork() {
  const raciHook = useRaci();
  const wingHook = useWing();
  const subwingHook = useSubwing();
  const userHook = useUser();
  const { user: authUser } = useAuth() || {};

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const { toasts, push: pushToast, remove: removeToast } = useToasts();
  const [loading, setLoading] = useState(true);

  const [wings, setWings] = useState([]);
  const [subwings, setSubwings] = useState([]);
  const [users, setUsers] = useState([]);
  const [usersMap, setUsersMap] = useState({});
  const [tasks, setTasks] = useState([]);

  // Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("in progress");
  const [dateFilter, setDateFilter] = useState("all");
  const [wingFilter, setWingFilter] = useState("all");
  const [showFilters, setShowFilters] = useState(false);
  const [viewAllWorks, setViewAllWorks] = useState(false);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(8);

  // Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);

  // Review modal state
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewTask, setReviewTask] = useState(null);

  const toast = useCallback(
    (msg, t = "info") => {
      if (t === "error") {
        console.error("[MY-WORK] " + msg);
        pushToast({ title: "Error", message: String(msg), type: "error" });
      } else {
        pushToast({
          title: t === "success" ? "Success" : "Info",
          message: String(msg),
          type: t === "success" ? "success" : "secondary",
        });
      }
    },
    [pushToast]
  );

  /* ---------- permission helpers ---------- */
  const canReviewHold = useCallback(
    (task) => {
      if (!authUser || !task) return false;
      return (task.roles || []).some(
        (r) => r.role === "I" && String(r.user_id) === String(authUser.id)
      );
    },
    [authUser]
  );

  const isAccountable = useCallback((task, userId) => {
    if (!task || !Array.isArray(task.roles)) return false;
    return task.roles.some(
      (r) => r.role === "A" && String(r.user_id) === String(userId)
    );
  }, []);

  /* ---------- drawer handlers ---------- */
  const openDrawer = useCallback((task) => {
    setSelectedTask(task);
    setDrawerOpen(true);
  }, []);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    setTimeout(() => setSelectedTask(null), 300);
  }, []);

  /* ---------- review modal handlers ---------- */
  const openReviewModal = useCallback(
    (task) => {
      if (!canReviewHold(task)) {
        toast("You are not authorized to review this hold.", "error");
        return;
      }
      setReviewTask(task);
      setReviewModalOpen(true);
    },
    [canReviewHold, toast]
  );

  const closeReviewModal = useCallback(() => {
    setReviewTask(null);
    setReviewModalOpen(false);
  }, []);

  /* ---------- review accept/deny handlers ---------- */
  const reviewAcceptHold = useCallback(
    async (task) => {
      if (!authUser) {
        toast("Please sign in", "error");
        return;
      }
      if (!canReviewHold(task)) {
        toast("Not authorized to accept hold", "error");
        return;
      }

      try {
        const payload = {
          status: "On Hold",
          hold_accepted_by: authUser.id,
          hold_accepted_at: new Date().toISOString(),
          prev_status: null,
        };

        // Optimistic update
        setTasks((prev) =>
          prev.map((t) => (t.id === task.id ? { ...t, ...payload } : t))
        );

        if (selectedTask && selectedTask.id === task.id) {
          setSelectedTask((prev) => ({ ...prev, ...payload }));
        }

        if (raciHook && typeof raciHook.updateItem === "function") {
          await raciHook.updateItem(task.id, payload);
        }

        toast("On Hold accepted", "success");
        closeReviewModal();
        if (drawerOpen && selectedTask && selectedTask.id === task.id) {
          closeDrawer();
        }
      } catch (e) {
        toast("Accept failed: " + (e?.message || e), "error");
      }
    },
    [
      authUser,
      raciHook,
      toast,
      canReviewHold,
      closeReviewModal,
      drawerOpen,
      selectedTask,
      closeDrawer,
    ]
  );

  const reviewDenyHold = useCallback(
    async (task) => {
      if (!authUser) {
        toast("Please sign in", "error");
        return;
      }
      if (!canReviewHold(task)) {
        toast("Not authorized to reject hold", "error");
        return;
      }

      try {
        const today = new Date();
        let newStatus = "In Progress";
        if (task.deadline_date) {
          const dl = new Date(task.deadline_date + "T23:59:59");
          if (dl < today) newStatus = "Overdue";
        }
        if (task.start_date) {
          const sd = new Date(task.start_date + "T00:00:00");
          if (sd > today) newStatus = "Not Started";
        }

        let cleanedNotes = (task.notes || "")
          .replace(/Hold Reason:[\s\S]*/i, "")
          .trim();

        const payload = {
          status: newStatus,
          hold_rejected_by: authUser.id,
          hold_rejected_at: new Date().toISOString(),
          hold_reason: "",
          prev_status: null,
          notes: cleanedNotes,
        };

        // Optimistic update
        setTasks((prev) =>
          prev.map((t) => (t.id === task.id ? { ...t, ...payload } : t))
        );

        if (selectedTask && selectedTask.id === task.id) {
          setSelectedTask((prev) => ({ ...prev, ...payload }));
        }

        if (raciHook && typeof raciHook.updateItem === "function") {
          await raciHook.updateItem(task.id, payload);
        }

        toast("Hold rejected. Task returned to " + newStatus, "success");
        closeReviewModal();
        if (drawerOpen && selectedTask && selectedTask.id === task.id) {
          closeDrawer();
        }
      } catch (e) {
        toast("Reject failed: " + (e?.message || e), "error");
      }
    },
    [
      authUser,
      raciHook,
      toast,
      canReviewHold,
      closeReviewModal,
      drawerOpen,
      selectedTask,
      closeDrawer,
    ]
  );

  /* ---------- loaders ---------- */
  const loadWings = useCallback(async () => {
    if (wingHook && typeof wingHook.listWings === "function") {
      try {
        const r = await wingHook.listWings();
        return safeArray(r);
      } catch (e) {
        console.warn("loadWings error", e?.message || e);
        return [];
      }
    }
    return [];
  }, [wingHook]);

  const loadSubwings = useCallback(async () => {
    if (subwingHook && typeof subwingHook.fetchSubwings === "function") {
      try {
        const r = await subwingHook.fetchSubwings();
        return safeArray(r);
      } catch (e) {
        console.warn("loadSubwings error", e?.message || e);
        return [];
      }
    }
    return [];
  }, [subwingHook]);

  const loadUsers = useCallback(async () => {
    if (userHook && typeof userHook.fetchUsers === "function") {
      try {
        const r = await userHook.fetchUsers();
        const arr = safeArray(r).map(normalizeUser).filter(Boolean);
        const map = {};
        arr.forEach((u) => {
          if (u.id) map[u.id] = u;
        });
        return Object.values(map);
      } catch (e) {
        console.warn("loadUsers error", e?.message || e);
        return [];
      }
    }
    return [];
  }, [userHook]);

  const loadTasks = useCallback(async () => {
    if (raciHook && typeof raciHook.fetchList === "function") {
      try {
        const r = await raciHook.fetchList();
        return safeArray(r);
      } catch (e) {
        console.warn("loadTasks error", e?.message || e);
        return [];
      }
    }
    return [];
  }, [raciHook]);

  const loadAll = useCallback(async () => {
    if (!mounted.current) return;
    setLoading(true);
    try {
      const [wingsArr, subwingsArr, usersArr, tasksRaw] = await Promise.all([
        loadWings(),
        loadSubwings(),
        loadUsers(),
        loadTasks(),
      ]);

      const normalizedTasks = (safeArray(tasksRaw) || [])
        .map(normalizeTaskRaw)
        .filter(Boolean);

      const wingMap = {};
      (wingsArr || []).forEach(
        (x) => (wingMap[String(x.id ?? x._id ?? x.name ?? x)] = x)
      );
      const subwingMap = {};
      (subwingsArr || []).forEach(
        (x) => (subwingMap[String(x.id ?? x._id ?? x.name ?? x)] = x)
      );

      const tasksWithNames = normalizedTasks.map((t) => {
        const copy = { ...t };
        copy.wing_name =
          copy.wing_name ??
          (copy.wing_id ? (wingMap[String(copy.wing_id)]?.name ?? null) : null);
        copy.subwing_name =
          copy.subwing_name ??
          (copy.subwing_id
            ? (subwingMap[String(copy.subwing_id)]?.name ?? null)
            : null);
        return copy;
      });

      let finalTasks = tasksWithNames;
      if (raciHook && typeof raciHook.fetchRoles === "function") {
        try {
          const promises = tasksWithNames.map(async (t) => {
            if (!t.id) return t;
            try {
              const rr = await raciHook.fetchRoles(t.id);
              const arr = safeArray(rr).map(normalizeRoleEntry).filter(Boolean);
              return { ...t, roles: dedupeRoles(arr) };
            } catch (e) {
              console.warn(
                `fetchRoles failed for task ${t.id}`,
                e?.message || e
              );
              return t;
            }
          });
          const results = await Promise.all(promises);
          finalTasks = results;
        } catch (e) {
          console.warn("fetchRoles batch failed", e?.message || e);
        }
      }

      const normalizedUsers = (usersArr || [])
        .map((u) => (u && u.id ? u : normalizeUser(u)))
        .filter(Boolean);
      const uniqUsersById = {};
      normalizedUsers.forEach((u) => {
        if (u.id) uniqUsersById[u.id] = u;
      });
      const finalUsers = Object.values(uniqUsersById);

      const uniqueUrls = Array.from(
        new Set(
          finalUsers
            .map((u) => (u.profile_img || "").toString().trim())
            .filter(Boolean)
        )
      );
      const preloadPromises = uniqueUrls.map((url) => preloadImage(url, 5000));
      const preloadResults = await Promise.all(preloadPromises);
      const okSet = new Set(
        preloadResults.filter((r) => r.ok && r.url).map((r) => r.url)
      );

      const map = {};
      const usersWithFlags = finalUsers.map((u) => {
        const url = (u.profile_img || "").toString().trim();
        const imageReady = url ? okSet.has(url) : false;
        const avatar_profile_img = imageReady ? url : "";

        const userWing = wingsArr.find(
          (w) =>
            String(w.id) === String(u.wing_id) ||
            String(w.name) === String(u.wing_name) ||
            String(w.name) === String(u.wing_id)
        );

        const wing_name = u.wing_name || (userWing ? userWing.name : null);

        const userObj = {
          id: u.id,
          name: u.name,
          profile_img: avatar_profile_img,
          imageReady,
          wing_id: u.wing_id,
          wing_name: wing_name,
          __raw: u.__raw ?? u,
        };
        if (userObj.id) map[userObj.id] = userObj;
        return userObj;
      });

      if (mounted.current) {
        setWings(wingsArr || []);
        setSubwings(subwingsArr || []);
        setUsers(usersWithFlags || []);
        setUsersMap(map);
        setTasks(finalTasks || []);
        feather.replace && feather.replace();
      }
    } catch (err) {
      console.error("MyWork.loadAll error:", err);
      toast("Failed to load your work data", "error");
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [loadWings, loadSubwings, loadUsers, loadTasks, raciHook, toast]);

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (feather && typeof feather.replace === "function") feather.replace();
  }, [wings, subwings, users, tasks, toasts]);

  /* When viewAllWorks toggles */
  useEffect(() => {
    setShowFilters(viewAllWorks);
    setStatusFilter(viewAllWorks ? "all" : "in progress");
    setCurrentPage(1); // Reset to first page when view changes
  }, [viewAllWorks]);

  /* Reset to first page when filters change */
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, dateFilter, wingFilter]);

  /* ---------- task filtering for current user ---------- */
  const isAssignedToUser = useCallback((task, userId) => {
    if (!task || !Array.isArray(task.roles)) return false;
    return task.roles.some((r) => String(r.user_id) === String(userId));
  }, []);

  const myTasks = useMemo(() => {
    if (!authUser) return [];
    return (tasks || []).filter((t) => isAssignedToUser(t, authUser.id));
  }, [tasks, authUser, isAssignedToUser]);

  /* ---------- filter helpers ---------- */
  const filteredTasks = useMemo(() => {
    let filtered = myTasks;

    // When viewAllWorks is false we show "in progress" tasks only by default
    if (!viewAllWorks) {
      filtered = filtered.filter((task) => {
        const taskStatus = (task.status || "").toLowerCase();
        return taskStatus.includes("progress") || taskStatus === "in progress";
      });
    }

    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter((task) => {
        const title = (task.title || "").toLowerCase();
        const wing = (task.wing_name || "").toLowerCase();
        const subwing = (task.subwing_name || "").toLowerCase();

        return (
          title.includes(query) ||
          wing.includes(query) ||
          subwing.includes(query)
        );
      });
    }

    // Status filter (only when viewAllWorks is true)
    if (viewAllWorks && statusFilter !== "all") {
      filtered = filtered.filter((task) => {
        const taskStatus = (task.status || "").toLowerCase();
        const filterStatus = statusFilter.toLowerCase();

        if (filterStatus === "not started") {
          return taskStatus.includes("not started") || taskStatus === "";
        }
        if (filterStatus === "in progress") {
          return (
            taskStatus.includes("progress") || taskStatus === "in progress"
          );
        }
        if (filterStatus === "overdue") {
          return taskStatus.includes("overdue");
        }
        if (filterStatus === "on hold") {
          return taskStatus.includes("hold");
        }
        if (filterStatus === "completed") {
          return taskStatus.includes("completed");
        }
        return taskStatus === filterStatus;
      });
    }

    // Date filter
    if (dateFilter !== "all") {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      filtered = filtered.filter((task) => {
        if (!task.deadline_date) return false;

        const taskDate = new Date(task.deadline_date);

        switch (dateFilter) {
          case "today":
            return taskDate.getTime() === today.getTime();
          case "thisWeek":
            const weekStart = new Date(today);
            weekStart.setDate(today.getDate() - today.getDay());
            const weekEnd = new Date(weekStart);
            weekEnd.setDate(weekStart.getDate() + 6);
            return taskDate >= weekStart && taskDate <= weekEnd;
          case "thisMonth":
            const monthStart = new Date(
              today.getFullYear(),
              today.getMonth(),
              1
            );
            const monthEnd = new Date(
              today.getFullYear(),
              today.getMonth() + 1,
              0
            );
            return taskDate >= monthStart && taskDate <= monthEnd;
          case "overdue":
            return taskDate < today;
          case "future":
            return taskDate > today;
          default:
            return true;
        }
      });
    }

    // Wing filter
    if (wingFilter !== "all") {
      filtered = filtered.filter((task) => {
        const taskWing = (task.wing_name || "").toLowerCase();
        return taskWing === wingFilter.toLowerCase();
      });
    }

    // Sort by deadline date (ascending)
    filtered.sort((a, b) => {
      const dateA = a.deadline_date
        ? new Date(a.deadline_date)
        : new Date(8640000000000000);
      const dateB = b.deadline_date
        ? new Date(b.deadline_date)
        : new Date(8640000000000000);
      return dateA - dateB;
    });

    return filtered;
  }, [
    myTasks,
    viewAllWorks,
    searchQuery,
    statusFilter,
    dateFilter,
    wingFilter,
  ]);

  /* ---------- pagination helpers ---------- */
  const totalPages = Math.ceil(filteredTasks.length / itemsPerPage);

  const currentTasks = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filteredTasks.slice(startIndex, endIndex);
  }, [filteredTasks, currentPage, itemsPerPage]);

  const handlePageChange = useCallback((page) => {
    setCurrentPage(page);
    // Scroll to top when page changes
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  /* ---------- status helpers ---------- */
  const STATUS_OPTIONS = [
    "Not Started",
    "In Progress",
    "Completed",
    "On Hold",
    "Overdue",
  ];

  const statusToClass = (status) => {
    if (!status) return "status-not-started";
    const key = String(status).toLowerCase();
    if (key.includes("progress")) return "status-in-progress";
    if (key.includes("completed") || key.includes("done"))
      return "status-completed";
    if (key.includes("overdue")) return "status-overdue";
    if (key.includes("hold")) return "status-on-hold";
    return "status-not-started";
  };

  /* ---------- status update with on-hold pending system ---------- */
  const handleStatusChange = useCallback(
    async (taskId, newStatus) => {
      const task = tasks.find((t) => String(t.id) === String(taskId));
      if (!task) return;

      if (!authUser) {
        toast("Please sign in to update status", "error");
        return;
      }

      if (!isAccountable(task, authUser.id)) {
        toast("Only Accountable (A) can change status", "error");
        return;
      }

      // If moving to On Hold -> prompt reason and set Pending
      if (String(newStatus).toLowerCase().includes("hold")) {
        const reason = window.prompt("Provide a reason for On Hold (notes):");
        if (reason === null) {
          return; // User canceled
        }
        const pendingStatus = "On Hold (Pending)";
        const updatedNotes =
          (task.notes || "") +
          (task.notes ? "\n" : "") +
          "Hold Reason: " +
          reason;

        // Check if task is overdue
        const today = new Date();
        let finalStatus = pendingStatus;
        if (task.deadline_date) {
          const dl = new Date(task.deadline_date + "T23:59:59");
          if (dl < today) {
            // If task is overdue and trying to set to On Hold, keep as On Hold but show warning
            toast(
              "Task is overdue, but setting to On Hold as requested",
              "warning"
            );
          }
        }

        // Optimistic update
        const previousStatus = task.status;
        const updatedTask = {
          ...task,
          status: finalStatus,
          notes: updatedNotes,
          hold_reason: reason,
          prev_status: previousStatus,
        };

        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? updatedTask : t))
        );

        // Update selected task if it's open in drawer
        if (selectedTask && selectedTask.id === taskId) {
          setSelectedTask(updatedTask);
        }

        try {
          if (raciHook && typeof raciHook.updateItem === "function") {
            const payload = {
              status: finalStatus,
              notes: updatedNotes,
              hold_reason: reason,
              prev_status: previousStatus,
            };
            await raciHook.updateItem(taskId, payload);
            toast(
              "Marked On Hold (Pending). Awaiting review by reviewer.",
              "success"
            );
          } else {
            throw new Error("Update API not available");
          }
        } catch (error) {
          // Revert on error
          setTasks((prev) =>
            prev.map((t) =>
              t.id === taskId ? { ...t, status: previousStatus } : t
            )
          );
          if (selectedTask && selectedTask.id === taskId) {
            setSelectedTask((prev) => ({ ...prev, status: previousStatus }));
          }
          toast("Failed to set On Hold: " + (error?.message || error), "error");
        }
        return;
      }

      // Normal status change - check if overdue
      const today = new Date();
      let finalStatus = newStatus;

      // Check if task is overdue
      if (task.deadline_date) {
        const dl = new Date(task.deadline_date + "T23:59:59");
        const isOverdue = dl < today;

        // If task is overdue and trying to set to In Progress or Not Started, change to Overdue
        if (
          isOverdue &&
          (newStatus === "In Progress" || newStatus === "Not Started")
        ) {
          finalStatus = "Overdue";
          toast("Task is overdue. Status changed to Overdue.", "warning");
        }
      }

      const previousStatus = task.status;
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, status: finalStatus } : t))
      );

      // Update selected task if it's open in drawer
      if (selectedTask && selectedTask.id === taskId) {
        setSelectedTask((prev) => ({ ...prev, status: finalStatus }));
      }

      try {
        if (raciHook && typeof raciHook.updateItem === "function") {
          await raciHook.updateItem(taskId, { status: finalStatus });

          // Clear hold-related fields if moving away from hold status
          const newLower = String(finalStatus).toLowerCase();
          if (!newLower.includes("hold")) {
            try {
              let cleanedNotes = (task.notes || "")
                .replace(/Hold Reason:[\s\S]*/i, "")
                .trim();
              const clearPayload = {
                hold_reason: "",
                prev_status: null,
                notes: cleanedNotes,
              };
              await raciHook.updateItem(taskId, clearPayload);
              setTasks((prev) =>
                prev.map((t) =>
                  t.id === taskId
                    ? {
                        ...t,
                        status: finalStatus,
                        hold_reason: "",
                        prev_status: null,
                        notes: cleanedNotes,
                      }
                    : t
                )
              );
              if (selectedTask && selectedTask.id === taskId) {
                setSelectedTask((prev) => ({
                  ...prev,
                  status: finalStatus,
                  hold_reason: "",
                  prev_status: null,
                  notes: cleanedNotes,
                }));
              }
            } catch (e) {
              // If clearing hold fields fails, just continue with status update
              console.warn("Failed to clear hold fields", e);
            }
          }

          toast("Status updated", "success");
        } else {
          throw new Error("Update API not available");
        }
      } catch (error) {
        // Revert on error
        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskId ? { ...t, status: previousStatus } : t
          )
        );
        if (selectedTask && selectedTask.id === taskId) {
          setSelectedTask((prev) => ({ ...prev, status: previousStatus }));
        }
        toast("Failed to update status: " + (error?.message || error), "error");
      }
    },
    [tasks, authUser, isAccountable, raciHook, toast, selectedTask]
  );

  /* ---------- task item component ---------- */
  const TaskItem = useCallback(
    ({ task, onView }) => {
      const currentUserRoles = useMemo(() => {
        if (!authUser) return [];
        return (task.roles || [])
          .filter((r) => String(r.user_id) === String(authUser.id))
          .map((r) => r.role);
      }, [task, authUser]);

      const canEditStatus = isAccountable(task, authUser?.id);
      const showReviewButtons =
        task.status === "On Hold (Pending)" && canReviewHold(task);

      const formatDate = (dateStr) => {
        if (!dateStr) return "Not set";
        try {
          const date = new Date(dateStr);
          return date.toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          });
        } catch {
          return dateStr;
        }
      };

      return (
        <div className="yw-item">
          <div className="top-grid">
            <div className="title-col">
              <div className="row-title" title={task.title}>
                {task.title}
              </div>
              <div className="row-sub">
                {task.wing_name} › {task.subwing_name}
              </div>
              {task.status === "On Hold (Pending)" && (
                <div className="hold-pending-badge">
                  <span className="badge bg-warning text-dark">
                    Awaiting Review
                  </span>
                </div>
              )}
            </div>

            <div className="roles-col">
              <div className="roles-badges">
                {currentUserRoles.includes("R") && (
                  <span className="badge bg-primary">R</span>
                )}
                {currentUserRoles.includes("A") && (
                  <span className="badge bg-success">A</span>
                )}
                {currentUserRoles.includes("C") && (
                  <span className="badge bg-warning text-dark">C</span>
                )}
                {currentUserRoles.includes("I") && (
                  <span className="badge bg-secondary">I</span>
                )}
                {currentUserRoles.length === 0 && (
                  <span className="text-muted">—</span>
                )}
              </div>
            </div>

            <div className="status-col">
              <div className="status-wrapper">
                <span className={`status-badge ${statusToClass(task.status)}`}>
                  {task.status || "Not Started"}
                </span>
                {canEditStatus && !showReviewButtons && (
                  <select
                    className="form-select form-select-sm status-select"
                    value={task.status || "Not Started"}
                    onChange={(e) =>
                      handleStatusChange(task.id, e.target.value)
                    }
                  >
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                )}
                {showReviewButtons && (
                  <div className="review-buttons-compact">
                    <button
                      className="btn btn-success btn-xs"
                      onClick={() => openReviewModal(task)}
                    >
                      Review
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="deadline-col">{formatDate(task.deadline_date)}</div>

            <div className="actions-col">
              <button
                className="btn btn-sm btn-outline-primary"
                onClick={() => onView(task)}
              >
                View Team
              </button>
            </div>
          </div>
        </div>
      );
    },
    [
      authUser,
      isAccountable,
      canReviewHold,
      handleStatusChange,
      openReviewModal,
    ]
  );

  /* ---------- UI ---------- */
  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center min-vh-50">
        <div className="text-center">
          <div
            className="spinner-border"
            style={{ width: "3rem", height: "3rem" }}
          />
          <div className="mt-2 small text-muted">Loading your work...</div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h5 className="mb-1">My Work</h5>
          <p className="text-muted mb-0">
            {viewAllWorks ? "All tasks assigned to you" : "In Progress tasks"}
          </p>
        </div>
        <div className="d-flex gap-2">
          <div className="form-check form-switch d-flex align-items-center">
            <input
              className="form-check-input"
              type="checkbox"
              id="viewAllWorks"
              checked={viewAllWorks}
              onChange={(e) => {
                const v = e.target.checked;
                setViewAllWorks(v);
                setShowFilters(v);
                setStatusFilter(v ? "all" : "in progress");
              }}
            />
            <label
              className="form-check-label small ms-2"
              htmlFor="viewAllWorks"
            >
              View All Works
            </label>
          </div>
          <button
            className="btn btn-outline-primary btn-sm"
            onClick={() => setShowFilters((s) => !s)}
          >
            <i
              className={`fas fa-${showFilters ? "times" : "filter"} me-1`}
            ></i>
            {showFilters ? "Hide Filters" : "Show Filters"}
          </button>
          <button
            className="btn btn-outline-secondary btn-sm"
            onClick={() => loadAll()}
          >
            <i className="fas fa-refresh me-1"></i>
            Refresh
          </button>
        </div>
      </div>

      {/* Minimalist Filter Section */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body p-4">
          {/* Search and Results Count */}
          <div className="row g-3 align-items-center mb-3">
            <div className="col-md-8">
              <div className="input-group input-group-sm">
                <span className="input-group-text bg-light border-0">
                  <i className="fas fa-search text-muted"></i>
                </span>
                <input
                  type="text"
                  className="form-control border-0 bg-light"
                  placeholder="Search tasks, wing, subwing..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ borderRadius: "8px" }}
                />
              </div>
            </div>
            <div className="col-md-4">
              <div className="text-end">
                <span className="badge bg-primary bg-opacity-10 text-primary px-3 py-2">
                  <i className="fas fa-tasks me-2"></i>
                  {filteredTasks.length}{" "}
                  {viewAllWorks ? "task" : "in progress task"}
                  {filteredTasks.length !== 1 ? "s" : ""}
                  {totalPages > 1 && ` • Page ${currentPage} of ${totalPages}`}
                </span>
              </div>
            </div>
          </div>

          {/* Advanced Filters - Minimalist Design */}
          {showFilters && (
            <div className="row g-3">
              {viewAllWorks && (
                <div className="col-md-3">
                  <label className="form-label small fw-medium text-dark mb-2">
                    <i className="fas fa-tag me-1 text-muted"></i>
                    Status
                  </label>
                  <select
                    className="form-select form-select-sm border-0 bg-light"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    style={{ borderRadius: "6px" }}
                  >
                    <option value="all">All Statuses</option>
                    <option value="not started">Not Started</option>
                    <option value="in progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="on hold">On Hold</option>
                    <option value="overdue">Overdue</option>
                  </select>
                </div>
              )}

              <div className="col-md-3">
                <label className="form-label small fw-medium text-dark mb-2">
                  <i className="fas fa-calendar me-1 text-muted"></i>
                  Deadline
                </label>
                <select
                  className="form-select form-select-sm border-0 bg-light"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  style={{ borderRadius: "6px" }}
                >
                  <option value="all">All Dates</option>
                  <option value="today">Today</option>
                  <option value="thisWeek">This Week</option>
                  <option value="thisMonth">This Month</option>
                  <option value="overdue">Overdue</option>
                  <option value="future">Future</option>
                </select>
              </div>

              <div className="col-md-3">
                <label className="form-label small fw-medium text-dark mb-2">
                  <i className="fas fa-building me-1 text-muted"></i>
                  Wing
                </label>
                <select
                  className="form-select form-select-sm border-0 bg-light"
                  value={wingFilter}
                  onChange={(e) => setWingFilter(e.target.value)}
                  style={{ borderRadius: "6px" }}
                >
                  <option value="all">All Wings</option>
                  {wings.map((wing) => (
                    <option key={wing.id} value={wing.name}>
                      {wing.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-md-3">
                <label className="form-label small fw-medium text-dark mb-2 invisible">
                  Actions
                </label>
                <button
                  className="btn btn-outline-danger btn-sm w-100"
                  onClick={() => {
                    setSearchQuery("");
                    setStatusFilter("in progress");
                    setDateFilter("all");
                    setWingFilter("all");
                    setViewAllWorks(false);
                    setShowFilters(false);
                  }}
                  style={{ borderRadius: "6px" }}
                >
                  <i className="fas fa-times me-1"></i>
                  Clear All
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tasks List */}
      <div className="yw-list">
        {currentTasks.length === 0 ? (
          <div className="card border-0 shadow-sm p-5 text-center">
            <div className="text-muted mb-3">
              <i className="fas fa-inbox fa-3x opacity-50"></i>
            </div>
            <h5 className="text-muted">No tasks found</h5>
            <p className="text-muted mb-0">
              {searchQuery ||
              statusFilter !== "in progress" ||
              dateFilter !== "all" ||
              wingFilter !== "all"
                ? "Try adjusting your filters"
                : `You don't have any ${viewAllWorks ? "tasks" : "in progress tasks"} assigned to you yet`}
            </p>
          </div>
        ) : (
          currentTasks.map((task) => (
            <TaskItem key={task.id} task={task} onView={openDrawer} />
          ))
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-4 pt-3 border-top">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />
          <div className="text-center mt-2 text-muted small">
            Showing {Math.min(itemsPerPage, currentTasks.length)} of{" "}
            {filteredTasks.length} tasks
          </div>
        </div>
      )}

      {/* Task Drawer */}
      {selectedTask && (
        <TaskDrawer
          isOpen={drawerOpen}
          onClose={closeDrawer}
          task={selectedTask}
          usersMap={usersMap}
          authUser={authUser}
          onStatusChange={handleStatusChange}
          onAcceptHold={reviewAcceptHold}
          onRejectHold={reviewDenyHold}
          canReviewHold={canReviewHold}
        />
      )}

      {/* Review Modal */}
      <ReviewModal
        isOpen={reviewModalOpen}
        task={reviewTask}
        usersMap={usersMap}
        onClose={closeReviewModal}
        onAccept={reviewAcceptHold}
        onReject={reviewDenyHold}
      />

      {/* Toasts */}
      <div style={{ position: "fixed", top: 16, right: 16, zIndex: 15000 }}>
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast show align-items-center text-bg-${
              t.type === "error"
                ? "danger"
                : t.type === "success"
                  ? "success"
                  : "secondary"
            } mb-2`}
            role="alert"
            aria-live="assertive"
            aria-atomic="true"
            style={{ minWidth: 260 }}
          >
            <div className="d-flex">
              <div className="toast-body" style={{ paddingRight: 8 }}>
                <strong style={{ display: "block" }}>{t.title}</strong>
                <div style={{ whiteSpace: "pre-wrap" }}>{t.message}</div>
              </div>
              <button
                type="button"
                className="btn-close btn-close-white me-2 m-auto"
                aria-label="Close"
                onClick={() => removeToast(t.id)}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
