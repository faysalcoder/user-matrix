// src/pages/ManageNotices.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import feather from "feather-icons";
import useNotice from "../hooks/useNotice";
import RichTextEditor from "../components/RichTextEditor";
import MediaViewer from "../components/MediaViewer";
import NoticeViewerModal from "../components/NoticeViewerModal";

/* small spinner */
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

/* modal */
function Modal({ open, title, onClose, children, footer, size = "md" }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" style={{ zIndex: 12000 }}>
      <div
        className="modal d-block"
        role="dialog"
        tabIndex="-1"
        onClick={onClose}
      >
        <div
          className={`modal-dialog modal-${size}`}
          role="document"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">{title}</h5>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={onClose}
              />
            </div>
            <div className="modal-body">{children}</div>
            {footer && <div className="modal-footer">{footer}</div>}
          </div>
        </div>
      </div>
      <style>{`.modal-backdrop{position:fixed;inset:0;background:rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center}.file-preview{max-width:180px;max-height:120px;object-fit:contain;border:1px solid #e9ecef;padding:4px;border-radius:6px;cursor:pointer}`}</style>
    </div>
  );
}

/* toast */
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

export default function ManageNotices() {
  const {
    listNotices,
    getNotice,
    createNotice,
    updateNotice,
    deleteNotice,
    bulkDelete,
    uploadProgress,
    listLoading,
  } = useNotice();

  const { toasts, push, remove } = useToasts();

  // all notices fetched from server (unpaged)
  const [allNotices, setAllNotices] = useState([]);

  const [loading, setLoading] = useState(false);

  // filters / paging (client-side)
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [showExpired, setShowExpired] = useState(false);
  const [dateFilter, setDateFilter] = useState("all"); // "all", "today", "week", "month", "year"
  const [yearFilter, setYearFilter] = useState("");
  const [monthFilter, setMonthFilter] = useState("");

  const [selected, setSelected] = useState(new Set());

  // modal / form
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const fileRef = useRef(null);
  const [previewUrl, setPreviewUrl] = useState(null);

  // Media viewer state
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerSrc, setViewerSrc] = useState(null);
  const [viewerTitle, setViewerTitle] = useState(null);

  // Notice viewer modal state
  const [viewNoticeModalOpen, setViewNoticeModalOpen] = useState(false);
  const [currentNotice, setCurrentNotice] = useState(null);

  const [form, setForm] = useState({
    title: "",
    notice_type: "file", // 'file' or 'url'
    notice_note: "",
    valid_till: "",
    doc_url: "",
    file: null,
  });

  // Generate year and month options for filters
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 10 }, (_, i) =>
    (currentYear - 5 + i).toString(),
  );
  const months = [
    { value: "", label: "All Months" },
    { value: "01", label: "January" },
    { value: "02", label: "February" },
    { value: "03", label: "March" },
    { value: "04", label: "April" },
    { value: "05", label: "May" },
    { value: "06", label: "June" },
    { value: "07", label: "July" },
    { value: "08", label: "August" },
    { value: "09", label: "September" },
    { value: "10", label: "October" },
    { value: "11", label: "November" },
    { value: "12", label: "December" },
  ];

  // Expose openViewer globally for NoticeViewerModal
  useEffect(() => {
    window.openViewer = (src, title) => {
      if (!src) return;
      setViewerSrc(src);
      setViewerTitle(title || "Preview");
      setViewerOpen(true);
    };

    return () => {
      delete window.openViewer;
    };
  }, []);

  const openViewer = (src, title) => {
    if (!src) return;
    setViewerSrc(src);
    setViewerTitle(title || "Preview");
    setViewerOpen(true);
  };

  const closeViewer = () => {
    setViewerOpen(false);
  };

  // Open notice viewer modal
  const openNoticeViewer = (notice) => {
    setCurrentNotice(notice);
    setViewNoticeModalOpen(true);
  };

  const closeNoticeViewer = () => {
    setViewNoticeModalOpen(false);
  };

  // Fetch all notices once (or when explicitly reloaded)
  async function loadList() {
    setLoading(true);
    try {
      const res = await listNotices(); // returns all notices
      // expect an array
      const rows = Array.isArray(res) ? res : (res?.data ?? []);
      setAllNotices(rows);
      // reset selection and page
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

  useEffect(() => {
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    feather && feather.replace();
  }, [allNotices, toasts]);

  // Helper function to check if a notice is expired
  const isExpired = (notice) => {
    if (!notice.valid_till) return false; // No expiry date means never expires
    const validTill = new Date(notice.valid_till);
    const now = new Date();
    return validTill < now;
  };

  // Get status of notice
  const getNoticeStatus = (notice) => {
    if (!notice.valid_till) return "active"; // No expiry date
    const validTill = new Date(notice.valid_till);
    const now = new Date();
    if (validTill < now) return "expired";

    // Check if expiring soon (within 7 days)
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(now.getDate() + 7);
    if (validTill <= sevenDaysFromNow) return "expiring_soon";

    return "active";
  };

  // Client-side filtered list (searching title, note or doc_url)
  const filtered = useMemo(() => {
    let filteredList = allNotices;

    // Filter by search query
    const q = (query || "").trim().toLowerCase();
    if (q) {
      filteredList = filteredList.filter((n) => {
        const title = n.title ? String(n.title).toLowerCase() : "";
        const note = n.notice_note ? String(n.notice_note).toLowerCase() : "";
        const url = n.doc_url ? String(n.doc_url).toLowerCase() : "";

        // Strip HTML tags from note for searching
        const noteText = note.replace(/<[^>]*>/g, "");

        return title.includes(q) || noteText.includes(q) || url.includes(q);
      });
    }

    // Filter by expiry status
    if (!showExpired) {
      filteredList = filteredList.filter((notice) => !isExpired(notice));
    }

    // Filter by date range
    const now = new Date();
    if (dateFilter !== "all") {
      filteredList = filteredList.filter((notice) => {
        const createdAt = notice.created_at
          ? new Date(notice.created_at)
          : new Date();

        switch (dateFilter) {
          case "today":
            return createdAt.toDateString() === now.toDateString();
          case "week":
            const weekAgo = new Date();
            weekAgo.setDate(now.getDate() - 7);
            return createdAt >= weekAgo;
          case "month":
            const monthAgo = new Date();
            monthAgo.setMonth(now.getMonth() - 1);
            return createdAt >= monthAgo;
          case "year":
            const yearAgo = new Date();
            yearAgo.setFullYear(now.getFullYear() - 1);
            return createdAt >= yearAgo;
          default:
            return true;
        }
      });
    }

    // Filter by year and month
    if (yearFilter) {
      filteredList = filteredList.filter((notice) => {
        const createdAt = notice.created_at
          ? new Date(notice.created_at)
          : new Date();
        return createdAt.getFullYear().toString() === yearFilter;
      });
    }

    if (monthFilter && yearFilter) {
      filteredList = filteredList.filter((notice) => {
        const createdAt = notice.created_at
          ? new Date(notice.created_at)
          : new Date();
        const month = (createdAt.getMonth() + 1).toString().padStart(2, "0");
        return month === monthFilter;
      });
    }

    return filteredList;
  }, [allNotices, query, showExpired, dateFilter, yearFilter, monthFilter]);

  // pagination calculations
  const pages = Math.max(1, Math.ceil(filtered.length / limit));
  const visibleNotices = useMemo(() => {
    const start = (page - 1) * limit;
    return filtered.slice(start, start + limit);
  }, [filtered, page, limit]);

  // Statistics
  const stats = useMemo(() => {
    const total = allNotices.length;
    const expired = allNotices.filter(isExpired).length;
    const active = total - expired;
    const expiringSoon = allNotices.filter(
      (notice) => getNoticeStatus(notice) === "expiring_soon",
    ).length;

    return { total, active, expired, expiringSoon };
  }, [allNotices]);

  // Helper function to strip HTML tags and truncate text
  const stripHtmlAndTruncate = (html, maxLength = 40) => {
    if (!html) return "";
    const tmp = document.createElement("div");
    tmp.innerHTML = html;
    const text = tmp.textContent || tmp.innerText || "";
    return text.length > maxLength
      ? text.substring(0, maxLength) + "..."
      : text;
  };

  // helpers
  const toggleSelect = (id) =>
    setSelected((prev) => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return s;
    });

  const selectAllVisible = () =>
    setSelected(new Set(visibleNotices.map((n) => n.id)));

  const clearSelection = () => setSelected(new Set());

  // Reset all filters
  const resetFilters = () => {
    setQuery("");
    setShowExpired(false);
    setDateFilter("all");
    setYearFilter("");
    setMonthFilter("");
    setPage(1);
  };

  // open create
  const openCreate = () => {
    setEditing(null);
    setForm({
      title: "",
      notice_type: "file",
      notice_note: "",
      valid_till: "",
      doc_url: "",
      file: null,
    });
    if (fileRef.current) fileRef.current.value = "";
    setPreviewUrl(null);
    setModalOpen(true);
  };

  // open edit
  const openEdit = async (n) => {
    try {
      const res = await getNotice(n.id);
      const payload = res ?? n;
      setEditing(payload);
      setForm({
        title: payload.title ?? "",
        notice_type: payload.notice_type ?? "file",
        notice_note: payload.notice_note ?? "",
        valid_till: payload.valid_till
          ? payload.valid_till.replace(" ", "T")
          : "",
        doc_url: payload.notice_type === "url" ? (payload.doc_url ?? "") : "",
        file: null,
      });
      setPreviewUrl(
        payload.notice_type === "file" ? (payload.doc_url ?? null) : null,
      );
      if (fileRef.current) fileRef.current.value = "";
      setModalOpen(true);
    } catch (err) {
      push({
        title: "Load failed",
        message: String(err?.message || err),
        type: "error",
      });
    }
  };

  // file preview when user selects a file
  useEffect(() => {
    if (!form.file) {
      if (!editing) setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(form.file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [form.file, editing]);

  const handleFileChange = (e) => {
    const f = e.target.files && e.target.files[0];
    setForm((s) => ({ ...s, file: f || null }));
  };

  // Helper to determine the actual notice type based on form input
  const determineNoticeType = () => {
    if (form.file) return "file";
    if (form.notice_type === "url" && form.doc_url) return "url";
    if (form.notice_note && form.notice_note.trim() !== "") return "text";
    // fallback: if nothing, return null (will cause validation error)
    return null;
  };

  // create
  const onCreate = async () => {
    if (!form.title || form.title.trim() === "") {
      push({
        title: "Validation",
        message: "Title is required",
        type: "error",
      });
      return;
    }

    const finalType = determineNoticeType();
    if (!finalType) {
      push({
        title: "Validation",
        message: "Either upload a file, provide a URL, or enter a notice note",
        type: "error",
      });
      return;
    }

    try {
      const payload = {
        title: form.title,
        // Do NOT send notice_type – backend will detect, but we can still send it
        // To be safe, we send what we determined; backend may override but it's fine.
        notice_type: finalType,
        notice_note: finalType !== "url" ? form.notice_note : undefined,
        valid_till: form.valid_till ? form.valid_till.replace("T", " ") : null,
      };
      // Only include doc_url if type is url
      if (finalType === "url") {
        payload.doc_url = form.doc_url;
      }

      const res = await createNotice(payload, form.file);
      push({
        title: "Created",
        message: res?.message || "Notice created",
        type: "success",
      });
      setModalOpen(false);
      // reset
      setForm({
        title: "",
        notice_type: "file",
        notice_note: "",
        valid_till: "",
        doc_url: "",
        file: null,
      });
      if (fileRef.current) fileRef.current.value = "";
      setPreviewUrl(null);
      await loadList();
    } catch (err) {
      const msg =
        err?.response?.data?.message || err?.message || "Create failed";
      push({ title: "Create failed", message: String(msg), type: "error" });
    }
  };

  // update
  const onSave = async () => {
    if (!editing) return;
    if (!form.title || form.title.trim() === "") {
      push({
        title: "Validation",
        message: "Title is required",
        type: "error",
      });
      return;
    }

    const finalType = determineNoticeType();
    if (!finalType) {
      push({
        title: "Validation",
        message: "Either upload a file, provide a URL, or enter a notice note",
        type: "error",
      });
      return;
    }

    try {
      const payload = {
        title: form.title,
        notice_type: finalType,
        notice_note: finalType !== "url" ? form.notice_note : undefined,
        valid_till: form.valid_till ? form.valid_till.replace("T", " ") : null,
      };
      if (finalType === "url") {
        payload.doc_url = form.doc_url;
      }

      const res = await updateNotice(editing.id, payload, form.file);
      push({
        title: "Saved",
        message: res?.message || "Notice updated",
        type: "success",
      });
      setModalOpen(false);
      setForm((s) => ({ ...s, file: null }));
      if (fileRef.current) fileRef.current.value = "";
      setPreviewUrl(null);
      await loadList();
    } catch (err) {
      const msg =
        err?.response?.data?.message || err?.message || "Update failed";
      push({ title: "Update failed", message: String(msg), type: "error" });
    }
  };

  // single delete
  const onDelete = async (id) => {
    if (!window.confirm("Delete this notice?")) return;
    try {
      await deleteNotice(id);
      push({ title: "Deleted", message: "Notice removed", type: "success" });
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
  };

  // bulk delete
  const onBulkDelete = async () => {
    if (selected.size === 0) {
      push({
        title: "Nothing selected",
        message: "Select notices to delete",
        type: "error",
      });
      return;
    }
    if (
      !window.confirm(`Delete ${selected.size} notices? This cannot be undone.`)
    )
      return;
    try {
      await bulkDelete(Array.from(selected));
      push({
        title: "Deleted",
        message: `${selected.size} notices removed`,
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
  };

  const handleTypeChange = (type) => {
    if (type === "url") {
      if (fileRef.current) fileRef.current.value = "";
      setForm((s) => ({
        ...s,
        notice_type: "url",
        file: null,
        notice_note: "",
      }));
      setPreviewUrl(null);
    } else {
      setForm((s) => ({ ...s, notice_type: "file", doc_url: "" }));
    }
  };

  // ----- small helpers for file types & truncation -----
  const extOf = (url = "") => {
    try {
      const last = (url.split(".").pop() || "").split(/\#|\?/)[0].toLowerCase();
      return last;
    } catch {
      return "";
    }
  };

  const inferType = (url) => {
    if (!url) return "other";
    const ext = extOf(url);
    if (!ext) return "other";
    if (["png", "jpg", "jpeg", "gif", "webp", "bmp"].includes(ext))
      return "image";
    if (["mp4", "m4v", "webm", "ogv", "ogg"].includes(ext)) return "video";
    if (ext === "pdf") return "pdf";
    if (["doc", "docx", "ppt", "pptx", "xls", "xlsx"].includes(ext))
      return "doc";
    return "other";
  };

  const truncate = (str, n = 40) =>
    str && str.length > n ? str.slice(0, n) + "…" : str || "";

  // -----------------------------------------------------

  return (
    <main>
      <header className="page-header page-header-compact page-header-light border-bottom bg-white mb-4">
        <div className="container-fluid px-4">
          <div className="page-header-content">
            <div className="row align-items-center justify-content-between pt-3">
              <div className="col-auto mb-3">
                <h1 className="page-header-title">
                  <div className="page-header-icon">
                    <i data-feather="file-text" />
                  </div>
                  Notices
                </h1>
                <div className="small text-muted">
                  Manage notices (create, edit, remove, bulk actions)
                </div>
              </div>
              <div className="col-12 col-xl-auto mb-3">
                <button
                  className="btn btn-sm btn-light text-primary me-2"
                  onClick={() => openCreate()}
                >
                  <i className="me-1" data-feather="plus" /> Add Notice
                </button>
                <button
                  className="btn btn-sm btn-light text-danger"
                  onClick={() => onBulkDelete()}
                  disabled={selected.size === 0}
                >
                  <i className="me-1" data-feather="trash-2" /> Delete Selected
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="container-fluid px-4">
        {/* Statistics Card */}
        <div className="row mb-4">
          <div className="col-xl-3 col-md-6 mb-4">
            <div className="card border-left-primary shadow h-100 py-2">
              <div className="card-body">
                <div className="row no-gutters align-items-center">
                  <div className="col mr-2">
                    <div className="text-xs font-weight-bold text-primary text-uppercase mb-1">
                      Total Notices
                    </div>
                    <div className="h5 mb-0 font-weight-bold text-gray-800">
                      {stats.total}
                    </div>
                  </div>
                  <div className="col-auto">
                    <i className="fas fa-file-alt fa-2x text-gray-300"></i>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="col-xl-3 col-md-6 mb-4">
            <div className="card border-left-success shadow h-100 py-2">
              <div className="card-body">
                <div className="row no-gutters align-items-center">
                  <div className="col mr-2">
                    <div className="text-xs font-weight-bold text-success text-uppercase mb-1">
                      Active Notices
                    </div>
                    <div className="h5 mb-0 font-weight-bold text-gray-800">
                      {stats.active}
                    </div>
                  </div>
                  <div className="col-auto">
                    <i className="fas fa-check-circle fa-2x text-gray-300"></i>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="col-xl-3 col-md-6 mb-4">
            <div className="card border-left-warning shadow h-100 py-2">
              <div className="card-body">
                <div className="row no-gutters align-items-center">
                  <div className="col mr-2">
                    <div className="text-xs font-weight-bold text-warning text-uppercase mb-1">
                      Expiring Soon
                    </div>
                    <div className="h5 mb-0 font-weight-bold text-gray-800">
                      {stats.expiringSoon}
                    </div>
                  </div>
                  <div className="col-auto">
                    <i className="fas fa-exclamation-triangle fa-2x text-gray-300"></i>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="col-xl-3 col-md-6 mb-4">
            <div className="card border-left-danger shadow h-100 py-2">
              <div className="card-body">
                <div className="row no-gutters align-items-center">
                  <div className="col mr-2">
                    <div className="text-xs font-weight-bold text-danger text-uppercase mb-1">
                      Expired Notices
                    </div>
                    <div className="h5 mb-0 font-weight-bold text-gray-800">
                      {stats.expired}
                    </div>
                  </div>
                  <div className="col-auto">
                    <i className="fas fa-times-circle fa-2x text-gray-300"></i>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="card mb-3">
          <div className="card-body">
            <div className="row gx-2 gy-2 align-items-center">
              <div className="col-md-3">
                <input
                  className="form-control"
                  placeholder="Search title or note..."
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                />
              </div>

              <div className="col-md-2">
                <div className="form-check">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="showExpired"
                    checked={showExpired}
                    onChange={(e) => setShowExpired(e.target.checked)}
                  />
                  <label className="form-check-label" htmlFor="showExpired">
                    Show Expired
                  </label>
                </div>
              </div>

              <div className="col-md-2">
                <select
                  className="form-select"
                  value={dateFilter}
                  onChange={(e) => {
                    setDateFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">All Time</option>
                  <option value="today">Today</option>
                  <option value="week">Last 7 Days</option>
                  <option value="month">Last 30 Days</option>
                  <option value="year">Last Year</option>
                </select>
              </div>

              <div className="col-md-2">
                <select
                  className="form-select"
                  value={yearFilter}
                  onChange={(e) => {
                    setYearFilter(e.target.value);
                    setMonthFilter("");
                    setPage(1);
                  }}
                >
                  <option value="">All Years</option>
                  {years.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-md-2">
                <select
                  className="form-select"
                  value={monthFilter}
                  onChange={(e) => {
                    setMonthFilter(e.target.value);
                    setPage(1);
                  }}
                  disabled={!yearFilter}
                >
                  {months.map((month) => (
                    <option key={month.value} value={month.value}>
                      {month.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-md-1">
                <button
                  className="btn btn-outline-secondary w-100"
                  onClick={resetFilters}
                  title="Reset all filters"
                >
                  <i data-feather="refresh-ccw" />
                </button>
              </div>
            </div>

            <div className="row mt-3">
              <div className="col-md-2">
                <select
                  className="form-select"
                  value={limit}
                  onChange={(e) => setLimit(Number(e.target.value))}
                >
                  <option value={5}>5 per page</option>
                  <option value={10}>10 per page</option>
                  <option value={25}>25 per page</option>
                  <option value={50}>50 per page</option>
                </select>
              </div>
              <div className="col-md-10 text-end">
                <button
                  className="btn btn-outline-secondary me-2"
                  onClick={() => selectAllVisible()}
                >
                  Select all visible
                </button>
                <button
                  className="btn btn-outline-secondary"
                  onClick={() => clearSelection()}
                >
                  Clear selection
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="card mb-4">
          <div className="card-body p-0">
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead className="table-light">
                  <tr>
                    <th style={{ width: 36 }}>
                      <input
                        type="checkbox"
                        checked={
                          visibleNotices.length > 0 &&
                          selected.size === visibleNotices.length
                        }
                        onChange={(e) =>
                          e.target.checked
                            ? selectAllVisible()
                            : clearSelection()
                        }
                      />
                    </th>
                    <th>Title</th>
                    <th>Note Preview</th>
                    <th>Notice Attachment</th>
                    <th>Type</th>
                    <th>Valid Till</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading || listLoading ? (
                    <tr>
                      <td colSpan="8" className="text-center py-4">
                        <LoadingSpinner /> Loading...
                      </td>
                    </tr>
                  ) : visibleNotices.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="text-center py-4">
                        No notices found
                      </td>
                    </tr>
                  ) : (
                    visibleNotices.map((n) => {
                      const attachmentType = inferType(n.doc_url || "");
                      const status = getNoticeStatus(n);

                      return (
                        <tr key={n.id}>
                          <td>
                            <input
                              type="checkbox"
                              checked={selected.has(n.id)}
                              onChange={() => toggleSelect(n.id)}
                            />
                          </td>
                          <td>
                            <div
                              style={{
                                fontWeight: 600,
                                cursor: "pointer",
                                display: "flex",
                                alignItems: "center",
                                gap: "8px",
                              }}
                              onClick={() => openNoticeViewer(n)}
                              className="text-primary"
                            >
                              <i
                                data-feather="file-text"
                                style={{ width: "16px", height: "16px" }}
                              />
                              {n.title}
                            </div>
                          </td>
                          <td>
                            <div className="small text-muted">
                              {n.notice_note ? (
                                <span
                                  title={stripHtmlAndTruncate(
                                    n.notice_note,
                                    200,
                                  )}
                                >
                                  {stripHtmlAndTruncate(n.notice_note, 60)}
                                </span>
                              ) : (
                                <span className="fst-italic">No note</span>
                              )}
                            </div>
                          </td>
                          <td>
                            {n.doc_url ? (
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "8px",
                                }}
                              >
                                {attachmentType === "image" ? (
                                  <img
                                    src={n.doc_url}
                                    alt={n.title || "attachment"}
                                    className="file-preview"
                                    style={{
                                      width: 60,
                                      height: 40,
                                      objectFit: "cover",
                                    }}
                                    onClick={() =>
                                      openViewer(n.doc_url, n.title)
                                    }
                                  />
                                ) : attachmentType === "pdf" ? (
                                  <div className="d-flex align-items-center gap-2">
                                    <i
                                      data-feather="file-text"
                                      className="text-danger"
                                      style={{ width: "20px", height: "20px" }}
                                    />
                                    <span className="small">PDF</span>
                                  </div>
                                ) : attachmentType === "doc" ? (
                                  <div className="d-flex align-items-center gap-2">
                                    <i
                                      data-feather="file"
                                      className="text-primary"
                                      style={{ width: "20px", height: "20px" }}
                                    />
                                    <span className="small">Document</span>
                                  </div>
                                ) : (
                                  <div className="d-flex align-items-center gap-2">
                                    <i
                                      data-feather="link"
                                      className="text-secondary"
                                      style={{ width: "20px", height: "20px" }}
                                    />
                                    <span className="small">Link</span>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-muted fst-italic">
                                No attachment
                              </span>
                            )}
                          </td>
                          <td>
                            <span
                              className={`badge bg-${n.notice_type === "url" ? "info" : n.notice_type === "text" ? "secondary" : "primary"}`}
                            >
                              {String(n.notice_type ?? "file").toUpperCase()}
                            </span>
                          </td>
                          <td>
                            {n.valid_till ? (
                              new Date(n.valid_till).toLocaleDateString()
                            ) : (
                              <span className="text-muted fst-italic">
                                Not set
                              </span>
                            )}
                          </td>
                          <td>
                            {status === "expired" ? (
                              <span className="badge bg-danger">Expired</span>
                            ) : status === "expiring_soon" ? (
                              <span className="badge bg-warning">
                                Expiring Soon
                              </span>
                            ) : (
                              <span className="badge bg-success">Active</span>
                            )}
                          </td>
                          <td>
                            <div className="d-flex gap-1">
                              <button
                                className="btn btn-sm btn-light text-primary"
                                title="View Details"
                                onClick={() => openNoticeViewer(n)}
                              >
                                <i data-feather="eye" />
                              </button>
                              <button
                                className="btn btn-sm btn-light"
                                title="Edit"
                                onClick={() => openEdit(n)}
                              >
                                <i data-feather="edit" />
                              </button>
                              <button
                                className="btn btn-sm btn-light text-danger"
                                title="Delete"
                                onClick={() => onDelete(n.id)}
                              >
                                <i data-feather="trash-2" />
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
                {Math.min(page * limit, filtered.length)} of {filtered.length}
                {filtered.length !== allNotices.length &&
                  ` (filtered from ${allNotices.length} total)`}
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
      </div>

      {/* create/edit modal */}
      <Modal
        open={modalOpen}
        title={editing ? `Edit: ${editing.title}` : "Add Notice"}
        onClose={() => setModalOpen(false)}
        size="lg"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setModalOpen(false)}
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
                  "Create notice"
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
                value={form.title}
                onChange={(e) =>
                  setForm((s) => ({ ...s, title: e.target.value }))
                }
              />
            </div>

            {form.notice_type === "url" ? (
              <div className="col-md-12 mb-3">
                <label className="small mb-1">URL</label>
                <input
                  className="form-control"
                  value={form.doc_url}
                  onChange={(e) =>
                    setForm((s) => ({ ...s, doc_url: e.target.value }))
                  }
                  placeholder="https://..."
                />
              </div>
            ) : (
              <>
                <div className="col-md-12 mb-3">
                  <label className="small mb-1">Note / File description</label>
                  <RichTextEditor
                    value={form.notice_note}
                    onChange={(content) =>
                      setForm((s) => ({ ...s, notice_note: content }))
                    }
                  />
                </div>

                <div className="col-md-8 mb-3">
                  <label className="small mb-1">
                    Upload file (pdf / image) – optional if note is provided
                  </label>
                  <input
                    ref={fileRef}
                    className="form-control form-control-sm"
                    type="file"
                    onChange={handleFileChange}
                  />
                </div>

                <div className="col-md-4 mb-3">
                  <label className="small mb-1">Preview</label>
                  <div>
                    {previewUrl ? (
                      (() => {
                        const isImage = /\.(jpe?g|png|gif|bmp|webp)$/i.test(
                          previewUrl,
                        );
                        const isPdf = /\.pdf(\#.*|\?.*)?$/i.test(previewUrl);
                        if (isImage) {
                          return (
                            <img
                              src={previewUrl}
                              alt="preview"
                              className="file-preview"
                              onClick={() =>
                                openViewer(previewUrl, form.title || "Preview")
                              }
                              style={{ width: 140, height: 96 }}
                            />
                          );
                        }
                        if (isPdf) {
                          return (
                            <div>
                              <button
                                className="btn btn-sm btn-outline-danger"
                                onClick={() =>
                                  openViewer(
                                    previewUrl,
                                    form.title || "Preview",
                                  )
                                }
                                type="button"
                              >
                                <i data-feather="file-text" className="me-1" />{" "}
                                Preview PDF
                              </button>
                            </div>
                          );
                        }
                        return (
                          <a
                            href={previewUrl}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => {
                              e.preventDefault();
                              openViewer(previewUrl, form.title || "Preview");
                            }}
                          >
                            Open file
                          </a>
                        );
                      })()
                    ) : editing &&
                      editing.notice_type === "file" &&
                      editing.doc_url ? (
                      <div>
                        <a
                          href="#!"
                          onClick={(e) => {
                            e.preventDefault();
                            openViewer(
                              editing.doc_url,
                              editing.title || "Preview",
                            );
                          }}
                        >
                          Open existing file
                        </a>
                      </div>
                    ) : (
                      <div style={{ color: "#888" }}>No file</div>
                    )}
                  </div>
                </div>
              </>
            )}

            <div className="col-md-6 mb-3">
              <label className="small mb-1">Valid till (optional)</label>
              <input
                type="datetime-local"
                className="form-control"
                value={form.valid_till}
                onChange={(e) =>
                  setForm((s) => ({ ...s, valid_till: e.target.value }))
                }
              />
            </div>

            {/* show upload progress as a thin bar */}
            {uploadProgress > 0 && uploadProgress < 100 && (
              <div className="col-12 mb-3">
                <label className="small mb-1">Upload progress</label>
                <div className="progress" style={{ height: 8 }}>
                  <div
                    className="progress-bar"
                    role="progressbar"
                    style={{ width: `${uploadProgress}%` }}
                    aria-valuenow={uploadProgress}
                    aria-valuemin="0"
                    aria-valuemax="100"
                  />
                </div>
              </div>
            )}
          </div>
        </form>
      </Modal>

      {/* Notice Viewer Modal */}
      <NoticeViewerModal
        open={viewNoticeModalOpen}
        notice={currentNotice}
        onClose={closeNoticeViewer}
      />

      {/* media viewer */}
      <MediaViewer
        open={viewerOpen}
        src={viewerSrc}
        title={viewerTitle}
        onClose={closeViewer}
      />
    </main>
  );
}
