// src/pages/Account.jsx
import React, { useEffect, useState, useCallback, useRef } from "react";
import useUser from "../hooks/useUser";

/**
 * Account page
 * - fetchMe() to load current user (GET /api/v1/auth/me)
 * - updateUser(id, data) uses PUT /api/v1/users/{id} with JSON payload
 *   For image uploads we encode the file as base64 and include:
 *     profile_img_base64: "<data:mime;base64,...>"
 *     profile_img_name: "originalname.jpg"
 *   This matches your PHP controller's base64 handling.
 */

function LoadingOverlay({ open, label = "Please wait…" }) {
  if (!open) return null;
  return (
    <div
      aria-hidden={!open}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.35)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
      }}
    >
      <div
        role="status"
        style={{
          background: "#fff",
          padding: 18,
          borderRadius: 12,
          display: "flex",
          gap: 12,
          alignItems: "center",
          boxShadow: "0 6px 30px rgba(2,6,23,0.12)",
        }}
      >
        <svg
          width="36"
          height="36"
          viewBox="0 0 38 38"
          xmlns="http://www.w3.org/2000/svg"
        >
          <g
            transform="translate(1 1)"
            strokeWidth="2"
            fill="none"
            fillRule="evenodd"
          >
            <circle
              strokeOpacity="0.25"
              stroke="#0d6efd"
              cx="18"
              cy="18"
              r="18"
            />
            <path d="M36 18c0-9.94-8.06-18-18-18" stroke="#0d6efd">
              <animateTransform
                attributeName="transform"
                type="rotate"
                from="0 18 18"
                to="360 18 18"
                dur="1s"
                repeatCount="indefinite"
              />
            </path>
          </g>
        </svg>
        <div style={{ fontWeight: 600 }}>{label}</div>
      </div>
    </div>
  );
}

