// src/components/UserTasksModal.jsx
import React, { useEffect, useMemo, useState, useRef } from "react";
import ReactDOM from "react-dom";
import Avatar from "./Avatar";

/**
 * UserTasksModal (portalized + scroll-lock)
 *
 * - Rendered in a portal at document.body to avoid clipping / stacking-context issues.
 * - Locks body scroll while open.
 * - Backdrop click closes modal (only when clicking backdrop).
 * - Keeps overflow: visible on modal-content so hover-lift shadows are not clipped.
 *
 * The rest of your logic (index building, filtering, sorting) is unchanged.
 */

/* --------------- utils --------------- */
const TASK_ID_KEYS = [
  "id",
  "_id",
  "taskId",
  "task_id",
  "uuid",
  "externalId",
  "external_id",
  "reference",
  "id_str",
];

function norm(v) {
  if (v == null) return null;
  if (typeof v === "string") {
    const s = v.trim();
    return s === "" ? null : s;
  }
  if (typeof v === "number") return String(v);
  if (typeof v === "object") {
    return (
      v.id ??
      v._id ??
      v.userId ??
      v.user_id ??
      v.taskId ??
      v.task_id ??
      v.raciId ??
      v.raci_id ??
      null
    );
  }
  return String(v);
}
function toIds(x) {
  if (x == null) return [];
  if (typeof x === "string" || typeof x === "number") {
    const n = norm(x);
    return n ? [String(n)] : [];
  }
  if (Array.isArray(x)) {
    const out = [];
    x.forEach((it) => {
      const n = norm(it);
      if (n) out.push(String(n));
      else if (it && typeof it === "object") {
        const nested = norm(
          it.id ?? it.user ?? it.assignee ?? it.userId ?? it.user_id,
        );
        if (nested) out.push(String(nested));
      }
    });
    return Array.from(new Set(out));
  }
  if (typeof x === "object") {
    const n = norm(x);
    return n ? [String(n)] : [];
  }
  return [];
}
function roleLetter(r) {
  if (r == null) return null;
  const s = String(r).trim().toUpperCase();
  if (!s) return null;
  if (["R", "A", "C", "I"].includes(s)) return s;
  if (s.startsWith("RESP")) return "R";
  if (s.startsWith("ACC") || s.startsWith("OWN")) return "A";
  if (s.startsWith("CONS")) return "C";
  if (s.startsWith("INF")) return "I";
  const f = s[0];
  return ["R", "A", "C", "I"].includes(f) ? f : null;
}
function taskCandidates(task) {
  if (!task || typeof task !== "object") return [];
  const out = [];
  TASK_ID_KEYS.forEach((k) => {
    if (k in task && task[k] != null) {
      const n = norm(task[k]);
      if (n) out.push(String(n));
    }
  });
  if (task.raci_id) out.push(String(task.raci_id));
  if (task.raciId) out.push(String(task.raciId));
  if (Array.isArray(task.raciIds))
    task.raciIds.forEach((r) => {
      const n = norm(r);
      if (n) out.push(n);
    });
  return Array.from(new Set(out));
}
function extractEntries(value) {
  const out = [];
  if (!value) return out;
  if (Array.isArray(value)) {
    value.forEach((it) => {
      if (!it || typeof it !== "object") return;
      const userId = norm(
        it.userId ??
          it.user ??
          it.assignee ??
          it.assigned_user ??
          it.user_id ??
          it.id,
      );
      const taskId = norm(it.taskId ?? it.task_id ?? it.task ?? it.tid);
      const raciId = norm(
        it.raciId ?? it.raci_id ?? it.raci ?? it.roleId ?? it.role_id ?? it.id,
      );
      const role = roleLetter(it.role ?? it.letter ?? it.type ?? it.r);
      out.push({
        userId: userId ? String(userId) : null,
        taskId: taskId ? String(taskId) : null,
        raciId: raciId ? String(raciId) : null,
        role,
      });
    });
    return out;
  }
  if (typeof value === "object") {
    ["R", "A", "C", "I"].forEach((L) => {
      const list = value[L] ?? value[L.toLowerCase()];
      if (list)
        toIds(list).forEach((u) =>
          out.push({ userId: String(u), taskId: null, raciId: null, role: L }),
        );
    });
    if (Array.isArray(value.users)) {
      value.users.forEach((u) => {
        const ids = toIds(u);
        if (!ids.length) return;
        if (Array.isArray(u.roles))
          u.roles.forEach((r) => {
            const L = roleLetter(r);
            if (L)
              ids.forEach((id) =>
                out.push({
                  userId: String(id),
                  taskId: null,
                  raciId: null,
                  role: L,
                }),
              );
          });
        else if (u.role) {
          const L = roleLetter(u.role) || "R";
          ids.forEach((id) =>
            out.push({
              userId: String(id),
              taskId: null,
              raciId: null,
              role: L,
            }),
          );
        } else
          ids.forEach((id) =>
            out.push({
              userId: String(id),
              taskId: null,
              raciId: null,
              role: "R",
            }),
          );
      });
    }
  }
  return out;
}
function buildIndex(rolesData = null, tasks = []) {
  const idx = { taskMap: {}, raciMap: {}, assignments: [] };
  function add(e) {
    const userId = e.userId ? String(e.userId) : null;
    const taskId = e.taskId ? String(e.taskId) : null;
    const raciId = e.raciId ? String(e.raciId) : null;
    const role = e.role || null;
    idx.assignments.push({ userId, taskId, raciId, role });
    if (taskId && userId) {
      idx.taskMap[taskId] = idx.taskMap[taskId] || {
        R: [],
        A: [],
        C: [],
        I: [],
      };
      const L = role || "R";
      if (!idx.taskMap[taskId][L].includes(userId))
        idx.taskMap[taskId][L].push(userId);
    }
    if (raciId && userId) {
      idx.raciMap[raciId] = idx.raciMap[raciId] || [];
      idx.raciMap[raciId].push({ userId, role });
    }
  }
  if (rolesData) {
    if (Array.isArray(rolesData))
      rolesData.forEach((it) => extractEntries(it).forEach(add));
    else if (typeof rolesData === "object") {
      if (Array.isArray(rolesData.assignments))
        rolesData.assignments.forEach((it) => extractEntries(it).forEach(add));
      if (rolesData.taskMap && typeof rolesData.taskMap === "object") {
        Object.keys(rolesData.taskMap).forEach((tid) => {
          const map = rolesData.taskMap[tid] || {};
          ["R", "A", "C", "I"].forEach((L) =>
            toIds(map[L] ?? map[L.toLowerCase()]).forEach((u) =>
              add({ userId: u, taskId: String(tid), role: L }),
            ),
          );
        });
      }
      if (rolesData.userMap && typeof rolesData.userMap === "object") {
        Object.keys(rolesData.userMap).forEach((uid) => {
          const list = rolesData.userMap[uid] || [];
          list.forEach((li) => {
            if (typeof li === "string" || typeof li === "number") {
              const tid = norm(li);
              if (tid)
                add({ userId: String(uid), taskId: String(tid), role: "R" });
            } else if (typeof li === "object") {
              const tid = norm(li.taskId ?? li.task_id ?? li.tid ?? li.task);
              const rolesArr = Array.isArray(li.roles)
                ? li.roles.map(roleLetter).filter(Boolean)
                : li.role
                  ? [roleLetter(li.role)].filter(Boolean)
                  : [];
              if (rolesArr.length)
                rolesArr.forEach((L) =>
                  add({ userId: String(uid), taskId: String(tid), role: L }),
                );
              else if (tid)
                add({ userId: String(uid), taskId: String(tid), role: "R" });
            }
          });
        });
      }
    }
  }
  if (Array.isArray(tasks)) {
    tasks.forEach((t) => {
      const tid =
        taskCandidates(t)[0] ?? norm(t.id ?? t._id ?? t.taskId ?? t.task_id);
      const keys = [
        "raci",
        "raci_roles",
        "raciEntries",
        "raci_entries",
        "roles",
        "role_assignments",
        "assignments",
        "users",
        "role_entries",
      ];
      keys.forEach((k) => {
        if (k in t && t[k])
          extractEntries(t[k]).forEach((e) => {
            if (!e.taskId && tid) e.taskId = String(tid);
            add(e);
          });
      });
      ["R", "A", "C", "I"].forEach((L) => {
        const v = t[L] ?? t[L.toLowerCase()];
        if (v)
          toIds(v).forEach((u) =>
            add({ userId: u, taskId: tid ? String(tid) : null, role: L }),
          );
      });
    });
  }
  return idx;
}
function buildTaskRoles(task, index) {
  const map = { R: [], A: [], C: [], I: [] };
  const cands = taskCandidates(task);
  cands.forEach((tid) => {
    const tm = index.taskMap[tid];
    if (tm)
      ["R", "A", "C", "I"].forEach((L) =>
        (tm[L] || []).forEach((u) => {
          if (!map[L].includes(String(u))) map[L].push(String(u));
        }),
      );
  });
  const raciCandidates = [];
  if (task.raci_id) raciCandidates.push(String(task.raci_id));
  if (task.raciId) raciCandidates.push(String(task.raciId));
  if (Array.isArray(task.raciIds))
    task.raciIds.forEach((r) => {
      const n = norm(r);
      if (n) raciCandidates.push(n);
    });
  raciCandidates.forEach((rid) =>
    (index.raciMap[rid] || []).forEach((e) => {
      const L = e.role || "R";
      if (!map[L].includes(String(e.userId))) map[L].push(String(e.userId));
    }),
  );
  (index.assignments || []).forEach((a) => {
    if (a.taskId && cands.includes(String(a.taskId))) {
      const L = a.role || "R";
      if (!map[L].includes(String(a.userId))) map[L].push(String(a.userId));
    }
    if (a.raciId && raciCandidates.includes(String(a.raciId))) {
      const L = a.role || "R";
      if (!map[L].includes(String(a.userId))) map[L].push(String(a.userId));
    }
  });
  const fields = [
    "raci",
    "raci_roles",
    "role_assignments",
    "assignments",
    "roles",
    "users",
    "role_entries",
  ];
  fields.forEach((k) => {
    if (k in task && task[k])
      extractEntries(task[k]).forEach((e) => {
        const L = e.role || "R";
        if (e.userId && !map[L].includes(String(e.userId)))
          map[L].push(String(e.userId));
      });
  });
  ["R", "A", "C", "I"].forEach((L) => {
    map[L] = Array.from(new Set((map[L] || []).map(String))).filter(Boolean);
  });
  return map;
}
function getUserRolesOnTask(task, userId, index) {
  if (!userId) return [];
  const uid = String(userId);
  const map = buildTaskRoles(task, index);
  const roles = [];
  ["R", "A", "C", "I"].forEach((L) => {
    if ((map[L] || []).map(String).includes(uid)) roles.push(L);
  });
  return roles;
}
function roleColor(letter) {
  switch ((letter || "").toUpperCase()) {
    case "R":
      return "#0d6efd";
    case "A":
      return "#059669";
    case "C":
      return "#f59e0b";
    case "I":
      return "#7c3aed";
    default:
      return "#6b7280";
  }
}
function formatDate(iso) {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (isNaN(d)) return iso;
    return d.toLocaleDateString();
  } catch {
    return iso;
  }
}

