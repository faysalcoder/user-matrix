// src/components/TaskModal.jsx (updated version)
import React, { useEffect, useState, useCallback } from "react";
import Avatar from "./Avatar";

/* helper used in ManageRaci to avoid timezone shifts */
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

function normalizeUser(u) {
  if (!u) return null;
  if (typeof u === "string" || typeof u === "number") {
    return { id: String(u), name: String(u), profile_img: "" };
  }
  const id = u.id ?? u._id ?? u.userId ?? u.uid ?? u.employee_id ?? null;
  return {
    id: id != null ? String(id) : null,
    name:
      u.name ??
      u.fullName ??
      u.username ??
      u.displayName ??
      (id != null ? String(id) : ""),
    profile_img: u.profile_img ?? u.avatar ?? u.picture ?? "",
    __raw: u,
  };
}

export default function TaskModal({
  visible,
  initial,
  wings = [],
  subwings = [],
  users = [],
  usersMap = {},
  onClose,
  onSave,
  onOpenRolePicker,
  authUser,
  onAcceptHold,
  onRejectHold,
  showReviewControls = false,
  onReviewAccept,
  onReviewReject,
}) {
  const blank = {
    id: null,
    title: "",
    wing_id: "",
    subwing_id: "",
    start_date: "",
    start_time: "",
    deadline_date: "",
    deadline_time: "",
    status: "In Progress",
    roles: [],
    notes: "",
  };

  const [local, setLocal] = useState(blank);
  const [saving, setSaving] = useState(false);

  // state for confirmation when removing self as "A"
  const [confirmRemove, setConfirmRemove] = useState({
    visible: false,
    userId: null,
    roleLetter: null,
  });

  const updateModalRoles = useCallback((newRoles) => {
    setLocal((prev) => ({ ...prev, roles: newRoles }));
  }, []);

  useEffect(() => {
    if (!initial) {
      if (authUser && authUser.id) {
        setLocal({
          ...blank,
          roles: [
            {
              id: `local_a_${authUser.id}`,
              raci_id: null,
              role: "A",
              user_id: String(authUser.id),
            },
          ],
        });
      } else {
        setLocal(blank);
      }
      return;
    }

    const s = extractDateTimeParts(
      initial.start_datetime || initial.start || initial.start_date || "",
    );
    const dd = extractDateTimeParts(
      initial.deadline_datetime ||
        initial.deadline ||
        initial.deadline_date ||
        "",
    );

    let wing_id = initial.wing_id ?? "";
    let subwing_id = initial.subwing_id ?? "";

    if (!wing_id && initial.wing_name) {
      const found = wings.find(
        (w) => String(w.name || "") === String(initial.wing_name),
      );
      if (found) wing_id = String(found.id);
    }

    if (!subwing_id && initial.subwing_name) {
      const found = subwings.find(
        (s) => String(s.name || "") === String(initial.subwing_name),
      );
      if (found) subwing_id = String(found.id);
    }

    // compute initial status (override to "Not Started" if start is in the future)
    let computedStatus = initial.status ?? "In Progress";
    try {
      if (s.date) {
        const iso = `${s.date}T${s.time ? s.time : "00:00"}`;
        const dt = new Date(iso);
        if (!isNaN(dt) && dt > new Date()) {
          computedStatus = "Not Started";
        }
      }
    } catch (e) {
      // ignore parsing errors and keep provided status
    }

    setLocal({
      id: initial.id ?? null,
      title: initial.title ?? "",
      wing_id: wing_id !== undefined && wing_id !== null ? String(wing_id) : "",
      subwing_id:
        subwing_id !== undefined && subwing_id !== null
          ? String(subwing_id)
          : "",
      start_date: s.date,
      start_time: s.time,
      deadline_date: dd.date,
      deadline_time: dd.time,
      status: computedStatus,
      roles: initial.roles ?? [],
      notes: initial.notes ?? "",
      prev_status: initial.prev_status ?? initial.status ?? null,
      hold_reason: initial.hold_reason ?? null,
    });
  }, [initial, wings, subwings, authUser]);

  // Auto-update status to "Not Started" whenever start date/time is in the future
  useEffect(() => {
    if (!local || !local.start_date) return;
    try {
      const datePart = String(local.start_date);
      const timePart = local.start_time ? String(local.start_time) : "00:00";
      const iso = `${datePart}T${timePart}`;
      const dt = new Date(iso);
      if (isNaN(dt)) return;
      const now = new Date();
      const isArchived =
        local.id &&
        String(local.status || "")
          .toLowerCase()
          .includes("archived");
      if (dt > now && !isArchived) {
        setLocal((prev) => {
          if (String(prev.status || "").toLowerCase() === "not started")
            return prev;
          return { ...prev, status: "Not Started" };
        });
      }
    } catch (e) {
      // ignore errors
    }
    // only trigger when start date/time changes
  }, [local.start_date, local.start_time]);

  useEffect(() => {
    if (!local.wing_id) return;
    const sub = subwings.find((s) => String(s.id) === String(local.subwing_id));
    if (sub && sub.wing_id && String(sub.wing_id) !== String(local.wing_id)) {
      setLocal((prev) => ({ ...prev, subwing_id: "" }));
    }

    // If selected wing is exactly "Top management" (case-insensitive),
    // auto-select the subwing that belongs to that wing (there is one subwing connected).
    try {
      const wingObj = wings.find((w) => String(w.id) === String(local.wing_id));
      const wingName = (wingObj && (wingObj.name || ""))
        .toString()
        .trim()
        .toLowerCase();

      if (wingName === "top management") {
        const firstUnderWing = subwings.find(
          (s) => String(s.wing_id) === String(local.wing_id),
        );
        if (
          firstUnderWing &&
          String(firstUnderWing.id) !== String(local.subwing_id)
        ) {
          setLocal((prev) => ({
            ...prev,
            subwing_id: String(firstUnderWing.id),
          }));
        }
      }
    } catch (e) {
      // ignore any errors here
    }
  }, [local.wing_id, subwings, wings]);

  function update(k, v) {
    setLocal((prev) => ({ ...prev, [k]: v }));
  }

  function removeUserFromRole(userId, roleLetter) {
    setLocal((prev) => ({
      ...prev,
      roles: (prev.roles || []).filter(
        (r) =>
          !(
            String(r.user_id) === String(userId) &&
            String((r.role || "").toUpperCase()) === String(roleLetter)
          ),
      ),
    }));
  }

  // new wrapper that shows confirmation if removing self as "A"
  function attemptRemoveUserFromRole(userId, roleLetter) {
    if (!userId) return;
    const isSelf = authUser && String(authUser.id) === String(userId);
    const isAccountable = String((roleLetter || "").toUpperCase()) === "A";
    if (isSelf && isAccountable) {
      // show confirmation modal
      setConfirmRemove({
        visible: true,
        userId,
        roleLetter: String(roleLetter).toUpperCase(),
      });
      return;
    }
    // otherwise remove immediately
    removeUserFromRole(userId, roleLetter);
  }

  function userIdsFor(letter) {
    return (local.roles || [])
      .filter((r) => String((r.role || "").toUpperCase()) === String(letter))
      .map((r) => String(r.user_id));
  }

  function findUserObj(uid) {
    if (!uid && uid !== 0) return null;
    const key = String(uid);
    if (usersMap && usersMap[key]) return usersMap[key];
    const found = (users || []).find((x) => String(x.id) === String(uid));
    if (found) return found;
    return normalizeUser(uid);
  }

  const userIsHod =
    authUser &&
    (String(authUser.position || "").toLowerCase() === "hod" || authUser.isHod);
  const userIsAccountable =
    local &&
    (local.roles || []).some(
      (r) =>
        String((r.role || "").toUpperCase()) === "A" &&
        String(r.user_id) === String(authUser?.id),
    );

  // NEW: Check if task is archived
  const isArchived =
    local.id &&
    String(local.status || "")
      .toLowerCase()
      .includes("archived");

  async function submit(e) {
    if (e && e.preventDefault) e.preventDefault();

    // NEW: Prevent saving archived tasks
    if (isArchived) {
      toast("Cannot modify archived tasks", "error");
      return;
    }

    // SUBWING NOT REQUIRED: only require title and wing
    if (!local.title || !local.wing_id) {
      return alert("Please fill: Title and Wing.");
    }

    setSaving(true);
    try {
      const wingName =
        (wings.find((w) => String(w.id) === String(local.wing_id)) || {})
          .name ?? "";
      const subwingName =
        (subwings.find((s) => String(s.id) === String(local.subwing_id)) || {})
          .name ?? "";

      const payload = {
        ...local,
        wing_name: wingName,
        subwing_name: subwingName,
      };

      if (!payload.id && authUser && authUser.id) {
        const hasA = (payload.roles || []).some(
          (r) =>
            String((r.role || "").toUpperCase()) === "A" &&
            String(r.user_id) === String(authUser.id),
        );
        if (!hasA) {
          payload.roles = [
            ...(payload.roles || []),
            {
              id: `local_a_${authUser.id}`,
              raci_id: null,
              role: "A",
              user_id: String(authUser.id),
            },
          ];
        }
      }

      const res = await onSave(payload);
      setSaving(false);
      return res;
    } catch (err) {
      setSaving(false);
      throw err;
    }
  }

  const handleAcceptHold = async () => {
    if (!onAcceptHold) return;
    if (!local || !local.id) return;
    if (!userIsHod) {
      alert("Only HOD can accept On Hold requests.");
      return;
    }
    try {
      await onAcceptHold(local);
      onClose && onClose();
    } catch (e) {
      console.error("accept hold failed", e);
    }
  };

  const handleRejectHold = async () => {
    if (!onRejectHold) return;
    if (!local || !local.id) return;
    if (!userIsHod) {
      alert("Only HOD can reject On Hold requests.");
      return;
    }
    try {
      await onRejectHold(local);
      onClose && onClose();
    } catch (e) {
      console.error("reject hold failed", e);
    }
  };

  const isPendingHold = String(local.status || "")
    .toLowerCase()
    .includes("on hold (pending)");
  const canReview =
    userIsHod ||
    (local.roles || []).some(
      (r) => r.role === "I" && String(r.user_id) === String(authUser?.id),
    );

  if (!visible) return null;

  return (
    <div
      className="modal d-block task-modal"
      tabIndex="-1"
      role="dialog"
      // ensure modal is above any header / content
      style={{
        background: "rgba(0,0,0,0.35)",
        zIndex: 2000,
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
      }}
    >
      <style>{`.task-modal .form-control  { padding: .375rem .75rem; }

/* --- New confirm modal style: simple, static, no hover/transition effects --- */

/* backdrop for confirm modal */
.confirm-remove-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.45);
  z-index: 4000;
  display: flex;
  align-items: center;
  justify-content: center;
  -webkit-tap-highlight-color: transparent;
}

/* dialog box */
.confirm-remove-modal {
  width: 360px;
  max-width: 92%;
  background: #ffffff;
  border-radius: 8px;
  box-shadow: 0 6px 18px rgba(0,0,0,0.12);
  z-index: 4100;
  box-sizing: border-box;
  padding: 16px;
  font-family: inherit;
  /* remove transitions and hover effects */
  transition: none !important;
  -webkit-transition: none !important;
  -moz-transition: none !important;
  outline: none !important;
}

/* header/title */
.confirm-remove-modal .card-title {
  margin: 0 0 8px 0;
  font-size: 15px;
  font-weight: 600;
}

/* message */
.confirm-remove-modal .card-text {
  margin: 0 0 12px 0;
  font-size: 13px;
  color: #333;
}

/* stable buttons container */
.confirm-remove-modal .confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}

/* buttons: no hover or focus visual changes that could shift layout */
.confirm-remove-modal .btn {
  min-width: 92px;
  padding: 6px 10px;
  border-radius: 6px;
  transition: none !important;
  -webkit-transition: none !important;
  box-shadow: none !important;
  outline: none !important;
}

/* keep button visuals consistent on hover/focus but do not change layout */
.confirm-remove-modal .btn:hover,
.confirm-remove-modal .btn:focus,
.confirm-remove-modal .btn:active {
  transform: none !important;
  box-shadow: none !important;
  outline: none !important;
}

/* ensure text selection doesn't cause layout shift */
.confirm-remove-modal * {
  -webkit-user-select: text;
  user-select: text;
}

/* small responsive adjustments */
@media (max-width: 400px) {
  .confirm-remove-modal { width: 300px; padding: 12px; }
}
`}</style>

      <div
        className="modal-dialog modal-dialog-centered modal-md"
        role="document"
      >
        <div className="modal-content">
          <form id="form-task" onSubmit={submit}>
            <div className="modal-header">
              <h5 className="modal-title">
                {local?.id ? "Edit Task" : "New Task"}
                {isArchived && (
                  <span className="badge bg-secondary ms-2">Archived</span>
                )}
              </h5>
              <button
                type="button"
                className="btn-close"
                onClick={() => onClose && onClose()}
              />
            </div>
            <div className="modal-body">
              <div className="mb-2">
                <label className="form-label small mb-1">Title</label>
                <input
                  className="form-control"
                  value={local.title || ""}
                  onChange={(e) => update("title", e.target.value)}
                  disabled={isArchived}
                />
              </div>

              <div className="row g-2">
                <div className="col">
                  <label className="form-label small mb-1">Wing</label>
                  <select
                    className="form-select"
                    value={local.wing_id || ""}
                    onChange={(e) => update("wing_id", e.target.value)}
                    disabled={isArchived}
                  >
                    <option value="">Select Wing</option>
                    {wings.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col">
                  <label className="form-label small mb-1">Subwing</label>
                  <select
                    className="form-select"
                    value={local.subwing_id || ""}
                    onChange={(e) => update("subwing_id", e.target.value)}
                    disabled={isArchived}
                  >
                    <option value="">Select Subwing</option>
                    {subwings
                      .filter(
                        (s) =>
                          !local.wing_id ||
                          String(s.wing_id) === String(local.wing_id),
                      )
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="row g-2 mt-2">
                <div className="col-6">
                  <label className="form-label small mb-1">Start date</label>
                  <input
                    type="date"
                    className="form-control"
                    value={local.start_date || ""}
                    onChange={(e) => update("start_date", e.target.value)}
                    disabled={isArchived}
                  />
                </div>
                <div className="col-6">
                  <label className="form-label small mb-1">Start time</label>
                  <input
                    type="time"
                    className="form-control"
                    value={local.start_time || ""}
                    onChange={(e) => update("start_time", e.target.value)}
                    disabled={isArchived}
                  />
                </div>
              </div>

              <div className="row g-2 mt-2">
                <div className="col-6">
                  <label className="form-label small mb-1">Deadline date</label>
                  <input
                    type="date"
                    className="form-control"
                    value={local.deadline_date || ""}
                    onChange={(e) => update("deadline_date", e.target.value)}
                    disabled={isArchived}
                  />
                </div>
                <div className="col-6">
                  <label className="form-label small mb-1">Deadline time</label>
                  <input
                    type="time"
                    className="form-control"
                    value={local.deadline_time || ""}
                    onChange={(e) => update("deadline_time", e.target.value)}
                    disabled={isArchived}
                  />
                </div>
              </div>

              <div className="row g-2 mt-2">
                <div className="col-6">
                  <label className="form-label small mb-1">Status</label>
                  <select
                    className="form-select"
                    value={local.status || "In Progress"}
                    onChange={(e) => update("status", e.target.value)}
                    disabled={isArchived}
                  >
                    <option>Not Started</option>
                    <option>In Progress</option>
                    <option>Completed</option>
                    <option>On Hold</option>
                    <option>Overdue</option>
                    <option>Archived</option>
                  </select>
                </div>
              </div>

              <div className="mt-3">
                <div className="d-flex gap-2 justify-content-start align-items-center">
                  <div className="btn-group" role="group" aria-label="RACI">
                    {["R", "A", "C", "I"].map((L) => (
                      <button
                        key={L}
                        type="button"
                        className="btn btn-outline-primary btn-raci"
                        onClick={() =>
                          onOpenRolePicker &&
                          onOpenRolePicker(L, local, updateModalRoles)
                        }
                        disabled={isArchived}
                      >
                        {L}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-3 raci-preview">
                  {["R", "A", "C", "I"].map((letter) => {
                    const ids = userIdsFor(letter);
                    return (
                      <div key={letter} className="raci-chip">
                        <strong style={{ marginRight: 6 }}>{letter}:</strong>
                        {ids.length === 0 ? (
                          <span>—</span>
                        ) : (
                          <span
                            style={{
                              display: "inline-flex",
                              gap: 6,
                              alignItems: "center",
                            }}
                          >
                            {ids.map((uid) => {
                              const u = findUserObj(uid) || {
                                name: "",
                                profile_img: "",
                              };
                              return (
                                <span
                                  key={String(uid)}
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 6,
                                  }}
                                >
                                  <Avatar user={u} size={28} />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      attemptRemoveUserFromRole(uid, letter)
                                    }
                                    style={{
                                      border: "none",
                                      background: "transparent",
                                      cursor: "pointer",
                                    }}
                                    title="Remove"
                                    disabled={isArchived}
                                  >
                                    ×
                                  </button>
                                </span>
                              );
                            })}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-3">
                <label className="form-label small mb-1">Notes</label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={local.notes || ""}
                  onChange={(e) => update("notes", e.target.value)}
                  disabled={isArchived}
                />
              </div>
            </div>

            <div className="modal-footer">
              {isPendingHold && showReviewControls && canReview ? (
                <>
                  <button
                    type="button"
                    className="btn btn-outline-danger"
                    onClick={() => {
                      if (typeof onReviewReject === "function")
                        onReviewReject(local);
                      else handleRejectHold();
                    }}
                  >
                    Deny On Hold
                  </button>
                  <button
                    type="button"
                    className="btn btn-success"
                    onClick={() => {
                      if (typeof onReviewAccept === "function")
                        onReviewAccept(local);
                      else handleAcceptHold();
                    }}
                  >
                    Accept On Hold
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => onClose && onClose()}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={saving || isArchived}
                  >
                    {saving ? "Saving..." : "Save Task"}
                    {isArchived && " (Archived)"}
                  </button>
                </>
              )}
            </div>
          </form>
        </div>
      </div>

      {/* Confirmation modal for removing self as "A" - new static style, no hover effects */}
      {confirmRemove.visible && (
        <div
          className="confirm-remove-backdrop"
          role="presentation"
          onClick={() => {
            // clicking on backdrop cancels (do not close if dialog content clicked)
            setConfirmRemove({
              visible: false,
              userId: null,
              roleLetter: null,
            });
          }}
        >
          <div
            className="confirm-remove-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-remove-title"
            onClick={(e) =>
              e.stopPropagation()
            } /* prevent backdrop click from closing when clicking inside */
          >
            <div>
              <div id="confirm-remove-title" className="card-title">
                Remove yourself as Accountable?
              </div>
              <div className="card-text">
                You will lose edit access to this task.
              </div>

              <div
                className="confirm-actions"
                role="group"
                aria-label="Confirm remove actions"
              >
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() =>
                    setConfirmRemove({
                      visible: false,
                      userId: null,
                      roleLetter: null,
                    })
                  }
                  disabled={isArchived}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => {
                    removeUserFromRole(
                      confirmRemove.userId,
                      confirmRemove.roleLetter,
                    );
                    setConfirmRemove({
                      visible: false,
                      userId: null,
                      roleLetter: null,
                    });
                  }}
                  disabled={isArchived}
                >
                  Confirm Remove
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