function Toasts({ items, onClose }) {
  return (
    <div style={{ position: "fixed", top: 16, right: 16, zIndex: 11000 }}>
      {items.map((t) => (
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
              onClick={() => onClose(t.id)}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Helper: read File as data URL (returns Promise<string>)
 */
function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => {
      reader.abort();
      reject(new Error("Failed to read file"));
    };
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

export default function Account() {
  const {
    fetchMe,
    updateUser,
    changePassword,
    loading: hookLoading,
    updating: hookUpdating,
    uploadProgress: hookUploadProgress,
    changingPassword: hookChangingPassword,
    error: hookError,
    success: hookSuccess,
    clearStatus,
    user: hookUser,
  } = useUser() || {};

  // form state
  const [form, setForm] = useState({
    name: "",
    employee_id: "",
    email: "",
    phone: "",
    designation: "",
    profile_img: "",
  });

  const [previewSrc, setPreviewSrc] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const fileInputRef = useRef(null);

  // password form
  const [pwd, setPwd] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });

  // local UI states
  const [activeTab, setActiveTab] = useState("profile");
  const [localLoading, setLocalLoading] = useState(false);
  const [localUpdating, setLocalUpdating] = useState(false);
  const [localUploadProgress, setLocalUploadProgress] = useState(0);
  const [localChangingPassword, setLocalChangingPassword] = useState(false);

  // toasts
  const [toasts, setToasts] = useState([]);

  // current user's id (populated after fetchMe)
  const [currentUserId, setCurrentUserId] = useState(null);

  // derived states (prefer hook values when available)
  const isLoading = !!hookLoading || localLoading;
  const isUpdating = !!hookUpdating || localUpdating;
  const uploadProgress = hookUploadProgress ?? localUploadProgress;
  const isChangingPassword = !!hookChangingPassword || localChangingPassword;

  // toast helpers
  const pushToast = useCallback((t) => {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const msg = {
      id,
      title: t.title || "",
      message: t.message || "",
      type: t.type || "info",
    };
    setToasts((s) => [msg, ...s]);
    setTimeout(() => setToasts((s) => s.filter((x) => x.id !== id)), 6000);
    return id;
  }, []);

  const removeToast = useCallback(
    (id) => setToasts((s) => s.filter((x) => x.id !== id)),
    []
  );

  // load current user on mount
  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        setLocalLoading(true);
        const res = await fetchMe();
        const payload = res?.data ?? res;

        // normalize user object from possible shapes
        const resolved =
          (payload && payload.data && payload.data.id && payload.data) ||
          (payload && payload.user && payload.user.id && payload.user) ||
          (payload && payload.id && payload) ||
          null;

        if (!mounted) return;

        const srcUser = resolved || hookUser || {};

        setCurrentUserId(srcUser?.id ?? null);

        setForm({
          name: srcUser?.name ?? "",
          employee_id: srcUser?.employee_id ?? "",
          email: srcUser?.email ?? "",
          phone: srcUser?.phone ?? "",
          designation: srcUser?.designation ?? "",
          profile_img: srcUser?.profile_img ?? "",
        });

        setPreviewSrc(srcUser?.profile_img ?? "");
      } catch (err) {
        const msg =
          err?.response?.data?.message || err?.message || "Failed to load user";
        pushToast({
          title: "Load failed",
          message: String(msg),
          type: "error",
        });
      } finally {
        if (mounted) setLocalLoading(false);
      }
    }
    load();
    return () => (mounted = false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // reflect hook-level success/error as toasts and clear status
  useEffect(() => {
    if (hookSuccess) {
      pushToast({
        title: "Success",
        message: String(hookSuccess),
        type: "success",
      });
      clearStatus && clearStatus();
    }
    if (hookError) {
      pushToast({ title: "Error", message: String(hookError), type: "error" });
      clearStatus && clearStatus();
    }
  }, [hookSuccess, hookError, pushToast, clearStatus]);

  // input handlers
  function onChange(e) {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
  }

  function onFileChange(e) {
    const f = e.target.files && e.target.files[0];
    if (!f) {
      // cleared selection
      setSelectedFile(null);
      setPreviewSrc(form.profile_img || "");
      return;
    }

    // size/type validation
    const maxBytes = 2 * 1024 * 1024;
    if (f.size > maxBytes) {
      pushToast({
        title: "Invalid file",
        message: "Image too large (max 2MB).",
        type: "error",
      });
      if (fileInputRef.current) fileInputRef.current.value = "";
      setSelectedFile(null);
      setPreviewSrc(form.profile_img || "");
      return;
    }

    const mimeOK =
      f.type === "image/jpeg" ||
      f.type === "image/png" ||
      f.type === "image/webp";
    const nameExt = (f.name || "").split(".").pop()?.toLowerCase() || "";
    const extOK = ["jpg", "jpeg", "png", "webp"].includes(nameExt);

    if (!mimeOK && !extOK) {
      pushToast({
        title: "Invalid file",
        message: "Unsupported image type. Use JPG, PNG or WEBP.",
        type: "error",
      });
      if (fileInputRef.current) fileInputRef.current.value = "";
      setSelectedFile(null);
      setPreviewSrc(form.profile_img || "");
      return;
    }

    setSelectedFile(f);
    const reader = new FileReader();
    reader.onload = (ev) => setPreviewSrc(ev.target.result);
    reader.readAsDataURL(f);
  }

  // handle profile save using updateUser(id, data)
  // If an image file is selected we encode it as base64 and include in JSON (profile_img_base64 + profile_img_name).
  async function handleProfileSave(e) {
    e.preventDefault();
    clearStatus && clearStatus();

    if (!currentUserId) {
      pushToast({
        title: "Missing user",
        message: "Could not determine current user id.",
        type: "error",
      });
      return;
    }

    const payload = {
      name: form.name,
      email: form.email || undefined,
      phone: form.phone,
      designation: form.designation,
      // do not include employee_id (immutable)
    };

    try {
      setLocalUpdating(true);
      setLocalUploadProgress(0);

      // If user selected a file -> encode as base64 Data URL and include in payload
      if (selectedFile) {
        // Read file as Data URL (e.g. "data:image/png;base64,....")
        let dataUrl;
        try {
          dataUrl = await readFileAsDataURL(selectedFile);
        } catch (err) {
          pushToast({
            title: "File error",
            message: "Failed to read selected file.",
            type: "error",
          });
          return;
        }

        // Add fields the PHP controller expects
        payload.profile_img_base64 = dataUrl; // full data URL including mime prefix
        payload.profile_img_name = selectedFile.name;
      }

      // Send PUT with JSON body. The useUser.updateUser(...) uses PUT for JSON paths.
      // We do not pass the `file` param here (we already converted to base64).
      await updateUser(currentUserId, payload);

      // refresh current user after update
      try {
        const updated = await fetchMe();
        const p = updated?.data ?? updated;
        const resolved =
          (p && p.data && p.data.id && p.data) ||
          (p && p.user && p.user.id && p.user) ||
          (p && p.id && p) ||
          null;
        const src = resolved || p || {};
        setForm((s) => ({
          ...s,
          profile_img: src.profile_img ?? s.profile_img,
        }));
        setPreviewSrc(src.profile_img ?? previewSrc);
        setCurrentUserId(src.id ?? currentUserId);
      } catch (err) {
        // ignore refresh errors (hook surfaces them)
      }

      // reset file selection
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      // updateUser / hook will set error; effect will show toast
      // optionally show a user-facing message here too:
      const msg =
        err?.response?.data?.message || err?.message || "Update failed";
      pushToast({
        title: "Update failed",
        message: String(msg),
        type: "error",
      });
    } finally {
      setLocalUpdating(false);
      setLocalUploadProgress(0);
    }
  }

  // password update
  async function handleChangePassword(e) {
    e.preventDefault();
    clearStatus && clearStatus();

    if (!pwd.current_password || !pwd.new_password) {
      pushToast({
        title: "Validation",
        message: "Both current and new password are required.",
        type: "error",
      });
      return;
    }
    if (pwd.new_password !== pwd.confirm_password) {
      pushToast({
        title: "Validation",
        message: "New password and confirmation do not match.",
        type: "error",
      });
      return;
    }

    try {
      setLocalChangingPassword(true);
      await changePassword({
        current_password: pwd.current_password,
        new_password: pwd.new_password,
      });
      pushToast({
        title: "Password changed",
        message: "Password updated successfully.",
        type: "success",
      });
      setPwd({ current_password: "", new_password: "", confirm_password: "" });
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Password change failed";
      pushToast({
        title: "Change failed",
        message: String(msg),
        type: "error",
      });
    } finally {
      setLocalChangingPassword(false);
    }
  }

  return (
    <div className="container-xl px-4 mt-4">
      <LoadingOverlay open={isLoading} />

      <Toasts items={toasts} onClose={removeToast} />

      <header className="page-header page-header-compact page-header-light border-bottom bg-white mb-4">
        <div className="container-xl px-4">
          <div className="page-header-content">
            <div className="row align-items-center justify-content-between pt-3">
              <div className="col-auto mb-3">
                <h1 className="page-header-title">
                  <div className="page-header-icon">
                    <i data-feather="user" />
                  </div>
                  Account Settings
                </h1>
              </div>
            </div>
          </div>
        </div>
      </header>

      <nav className="nav nav-borders mb-3">
        <button
          className={`nav-link btn btn-link ${activeTab === "profile" ? "active ms-0" : ""}`}
          onClick={() => setActiveTab("profile")}
        >
          Profile
        </button>
        <button
          className={`nav-link btn btn-link ${activeTab === "password" ? "active" : ""}`}
          onClick={() => setActiveTab("password")}
        >
          Change Password
        </button>
      </nav>

      <hr className="mt-0 mb-4" />

      {activeTab === "profile" && (
        <form onSubmit={handleProfileSave} encType="multipart/form-data">
          <div className="row">
            <div className="col-xl-4">
              <div className="card mb-4 mb-xl-0">
                <div className="card-header">Profile Picture</div>
                <div className="card-body text-center">
                  <img
                    id="previewImg"
                    className="img-account-profile rounded-circle mb-2"
                    src={
                      previewSrc ||
                      form.profile_img ||
                      "/assets/img/illustrations/profiles/profile-1.png"
                    }
                    alt="profile preview"
                    style={{ width: 140, height: 140, objectFit: "cover" }}
                  />
                  <div className="small font-italic text-muted mb-2">
                    JPG, PNG or WEBP — max 2MB
                  </div>

                  <div className="mb-2">
                    <label
                      className="btn btn-primary me-2"
                      style={{ cursor: "pointer" }}
                    >
                      Choose File
                      <input
                        id="profileFile"
                        name="profile_img"
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        style={{ display: "none" }}
                        onChange={onFileChange}
                      />
                    </label>
                    {selectedFile && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => {
                          setSelectedFile(null);
                          setPreviewSrc(form.profile_img || "");
                          if (fileInputRef.current)
                            fileInputRef.current.value = "";
                        }}
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  {(isUpdating || localUpdating) && uploadProgress > 0 && (
                    <div className="mt-3" style={{ width: "100%" }}>
                      <div className="progress" style={{ height: 8 }}>
                        <div
                          className="progress-bar"
                          role="progressbar"
                          style={{ width: `${uploadProgress}%` }}
                          aria-valuenow={uploadProgress}
                          aria-valuemin="0"
                          aria-valuemax="100"
                        >
                          {uploadProgress}%
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="col-xl-8">
              <div className="card mb-4">
                <div className="card-header">Account Details</div>
                <div className="card-body">
                  <div className="row gx-3">
                    <div className="col-md-6 mb-3">
                      <label className="small mb-1" htmlFor="inputFullName">
                        Full Name
                      </label>
                      <input
                        className="form-control"
                        id="inputFullName"
                        name="name"
                        type="text"
                        placeholder="Enter your name"
                        value={form.name}
                        onChange={onChange}
                        required
                      />
                    </div>
                    <div className="col-md-6 mb-3">
                      <label className="small mb-1" htmlFor="inputEmployeeID">
                        Employee ID
                      </label>
                      <input
                        className="form-control"
                        id="inputEmployeeID"
                        name="employee_id"
                        type="text"
                        value={form.employee_id}
                        readOnly
                        disabled
                      />
                      <div className="small text-muted">
                        Employee ID cannot be changed.
                      </div>
                    </div>
                  </div>

                  <div className="row gx-3">
                    <div className="col-md-6 mb-3">
                      <label className="small mb-1" htmlFor="inputEmail">
                        Email Address
                      </label>
                      <input
                        className="form-control"
                        id="inputEmail"
                        name="email"
                        type="email"
                        value={form.email}
                        onChange={onChange}
                        required={!form.email}
                        disabled={!!form.email}
                      />
                      {form.email && (
                        <div className="small text-muted">
                          Email is set and cannot be changed here.
                        </div>
                      )}
                    </div>

                    <div className="col-md-6 mb-3">
                      <label className="small mb-1" htmlFor="inputPhone">
                        Phone Number
                      </label>
                      <input
                        className="form-control"
                        id="inputPhone"
                        name="phone"
                        type="text"
                        value={form.phone}
                        onChange={onChange}
                      />
                    </div>
                  </div>

                  <div className="row gx-3">
                    <div className="col-md-6 mb-3">
                      <label className="small mb-1" htmlFor="inputDesignation">
                        Designation
                      </label>
                      <input
                        className="form-control"
                        id="inputDesignation"
                        name="designation"
                        type="text"
                        value={form.designation}
                        onChange={onChange}
                      />
                    </div>
                  </div>

                  <div className="mt-3">
                    <button
                      className="btn btn-primary"
                      type="submit"
                      disabled={isUpdating || localUpdating}
                    >
                      {isUpdating || localUpdating
                        ? "Saving..."
                        : "Save changes"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
      )}

      {activeTab === "password" && (
        <div className="row">
          <div className="col-lg-8">
            <form onSubmit={handleChangePassword}>
              <div className="card mb-4">
                <div className="card-header">Change Password</div>
                <div className="card-body">
                  <div className="mb-3">
                    <label className="small mb-1" htmlFor="currentPassword">
                      Current Password
                    </label>
                    <input
                      className="form-control"
                      id="currentPassword"
                      type="password"
                      value={pwd.current_password}
                      onChange={(e) =>
                        setPwd((p) => ({
                          ...p,
                          current_password: e.target.value,
                        }))
                      }
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label className="small mb-1" htmlFor="newPassword">
                      New Password
                    </label>
                    <input
                      className="form-control"
                      id="newPassword"
                      type="password"
                      value={pwd.new_password}
                      onChange={(e) =>
                        setPwd((p) => ({ ...p, new_password: e.target.value }))
                      }
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label className="small mb-1" htmlFor="confirmPassword">
                      Confirm Password
                    </label>
                    <input
                      className="form-control"
                      id="confirmPassword"
                      type="password"
                      value={pwd.confirm_password}
                      onChange={(e) =>
                        setPwd((p) => ({
                          ...p,
                          confirm_password: e.target.value,
                        }))
                      }
                      required
                    />
                  </div>

                  <div className="mt-3">
                    <button
                      className="btn btn-primary"
                      type="submit"
                      disabled={isChangingPassword || localChangingPassword}
                    >
                      {isChangingPassword || localChangingPassword
                        ? "Updating..."
                        : "Update Password"}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