/* --------------- status badge helper (added) --------------- */
function statusBadgeStyle(status) {
  const s = (status || "").toString().trim().toLowerCase();
  // mapping:
  // In Progress -> primary
  // On Hold -> warning
  // Overdue -> danger
  // Completed -> success
  switch (s) {
    case "in progress":
      return { badgeBg: "#e7f3ff", badgeColor: "#0d6efd" };
    case "on hold":
    case "on-hold":
      return { badgeBg: "#fff7ed", badgeColor: "#f59e0b" };
    case "overdue":
    case "over-due":
    case "over due":
      return { badgeBg: "#fff1f2", badgeColor: "#dc2626" };
    case "completed":
    case "done":
    case "finished":
      return { badgeBg: "#ecfdf5", badgeColor: "#059669" };
    default:
      return { badgeBg: "#f3f4f6", badgeColor: "#374151" };
  }
}

/* --------------- component --------------- */
export default function UserTasksModal({
  show = false,
  onClose = () => {},
  user = null,
  userId = null,
  tasks = [],
  rolesData = null,
  users = null,
  defaultPageSize = 6,
}) {
  // compute uid/displayName
  const uid =
    userId ??
    (user && (user.id ?? user._id ?? user.userId ?? user.uid)) ??
    null;
  const uidStr = uid ? String(uid) : null;
  const displayName =
    (user && (user.name || user.displayName)) || (uidStr ? uidStr : "User");

  const [loading, setLoading] = useState(false);
  const index = useMemo(
    () => buildIndex(rolesData, tasks),
    [JSON.stringify(rolesData || {}), JSON.stringify(tasks || [])],
  );

  // assigned tasks
  const [assigned, setAssigned] = useState([]);
  useEffect(() => {
    let cancelled = false;
    async function compute() {
      setLoading(true);
      // tiny yield so spinner can show if needed
      await new Promise((r) => setTimeout(r, 8));
      if (cancelled) return;
      if (!Array.isArray(tasks)) {
        setAssigned([]);
        setLoading(false);
        return;
      }
      const all = tasks.map((t) => {
        const rolesMap = buildTaskRoles(t, index);
        const userRoles = uidStr ? getUserRolesOnTask(t, uidStr, index) : [];
        return { task: t, rolesMap, userRoles };
      });
      const onlyAssigned = all.filter(
        (it) => it.userRoles && it.userRoles.length > 0,
      );
      // Sort assigned: In Progress first, then nearest deadline, then title
      onlyAssigned.sort((a, b) => {
        const sA = (a.task.status || "").toString() === "In Progress" ? 0 : 1;
        const sB = (b.task.status || "").toString() === "In Progress" ? 0 : 1;
        if (sA !== sB) return sA - sB;
        const da = a.task.deadline_datetime
          ? new Date(a.task.deadline_datetime).getTime()
          : Infinity;
        const db = b.task.deadline_datetime
          ? new Date(b.task.deadline_datetime).getTime()
          : Infinity;
        if (da !== db) return da - db;
        const ta = a.task.title ? String(a.task.title).toLowerCase() : "";
        const tb = b.task.title ? String(b.task.title).toLowerCase() : "";
        return ta.localeCompare(tb);
      });
      if (!cancelled) {
        setAssigned(onlyAssigned);
        setLoading(false);
      }
    }
    if (show) compute();
    else setAssigned([]);
    return () => {
      cancelled = true;
    };
  }, [show, uidStr, index, JSON.stringify(tasks || [])]);

  // view mode & filters
  const [viewAll, setViewAll] = useState(false);
  const [filterQ, setFilterQ] = useState("");
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [page, setPage] = useState(1);
  useEffect(() => {
    setPage(1);
  }, [viewAll, filterQ, pageSize, assigned.length]);

  const baseList = useMemo(() => {
    if (!viewAll) {
      return assigned.filter(
        (it) => (it.task.status || "").toString() === "In Progress",
      );
    }
    return assigned.slice();
  }, [assigned, viewAll]);

  const filtered = useMemo(() => {
    const q = (filterQ || "").toLowerCase().trim();
    if (!q) return baseList;
    return baseList.filter(({ task, userRoles }) => {
      const title = (task.title || "").toLowerCase();
      const desc = (task.description || "").toLowerCase();
      const roles = (userRoles || []).join(",").toLowerCase();
      return title.includes(q) || desc.includes(q) || roles.includes(q);
    });
  }, [filterQ, baseList]);

  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const pageClamped = Math.min(Math.max(1, page), totalPages);
  const pageItems = filtered.slice(
    (pageClamped - 1) * pageSize,
    pageClamped * pageSize,
  );

  function setPageSizeAndReset(n) {
    setPageSize(n);
    setPage(1);
  }

  // scroll lock when modal open
  useEffect(() => {
    if (!show) return;
    const prev = {
      overflow: document.body.style.overflow,
      paddingRight: document.body.style.paddingRight,
    };
    // simple scroll lock
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev.overflow || "";
      document.body.style.paddingRight = prev.paddingRight || "";
    };
  }, [show]);

  // ref to modal element for backdrop click detection
  const modalRef = useRef(null);
  function onBackdropClick(e) {
    if (!modalRef.current) return;
    if (!modalRef.current.contains(e.target)) {
      onClose && onClose();
    }
  }

  if (!show) return null;

  // The modal JSX (portal target is document.body)
  const modalJsx = (
    <>
      <div
        className="custom-modal-backdrop"
        onMouseDown={onBackdropClick}
        // keep pointer events so clicks are captured
      />
      <div
        className="modal show d-block"
        role="dialog"
        aria-modal="true"
        style={{ zIndex: 2000, position: "fixed", inset: 0 }}
      >
        <div
          className="modal-dialog modal-lg modal-dialog-centered"
          role="document"
          style={{ pointerEvents: "none" }}
        >
          <div
            ref={modalRef}
            className="modal-content"
            // Changed overflow from "hidden" -> "visible" to prevent clipping of hover lift
            style={{
              borderRadius: 10,
              overflow: "visible",
              pointerEvents: "auto",
              margin: "0 12px", // keep some side padding on small viewports
              maxHeight: "calc(100vh - 40px)",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div
              className="modal-header"
              style={{ background: "linear-gradient(90deg,#f8fafc,#eef2ff)" }}
            >
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <Avatar
                  user={user || { id: uidStr, name: displayName }}
                  size={44}
                />
                <div>
                  <h5 className="modal-title mb-0" style={{ fontSize: 16 }}>
                    {displayName}
                  </h5>
                  <small className="text-muted">
                    {assigned.length} assigned task
                    {assigned.length === 1 ? "" : "s"}
                  </small>
                </div>
              </div>

              <div
                style={{
                  marginLeft: "auto",
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                }}
              >
                <button
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => {
                    setFilterQ("");
                    setPage(1);
                  }}
                >
                  Reset
                </button>
                <button
                  className="btn btn-sm btn-secondary"
                  onClick={() => onClose && onClose()}
                >
                  Close
                </button>
              </div>
            </div>

            <div
              className="modal-body"
              style={{
                overflowY: "auto",
                position: "relative",
                padding: "12px 16px",
                flex: "1 1 auto",
              }}
            >
              {loading && (
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    zIndex: 2060,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "rgba(255,255,255,0.85)",
                    pointerEvents: "auto",
                  }}
                >
                  <div style={{ textAlign: "center" }}>
                    <div
                      className="spinner-border"
                      style={{ width: 36, height: 36 }}
                      role="status"
                    />
                    <div className="mt-2 text-muted" style={{ fontSize: 13 }}>
                      Resolving assignments…
                    </div>
                  </div>
                </div>
              )}

              {/* controls */}
              <div className="mb-3 d-flex gap-2 align-items-center">
                <input
                  value={filterQ}
                  onChange={(e) => setFilterQ(e.target.value)}
                  className="form-control form-control-sm"
                  placeholder={
                    viewAll
                      ? "Search assigned tasks..."
                      : "Search In Progress tasks..."
                  }
                />
                <select
                  className="form-select form-select-sm"
                  style={{ width: 110 }}
                  value={pageSize}
                  onChange={(e) => setPageSizeAndReset(Number(e.target.value))}
                >
                  <option value={4}>4 / page</option>
                  <option value={6}>6 / page</option>
                  <option value={8}>8 / page</option>
                </select>
              </div>

              {/* list */}
              <div className="list-group">
                {pageItems.length === 0 ? (
                  <div className="text-center text-muted py-5">
                    No assigned tasks to show.
                  </div>
                ) : (
                  pageItems.map(({ task, rolesMap, userRoles }, i) => {
                    const title = task.title || "(No title)";
                    const status = task.status || "Not Started";
                    const { badgeBg, badgeColor } = statusBadgeStyle(status);
                    return (
                      <div
                        key={task.id || task._id || i}
                        className="list-group-item d-flex align-items-center"
                        style={{
                          borderRadius: 8,
                          padding: "10px 12px",
                          marginBottom: 8,
                        }}
                      >
                        {/* left: title */}
                        <div style={{ flex: 1, minWidth: 180 }}>
                          <div style={{ fontWeight: 600 }}>{title}</div>
                          {task.description && (
                            <div
                              className="small text-muted"
                              style={{ marginTop: 4 }}
                            >
                              {String(task.description).slice(0, 120)}
                            </div>
                          )}
                        </div>

                        {/* center: role badges */}
                        <div style={{ width: 280, textAlign: "center" }}>
                          <div
                            style={{
                              display: "flex",
                              gap: 8,
                              justifyContent: "center",
                              flexWrap: "wrap",
                            }}
                          >
                            {userRoles && userRoles.length ? (
                              userRoles.map((r) => (
                                <span
                                  key={r}
                                  className="badge"
                                  style={{
                                    background: roleColor(r),
                                    color: "#fff",
                                    padding: "6px 10px",
                                    fontWeight: 700,
                                  }}
                                >
                                  {r}
                                </span>
                              ))
                            ) : (
                              <span className="text-muted">—</span>
                            )}
                          </div>
                        </div>

                        {/* right: status + deadline */}
                        <div style={{ width: 150, textAlign: "right" }}>
                          <div style={{ marginBottom: 6 }}>
                            <span
                              style={{
                                display: "inline-block",
                                padding: "6px 10px",
                                borderRadius: 999,
                                fontWeight: 700,
                                fontSize: 12,
                                background: badgeBg,
                                color: badgeColor,
                              }}
                            >
                              {status}
                            </span>
                          </div>
                          <div className="small text-muted">
                            {task.deadline_datetime
                              ? formatDate(task.deadline_datetime)
                              : "—"}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* bottom actions: view all / show in-progress */}
              <div className="mt-3 d-flex align-items-center justify-content-between">
                <div>
                  {viewAll ? (
                    <button
                      className="btn btn-link p-0"
                      onClick={() => {
                        setViewAll(false);
                        setPage(1);
                      }}
                    >
                      Show only In Progress
                    </button>
                  ) : (
                    <button
                      className="btn btn-link p-0"
                      onClick={() => {
                        setViewAll(true);
                        setPage(1);
                      }}
                    >
                      View all assigned tasks
                    </button>
                  )}
                </div>

                {/* pagination controls (active when more than page size) */}
                {totalPages > 1 && (
                  <div className="d-flex align-items-center gap-2">
                    <button
                      className="btn btn-sm btn-outline-secondary"
                      disabled={pageClamped <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Prev
                    </button>
                    <span className="small px-2">
                      {pageClamped} / {totalPages}
                    </span>
                    <button
                      className="btn btn-sm btn-outline-secondary"
                      disabled={pageClamped >= totalPages}
                      onClick={() =>
                        setPage((p) => Math.min(totalPages, p + 1))
                      }
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="modal-footer" style={{ padding: "8px 16px" }}>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => onClose && onClose()}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        /* keep modal-content shadow and list borders */
        .modal-content { box-shadow: 0 10px 30px rgba(15,23,42,0.08); }
        .list-group-item { border: 1px solid rgba(15,23,42,0.04); }

        /* custom blurred backdrop */
        .custom-modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 1990;
          background: rgba(15,23,42,0.28);
          backdrop-filter: blur(6px);
          -webkit-backdrop-filter: blur(6px);
          pointer-events: auto;
        }

        /* Avoid CSS transitions that can cause hover/paint glitches */
        .modal, .modal-dialog, .modal-content {
          transition: none !important;
          will-change: transform, opacity;
        }

        /* prevent accidental outline on focus and provide smooth pointer behavior */
        .modal:focus { outline: none; }
        .modal * { -webkit-tap-highlight-color: transparent; }

        /* subtle hover lift for list items but low-impact to avoid repaint thrash */
        .list-group-item {
          transition: transform 120ms ease, box-shadow 120ms ease;
          transform: translateZ(0);
        }
        /* Reduced lift slightly to avoid clipping while maintaining visual feedback */
        .list-group-item:hover {
          transform: translateY(-1px);
          box-shadow: 0 6px 16px rgba(15,23,42,0.06);
        }

        /* ensure modal scroll behaves smoothly on touch devices */
        .modal-body { -webkit-overflow-scrolling: touch; }
      `}</style>
    </>
  );

  // safe portal (guard for SSR)
  if (typeof document === "undefined") return null;
  return ReactDOM.createPortal(modalJsx, document.body);
}
