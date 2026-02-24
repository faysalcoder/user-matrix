// src/components/TaskRow.jsx (updated version)
import React, { useEffect, useMemo, useState, useCallback } from "react";
import Avatar from "./Avatar";
import UserTasksModal from "./UserTasksModal";

/* small helpers */
function formatDateTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
function formatTime(value) {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "number") {
    const d = new Date(value);
    if (!isNaN(d)) {
      return d.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    }
  }
  const s = String(value).trim();
  const hmMatch = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (hmMatch) {
    let hh = parseInt(hmMatch[1], 10);
    const mm = hmMatch[2];
    const ampm = hh >= 12 ? "PM" : "AM";
    hh = hh % 12;
    if (hh === 0) hh = 12;
    return `${hh}:${mm} ${ampm}`;
  }
  const d = new Date(s);
  if (!isNaN(d)) {
    return d.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  }
  return s;
}
function extractArray(result) {
  if (!result) return [];
  if (Array.isArray(result)) return result;
  if (result.data && Array.isArray(result.data)) return result.data;
  if (result.rows && Array.isArray(result.rows)) return result.rows;
  if (result.items && Array.isArray(result.items)) return result.items;
  try {
    const found = Object.values(result).find((v) => Array.isArray(v));
    if (Array.isArray(found)) return found;
  } catch {}
  return [];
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
  const wing_id = u.wing_id ?? u.wing ?? u.wingId ?? null;
  const wing_name = u.wing_name ?? u.wingName ?? null;
  const wing_icon = u.wing_icon ?? null;

  return {
    id: id != null ? String(id) : null,
    name,
    profile_img,
    wing_id: wing_id != null ? String(wing_id) : null,
    wing_name,
    wing_icon,
    __raw: u,
    imageReady: Boolean(u.imageReady),
  };
}

/* Status styles */
const STATUS_STYLE = {
  "Not Started": { bg: "#F5F5F5", accent: "#BDBDBD" },
  "In Progress": { bg: "#E8F4FF", accent: "#4DA1FF" },
  Completed: { bg: "#E9F7EF", accent: "#2EB27E" },
  "On Hold": { bg: "#FFF6E6", accent: "#FFA94D" },
  Overdue: { bg: "#FFF1F0", accent: "#D03434" },
  Archived: { bg: "#F8F9FA", accent: "#6C757D" },
};

