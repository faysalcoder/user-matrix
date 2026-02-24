// src/pages/ManageForms.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import feather from "feather-icons";
import useForms from "../hooks/useForms";
import MediaViewer from "../components/MediaViewer";

/**
 * Modernized ManageForms page
 * - Visual refresh only — functionality left intact (create/update/delete/list/search)
 * - Improved file icons (document-type badges), clearer action buttons, refined spacing
 * - Uses feather icons (kept feather.replace call) for crisp SVG icons
 * - Keep all existing hooks and behavior unchanged
 */

function LoadingSpinner({ size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 38 38"
      xmlns="http://www.w3.org/2000/svg"
      style={{ verticalAlign: "middle" }}
    >
      <g
        transform="translate(1 1)"
        strokeWidth="2"
        fill="none"
        fillRule="evenodd"
      >
        <circle strokeOpacity="0.12" stroke="#0d6efd" cx="18" cy="18" r="18" />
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

/* centered modal shared component */
function Modal({ open, title, onClose, children, footer, size = "lg" }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop-modern" style={{ zIndex: 12000 }}>
      <div
        className="modal d-block"
        role="dialog"
        tabIndex="-1"
        onClick={onClose}
      >
        <div
          className={`modal-dialog modal-${size} modal-dialog-centered`}
          role="document"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-content shadow-sm rounded-3 border-0">
            <div className="modal-header border-0">
              <h5 className="modal-title">{title}</h5>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={onClose}
              />
            </div>
            <div className="modal-body">{children}</div>
            {footer && <div className="modal-footer border-0">{footer}</div>}
          </div>
        </div>
      </div>

      <style>{`
        .modal-backdrop-modern{position:fixed;inset:0;background:rgba(10,15,25,0.45);display:flex;align-items:center;justify-content:center}
        .file-preview{max-width:260px;max-height:160px;object-fit:contain;border-radius:8px;cursor:pointer;box-shadow:0 6px 18px rgba(20,20,30,0.06);border:1px solid rgba(0,0,0,0.06)}
        .icon-btn { background: transparent; border: none; padding: 6px; cursor: pointer; display:inline-flex; align-items:center; justify-content:center }
        .modal-content{background:linear-gradient(180deg, #ffffff, #fbfdff)}
      `}</style>
    </div>
  );
}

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

export default function ManageForms() {
  const {
    listForms,
    myForms,
    searchForms,
    getForm,
    createForm,
    updateForm,
    deleteForm,
    bulkDelete,
    uploadProgress,
    listLoading,
  } = useForms();

  const { toasts, push, remove } = useToasts();

  const [forms, setForms] = useState([]);
  const [total, setTotal] = useState(0);
  const [onlyMine, setOnlyMine] = useState(false);
  console.log("Forms loaded:", forms);

  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [selected, setSelected] = useState(new Set());

  // editor modal states
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState(null); // null => create
  const [formState, setFormState] = useState({
    title: "",
    notes: "",
    file_url: "",
    file: null,
  });
  const fileRef = useRef(null);
  const [previewUrl, setPreviewUrl] = useState(null);

  // details modal (title click)
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsForm, setDetailsForm] = useState(null); // full form with versions

  // media viewer
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerSrc, setViewerSrc] = useState(null);
  const [viewerTitle, setViewerTitle] = useState(null);

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // refresh feather icons whenever UI changes
    feather && feather.replace();
  }, [forms, toasts, viewerOpen, detailsOpen, page, limit]);

  async function loadList() {
    setLoading(true);
    try {
      const res = onlyMine ? await myForms() : await listForms();
      const rows = Array.isArray(res) ? res : (res?.data ?? []);
      setForms(rows || []);
      setTotal(
        Array.isArray(rows) ? rows.length : (rows?.total ?? (rows ? 1 : 0)),
      );
      setSelected(new Set());
      setPage(1);
    } catch (err) {
      push({
        title: "Load failed",
        message: String(err?.message || err),
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleSearch(e) {
    e?.preventDefault?.();
    if (!query || query.trim() === "") {
      await loadList();
      return;
    }
    setLoading(true);
    try {
      const res = await searchForms(query.trim());
      const rows = Array.isArray(res) ? res : (res?.data ?? []);
      setForms(rows || []);
      setTotal(Array.isArray(rows) ? rows.length : (rows?.total ?? 0));
      setPage(1);
    } catch (err) {
      push({
        title: "Search failed",
        message: String(err?.message || err),
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  // create/edit flows
  function openCreate() {
    setEditing(null);
    setFormState({ title: "", notes: "", file_url: "", file: null });
    setPreviewUrl(null);
    if (fileRef.current) fileRef.current.value = "";
    setEditorOpen(true);
  }

  async function openEdit(form) {
    try {
      const res = await getForm(form.id);
      // hook returns processed object or envelope
      const payload = Array.isArray(res) ? res[0] : (res?.data ?? res);
      const row = payload || form;
      setEditing(row);
      setFormState({
        title: row.title || "",
        notes: row.notes || "",
        file_url: row.form_file || "",
        file: null,
      });
      setPreviewUrl(row.form_file || null);
      if (fileRef.current) fileRef.current.value = "";
      setEditorOpen(true);
    } catch (err) {
      push({
        title: "Load failed",
        message: String(err?.message || err),
        type: "error",
      });
    }
  }

  // details modal (title click) - shows full info + versions with eye icons
  // CHANGED: use already-loaded `forms` state instead of fetching via getForm
  function openDetails(form) {
    const found = forms.find((x) => x.id === form.id) || form;
    setDetailsForm(found);
    setDetailsOpen(true);
  }

  // versions modal kept inside details modal UI
  function closeDetails() {
    setDetailsOpen(false);
    setDetailsForm(null);
  }

  // file selection preview, local preview
  useEffect(() => {
    if (!formState.file) {
      if (!editing) setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(formState.file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [formState.file, editing]);

  const onFileChange = (e) => {
    const f = e.target.files && e.target.files[0];
    setFormState((s) => ({ ...s, file: f || null }));
  };

  async function onCreate() {
    if (!formState.title || formState.title.trim() === "") {
      push({
        title: "Validation",
        message: "Title is required",
        type: "error",
      });
      return;
    }
    try {
      const payload = {
        title: formState.title,
        notes: formState.notes,
        file_url: formState.file_url || undefined,
      };
      await createForm(payload, formState.file);
      push({ title: "Created", message: "Form created", type: "success" });
      setEditorOpen(false);
      setFormState({ title: "", notes: "", file_url: "", file: null });
      if (fileRef.current) fileRef.current.value = "";
      setPreviewUrl(null);
      await loadList();
    } catch (err) {
      const msg =
        err?.response?.data?.message || err?.message || "Create failed";
      push({ title: "Create failed", message: String(msg), type: "error" });
    }
  }

  async function onSave() {
    if (!editing) return;
    if (!formState.title || formState.title.trim() === "") {
      push({ title: "Validation", message: "Title required", type: "error" });
      return;
    }
    try {
      const payload = {
        title: formState.title,
        notes: formState.notes,
        file_url: formState.file_url || undefined,
      };
      await updateForm(editing.id, payload, formState.file);
      push({ title: "Saved", message: "Form updated", type: "success" });
      setEditorOpen(false);
      setFormState((s) => ({ ...s, file: null }));
      if (fileRef.current) fileRef.current.value = "";
      setPreviewUrl(null);
      await loadList();
    } catch (err) {
      const msg =
        err?.response?.data?.message || err?.message || "Update failed";
      push({ title: "Update failed", message: String(msg), type: "error" });
    }
  }

  async function onDelete(id) {
    if (!window.confirm("Delete this form and all versions?")) return;
    try {
      await deleteForm(id);
      push({ title: "Deleted", message: "Form removed", type: "success" });
      await loadList();
      setSelected((s) => {
        const n = new Set(s);
        n.delete(id);
        return n;
      });
    } catch (err) {
      push({
        title: "Delete failed",
        message: String(err?.message || err),
        type: "error",
      });
    }
  }

  async function onBulkDelete() {
    if (selected.size === 0) {
      push({
        title: "Nothing selected",
        message: "Select forms to delete",
        type: "error",
      });
      return;
    }
    if (
      !window.confirm(`Delete ${selected.size} forms? This cannot be undone.`)
    )
      return;
    try {
      await bulkDelete(Array.from(selected));
      push({
        title: "Deleted",
        message: `${selected.size} forms removed`,
        type: "success",
      });
      clearSelection();
      await loadList();
    } catch (err) {
      push({
        title: "Bulk delete failed",
        message: String(err?.message || err),
        type: "error",
      });
    }
  }

  // open media viewer for a given URL
  function openViewer(src, title) {
    if (!src) return;
    setViewerSrc(src);
    setViewerTitle(title || "Preview");
    setViewerOpen(true);
  }
  function closeViewer() {
    setViewerOpen(false);
  }

  // selection helpers
  const toggleSelect = (id) =>
    setSelected((prev) => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return s;
    });

  const visibleForms = useMemo(() => {
    const q = (query || "").trim().toLowerCase();
    const list = forms || [];
    if (!q) return list;
    return list.filter((f) => {
      const t = (f.title || "").toString().toLowerCase();
      const n = (f.notes || "").toString().toLowerCase();
      return t.includes(q) || n.includes(q);
    });
  }, [forms, query]);

  const pages = Math.max(1, Math.ceil(visibleForms.length / limit));
  const pageItems = useMemo(() => {
    const start = (page - 1) * limit;
    return visibleForms.slice(start, start + limit);
  }, [visibleForms, page, limit]);

  const selectAllVisible = () =>
    setSelected(new Set(pageItems.map((f) => f.id)));
  const clearSelection = () => setSelected(new Set());

  // helpers
  const formatDateOnly = (d) => {
    if (!d) return "—";
    try {
      const dt = new Date(d);
      return dt.toLocaleDateString(undefined, {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }); // 25 Jan 2026
    } catch {
      return d;
    }
  };
  const formatTimeOnly = (d) => {
    if (!d) return "—";
    try {
      const dt = new Date(d);
      return dt.toLocaleTimeString(undefined, {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      }); // 2:00 PM
    } catch {
      return d;
    }
  };
  const formatDateTime = (d) => `${formatDateOnly(d)} ${formatTimeOnly(d)}`;

  // normalize URLs so previews and downloads work from modal (handles relative paths, blob:, data:, etc.)
  const makeAbsoluteUrl = (url) => {
    if (!url) return null;
    // if already an absolute http(s) or protocol-relative, return normalized
    try {
      // Use the browser URL resolution to handle relative URLs correctly
      const resolved = new URL(url, window.location.href);
      return resolved.href;
    } catch {
      // If new URL fails (very unusual), return original
      return url;
    }
  };

  const inferType = (url) => {
    if (!url) return "other";

    const raw = String(url || "");
    // handle data URIs and blob URIs first
    if (raw.startsWith("data:")) {
      // data:<mime-type>;...
      const m = raw.match(/^data:([^;]+);/);
      if (m && m[1]) {
        if (m[1].startsWith("image/")) return "image";
        if (m[1] === "application/pdf") return "pdf";
      }
      return "other";
    }
    if (raw.startsWith("blob:")) {
      // blob types are unknown; try to guess from any query or filename portion
      const parts = raw.split("/");
      const last = parts[parts.length - 1] || "";
      const ext = (last.split(".").pop() || "").split(/\#|\?/)[0].toLowerCase();
      if (["png", "jpg", "jpeg", "gif", "webp", "bmp"].includes(ext))
        return "image";
      if (["pdf"].includes(ext)) return "pdf";
      if (["doc", "docx", "ppt", "pptx", "xls", "xlsx"].includes(ext))
        return "doc";
      return "other";
    }

    // strip query/hash to inspect extension
    const clean = raw.split("?")[0].split("#")[0];
    const ext = (clean.split(".").pop() || "").toLowerCase();
    if (["png", "jpg", "jpeg", "gif", "webp", "bmp"].includes(ext))
      return "image";
    if (["pdf"].includes(ext)) return "pdf";
    if (["xls", "xlsx"].includes(ext)) return "excel"; // Excel files
    if (["doc", "docx", "ppt", "pptx"].includes(ext)) return "doc";
    return "other";
  };

  // File icon component
  const FileIcon = ({ url, size = 18, title = "Preview file", onClick }) => {
    const type = inferType(url);
    const ext = url
      ? (String(url).split(".").pop() || "").split(/\#|\?/)[0].toUpperCase()
      : "";

    const bgFor = (t) => {
      switch (t) {
        case "image":
          return "bg-image";
        case "pdf":
          return "bg-pdf";
        case "doc":
          return "bg-doc";
        case "excel":
          return "bg-excel";
        default:
          return "bg-other";
      }
    };

    const iconFor = (t) => {
      switch (t) {
        case "image":
          return "image";
        case "pdf":
          return "file-text";
        case "doc":
          return "file";
        case "excel":
          return "grid"; // grid icon for spreadsheet
        default:
          return "link";
      }
    };

    return (
      <button
        className={`d-inline-flex align-items-center gap-2 icon-btn file-badge ${bgFor(type)}`}
        title={title + (ext ? ` • ${ext}` : "")}
        onClick={onClick}
        disabled={!url}
        style={{ borderRadius: 8, padding: 6 }}
      >
        <span className="badge-icon" aria-hidden>
          <i
            data-feather={iconFor(type)}
            style={{ width: size, height: size }}
          />
        </span>
        <span
          className="badge-text small d-none d-sm-inline"
          style={{ fontWeight: 600 }}
        >
          {type === "image"
            ? "Image"
            : type === "pdf"
              ? "PDF"
              : type === "doc"
                ? "Doc"
                : type === "excel"
                  ? "Excel"
                  : "File"}
        </span>
        <style>{`
          .file-badge{border:1px solid rgba(10,20,40,0.04);box-shadow:0 4px 12px rgba(8,12,20,0.04)}
          .file-badge .badge-icon{display:inline-flex;align-items:center;justify-content:center;border-radius:6px;padding:4px}
          .bg-pdf .badge-icon{background:linear-gradient(180deg,#fff5f5,#fff1f0);color:#b91c1c}
          .bg-doc .badge-icon{background:linear-gradient(180deg,#f0f7ff,#eef8ff);color:#0b63d6}
          .bg-excel .badge-icon{background:linear-gradient(180deg,#edf7ed,#e6f3e6);color:#2e7d32}
          .bg-image .badge-icon{background:linear-gradient(180deg,#f0fff6,#ecfff1);color:#0f9d58}
          .bg-other .badge-icon{background:linear-gradient(180deg,#f6f7fb,#f3f4f8);color:#6c757d}
        `}</style>
      </button>
    );
  };

  return (
    <main className="container-fluid py-4">
      <div className="d-flex align-items-center justify-content-between mb-4">
        <div>
          <h2 className="h4 mb-0 d-flex align-items-center gap-2">
            <i data-feather="file" /> Forms
          </h2>
          <div className="small text-muted">Manage forms & versions</div>
        </div>
        <div className="d-flex gap-2">
          <button
            className="btn btn-sm btn-outline-secondary"
            onClick={() => openCreate()}
          >
            <i data-feather="plus" className="me-1" /> Add Form
          </button>
          <button
            className="btn btn-sm btn-danger"
            onClick={() => onBulkDelete()}
            disabled={selected.size === 0}
          >
            <i data-feather="trash-2" className="me-1" /> Delete Selected
          </button>
        </div>
      </div>

      <div className="card shadow-sm mb-4">
        <div className="card-body">
          <div className="row gx-2 gy-2 align-items-center">
            <div className="col-md-5">
              <div className="input-group input-group-sm">
                <span className="input-group-text" id="search-addon">
                  <i data-feather="search" />
                </span>
                <input
                  className="form-control"
                  placeholder="Search title or notes..."
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                />
                <button
                  className="btn btn-outline-secondary"
                  onClick={handleSearch}
                  title="Search"
                >
                  <i data-feather="arrow-right-circle" />
                </button>
              </div>
            </div>

            <div className="col-md-2">
              <select
                className="form-select form-select-sm"
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
              >
                <option value={5}>5 / page</option>
                <option value={10}>10 / page</option>
                <option value={25}>25 / page</option>
              </select>
            </div>

            <div className="col-md-5 text-end">
              <button
                className="btn btn-sm btn-outline-secondary me-2"
                onClick={() => {
                  setQuery("");
                  loadList();
                }}
              >
                <i data-feather="refresh-cw" className="me-1" /> Refresh
              </button>
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={() => selectAllVisible()}
              >
                <i data-feather="check-square" className="me-1" /> Select all
                visible
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="card shadow-sm">
        <div className="card-header d-flex align-items-center justify-content-between">
          <div>
            <strong>Forms</strong>{" "}
            <small className="text-muted ms-2">({total})</small>
            <div className="small text-muted">Showing latest forms first</div>
          </div>
          <div>
            <button
              className="btn btn-outline-danger btn-sm me-2"
              onClick={() => onBulkDelete()}
              disabled={selected.size === 0}
            >
              <i data-feather="trash-2" />
            </button>
            <button
              className="btn btn-outline-secondary btn-sm"
              onClick={() => {
                loadList();
                clearSelection();
              }}
            >
              <i data-feather="refresh-cw" />
            </button>
          </div>
        </div>

        <div className="card-body p-0">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th style={{ width: 40 }}>
                    <input
                      type="checkbox"
                      checked={
                        pageItems.length > 0 &&
                        selected.size === pageItems.length
                      }
                      onChange={(e) =>
                        e.target.checked ? selectAllVisible() : clearSelection()
                      }
                    />
                  </th>
                  <th>Title</th>
                  <th style={{ width: 180 }}>File</th>
                  <th style={{ width: 90 }}>Version</th>
                  <th style={{ width: 160 }}>Last Updated</th>
                  <th style={{ width: 130 }}>Versions</th>
                  <th style={{ width: 150 }}>Actions</th>
                </tr>
              </thead>

              <tbody>
                {loading || listLoading ? (
                  <tr>
                    <td colSpan={7} className="text-center py-4">
                      <LoadingSpinner /> Loading...
                    </td>
                  </tr>
                ) : pageItems.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-4">
                      No forms found
                    </td>
                  </tr>
                ) : (
                  pageItems.map((f) => {
                    // resolve displayed URL for this row
                    const resolvedFile = makeAbsoluteUrl(
                      f.form_file || f.file_url || null,
                    );
                    return (
                      <tr key={f.id} className="align-middle">
                        <td>
                          <input
                            type="checkbox"
                            checked={selected.has(f.id)}
                            onChange={() => toggleSelect(f.id)}
                          />
                        </td>
                        <td>
                          <div
                            style={{
                              fontWeight: 700,
                              cursor: "pointer",
                              color: "#0d6efd",
                            }}
                            onClick={() => openDetails(f)}
                          >
                            {f.title}
                          </div>
                          <div className="small text-muted mt-1">
                            {f.notes
                              ? String(f.notes)
                                  .replace(/<[^>]*>/g, "")
                                  .slice(0, 120) +
                                (String(f.notes).length > 120 ? "…" : "")
                              : ""}
                          </div>
                        </td>

                        <td>
                          <div className="d-flex align-items-center">
                            <FileIcon
                              url={resolvedFile}
                              onClick={() => openViewer(resolvedFile, f.title)}
                              title={resolvedFile ? "Preview file" : "No file"}
                            />
                          </div>
                        </td>

                        <td>{f.version ?? "—"}</td>

                        <td>
                          <div style={{ fontSize: 13 }}>
                            <div>{formatDateOnly(f.last_update)}</div>
                            <div
                              className="text-muted"
                              style={{ fontSize: 12 }}
                            >
                              {formatTimeOnly(f.last_update)}
                            </div>
                          </div>
                        </td>

                        <td>
                          <button
                            className="btn btn-sm btn-outline-info"
                            onClick={() => openDetails(f)}
                            disabled={
                              !Array.isArray(f.versions) ||
                              f.versions.length === 0
                            }
                          >
                            <i data-feather="layers" className="me-1" />{" "}
                            {(f.versions || []).length}
                          </button>
                        </td>

                        <td>
                          <div className="d-flex gap-2">
                            <button
                              className="btn btn-sm btn-light"
                              title="Edit"
                              onClick={() => openEdit(f)}
                            >
                              <i data-feather="edit" />
                            </button>
                            <button
                              className="btn btn-sm btn-light text-danger"
                              title="Delete"
                              onClick={() => onDelete(f.id)}
                            >
                              <i data-feather="trash-2" />
                            </button>
                            <button
                              className="btn btn-sm btn-light"
                              title="Preview latest"
                              onClick={() => openViewer(resolvedFile, f.title)}
                              disabled={!resolvedFile}
                            >
                              <i data-feather="eye" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* pagination */}
          <div className="d-flex align-items-center justify-content-between p-3">
            <div className="small text-muted">
              Showing {(page - 1) * limit + 1} -{" "}
              {Math.min(page * limit, visibleForms.length)} of{" "}
              {visibleForms.length}
            </div>
            <div>
              <nav>
                <ul className="pagination pagination-sm mb-0">
                  <li className={`page-item ${page <= 1 ? "disabled" : ""}`}>
                    <button
                      className="page-link"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Prev
                    </button>
                  </li>
                  <li className="page-item disabled">
                    <span className="page-link">
                      Page {page} / {pages}
                    </span>
                  </li>
                  <li
                    className={`page-item ${page >= pages ? "disabled" : ""}`}
                  >
                    <button
                      className="page-link"
                      onClick={() => setPage((p) => Math.min(pages, p + 1))}
                    >
                      Next
                    </button>
                  </li>
                </ul>
              </nav>
            </div>
          </div>
        </div>
      </div>

      {/* toasts */}
      <div style={{ position: "fixed", top: 16, right: 16, zIndex: 15000 }}>
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast show align-items-center text-bg-${t.type === "error" ? "danger" : t.type === "success" ? "success" : "secondary"} mb-2`}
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
                onClick={() => remove(t.id)}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Editor modal */}
      <Modal
        open={editorOpen}
        title={editing ? `Edit: ${editing.title}` : "Add Form"}
        onClose={() => setEditorOpen(false)}
        size="lg"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setEditorOpen(false)}
            >
              Cancel
            </button>
            {editing ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onSave()}
                disabled={uploadProgress > 0 && uploadProgress < 100}
              >
                {uploadProgress > 0 && uploadProgress < 100 ? (
                  <>
                    <LoadingSpinner size={14} /> Saving... {uploadProgress}%
                  </>
                ) : (
                  "Save changes"
                )}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onCreate()}
                disabled={uploadProgress > 0 && uploadProgress < 100}
              >
                {uploadProgress > 0 && uploadProgress < 100 ? (
                  <>
                    <LoadingSpinner size={14} /> Uploading... {uploadProgress}%
                  </>
                ) : (
                  "Create form"
                )}
              </button>
            )}
          </>
        }
      >
        <form onSubmit={(e) => e.preventDefault()}>
          <div className="row gx-3">
            <div className="col-md-12 mb-3">
              <label className="small mb-1">Title</label>
              <input
                className="form-control"
                value={formState.title}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, title: e.target.value }))
                }
              />
            </div>

            <div className="col-md-12 mb-3">
              <label className="small mb-1">Notes</label>
              <textarea
                className="form-control"
                rows={3}
                value={formState.notes}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, notes: e.target.value }))
                }
              />
            </div>

            <div className="col-md-8 mb-3">
              <label className="small mb-1">
                Upload file (pdf/doc/excel/image/txt)
              </label>
              <input
                ref={fileRef}
                className="form-control form-control-sm"
                type="file"
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.txt,.xls,.xlsx"
                onChange={onFileChange}
              />
              {uploadProgress > 0 && uploadProgress < 100 && (
                <div className="progress mt-2" style={{ height: 8 }}>
                  <div
                    className="progress-bar"
                    role="progressbar"
                    style={{ width: `${uploadProgress}%` }}
                    aria-valuenow={uploadProgress}
                    aria-valuemin="0"
                    aria-valuemax="100"
                  />
                </div>
              )}
              <div className="form-text">
                Max 20MB. On edit: uploading a new file will create a new
                version automatically.
              </div>
            </div>

            <div className="col-md-4 mb-3">
              <label className="small mb-1">Remote file URL (optional)</label>
              <input
                className="form-control form-control-sm"
                placeholder="https://example.com/file.pdf"
                value={formState.file_url}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, file_url: e.target.value }))
                }
              />
              <div className="form-text">
                If you supply a remote URL, it will be used as the form_file.
              </div>
            </div>
          </div>
        </form>
      </Modal>

      {/* Details modal (title click) showing full form info + versions */}
      <Modal
        open={detailsOpen}
        title={detailsForm ? detailsForm.title : "Details"}
        onClose={closeDetails}
        size="lg"
        footer={
          detailsForm && (
            <>
              <button className="btn btn-secondary" onClick={closeDetails}>
                Close
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  closeDetails();
                  openEdit(detailsForm);
                }}
              >
                Edit
              </button>
              <button
                className="btn btn-danger"
                onClick={() => {
                  closeDetails();
                  onDelete(detailsForm.id);
                }}
              >
                Delete
              </button>
            </>
          )
        }
      >
        {!detailsForm ? (
          <div className="text-center py-4">
            <LoadingSpinner /> Loading...
          </div>
        ) : (
          <>
            <div className="mb-3">
              <div className="small text-muted">Title</div>
              <h5 className="mb-0">{detailsForm.title}</h5>
            </div>

            <div className="mb-3">
              <div className="small text-muted">Notes</div>
              <div className="border rounded p-3" style={{ minHeight: 60 }}>
                <div
                  dangerouslySetInnerHTML={{
                    __html:
                      detailsForm.notes || "<i class='text-muted'>No notes</i>",
                  }}
                />
              </div>
            </div>

            <div className="row mb-3">
              <div className="col-md-6">
                <div className="small text-muted">Latest file</div>
                <div className="d-flex align-items-center gap-3 mt-2">
                  <FileIcon
                    url={makeAbsoluteUrl(detailsForm.form_file)}
                    size={32}
                    onClick={() =>
                      openViewer(
                        makeAbsoluteUrl(detailsForm.form_file),
                        detailsForm.title,
                      )
                    }
                    title="Preview latest file"
                  />
                  <div>
                    <div className="small text-muted">
                      {formatDateOnly(detailsForm.last_update)} •{" "}
                      {formatTimeOnly(detailsForm.last_update)}
                    </div>
                    <div className="small">
                      Version: <strong>{detailsForm.version ?? "—"}</strong>
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-md-6">
                <div className="small text-muted">Created / Updated</div>
                <div className="mt-2">
                  <div className="small">
                    Last updated:{" "}
                    {detailsForm.last_update
                      ? formatDateTime(detailsForm.last_update)
                      : "—"}
                  </div>
                  <div className="small">
                    Created:{" "}
                    {detailsForm.created_at
                      ? formatDateTime(detailsForm.created_at)
                      : "—"}
                  </div>
                </div>
              </div>
            </div>

            <hr />

            <div>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h6 className="m-0">Versions</h6>
                <div className="small text-muted">
                  {(detailsForm.versions || []).length} versions
                </div>
              </div>

              {!detailsForm.versions || detailsForm.versions.length === 0 ? (
                <div className="text-muted">No versions available.</div>
              ) : (
                <ul className="list-group">
                  {detailsForm.versions.map((v) => {
                    const resolved = makeAbsoluteUrl(v.file_url || v.file);
                    return (
                      <li
                        key={v.id}
                        className="list-group-item d-flex justify-content-between align-items-center"
                      >
                        <div className="d-flex align-items-center gap-3">
                          <FileIcon
                            url={resolved}
                            size={24}
                            onClick={() =>
                              openViewer(
                                resolved,
                                `${detailsForm.title} — ${v.version}`,
                              )
                            }
                            title={`Preview version ${v.version}`}
                          />
                          <div>
                            <div style={{ fontWeight: 600 }}>
                              Version {v.version}
                            </div>
                            <div className="small text-muted">
                              Date: {formatDateOnly(v.created_at)} • Time:{" "}
                              {formatTimeOnly(v.created_at)}
                            </div>
                          </div>
                        </div>
                        <div className="d-flex gap-2">
                          <button
                            className="btn btn-sm btn-outline-secondary"
                            title="Preview"
                            onClick={() =>
                              openViewer(
                                resolved,
                                `${detailsForm.title} — ${v.version}`,
                              )
                            }
                            disabled={!resolved}
                          >
                            <i data-feather="eye" />
                          </button>
                          <a
                            className="btn btn-sm btn-outline-primary"
                            href={resolved || "#"}
                            target={resolved ? "_blank" : undefined}
                            rel={resolved ? "noreferrer" : undefined}
                            title="Download"
                          >
                            <i data-feather="download" />
                          </a>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>
        )}
      </Modal>

      {/* Media viewer */}
      <MediaViewer
        open={viewerOpen}
        src={viewerSrc}
        title={viewerTitle}
        onClose={closeViewer}
      />
    </main>
  );
}
