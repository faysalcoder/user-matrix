// src/components/UserFormModal.jsx
import React, { useEffect, useRef, useState } from "react";

/**
 * Modern, minimal UserFormModal component
 *
 * Props:
 *  open, editingUser, onClose, onCreate(form), onSave(form)
 *  wings, subwings, locations, authUser, subwingOptionsForForm
 */

function ModalWrapper({ open, title, onClose, footer, children, size = "lg" }) {
  if (!open) return null;
  return (
    <div
      className="modal-backdrop"
      style={{
        zIndex: 12000,
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.45)",
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "center",
        paddingTop: "3.2rem",
        overflowY: "auto",
      }}
      onClick={onClose}
    >
      <div
        className={`modal d-block`}
        role="dialog"
        tabIndex="-1"
        onClick={(e) => e.stopPropagation()}
        style={{ zIndex: 12001 }}
      >
        <div className={`modal-dialog modal-${size}`} role="document">
          <div className="modal-content shadow-sm rounded-3 overflow-hidden">
            <div className="modal-header border-0 py-3 px-4">
              <h5 className="modal-title mb-0">{title}</h5>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={onClose}
              />
            </div>

            <div className="modal-body p-0">{children}</div>

            {footer && (
              <div className="modal-footer bg-light py-2 px-3">{footer}</div>
            )}
          </div>
        </div>
      </div>

      <style>{`
        .user-avatar-preview { width:112px; height:112px; border-radius:12px; object-fit:cover; border:1px solid #e9ecef }
        .form-label-small { font-size:0.78rem; font-weight:600; color:#495057 }
        .input-compact { padding:.38rem .6rem; height:38px }
        .select-compact { padding:.36rem .6rem; height:38px }
        .modal .card { border:0 }
        @media (max-width: 768px) {
          .modal-dialog { max-width: 95%; }
        }
      `}</style>
    </div>
  );
}

