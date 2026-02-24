// src/pages/Forms.jsx
import React, { useEffect, useMemo, useState } from "react";
import feather from "feather-icons";
import useForms from "../hooks/useForms";
import MediaViewer from "../components/MediaViewer";

/**
 * Forms.jsx
 *
 * View-only forms listing with versions modal and media preview.
 * - No create / edit / delete operations — read-only UI
 * - Search, pagination, preview, and versions modal
 * - Uses the existing `useForms` hook for listing (listForms, myForms, listLoading)
 * - Minimal, clean layout ready to drop into your app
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

export default function Forms() {
  const { listForms, myForms, listLoading } = useForms();

  const [forms, setForms] = useState([]);
  const [total, setTotal] = useState(0);
  const [onlyMine, setOnlyMine] = useState(false);

  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsForm, setDetailsForm] = useState(null);
  // Added: control versions accordion inside details modal
  const [detailsVersionsOpen, setDetailsVersionsOpen] = useState(false);

  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerSrc, setViewerSrc] = useState(null);
  const [viewerTitle, setViewerTitle] = useState(null);

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onlyMine]);

  useEffect(() => {
    feather && feather.replace();
  }, [forms, viewerOpen, detailsOpen, detailsVersionsOpen, page, limit]); // Added page and limit to fix icon disappearance on pagination

  async function loadList() {
    setLoading(true);
    try {
      const res = onlyMine ? await myForms() : await listForms();
      const rows = Array.isArray(res) ? res : (res?.data ?? []);
      setForms(rows || []);
      setTotal(
        Array.isArray(rows) ? rows.length : (rows?.total ?? (rows ? 1 : 0)),
      );
      setPage(1);
    } catch (err) {
      console.error("Failed to load forms:", err);
    } finally {
      setLoading(false);
    }
  }

  async function handleSearch(e) {
    e?.preventDefault?.();
    const q = (query || "").trim();
    if (!q) {
      await loadList();
      return;
    }

    setLoading(true);
    try {
      // simple client-side search. If your useForms hook provides searchForms, replace this.
      const list = (forms || []).filter((f) => {
        const t = (f.title || "").toString().toLowerCase();
        const n = (f.notes || "").toString().toLowerCase();
        return t.includes(q.toLowerCase()) || n.includes(q.toLowerCase());
      });
      setForms(list);
      setTotal(list.length);
      setPage(1);
    } catch (err) {
      console.error("Search failed", err);
    } finally {
      setLoading(false);
    }
  }

  function openDetails(form) {
    const found = forms.find((x) => x.id === form.id) || form;
    setDetailsForm(found);
    setDetailsVersionsOpen(false); // collapse when opening new details
    setDetailsOpen(true);
  }
  function closeDetails() {
    setDetailsOpen(false);
    setDetailsForm(null);
    setDetailsVersionsOpen(false);
  }

  function openViewer(src, title) {
    if (!src) return;
    setViewerSrc(src);
    setViewerTitle(title || "Preview");
    setViewerOpen(true);
  }
  function closeViewer() {
    setViewerOpen(false);
    setViewerSrc(null);
    setViewerTitle(null);
  }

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

  const formatDateOnly = (d) => {
    if (!d) return "—";
    try {
      const dt = new Date(d);
      return dt.toLocaleDateString(undefined, {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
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
      });
    } catch {
      return d;
    }
  };
  const formatDateTime = (d) => `${formatDateOnly(d)} ${formatTimeOnly(d)}`;

  const makeAbsoluteUrl = (url) => {
    if (!url) return null;
    try {
      const resolved = new URL(url, window.location.href);
      return resolved.href;
    } catch {
      return url;
    }
  };

  const inferType = (url) => {
    if (!url) return "other";
    const raw = String(url || "");
    if (raw.startsWith("data:")) {
      const m = raw.match(/^data:([^;]+);/);
      if (m && m[1]) {
        if (m[1].startsWith("image/")) return "image";
        if (m[1] === "application/pdf") return "pdf";
      }
      return "other";
    }
    if (raw.startsWith("blob:")) {
      const parts = raw.split("/");
      const last = parts[parts.length - 1] || "";
      const ext = (last.split(".").pop() || "").split(/#|\?/)[0].toLowerCase();
      if (["png", "jpg", "jpeg", "gif", "webp", "bmp"].includes(ext))
        return "image";
      if (["pdf"].includes(ext)) return "pdf";
      if (["xls", "xlsx"].includes(ext)) return "excel";
      if (["doc", "docx", "ppt", "pptx"].includes(ext)) return "doc";
      return "other";
    }

    const clean = raw.split("?")[0].split("#")[0];
    const ext = (clean.split(".").pop() || "").toLowerCase();
    if (["png", "jpg", "jpeg", "gif", "webp", "bmp"].includes(ext))
      return "image";
    if (["pdf"].includes(ext)) return "pdf";
    if (["xls", "xlsx"].includes(ext)) return "excel";
    if (["doc", "docx", "ppt", "pptx"].includes(ext)) return "doc";
    return "other";
  };

  const FileIcon = ({ url, size = 18, title = "Preview file", onClick }) => {
    const type = inferType(url);
    const ext = url
      ? (String(url).split(".").pop() || "").split(/#|\?/)[0].toUpperCase()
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
          return "grid";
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
          <div className="small text-muted">
            View-only: browse forms & versions
          </div>
        </div>
        <div className="d-flex gap-2 align-items-center">
          <button
            className="btn btn-sm btn-outline-secondary"
            onClick={() => loadList()}
          >
            <i data-feather="refresh-cw" />
          </button>
        </div>
      </div>

      <div className="card shadow-sm mb-4">
        <div className="card-body">
          <div className="row gx-2 gy-2 align-items-center">
            <div className="col-md-6">
              <form onSubmit={handleSearch}>
                <div className="input-group input-group-sm">
                  <span className="input-group-text">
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
                    type="submit"
                    title="Search"
                  >
                    <i data-feather="arrow-right-circle" />
                  </button>
                </div>
              </form>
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

            <div className="col-md-4 text-end small text-muted">
              Showing latest first • {total} forms
            </div>
          </div>
        </div>
      </div>

      <div className="card shadow-sm">
        <div className="card-body p-0">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Title</th>
                  <th style={{ width: 320 }}>Notes</th>
                  <th style={{ width: 180 }}>File</th>
                  <th style={{ width: 90 }}>Version</th>
                  <th style={{ width: 160 }}>Last Updated</th>
                  <th style={{ width: 130 }}>Versions</th>
                  <th style={{ width: 120 }}>Preview</th>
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
                    const resolvedFile = makeAbsoluteUrl(
                      f.form_file || f.file_url || null,
                    );

                    const truncatedNotes = f.notes
                      ? String(f.notes)
                          .replace(/<[^>]*>/g, "")
                          .slice(0, 220) +
                        (String(f.notes).replace(/<[^>]*>/g, "").length > 220
                          ? "…"
                          : "")
                      : "";

                    return (
                      <tr key={f.id} className="align-middle">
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
                        </td>

                        <td>
                          <div
                            className="small text-muted"
                            style={{ whiteSpace: "pre-wrap" }}
                          >
                            {truncatedNotes}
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
                          </button>
                        </td>

                        <td>
                          <button
                            className="btn btn-sm btn-light"
                            title="Preview latest"
                            onClick={() => openViewer(resolvedFile, f.title)}
                            disabled={!resolvedFile}
                          >
                            <i data-feather="eye" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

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

      {/* Details modal (view-only) - updated: versions under accordion and removed Created/Updated block */}
      <Modal
        open={detailsOpen}
        title={detailsForm ? detailsForm.title : "Details"}
        onClose={closeDetails}
        size="lg"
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

              {/* Removed Created / Updated column as requested to make modal cleaner */}
            </div>

            <hr />

            <div>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h6 className="m-0">Versions</h6>
                <div className="small text-muted">
                  {(detailsForm.versions || []).length} versions
                </div>
              </div>

              {/* Accordion toggle */}
              <div className="mb-3">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => setDetailsVersionsOpen((s) => !s)}
                  aria-expanded={detailsVersionsOpen}
                  aria-controls="versions-panel"
                >
                  <i
                    data-feather={
                      detailsVersionsOpen ? "chevron-up" : "chevron-down"
                    }
                    className="me-1"
                  />
                  {detailsVersionsOpen ? "Hide versions" : "Show versions"}
                </button>

                <div
                  id="versions-panel"
                  className={`versions-panel mt-3 ${detailsVersionsOpen ? "open" : ""}`}
                >
                  {!detailsForm.versions ||
                  detailsForm.versions.length === 0 ? (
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
              </div>
            </div>

            <style>{`
              /* simple accordion animation */
              .versions-panel{overflow:hidden;max-height:0;transition:max-height 280ms ease;padding:0 4px}
              .versions-panel.open{max-height:740px;padding:8px 4px}
              .versions-panel .list-group-item{border:1px solid rgba(0,0,0,0.04)}
            `}</style>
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
