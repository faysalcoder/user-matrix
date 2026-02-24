// src/components/ProfileViewModal.jsx
import React, { useEffect, useRef } from "react";

/**
 * ProfileViewModal
 *
 * Props:
 *  - open: boolean
 *  - onClose: () => void
 *  - user: object (fields: id,name,email,phone,employee_id,designation,role,status,profile_img,wing_name,subw_name,location_name,created_at,updated_at, etc.)
 *  - onEdit: (user) => void  // optional
 *
 * Notes:
 *  - Clicking backdrop or pressing Esc closes the modal (calls onClose).
 *  - Uses accessible <button> for the Edit action and focuses the close button when opened.
 *  - HOD (role === 3) shows "Head of <wing>" instead of Subwing.
 */

function StatusBadge({ status }) {
  if (!status) return <span className="badge bg-light text-dark">-</span>;
  const s = String(status).toLowerCase();
  if (s === "active") return <span className="badge bg-success">Active</span>;
  if (s === "deactive")
    return <span className="badge bg-secondary">Deactive</span>;
  if (s === "suspended" || s === "block" || s === "blocked")
    return <span className="badge bg-danger">Suspended</span>;
  return <span className="badge bg-light text-dark">{status}</span>;
}

export default function ProfileViewModal({ open, onClose, user, onEdit }) {
  const closeBtnRef = useRef(null);
  const dialogId = "profile-view-modal-title";

  useEffect(() => {
    if (!open) return;
    // focus the close button for immediate keyboard access
    try {
      closeBtnRef.current?.focus();
    } catch (e) {}
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !user) return null;

  const roleLabel = (r) => {
    const n = Number.isFinite(Number(r)) ? Number(r) : r;
    if (n === 0) return "Super Admin";
    if (n === 1) return "Admin";
    if (n === 2) return "User";
    if (n === 3) return "HOD";
    return String(r ?? "-");
  };

  const wing =
    user.wing_name ??
    (user.wing && (user.wing.name || user.wing.title)) ??
    (user.wing_id ? String(user.wing_id) : null);
  const subwing =
    user.subw_name ??
    (user.subwing && (user.subwing.name || user.subwing.title)) ??
    (user.subw_id ? String(user.subw_id) : null);
  const isHod = Number(user.role) === 3;

  const formatDate = (v) => {
    if (!v) return null;
    try {
      const d = new Date(v);
      if (Number.isNaN(d.getTime())) return String(v);
      return d.toLocaleString();
    } catch (e) {
      return String(v);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={() => onClose?.()}
      style={{
        zIndex: 12000,
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.45)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        className="modal d-block"
        role="dialog"
        aria-modal="true"
        aria-labelledby={dialogId}
        onClick={(e) => e.stopPropagation()}
        style={{ zIndex: 12001, width: "100%" }}
      >
        <div className="modal-dialog modal-md" role="document">
          <div className="modal-content shadow-sm rounded-3 overflow-hidden">
            <div className="modal-header border-0 py-3 px-4">
              <h5 id={dialogId} className="modal-title mb-0">
                Profile — {user.name || "User"}
              </h5>
              <button
                ref={closeBtnRef}
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={() => onClose?.()}
              />
            </div>

            <div className="modal-body p-3">
              <div className="d-flex gap-3">
                <div style={{ minWidth: 140 }} className="text-center">
                  <img
                    src={
                      user.profile_img ||
                      "/assets/img/illustrations/profiles/profile-1.png"
                    }
                    alt={user.name || "profile"}
                    style={{
                      width: 120,
                      height: 120,
                      objectFit: "cover",
                      borderRadius: 12,
                      border: "1px solid #e9ecef",
                    }}
                  />
                  <div className="mt-2">
                    <div style={{ fontWeight: 600 }}>{user.name || "-"}</div>
                    <div className="small text-muted">
                      {user.designation || "-"}
                    </div>
                  </div>
                </div>

                <div style={{ flex: 1 }}>
                  <dl className="row mb-0">
                    <dt className="col-sm-4 form-label-small">Email</dt>
                    <dd className="col-sm-8">
                      {user.email ? (
                        <a
                          href={`mailto:${user.email}`}
                          className="text-decoration-none"
                        >
                          {user.email}
                        </a>
                      ) : (
                        "-"
                      )}
                    </dd>

                    <dt className="col-sm-4 form-label-small">Phone</dt>
                    <dd className="col-sm-8">
                      {user.phone ? (
                        <a href={`tel:${user.phone}`}>{user.phone}</a>
                      ) : (
                        "-"
                      )}
                    </dd>

                    <dt className="col-sm-4 form-label-small">Employee ID</dt>
                    <dd className="col-sm-8">{user.employee_id ?? "-"}</dd>

                    <dt className="col-sm-4 form-label-small">Role</dt>
                    <dd className="col-sm-8">{roleLabel(user.role)}</dd>

                    <dt className="col-sm-4 form-label-small">Status</dt>
                    <dd className="col-sm-8">
                      <StatusBadge status={user.status} />
                    </dd>

                    <dt className="col-sm-4 form-label-small">Wing</dt>
                    <dd className="col-sm-8">{wing ?? "-"}</dd>

                    {!isHod && (
                      <>
                        <dt className="col-sm-4 form-label-small">Subwing</dt>
                        <dd className="col-sm-8">{subwing ?? "-"}</dd>
                      </>
                    )}

                    {isHod && (
                      <>
                        <dt className="col-sm-4 form-label-small">
                          Assignment
                        </dt>
                        <dd className="col-sm-8">
                          Head of {wing ?? "(no wing)"}
                        </dd>
                      </>
                    )}

                    <dt className="col-sm-4 form-label-small">Location</dt>
                    <dd className="col-sm-8">
                      {user.location_name ??
                        (user.location &&
                          (user.location.country || user.location.name)) ??
                        "-"}
                    </dd>

                    <dt className="col-sm-4 form-label-small">Designation</dt>
                    <dd className="col-sm-8">{user.designation ?? "-"}</dd>

                    {user.created_at && (
                      <>
                        <dt className="col-sm-4 form-label-small">Created</dt>
                        <dd className="col-sm-8">
                          {formatDate(user.created_at)}
                        </dd>
                      </>
                    )}

                    {user.updated_at && (
                      <>
                        <dt className="col-sm-4 form-label-small">Updated</dt>
                        <dd className="col-sm-8">
                          {formatDate(user.updated_at)}
                        </dd>
                      </>
                    )}
                  </dl>
                </div>
              </div>
            </div>

            <div className="modal-footer bg-light py-2 px-3">
              <div className="d-flex w-100 justify-content-between">
                <div />
                <div>
                  {typeof onEdit === "function" && (
                    <button
                      className="btn btn-sm btn-outline-primary me-2"
                      onClick={() => onEdit(user)}
                    >
                      Edit
                    </button>
                  )}
                  <button
                    className="btn btn-sm btn-light"
                    onClick={() => onClose?.()}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .form-label-small { font-size:0.78rem; font-weight:600; color:#495057 }
        @media (max-width: 576px) {
          .modal-dialog { max-width: 95%; margin: 0 8px; }
        }
      `}</style>
    </div>
  );
}