export default function TaskRow({
  task,
  users = [],
  usersMap = {},
  usersLoader,
  roleUserIdsFor,
  rolesData = null,
  onEdit,
  onArchive,
  onRestoreFromArchive,
  onOpenRolePicker,
  onInlineStatusChange,
  onAcceptHold,
  onRejectHold,
  authUser,
  allTasks = [],
  onReviewHold,
  canReviewHold,
  // new props for cross-wing highlighting
  isCrossWingTask = false,
  hasUsersFromMyWing = false,
  involvedWingIcons = [],
  myWingIdentifier = null,
  myWingName = null,
  myWingIcon = null,
  isHod = false,
  isTopManagement = false,
  showCrossWingTasks = false,
  wingIcons = {},
  getWingIcon,
  wings = [],
  // new prop: delete handler (only shown in raci/manage)
  onDelete,
  // NEW PROP
  onView,
}) {
  const isManageView = (() => {
    try {
      if (typeof window === "undefined" || !window.location) return false;
      const p = String(window.location.pathname || "").toLowerCase();
      if (p.includes("/raci/manage")) return true;
      return false;
    } catch {
      return false;
    }
  })();

  const isDashboardView = (() => {
    try {
      if (typeof window === "undefined" || !window.location) return false;
      const p = String(window.location.pathname || "").toLowerCase();
      if (p.includes("/raci/dashboard")) return true;
      if (p.includes("/raci") && !p.includes("/raci/manage")) return true;
      return false;
    } catch {
      return false;
    }
  })();

  const initialMap = useMemo(() => {
    if (usersMap && Object.keys(usersMap).length) return usersMap;
    const m = {};
    (users || []).forEach((u) => {
      const n = u && u.id ? u : normalizeUser(u);
      if (n && n.id) m[String(n.id)] = n;
    });
    return m;
  }, [JSON.stringify(Object.keys(usersMap || {}).slice(0, 200)), users]);

  const [localUsersMap, setLocalUsersMap] = useState(initialMap);

  useEffect(() => {
    if (!users || users.length === 0) return;
    const m = {};
    users.forEach((u) => {
      const n = u && u.id ? u : normalizeUser(u);
      if (n && n.id) m[String(n.id)] = n;
    });
    setLocalUsersMap((prev) => ({ ...prev, ...m }));
  }, [users]);

  useEffect(() => {
    if (usersMap && Object.keys(usersMap).length) {
      setLocalUsersMap((prev) => ({ ...prev, ...usersMap }));
    }
  }, [usersMap]);

  const resolveRoleIds = useCallback(
    (letter) => {
      try {
        if (!roleUserIdsFor) return [];
        if (roleUserIdsFor.length >= 2)
          return roleUserIdsFor(task, letter) || [];
        return roleUserIdsFor(letter) || roleUserIdsFor(task, letter) || [];
      } catch (e) {
        return [];
      }
    },
    [roleUserIdsFor, task],
  );

  const Rids = Array.isArray(resolveRoleIds("R")) ? resolveRoleIds("R") : [];
  const Aids = Array.isArray(resolveRoleIds("A")) ? resolveRoleIds("A") : [];
  const Cids = Array.isArray(resolveRoleIds("C")) ? resolveRoleIds("C") : [];
  const Iids = Array.isArray(resolveRoleIds("I")) ? resolveRoleIds("I") : [];

  useEffect(() => {
    let cancelled = false;
    const toLoad = [];
    [Rids, Aids, Cids, Iids].forEach((arr) => {
      (arr || []).forEach((id) => {
        const u = localUsersMap[String(id)];
        if (u && u.profile_img && !u.imageReady) {
          toLoad.push({ id: String(id), url: u.profile_img });
        }
      });
    });
    if (toLoad.length === 0) return;
    const unique = Array.from(
      toLoad
        .reduce((m, it) => {
          const k = `${it.id}::${it.url}`;
          if (!m.has(k)) m.set(k, it);
          return m;
        }, new Map())
        .values(),
    );
    unique.forEach((it) => {
      const img = new Image();
      img.onload = () => {
        if (cancelled) return;
        setLocalUsersMap((prev) => {
          const cur = prev[it.id];
          if (!cur) return prev;
          if (cur.imageReady) return prev;
          const copy = { ...prev };
          copy[it.id] = { ...cur, imageReady: true, profile_img: it.url };
          return copy;
        });
      };
      img.onerror = () => {};
      try {
        img.src = it.url;
      } catch (e) {}
    });
    return () => {
      cancelled = true;
    };
  }, [
    Rids.join(","),
    Aids.join(","),
    Cids.join(","),
    Iids.join(","),
    localUsersMap,
  ]);

  useEffect(() => {
    let cancelled = false;
    async function fetchMissing() {
      const allIds = [...Rids, ...Aids, ...Cids, ...Iids]
        .map((x) => (x === null || x === undefined ? "" : String(x)))
        .filter(Boolean);
      if (allIds.length === 0) return;
      const missing = allIds.filter((id) => !localUsersMap[id]);
      if (missing.length === 0) return;
      if (!usersLoader || typeof usersLoader !== "function") return;
      try {
        const result = await usersLoader();
        const arr = extractArray(result);
        const m = {};
        (arr || []).forEach((u) => {
          const n = u && u.id ? u : normalizeUser(u);
          if (n && n.id) m[String(n.id)] = n;
        });
        if (!cancelled) setLocalUsersMap((prev) => ({ ...prev, ...m }));
      } catch (e) {}
    }
    fetchMissing();
    return () => {
      cancelled = true;
    };
  }, [
    Rids.join(","),
    Aids.join(","),
    Cids.join(","),
    Iids.join(","),
    usersLoader,
    localUsersMap,
  ]);

  function findUser(id) {
    const key = id === null || id === undefined ? "" : String(id);
    const u = localUsersMap[key];
    if (!u)
      return {
        id: key,
        name: "",
        profile_img: "",
        wing_id: null,
        wing_name: null,
        wing_icon: null,
        imageReady: false,
      };
    return u && u.id ? u : normalizeUser(u);
  }

  // Check if user is from HOD's wing
  const isUserFromMyWing = useCallback(
    (user) => {
      if (!myWingIdentifier || !user) return false;

      return (
        String(user.wing_id) === String(myWingIdentifier) ||
        String(user.wing_name) === String(myWingIdentifier) ||
        String(user.wing_id) === String(myWingName) ||
        String(user.wing_name) === String(myWingName)
      );
    },
    [myWingIdentifier, myWingName],
  );

  // Check if user is from Top Management wing
  const isUserFromTopManagement = useCallback((user) => {
    if (!user) return false;

    // Check role ID
    if (String(user.role || "") === "4") return true;

    // Check role name
    const roleName = String(user.role_name || "").toLowerCase();
    if (roleName.includes("top") && roleName.includes("management"))
      return true;

    // Check position
    const position = String(user.position || "").toLowerCase();
    if (position.includes("top") && position.includes("management"))
      return true;

    // Check wing name for Top Management
    const wingName = String(user.wing_name || "").toLowerCase();
    if (wingName.includes("top") && wingName.includes("management"))
      return true;

    // Check wing ID pattern (if applicable)
    const wingId = String(user.wing_id || "").toLowerCase();
    if (wingId.includes("top") || wingId.includes("management")) return true;

    return false;
  }, []);

  // Get unique non-top-management wings from task users
  const getNonTopManagementWings = useCallback(
    (userIds) => {
      const wings = new Set();
      userIds.forEach((id) => {
        const user = findUser(id);
        if (user && user.wing_name && !isUserFromTopManagement(user)) {
          wings.add(user.wing_name);
        }
      });
      return Array.from(wings);
    },
    [findUser, isUserFromTopManagement],
  );

  // Highlight users from HOD's wing ONLY in cross-wing tasks
  // In TaskRow.jsx, update renderAvatars function

  const renderAvatars = (ids = [], roleLetter = "") => {
    if (!ids || ids.length === 0) {
      return (
        <div className="small text-muted" style={{ textAlign: "center" }}>
          —
        </div>
      );
    }

    return (
      <div
        className="d-flex align-items-center"
        style={{ gap: 8, justifyContent: "center", flexWrap: "wrap" }}
      >
        {ids.slice(0, 6).map((id, idx) => {
          const u = findUser(id);
          const key = `${roleLetter || "x"}_${String(id)}_${idx}`;
          const avatarUser = {
            id: u.id,
            name: u.name,
            profile_img: u.profile_img || "",
            wing_id: u.wing_id,
            wing_name: u.wing_name,
            wing_icon: u.wing_icon,
            imageReady: Boolean(u.imageReady && u.profile_img),
          };

          // Check if user is from HOD's wing or Top Management
          const isFromMyWing = isUserFromMyWing(u);
          const isTopManagementUser = isUserFromTopManagement(u);

          // NEW: Check if this is current user
          const isCurrentUser = currentUserId && String(u.id) === currentUserId;

          // Wing badge display logic:
          let showWingBadge = false;

          if (isCrossWingTask) {
            if (isHod) {
              // HOD sees ALL wing badges in cross-wing tasks (including Top Management)
              showWingBadge = Boolean(u.wing_icon);
            } else {
              // Non-HOD users only see wing badges for OTHER wings (not their own)
              // and never see top management badges
              const isOtherWing = !isFromMyWing && !isTopManagementUser;
              showWingBadge = Boolean(u.wing_icon) && isOtherWing;
            }
          }

          // Only highlight HOD wing users in cross-wing tasks
          const shouldHighlight = isHod && isFromMyWing && isCrossWingTask;

          return (
            <div
              key={key}
              style={{ display: "inline-block", position: "relative" }}
            >
              <Avatar
                user={avatarUser}
                size={44}
                badgeLetter={roleLetter}
                wingBadge={showWingBadge ? u.wing_icon : null}
                isMyWingUser={shouldHighlight}
                myWingIcon={myWingIcon}
                isHod={isHod}
                isTopManagementUser={isTopManagementUser}
                isCrossWingTask={isCrossWingTask}
                isCurrentUser={isCurrentUser} // NEW: Pass this prop
                onClick={(e) => {
                  try {
                    if (e && typeof e.stopPropagation === "function")
                      e.stopPropagation();
                  } catch (err) {}
                  openUserModalFor(avatarUser);
                }}
              />
            </div>
          );
        })}
        {ids.length > 6 && (
          <div className="small text-muted">+{ids.length - 6}</div>
        )}
      </div>
    );
  };
  const [modalOpen, setModalOpen] = useState(false);
  const [modalUserId, setModalUserId] = useState(null);
  const [modalUserObj, setModalUserObj] = useState(null);

  const openUserModalFor = (userObj) => {
    if (!userObj) return;
    const id =
      userObj.id ?? userObj._id ?? userObj.userId ?? userObj.uid ?? null;
    if (!id) return;

    if (!isManageView) {
      if (!isDashboardView) return;
      const roleVal = authUser?.role ?? authUser?.role_name ?? null;
      const isHodUser =
        authUser &&
        (String(roleVal) === "3" ||
          String(authUser.position || "").toLowerCase() === "hod" ||
          authUser.isHod === true ||
          authUser.is_hod === true);
      if (!isHodUser && !isTopManagement) {
        return;
      }
    }

    const strId = String(id);
    setModalUserId(strId);
    const enriched =
      localUsersMap[strId] ||
      (userObj && userObj.__raw ? normalizeUser(userObj.__raw) : userObj);
    setModalUserObj(enriched);
    setModalOpen(true);
  };

  // permissions
  const currentUserId =
    authUser && (authUser.id ?? authUser._id ?? authUser.employee_id)
      ? String(authUser.id ?? authUser._id ?? authUser.employee_id)
      : null;
  const userIsAccountable = (task.roles || []).some(
    (r) =>
      String((r.role || "").toUpperCase()) === "A" &&
      String(r.user_id) === currentUserId,
  );

  const isArchived = String(task.status || "")
    .toLowerCase()
    .includes("archived");

  // NEW: Disable controls for archived tasks
  const showFullControls = isManageView && !isArchived;
  const canEdit = showFullControls ? true : userIsAccountable && !isArchived;
  const canArchive = showFullControls ? true : userIsAccountable && !isArchived;
  const canChangeStatusInline = showFullControls
    ? true
    : userIsAccountable && !isArchived;
  const canRestore = userIsAccountable && isArchived;
  const canDelete = showFullControls; // Delete is allowed/shown only in raci/manage

  const titleStyle = {
    fontSize: 15,
    lineHeight: 1.05,
    maxWidth: 220,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  };

  const displayedStartTime =
    task.start_time && task.start_time !== ""
      ? formatTime(task.start_time)
      : formatTime(task.start_datetime);
  const displayedDeadlineTime =
    task.deadline_time && task.deadline_time !== ""
      ? formatTime(task.deadline_time)
      : formatTime(task.deadline_datetime);

  const st = (task.status || "Not Started").toString();
  const statusInfo = STATUS_STYLE[st] || { bg: "#fff", accent: "transparent" };
  const rowStyle = {
    backgroundColor: statusInfo.bg,
    borderLeft: `4px solid ${statusInfo.accent}`,
    paddingLeft: 8,
    borderRadius: 8,
  };

  // Add cross-wing task badge to title
  const renderTaskTitle = () => (
    <div>
      <div className="fw-semibold" style={titleStyle} title={task.title}>
        {task.title}
        {isCrossWingTask && (
          <span
            className="badge bg-info text-dark ms-2"
            style={{ fontSize: "10px" }}
            title="Cross-wing task"
          >
            Cross-Wing
          </span>
        )}
      </div>
      <div
        className="small mt-1 text-muted"
        style={{ maxWidth: 320, whiteSpace: "pre-wrap" }}
      >
        {task.hold_reason
          ? `Hold reason: ${task.hold_reason}`
          : isManageView
            ? task.notes || ""
            : task.notes
              ? task.notes.length > 200
                ? task.notes.slice(0, 200) + "…"
                : task.notes
              : ""}
      </div>
    </div>
  );

  const handleStatusChange = (e) => {
    e.stopPropagation();
    const newStatus = e.target.value;
    if (!canChangeStatusInline) {
      try {
        alert("Only Accountable (A) can change status here.");
      } catch {}
      return;
    }
    if (typeof onInlineStatusChange === "function") {
      try {
        if (onInlineStatusChange.length >= 2)
          onInlineStatusChange(task.id, newStatus);
        else onInlineStatusChange(newStatus);
      } catch (err) {}
    }
  };

  const isPendingHold = String(task.status || "")
    .toLowerCase()
    .includes("on hold (pending)");

  const handleDelete = () => {
    try {
      if (typeof onDelete === "function") {
        const ok = window.confirm(
          "Are you sure you want to permanently delete this task?",
        );
        if (!ok) return;
        onDelete(task);
      } else {
        console.warn("onDelete handler not provided for TaskRow.");
      }
    } catch (e) {
      console.error("Delete action failed", e);
    }
  };

  return (
    <>
      <div
        className="matrix-row matrix-item mb-2"
        style={rowStyle}
        data-task-id={task.id || ""}
      >
        <div className="task-col">{renderTaskTitle()}</div>

        <div className="role-col" role="button" tabIndex={0}>
          {renderAvatars(Rids, "R")}
        </div>

        <div className="role-col" role="button" tabIndex={0}>
          {renderAvatars(Aids, "A")}
        </div>

        <div className="role-col" role="button" tabIndex={0}>
          {renderAvatars(Cids, "C")}
        </div>

        <div className="role-col" role="button" tabIndex={0}>
          {renderAvatars(Iids, "I")}
        </div>

        <div className="status-col">
          <div
            className="row-meta"
            style={{ width: "100%", display: "flex", justifyContent: "center" }}
          >
            {isArchived ? (
              <div className="text-muted small">Archived</div>
            ) : (
              <select
                className="form-select form-select-sm"
                value={task.status ?? "Not Started"}
                onChange={handleStatusChange}
                style={{ minWidth: 140 }}
                aria-label="Task status"
                disabled={!canChangeStatusInline}
                title={
                  !canChangeStatusInline
                    ? "Only Accountable (A) can change status"
                    : "Change status"
                }
              >
                <option value="Not Started">Not Started</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="On Hold">On Hold</option>
                <option value="Overdue">Overdue</option>
              </select>
            )}
          </div>
        </div>

        <div className="startdate-col">
          <div className="row-startdate" title={task.start_datetime || ""}>
            {task.start_datetime ? formatDateTime(task.start_datetime) : "—"}
            <div className="small">{displayedStartTime}</div>
          </div>
        </div>

        <div className="deadline-col">
          <div title={task.deadline_datetime || ""}>
            {task.deadline_datetime
              ? formatDateTime(task.deadline_datetime)
              : "—"}
            <div className="small">{displayedDeadlineTime}</div>
          </div>
        </div>

        <div
          className="actions-col d-none d-md-flex"
          style={{ justifyContent: "center" }}
        >
          <div className="d-flex gap-2" style={{ alignItems: "center" }}>
            {/* NEW: View Button - Always visible */}
            <button
              className="btn btn-sm btn-outline-primary"
              onClick={(e) => {
                e.stopPropagation();
                if (onView) onView(task);
              }}
              title="View Details"
              aria-label="View task details"
            >
              <i className="fa fa-eye" aria-hidden="true" />
            </button>

            {isArchived ? (
              // Restore button for archived tasks - only show for Accountable
              canRestore && (
                <button
                  className="btn btn-sm btn-outline-success"
                  onClick={() =>
                    onRestoreFromArchive && onRestoreFromArchive(task)
                  }
                  title="Restore from Archive"
                >
                  <i className="fa fa-undo" aria-hidden="true" />
                </button>
              )
            ) : isPendingHold ? (
              // REVIEW button for pending holds
              onReviewHold &&
              typeof canReviewHold === "function" &&
              canReviewHold(task) ? (
                <button
                  style={{ width: "65px" }}
                  className="btn btn-sm btn-outline-primary p-2"
                  onClick={() => {
                    try {
                      onReviewHold && onReviewHold(task);
                    } catch (e) {
                      console.error("onReviewHold failed", e);
                    }
                  }}
                  title="Review On Hold"
                >
                  Review On Hold
                </button>
              ) : (
                <div style={{ visibility: "hidden", width: 120, height: 36 }} />
              )
            ) : (
              // Normal action buttons - hidden for archived tasks
              <>
                {canEdit ? (
                  <button
                    className="btn btn-sm btn-outline-secondary"
                    data-action="edit-task"
                    data-id={task.id || ""}
                    onClick={() => onEdit && onEdit(task)}
                    title="Edit"
                    aria-label="Edit task"
                  >
                    <i className="fa fa-pen" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    className="btn btn-sm btn-outline-secondary"
                    style={{ visibility: "hidden" }}
                    aria-hidden="true"
                  >
                    <i className="fa fa-pen" aria-hidden="true" />
                  </button>
                )}

                {canArchive ? (
                  <button
                    className="btn btn-sm btn-outline-warning"
                    data-action="archive-task"
                    data-id={task.id || ""}
                    onClick={() => onArchive && onArchive(task)}
                    title="Archive"
                    aria-label="Archive task"
                  >
                    <i className="fa fa-archive" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    className="btn btn-sm btn-outline-warning"
                    style={{ visibility: "hidden" }}
                    aria-hidden="true"
                  >
                    <i className="fa fa-archive" aria-hidden="true" />
                  </button>
                )}

                {/* Delete button: shown only in raci/manage (showFullControls) */}
                {canDelete ? (
                  <button
                    className="btn btn-sm btn-outline-danger"
                    data-action="delete-task"
                    data-id={task.id || ""}
                    onClick={handleDelete}
                    title="Delete"
                    aria-label="Delete task"
                  >
                    <i className="fa fa-trash" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    className="btn btn-sm btn-outline-danger"
                    style={{ visibility: "hidden" }}
                    aria-hidden="true"
                  >
                    <i className="fa fa-trash" aria-hidden="true" />
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        <style jsx>{`
          .task-col {
            min-width: 140px;
            max-width: 260px;
          }
          .role-col {
            min-width: 120px;
            text-align: center;
          }
          .actions-col .btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 36px;
            height: 36px;
            padding: 0 8px;
          }
          .fa {
            font-size: 14px;
            line-height: 1;
          }
          .row-startdate .small,
          .deadline-col .small {
            margin-top: 2px;
            font-size: 12px;
            color: #6c757d;
          }
          @media (max-width: 767px) {
            .actions-col .btn {
              width: 30px;
              height: 30px;
              padding: 0 6px;
            }
          }
        `}</style>
      </div>

      <UserTasksModal
        show={modalOpen}
        onClose={() => setModalOpen(false)}
        user={modalUserObj}
        userId={modalUserId}
        tasks={allTasks}
        rolesData={rolesData}
        users={localUsersMap}
        roleUserIdsFor={roleUserIdsFor}
      />
    </>
  );
}