export default function UserFormModal({
  open,
  editingUser,
  onClose,
  onCreate,
  onSave,
  wings = [],
  subwings = [],
  locations = [],
  authUser = null,
  subwingOptionsForForm = [],
}) {
  const defaultForm = {
    id: null,
    name: "",
    email: "",
    employee_id: "",
    phone: "",
    designation: "",
    wing_id: "",
    subw_id: "",
    location_id: "",
    role: 2,
    status: "active",
    password: "",
    profile_img_file: null,
  };

  const [form, setForm] = useState(defaultForm);
  const [previewUrl, setPreviewUrl] = useState("");
  const fileInputRef = useRef(null);

  // helpers to find names by id
  const findWingById = (id) => wings.find((w) => String(w.id) === String(id));
  const findSubwingById = (id) =>
    subwings.find((s) => String(s.id) === String(id));

  // try to locate the Wing entity that represents Top Management.
  // We support either a name that includes "top management" (case-insensitive)
  // or a wing object that has is_top_management === true.
  const findTopManagementWing = () => {
    if (!wings || !wings.length) return null;
    const lowerMatches = wings.filter((w) =>
      String(w?.name ?? "")
        .toLowerCase()
        .includes("top management")
    );
    if (lowerMatches.length) return lowerMatches[0];
    // fallback: wing object may have a boolean flag
    const flagged = wings.find((w) => !!w?.is_top_management);
    if (flagged) return flagged;
    // fallback: exact name match
    const exact = wings.find(
      (w) =>
        String(w?.name ?? "")
          .toLowerCase()
          .trim() === "top management"
    );
    return exact || null;
  };

  useEffect(() => {
    if (editingUser) {
      // populate from editing user
      const initial = {
        id: editingUser.id ?? null,
        name: editingUser.name ?? "",
        email: editingUser.email ?? "",
        employee_id: editingUser.employee_id ?? "",
        phone: editingUser.phone ?? "",
        designation: editingUser.designation ?? "",
        wing_id: editingUser.wing_id ?? "",
        subw_id: editingUser.subw_id ?? "",
        location_id: editingUser.location_id ?? "",
        role: editingUser.role ?? 2,
        status: editingUser.status ?? "active",
        password: "",
        profile_img_file: null,
      };

      // If editing user is Top Management, ensure we have the top-management wing id set (if available)
      if (Number(initial.role) === 4) {
        const topWing = findTopManagementWing();
        if (topWing && !initial.wing_id) {
          initial.wing_id = topWing.id;
        }
        // ensure subw_id is empty for top management (explicit)
        initial.subw_id = "";
      }

      setForm(initial);
      setPreviewUrl(editingUser.profile_img ?? "");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } else {
      // new user
      setForm(defaultForm);
      setPreviewUrl("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
    // cleanup blob URLs when modal unmounts or editing user changes
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(previewUrl);
        } catch (e) {}
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingUser, open, wings]);

  useEffect(() => {
    if (form.profile_img_file) {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(previewUrl);
        } catch (e) {}
      }
      const url = URL.createObjectURL(form.profile_img_file);
      setPreviewUrl(url);
      return () => {
        try {
          URL.revokeObjectURL(url);
        } catch (e) {}
      };
    }
    if (!form.profile_img_file && editingUser?.profile_img) {
      setPreviewUrl(editingUser.profile_img);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.profile_img_file]);

  const normalizeRole = (v) => {
    const n = Number(v);
    if (!Number.isNaN(n)) return n;
    return v;
  };
  const normalizeStatus = (v) => {
    if (v === null || v === undefined) return "deactive";
    const s = String(v).toLowerCase().trim();
    if (["active", "1", "true", "yes"].includes(s)) return "active";
    if (["deactive", "inactive", "0", "false", "no"].includes(s))
      return "deactive";
    if (["block", "blocked", "suspended", "2"].includes(s)) return "suspended";
    return s;
  };

  const subwingOptions =
    subwingOptionsForForm && subwingOptionsForForm.length
      ? subwingOptionsForForm
      : subwings.filter(
          (s) => !form.wing_id || String(s.wing_id) === String(form.wing_id)
        );

  function handleFileChange(e) {
    const file = e.target.files?.[0] || null;
    setForm((s) => ({ ...s, profile_img_file: file }));
  }

  // Build the special "HOD subwing value" described by user:
  // When role === 3 (HOD) we will submit subw_id as:
  // "All - <Wing Name>" (subwing will be "all" for the wing)
  const buildHodSubwingValue = (currentForm) => {
    const wing = findWingById(currentForm.wing_id);
    const wingName = wing ? wing.name : "(no wing)";
    return `All - ${wingName}`;
  };

  function preparePayloadForSubmit(rawForm) {
    // Shallow clone so we can mutate safely
    const payload = { ...rawForm };

    // If HOD, override subw_id to the special combined string before submit
    // and keep wing_id (so backend knows which wing HOD belongs to)
    if (Number(payload.role) === 3) {
      payload.subw_id = buildHodSubwingValue(payload);
      // ensure wing_id stays as the selected wing id (may be empty string if not selected)
      payload.wing_id = payload.wing_id || "";
    }

    // If Top Management, ensure we set wing_id to the actual Top Management wing id (if found),
    // and make subw_id explicit empty string (so backend knows it's global).
    if (Number(payload.role) === 4) {
      const topWing = findTopManagementWing();
      if (topWing) {
        payload.wing_id = topWing.id;
      } else {
        // fallback: keep any wing_id if present, otherwise empty
        payload.wing_id = payload.wing_id || "";
      }
      // top management has no subwing
      payload.subw_id = "";
    }

    // ensure role/status are normalized types
    payload.role = normalizeRole(payload.role);
    payload.status = normalizeStatus(payload.status);

    // Remove client-only file reference before sending if needed (backend may expect file upload separately)
    // Keep profile_img_file if you intend to send formData with the file. Otherwise, backend will ignore it.
    return payload;
  }

  function handleCreate() {
    if (onCreate) {
      const payload = preparePayloadForSubmit(form);
      onCreate(payload);
    }
  }
  function handleSave() {
    if (onSave) {
      const payload = preparePayloadForSubmit(form);
      onSave(payload);
    }
  }

  // Determine role flags
  const isHod = Number(form.role) === 3;
  const isTopManagement = Number(form.role) === 4;

  // When user switches role to Top Management we automatically set the wing_id (if available)
  const handleRoleChange = (value) => {
    const roleNum = normalizeRole(value);
    if (Number(roleNum) === 4) {
      const topWing = findTopManagementWing();
      setForm((s) => ({
        ...s,
        role: roleNum,
        // set wing_id automatically to Top Management wing if found; otherwise leave existing
        wing_id: topWing ? topWing.id : s.wing_id,
        subw_id: "", // explicit
      }));
    } else {
      setForm((s) => ({ ...s, role: roleNum }));
    }
  };

  const footer = (
    <>
      <button type="button" className="btn btn-light btn-sm" onClick={onClose}>
        Cancel
      </button>
      {editingUser ? (
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={handleSave}
        >
          Save
        </button>
      ) : (
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={handleCreate}
        >
          Create
        </button>
      )}
    </>
  );

  // Friendly helper to show read-only subwing text when HOD (subwing = all for the selected wing)
  const renderHodSubwingDisplay = () => {
    const wing = findWingById(form.wing_id);
    const wingName = wing ? wing.name : "(no wing selected)";
    return (
      <div className="form-control input-compact d-flex align-items-center">
        <small className="text-muted">{`HOD applies to: All - ${wingName}`}</small>
      </div>
    );
  };

  // Read-only display for Top Management (for both wing and subwing)
  const renderTopManagementDisplay = () => {
    // show current situation but keep wing_id hidden (we still set it on the form)
    const topWing = findTopManagementWing();
    const wingLabel = topWing ? ` (${topWing.name})` : "";
    return (
      <div className="form-control input-compact d-flex align-items-center">
        <small className="text-muted">
          Top management applies to all wing and subwing{wingLabel}.
        </small>
      </div>
    );
  };

  // Read-only display for Wing when role === HOD if you want to show wing as text (we also allow selection)
  const renderWingDisplayForHod = () => {
    const wing = findWingById(form.wing_id);
    const wingName = wing ? wing.name : "(no wing selected)";
    return (
      <div className="form-control input-compact d-flex align-items-center">
        <small className="text-muted">{`Selected wing: ${wingName}`}</small>
      </div>
    );
  };

  return (
    <ModalWrapper
      open={open}
      title={editingUser ? `Edit user: ${editingUser.name}` : "Add new user"}
      onClose={onClose}
      footer={footer}
      size="lg"
    >
      <div className="card mb-0">
        <div className="card-body p-3">
          <form onSubmit={(e) => e.preventDefault()}>
            <div className="row gx-3">
              {/* Left: profile card (compact) */}
              <div className="col-lg-4 col-md-5 mb-3">
                <div className="d-flex flex-column align-items-center text-center gap-2">
                  <div style={{ width: 112, height: 112 }}>
                    {previewUrl ? (
                      <img
                        src={previewUrl}
                        alt="preview"
                        className="user-avatar-preview"
                      />
                    ) : (
                      <div className="d-flex user-avatar-preview align-items-center justify-content-center bg-light text-muted">
                        No image
                      </div>
                    )}
                  </div>

                  <div className="w-100">
                    <div className="mb-2">
                      <label className="form-label form-label-small">
                        Profile image
                      </label>
                      <input
                        ref={fileInputRef}
                        className="form-control form-control-sm input-compact"
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                      />
                    </div>

                    <div className="small text-muted">
                      JPG/PNG, max 5MB. Preview shown above.
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: compact form fields */}
              <div className="col-lg-8 col-md-7">
                <div className="row gx-2">
                  <div className="col-12 mb-2">
                    <label className="form-label form-label-small">
                      Full name
                    </label>
                    <input
                      className="form-control input-compact"
                      value={form.name}
                      onChange={(e) =>
                        setForm((s) => ({ ...s, name: e.target.value }))
                      }
                      placeholder="Jane Doe"
                    />
                  </div>

                  <div className="col-md-6 mb-2">
                    <label className="form-label form-label-small">Email</label>
                    <input
                      className="form-control input-compact"
                      type="email"
                      value={form.email}
                      onChange={(e) =>
                        setForm((s) => ({ ...s, email: e.target.value }))
                      }
                      placeholder="name@example.com"
                    />
                  </div>

                  <div className="col-md-6 mb-2">
                    <label className="form-label form-label-small">Phone</label>
                    <input
                      className="form-control input-compact"
                      value={form.phone}
                      onChange={(e) =>
                        setForm((s) => ({ ...s, phone: e.target.value }))
                      }
                      placeholder="(+880) 1xx-xxxxxxx"
                    />
                  </div>

                  <div className="col-md-6 mb-2">
                    <label className="form-label form-label-small">
                      Employee ID
                    </label>
                    <input
                      className="form-control input-compact"
                      value={form.employee_id}
                      onChange={(e) =>
                        setForm((s) => ({ ...s, employee_id: e.target.value }))
                      }
                      placeholder="E12345"
                    />
                  </div>

                  <div className="col-md-6 mb-2">
                    <label className="form-label form-label-small">
                      Designation
                    </label>
                    <input
                      className="form-control input-compact"
                      value={form.designation}
                      onChange={(e) =>
                        setForm((s) => ({ ...s, designation: e.target.value }))
                      }
                      placeholder="Product Designer"
                    />
                  </div>

                  <div className="col-md-6 mb-2">
                    <label className="form-label form-label-small">
                      Location
                    </label>
                    <select
                      className="form-select select-compact"
                      value={form.location_id || ""}
                      onChange={(e) =>
                        setForm((s) => ({
                          ...s,
                          location_id: e.target.value || "",
                        }))
                      }
                    >
                      <option value="">Select location</option>
                      {locations.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.country}
                          {l.type ? ` — ${l.type} — ${l.address}` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-md-6 mb-2">
                    <label className="form-label form-label-small">Role</label>
                    <select
                      className="form-select select-compact"
                      value={String(normalizeRole(form.role))}
                      onChange={(e) => handleRoleChange(e.target.value)}
                      disabled={
                        editingUser &&
                        String(editingUser.id) === String(authUser?.id) &&
                        Number(authUser?.role) === 0
                      }
                      title={
                        editingUser &&
                        String(editingUser.id) === String(authUser?.id) &&
                        Number(authUser?.role) === 0
                          ? "Super Admin cannot change their own role here"
                          : ""
                      }
                    >
                      <option value="0">Super Admin</option>
                      <option value="1">Admin</option>
                      <option value="2">User</option>
                      <option value="3">HOD</option>
                      <option value="4">Top Management</option>
                    </select>
                  </div>

                  {/* Wing: for HOD show a selectable wing (HOD must have a wing),
                      for Top Management show the top-management read-only notice,
                      for normal users show normal select */}
                  <div className="col-md-6 mb-2">
                    <label className="form-label form-label-small">Wing</label>
                    {isTopManagement ? (
                      <>
                        {renderTopManagementDisplay()}
                        {/* hidden input to ensure wing_id stays in form state and is submitted */}
                        <input type="hidden" value={form.wing_id || ""} />
                      </>
                    ) : (
                      <select
                        className="form-select select-compact"
                        value={form.wing_id || ""}
                        onChange={(e) =>
                          setForm((s) => ({
                            ...s,
                            wing_id: e.target.value || "",
                          }))
                        }
                      >
                        <option value="">Select wing</option>
                        {wings.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {/* Subwing: for HOD show 'All - <Wing Name>' read-only,
                      for Top Management show top message,
                      otherwise normal select */}
                  <div className="col-md-6 mb-2">
                    <label className="form-label form-label-small">
                      Subwing
                    </label>
                    {isTopManagement ? (
                      renderTopManagementDisplay()
                    ) : isHod ? (
                      renderHodSubwingDisplay()
                    ) : (
                      <select
                        className="form-select select-compact"
                        value={form.subw_id || ""}
                        onChange={(e) =>
                          setForm((s) => ({
                            ...s,
                            subw_id: e.target.value || "",
                          }))
                        }
                      >
                        <option value="">Select subwing</option>
                        {subwingOptions.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="col-md-6 mb-2">
                    <label className="form-label form-label-small">
                      Status
                    </label>
                    <select
                      className="form-select select-compact"
                      value={normalizeStatus(form.status)}
                      onChange={(e) =>
                        setForm((s) => ({
                          ...s,
                          status: normalizeStatus(e.target.value),
                        }))
                      }
                    >
                      <option value="active">Active</option>
                      <option value="deactive">Deactive</option>
                      <option value="suspended">Suspended</option>
                    </select>
                  </div>

                  <div className="col-12 mb-0 mt-2">
                    <label className="form-label form-label-small">
                      Password{" "}
                      {editingUser ? (
                        <span className="text-muted small">
                          (leave blank to keep)
                        </span>
                      ) : null}
                    </label>
                    <input
                      className="form-control input-compact"
                      type="password"
                      value={form.password}
                      onChange={(e) =>
                        setForm((s) => ({ ...s, password: e.target.value }))
                      }
                      placeholder={
                        editingUser
                          ? "•••••••• (leave blank to keep)"
                          : "Create a password"
                      }
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* small spacer so footer and content don't touch */}
            <div style={{ height: 6 }} />
          </form>
        </div>
      </div>
    </ModalWrapper>
  );
}
