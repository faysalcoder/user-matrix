// src/pages/WingsSubwings.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import feather from "feather-icons";
import useWing from "../hooks/useWing";
import useSubwing from "../hooks/useSubwing";
import API from "../api/axios";

/* Spinner and Modal components (kept mostly unchanged) */
function Spinner({ size = 28 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 38 38"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g
        transform="translate(1 1)"
        strokeWidth="2"
        fill="none"
        fillRule="evenodd"
      >
        <circle strokeOpacity="0.25" stroke="#0d6efd" cx="18" cy="18" r="18" />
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
  );
}

function Modal({ open, title, onClose, footer, children, size = "md" }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" style={{ zIndex: 1400 }}>
      <div
        className="modal d-block"
        role="dialog"
        onClick={onClose}
        style={{ zIndex: 1401 }}
      >
        <div
          className={`modal-dialog modal-${size}`}
          role="document"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">{title}</h5>
              <button type="button" className="btn-close" onClick={onClose} />
            </div>
            <div className="modal-body">{children}</div>
            {footer && <div className="modal-footer">{footer}</div>}
          </div>
        </div>
      </div>
      <style>{`.modal-backdrop{position:fixed;inset:0;background:rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center}`}</style>
    </div>
  );
}

export default function WingsSubwings() {
  const {
    wings: hookWings,
    listWings,
    createWing,
    updateWing,
    deleteWing,
  } = useWing();

  const {
    fetchSubwings,
    listByWing,
    createSubwing,
    updateSubwing,
    deleteSubwing,
  } = useSubwing();

  const wings = Array.isArray(hookWings) ? hookWings : [];

  const [subwings, setSubwings] = useState([]);
  const [selectedWingId, setSelectedWingId] = useState(null);
  const [searchWing, setSearchWing] = useState("");
  const [searchSubwing, setSearchSubwing] = useState("");
  const [loading, setLoading] = useState(false);

  const [toasts, setToasts] = useState([]);
  const [selectedSubwings, setSelectedSubwings] = useState(new Set());

  // Wing modal
  const [wingModalOpen, setWingModalOpen] = useState(false);
  const [editingWing, setEditingWing] = useState(null);
  const [wingForm, setWingForm] = useState({
    name: "",
    iconFile: null,
    preview: "",
    existingIcon: "", // NEW: track existing icon URL
  });
  const [removeIcon, setRemoveIcon] = useState(false);
  const wingFileRef = useRef(null);
  const currentObjectUrlRef = useRef(null);

  // upload progress (0 - 100, null when not uploading)
  const [uploadProgress, setUploadProgress] = useState(null);

  // Subwing modal
  const [subwModalOpen, setSubwModalOpen] = useState(false);
  const [editingSubw, setEditingSubw] = useState(null);
  const [subwForm, setSubwForm] = useState({ wing_id: "", name: "" });
  const wingSelectRef = useRef(null);

  const pushToast = (t) => {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    setToasts((s) => [{ id, ...t }, ...s]);
    setTimeout(() => setToasts((s) => s.filter((x) => x.id !== id)), 6000);
    return id;
  };

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        await listWings();
        await loadSubwings();
      } catch (e) {
        pushToast({
          title: "Error",
          message: "Failed to load initial data",
          type: "error",
        });
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (feather && typeof feather.replace === "function") feather.replace();
  }, [wings, subwings, toasts]);

  useEffect(() => {
    return () => {
      if (currentObjectUrlRef.current) {
        try {
          URL.revokeObjectURL(currentObjectUrlRef.current);
        } catch {}
        currentObjectUrlRef.current = null;
      }
    };
  }, []);

  const wingMap = useMemo(() => {
    const m = {};
    for (const w of wings || []) m[w.id] = w;
    return m;
  }, [wings]);

  function sanitizeSrc(raw) {
    if (!raw) return null;
    let s = String(raw).trim();
    s = s
      .replace(/\s+1x$/, "")
      .replace(/:1$/, "")
      .trim();
    return s;
  }

  function safePreviewSrc(icon) {
    if (!icon) return null;
    const s = sanitizeSrc(icon);
    if (!s) return null;
    if (
      s.startsWith("http") ||
      s.startsWith("/") ||
      s.startsWith("blob:") ||
      s.startsWith("data:")
    )
      return s;
    try {
      const base = API?.defaults?.baseURL || "";
      if (base && !/^\w+:\/\//.test(s))
        return `${base.replace(/\/$/, "")}/${s.replace(/^\//, "")}`;
    } catch (e) {}
    return s;
  }

  async function loadSubwings(wingId = null) {
    setLoading(true);
    try {
      let rows = [];
      if (wingId) rows = await listByWing(wingId);
      else rows = await fetchSubwings({ limit: 1000 });

      if (!Array.isArray(rows)) rows = (rows && rows.data) || rows || [];

      if (searchSubwing) {
        rows = rows.filter((r) =>
          (r.name || "").toLowerCase().includes(searchSubwing.toLowerCase())
        );
      }

      rows = rows.map((r) => ({
        ...r,
        wing_name: r.wing_name ?? wingMap[r.wing_id]?.name ?? null,
      }));
      setSubwings(rows);
    } catch (err) {
      pushToast({
        title: "Error",
        message: "Failed to load subwings",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  const handleWingClick = (id) => {
    const newId = id === selectedWingId ? null : id;
    setSelectedWingId(newId);
    loadSubwings(newId);
  };

  useEffect(() => {
    if (selectedWingId !== null) loadSubwings(selectedWingId);
    else loadSubwings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedWingId]);

  // WING CRUD
  const openCreateWing = () => {
    setEditingWing(null);
    setWingForm({
      name: "",
      iconFile: null,
      preview: "",
      existingIcon: "",
    });
    setRemoveIcon(false);
    if (currentObjectUrlRef.current) {
      try {
        URL.revokeObjectURL(currentObjectUrlRef.current);
      } catch {}
      currentObjectUrlRef.current = null;
    }
    setWingModalOpen(true);
    setTimeout(() => {
      if (wingFileRef.current) wingFileRef.current.value = "";
    }, 30);
  };

  const openEditWing = (w) => {
    setEditingWing(w);
    const existingIconSrc = safePreviewSrc(w.icon) || "";
    setWingForm({
      name: w.name || "",
      iconFile: null,
      preview: existingIconSrc,
      existingIcon: existingIconSrc, // Store the existing icon URL
    });
    setRemoveIcon(false);
    if (currentObjectUrlRef.current) {
      try {
        URL.revokeObjectURL(currentObjectUrlRef.current);
      } catch {}
      currentObjectUrlRef.current = null;
    }
    setWingModalOpen(true);
    setTimeout(() => {
      if (wingFileRef.current) wingFileRef.current.value = "";
    }, 30);
  };

  function handleWingFileChange(e) {
    const f = e.target.files && e.target.files[0];
    if (currentObjectUrlRef.current) {
      try {
        URL.revokeObjectURL(currentObjectUrlRef.current);
      } catch {}
      currentObjectUrlRef.current = null;
    }
    if (!f) {
      setWingForm((s) => ({
        ...s,
        iconFile: null,
        preview: s.existingIcon, // Restore existing icon when file is cleared
      }));
      return;
    }
    const isFile =
      f instanceof File || (typeof Blob !== "undefined" && f instanceof Blob);
    if (!isFile) {
      pushToast({
        title: "Invalid file",
        message: "Selected icon is not a valid file.",
        type: "error",
      });
      return;
    }
    const objUrl = URL.createObjectURL(f);
    currentObjectUrlRef.current = objUrl;
    setWingForm((s) => ({ ...s, iconFile: f, preview: objUrl }));
    setRemoveIcon(false);
  }

  const saveWing = async () => {
    if (!wingForm.name || wingForm.name.trim() === "") {
      pushToast({
        title: "Validation",
        message: "Wing name required",
        type: "error",
      });
      return;
    }

    try {
      setLoading(true);
      setUploadProgress(null);

      // build onUploadProgress handler
      const onUploadProgress = (progressEvent) => {
        if (!progressEvent) return;
        try {
          const total = progressEvent.total || progressEvent.totalSize || 0;
          if (total > 0) {
            const percent = Math.round((progressEvent.loaded / total) * 100);
            setUploadProgress(percent);
          } else {
            // some browsers don't supply total; show indeterminate by setting 1
            setUploadProgress(1);
          }
        } catch {}
      };

      if (editingWing) {
        // update
        const payload = { name: wingForm.name.trim() };

        // Determine what to do with the icon
        let iconArg;

        if (removeIcon) {
          // User wants to remove the existing icon
          payload.icon = null; // Set icon to null in payload
          iconArg = null; // Pass null to indicate removal
        } else if (wingForm.iconFile !== null) {
          // User selected a new file
          iconArg = wingForm.iconFile;
          // Don't set payload.icon when uploading new file
        } else {
          // No change to icon - keep existing
          // Don't set anything, icon will remain unchanged
          iconArg = undefined;
        }

        await updateWing(editingWing.id, payload, iconArg, {
          onUploadProgress,
        });
        pushToast({ title: "Saved", message: "Wing updated", type: "success" });
      } else {
        // create (pass null when there's no icon file)
        const iconFileArg =
          wingForm.iconFile !== null ? wingForm.iconFile : null;
        await createWing({ name: wingForm.name.trim() }, iconFileArg, {
          onUploadProgress,
        });
        pushToast({
          title: "Created",
          message: "Wing created",
          type: "success",
        });
      }

      setWingModalOpen(false);
      if (wingFileRef.current) wingFileRef.current.value = "";
      if (currentObjectUrlRef.current) {
        try {
          URL.revokeObjectURL(currentObjectUrlRef.current);
        } catch {}
        currentObjectUrlRef.current = null;
      }
      setUploadProgress(null);

      // reload lists
      await listWings();
      await loadSubwings(selectedWingId);
    } catch (err) {
      setUploadProgress(null);
      pushToast({
        title: "Error",
        message: String(
          err?.response?.data?.message || err?.message || "Save failed"
        ),
        type: "error",
      });
    } finally {
      setLoading(false);
      setUploadProgress(null);
    }
  };

  const removeWing = async (id) => {
    if (!window.confirm("Delete wing? This may fail if related records exist."))
      return;
    try {
      await deleteWing(id);
      pushToast({ title: "Deleted", message: "Wing removed", type: "success" });
      if (selectedWingId === id) setSelectedWingId(null);
      await listWings();
      await loadSubwings(selectedWingId);
    } catch (err) {
      pushToast({
        title: "Delete failed",
        message: String(
          err?.response?.data?.message || err?.message || "Delete failed"
        ),
        type: "error",
      });
    }
  };

  // SUBWING CRUD
  const openCreateSubw = () => {
    setEditingSubw(null);
    setSubwForm({ wing_id: selectedWingId || (wings[0]?.id ?? ""), name: "" });
    setSubwModalOpen(true);
    setTimeout(
      () => wingSelectRef.current && wingSelectRef.current.focus(),
      40
    );
  };

  const openEditSubw = (s) => {
    setEditingSubw(s);
    setSubwForm({ wing_id: s.wing_id ?? "", name: s.name ?? "" });
    setSubwModalOpen(true);
  };

  const saveSubw = async () => {
    if (!subwForm.name || !subwForm.wing_id) {
      pushToast({
        title: "Validation",
        message: "Subwing name and wing required",
        type: "error",
      });
      return;
    }
    try {
      if (editingSubw) {
        await updateSubwing(editingSubw.id, {
          name: subwForm.name.trim(),
          wing_id: subwForm.wing_id,
        });
        pushToast({
          title: "Saved",
          message: "Subwing updated",
          type: "success",
        });
      } else {
        await createSubwing({
          name: subwForm.name.trim(),
          wing_id: subwForm.wing_id,
        });
        pushToast({
          title: "Created",
          message: "Subwing created",
          type: "success",
        });
      }
      setSubwModalOpen(false);
      await loadSubwings(selectedWingId);
      await listWings();
    } catch (err) {
      pushToast({
        title: "Error",
        message: String(
          err?.response?.data?.message || err?.message || "Subwing save failed"
        ),
        type: "error",
      });
    }
  };

  const removeSubw = async (id) => {
    if (!window.confirm("Delete subwing?")) return;
    try {
      await deleteSubwing(id);
      pushToast({
        title: "Deleted",
        message: "Subwing removed",
        type: "success",
      });
      setSelectedSubwings((s) => {
        const n = new Set(s);
        n.delete(id);
        return n;
      });
      await loadSubwings(selectedWingId);
    } catch (err) {
      pushToast({
        title: "Delete failed",
        message: String(
          err?.response?.data?.message || err?.message || "Delete failed"
        ),
        type: "error",
      });
    }
  };

  const toggleSelectSubwing = (id) => {
    setSelectedSubwings((prev) => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return s;
    });
  };

  const bulkDeleteSubw = async () => {
    if (selectedSubwings.size === 0) {
      pushToast({
        title: "No selection",
        message: "Select subwings to remove",
        type: "error",
      });
      return;
    }
    if (!window.confirm(`Delete ${selectedSubwings.size} selected subwings?`))
      return;
    try {
      const ids = Array.from(selectedSubwings);
      await Promise.all(ids.map((id) => deleteSubwing(id)));
      pushToast({
        title: "Deleted",
        message: `${ids.length} subwings removed`,
        type: "success",
      });
      setSelectedSubwings(new Set());
      await loadSubwings(selectedWingId);
    } catch (err) {
      pushToast({
        title: "Bulk delete failed",
        message: String(
          err?.response?.data?.message || err?.message || "Bulk delete error"
        ),
        type: "error",
      });
    }
  };

  function renderIconPreview(icon) {
    const src = safePreviewSrc(icon);
    if (!src)
      return (
        <div
          style={{
            width: 48,
            height: 48,
            background: "#f1f5f9",
            borderRadius: 8,
            display: "grid",
            placeItems: "center",
          }}
        >
          <i data-feather="package" />
        </div>
      );
    return (
      <img
        src={src}
        alt="icon"
        style={{ width: 48, height: 48, objectFit: "cover", borderRadius: 8 }}
        onError={(e) => {
          e.target.onerror = null;
          e.target.src = "/placeholder.png";
        }}
      />
    );
  }

  return (
    <main>
      <header className="page-header page-header-compact page-header-light border-bottom bg-white mb-4">
        <div className="container-fluid px-4">
          <div className="page-header-content">
            <div className="row align-items-center justify-content-between pt-3">
              <div className="col-auto mb-3">
                <h1 className="page-header-title">
                  <div className="page-header-icon">
                    <i data-feather="layers" />
                  </div>
                  Wing & Subwing Management
                </h1>
                <div className="small text-muted">
                  Click a wing to view only its subwings. Click again to show
                  all.
                </div>
              </div>
              <div className="col-auto mb-3">
                <button
                  className="btn btn-sm btn-light text-primary me-2"
                  onClick={openCreateWing}
                >
                  <i className="me-1" data-feather="plus" /> New Wing
                </button>
                <button
                  className="btn btn-sm btn-light text-primary"
                  onClick={openCreateSubw}
                >
                  <i className="me-1" data-feather="plus-circle" /> New Subwing
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="container-fluid px-4">
        <div className="row">
          {/* Wings */}
          <div className="col-lg-5 mb-4">
            <div className="card h-100">
              <div className="card-header d-flex justify-content-between align-items-center">
                <strong>Wings</strong>
                <div className="small text-muted">{wings.length} items</div>
              </div>
              <div className="card-body">
                <div className="mb-3">
                  <input
                    className="form-control"
                    placeholder="Search wings..."
                    value={searchWing}
                    onChange={(e) => setSearchWing(e.target.value)}
                  />
                </div>

                <div style={{ maxHeight: 520, overflowY: "auto" }}>
                  {loading && wings.length === 0 ? (
                    <div className="text-center py-4">
                      <Spinner /> Loading...
                    </div>
                  ) : (wings || []).filter((w) =>
                      (w.name || "")
                        .toLowerCase()
                        .includes(searchWing.toLowerCase())
                    ).length === 0 ? (
                    <div className="text-center text-muted py-4">
                      No wings found
                    </div>
                  ) : (
                    <ul className="list-group">
                      {(wings || [])
                        .filter((w) =>
                          (w.name || "")
                            .toLowerCase()
                            .includes(searchWing.toLowerCase())
                        )
                        .map((w) => (
                          <li
                            key={w.id}
                            className={`list-group-item d-flex justify-content-between align-items-center ${selectedWingId === w.id ? "active" : ""}`}
                            style={{ cursor: "pointer" }}
                          >
                            <div
                              onClick={() => handleWingClick(w.id)}
                              style={{
                                display: "flex",
                                gap: 12,
                                alignItems: "center",
                              }}
                            >
                              {renderIconPreview(w.icon)}
                              <div>
                                <div style={{ fontWeight: 600 }}>{w.name}</div>
                                <div className="small text-muted">
                                  ID: {w.id}
                                </div>
                              </div>
                            </div>
                            <div className="btn-group">
                              <button
                                className="btn btn-sm btn-light"
                                title="Edit"
                                onClick={() => openEditWing(w)}
                              >
                                <i data-feather="edit" />
                              </button>
                              <button
                                className="btn btn-sm btn-light text-danger"
                                title="Delete"
                                onClick={() => removeWing(w.id)}
                              >
                                <i data-feather="trash-2" />
                              </button>
                            </div>
                          </li>
                        ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Subwings */}
          <div className="col-lg-7 mb-4">
            <div className="card h-100">
              <div className="card-header d-flex align-items-center justify-content-between">
                <strong>Subwings</strong>
                <div className="d-flex gap-2 align-items-center">
                  <div className="input-group input-group-sm">
                    <select
                      className="form-select"
                      value={selectedWingId ?? ""}
                      onChange={(e) =>
                        handleWingClick(
                          e.target.value ? Number(e.target.value) : null
                        )
                      }
                    >
                      <option value="">All wings</option>
                      {(wings || []).map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                    <input
                      className="form-control"
                      placeholder="Filter subwing..."
                      value={searchSubwing}
                      onChange={(e) => setSearchSubwing(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="card-body p-0">
                <div className="table-responsive">
                  <table className="table table-hover mb-0">
                    <thead className="table-light">
                      <tr>
                        <th style={{ width: 36 }}>
                          <input
                            type="checkbox"
                            checked={
                              selectedSubwings.size > 0 &&
                              selectedSubwings.size === subwings.length &&
                              subwings.length > 0
                            }
                            onChange={(e) => {
                              if (e.target.checked)
                                setSelectedSubwings(
                                  new Set((subwings || []).map((s) => s.id))
                                );
                              else setSelectedSubwings(new Set());
                            }}
                          />
                        </th>
                        <th>Subwing</th>
                        <th>Wing</th>
                        <th style={{ width: 160 }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loading && subwings.length === 0 ? (
                        <tr>
                          <td colSpan="4" className="text-center py-4">
                            <Spinner /> Loading...
                          </td>
                        </tr>
                      ) : subwings.length === 0 ? (
                        <tr>
                          <td
                            colSpan="4"
                            className="text-center py-4 text-muted"
                          >
                            No subwings
                          </td>
                        </tr>
                      ) : (
                        subwings.map((s) => (
                          <tr key={s.id}>
                            <td>
                              <input
                                type="checkbox"
                                checked={selectedSubwings.has(s.id)}
                                onChange={() => toggleSelectSubwing(s.id)}
                              />
                            </td>
                            <td
                              style={{
                                verticalAlign: "middle",
                                fontWeight: 600,
                              }}
                            >
                              {s.name}
                            </td>
                            <td style={{ verticalAlign: "middle" }}>
                              {s.wing_name ??
                                wingMap[s.wing_id]?.name ??
                                s.wing_id}
                            </td>
                            <td>
                              <div className="d-flex gap-1">
                                <button
                                  className="btn btn-sm btn-light"
                                  onClick={() => openEditSubw(s)}
                                  title="Edit"
                                >
                                  <i data-feather="edit" />
                                </button>
                                <button
                                  className="btn btn-sm btn-light text-danger"
                                  onClick={() => removeSubw(s.id)}
                                  title="Delete"
                                >
                                  <i data-feather="trash-2" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="p-3 d-flex justify-content-between align-items-center">
                  <div>
                    <button
                      className="btn btn-sm btn-outline-danger me-2"
                      onClick={bulkDeleteSubw}
                      disabled={selectedSubwings.size === 0}
                    >
                      Delete Selected
                    </button>
                    <button
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => setSelectedSubwings(new Set())}
                    >
                      Clear Selection
                    </button>
                  </div>
                  <div className="small text-muted">
                    {subwings.length} subwings
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Toasts */}
        <div style={{ position: "fixed", top: 16, right: 16, zIndex: 1600 }}>
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`toast show align-items-center text-bg-${t.type === "error" ? "danger" : t.type === "success" ? "success" : "secondary"} mb-2`}
              role="alert"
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
                  onClick={() =>
                    setToasts((s) => s.filter((x) => x.id !== t.id))
                  }
                />
              </div>
            </div>
          ))}
        </div>

        {/* Wing Modal */}
        <Modal
          open={wingModalOpen}
          title={editingWing ? `Edit Wing: ${editingWing.name}` : "Create Wing"}
          onClose={() => {
            if (uploadProgress !== null) return; // prevent closing during upload
            setWingModalOpen(false);
          }}
          footer={
            <>
              <div style={{ flex: 1 }}>
                {uploadProgress !== null && (
                  <div style={{ width: 200 }}>
                    <div className="progress" style={{ height: 6 }}>
                      <div
                        className="progress-bar"
                        role="progressbar"
                        style={{
                          width: `${uploadProgress === 1 ? 100 : uploadProgress}%`,
                        }}
                        aria-valuenow={uploadProgress}
                        aria-valuemin="0"
                        aria-valuemax="100"
                      />
                    </div>
                    <div className="small text-muted mt-1">
                      {uploadProgress === 1
                        ? "Uploading..."
                        : `${uploadProgress}%`}
                    </div>
                  </div>
                )}
              </div>
              <button
                className="btn btn-secondary"
                onClick={() => {
                  if (uploadProgress !== null) return;
                  setWingModalOpen(false);
                }}
                disabled={uploadProgress !== null}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={saveWing}
                disabled={uploadProgress !== null}
              >
                {editingWing ? "Save changes" : "Create Wing"}
              </button>
            </>
          }
        >
          <div className="row gx-3">
            <div className="col-md-8 mb-3">
              <label className="small mb-1">Name</label>
              <input
                className="form-control"
                value={wingForm.name}
                onChange={(e) =>
                  setWingForm((s) => ({ ...s, name: e.target.value }))
                }
              />
            </div>

            <div className="col-md-6 mb-3">
              <label className="small mb-1">Upload icon (image)</label>
              <input
                ref={wingFileRef}
                className="form-control"
                type="file"
                accept="image/*"
                onChange={handleWingFileChange}
              />
              <div className="form-text">Leave empty to keep existing icon</div>
            </div>

            <div className="col-md-6 mb-3 d-flex align-items-center">
              <div style={{ width: 72, height: 72 }}>
                {wingForm.preview ? (
                  <img
                    src={wingForm.preview}
                    alt="preview"
                    style={{
                      width: 72,
                      height: 72,
                      objectFit: "cover",
                      borderRadius: 8,
                    }}
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.src = "/placeholder.png";
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: 72,
                      height: 72,
                      background: "#f1f5f9",
                      borderRadius: 8,
                      display: "grid",
                      placeItems: "center",
                    }}
                  >
                    <i data-feather="package" />
                  </div>
                )}
              </div>
            </div>

            {editingWing && editingWing.icon && (
              <div className="col-12 mb-2">
                <label className="form-check">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    checked={removeIcon}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setRemoveIcon(checked);
                      if (checked) {
                        setWingForm((s) => ({
                          ...s,
                          iconFile: null,
                          preview: "",
                        }));
                        if (wingFileRef.current) wingFileRef.current.value = "";
                      } else {
                        // Restore the existing icon preview
                        setWingForm((s) => ({
                          ...s,
                          preview: s.existingIcon,
                        }));
                      }
                    }}
                  />
                  <span className="form-check-label">Remove existing icon</span>
                </label>
              </div>
            )}
          </div>
        </Modal>

        {/* Subwing Modal */}
        <Modal
          open={subwModalOpen}
          title={
            editingSubw ? `Edit Subwing: ${editingSubw.name}` : "Create Subwing"
          }
          onClose={() => setSubwModalOpen(false)}
          footer={
            <>
              <button
                className="btn btn-secondary"
                onClick={() => setSubwModalOpen(false)}
              >
                Cancel
              </button>
              <button className="btn btn-primary" onClick={saveSubw}>
                {editingSubw ? "Save changes" : "Create Subwing"}
              </button>
            </>
          }
        >
          <div className="mb-3">
            <label className="small mb-1">Wing</label>
            <select
              className="form-select"
              ref={wingSelectRef}
              value={subwForm.wing_id}
              onChange={(e) =>
                setSubwForm((s) => ({ ...s, wing_id: Number(e.target.value) }))
              }
            >
              <option value="">Select wing</option>
              {(wings || []).map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>
          <div className="mb-3">
            <label className="small mb-1">Subwing name</label>
            <input
              className="form-control"
              value={subwForm.name}
              onChange={(e) =>
                setSubwForm((s) => ({ ...s, name: e.target.value }))
              }
            />
          </div>
        </Modal>
      </div>
    </main>
  );
}
