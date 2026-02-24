// Notices.jsx
import React, { useEffect, useMemo, useState } from "react";
import feather from "feather-icons";
import useNotice from "../hooks/useNotice";
import NoticeViewerModal from "../components/NoticeViewerModal";
import MediaViewer from "../components/MediaViewer";

// Small spinner (keeps original look, independent of Bootstrap)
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

// Formatting helpers
const formatDate = (iso) => {
  if (!iso) return "-";
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, {
      day: "numeric",
      month: "long",
      year: "numeric",
    }); // e.g. 1 December 2026
  } catch {
    return "-";
  }
};

const formatTime = (iso) => {
  if (!iso) return "-";
  try {
    const d = new Date(iso);
    // produce "4:00 pm" style
    return d
      .toLocaleTimeString(undefined, {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      })
      .toLowerCase();
  } catch {
    return "-";
  }
};

export default function Notices() {
  const { listNotices, listLoading } = useNotice();

  const [allNotices, setAllNotices] = useState([]);
  const [loading, setLoading] = useState(false);

  // filters and paging
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [showExpired, setShowExpired] = useState(false);
  const [dateFilter, setDateFilter] = useState("all");
  const [yearFilter, setYearFilter] = useState("");
  const [monthFilter, setMonthFilter] = useState("");

  // viewer state
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerSrc, setViewerSrc] = useState(null);
  const [viewerTitle, setViewerTitle] = useState(null);

  // Notice viewer modal state
  const [viewNoticeModalOpen, setViewNoticeModalOpen] = useState(false);
  const [currentNotice, setCurrentNotice] = useState(null);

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

  useEffect(() => {
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // run feather replace when notices change (re-render icons)
  useEffect(() => {
    feather && feather.replace();
  }, [allNotices]);

  // expose simple viewer on window for other components if needed
  useEffect(() => {
    window.openViewerReadOnly = (src, title) => {
      if (!src) return;
      setViewerSrc(src);
      setViewerTitle(title || "Preview");
      setViewerOpen(true);
    };
    return () => delete window.openViewerReadOnly;
  }, []);

  // --- FIX: Define window.openViewer so the preview button in NoticeViewerModal works ---
  useEffect(() => {
    window.openViewer = (src, title) => {
      if (!src) return;
      setViewerSrc(src);
      setViewerTitle(title || "Preview");
      setViewerOpen(true);
    };
    return () => delete window.openViewer;
  }, []);
  // ------------------------------------------------------------------------------------

  async function loadList() {
    setLoading(true);
    try {
      const res = await listNotices();
      const rows = Array.isArray(res) ? res : (res?.data ?? []);
      setAllNotices(rows);
      setPage(1);
    } catch (err) {
      console.error("Failed to load notices", err);
    } finally {
      setLoading(false);
    }
  }

  // helpers
  const isExpired = (notice) => {
    if (!notice?.valid_till) return false;
    const validTill = new Date(notice.valid_till);
    const now = new Date();
    return validTill < now;
  };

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

  const stripHtmlAndTruncate = (html, maxLength = 80) => {
    if (!html) return "";
    const tmp = document.createElement("div");
    tmp.innerHTML = html;
    const text = tmp.textContent || tmp.innerText || "";
    return text.length > maxLength
      ? text.substring(0, maxLength) + "..."
      : text;
  };

  // filtered list
  const filtered = useMemo(() => {
    let list = allNotices || [];
    const q = (query || "").trim().toLowerCase();
    if (q) {
      list = list.filter((n) => {
        const title = n.title ? String(n.title).toLowerCase() : "";
        const note = n.notice_note ? String(n.notice_note).toLowerCase() : "";
        const url = n.doc_url ? String(n.doc_url).toLowerCase() : "";
        const noteText = note.replace(/<[^>]*>/g, "");
        return title.includes(q) || noteText.includes(q) || url.includes(q);
      });
    }

    if (!showExpired) {
      list = list.filter((n) => !isExpired(n));
    }

    const now = new Date();
    if (dateFilter !== "all") {
      list = list.filter((notice) => {
        const createdAt = notice.created_at
          ? new Date(notice.created_at)
          : new Date();
        switch (dateFilter) {
          case "today":
            return createdAt.toDateString() === now.toDateString();
          case "week": {
            const weekAgo = new Date();
            weekAgo.setDate(now.getDate() - 7);
            return createdAt >= weekAgo;
          }
          case "month": {
            const monthAgo = new Date();
            monthAgo.setMonth(now.getMonth() - 1);
            return createdAt >= monthAgo;
          }
          case "year": {
            const yearAgo = new Date();
            yearAgo.setFullYear(now.getFullYear() - 1);
            return createdAt >= yearAgo;
          }
          default:
            return true;
        }
      });
    }

    if (yearFilter) {
      list = list.filter((n) => {
        const createdAt = n.created_at ? new Date(n.created_at) : new Date();
        return createdAt.getFullYear().toString() === yearFilter;
      });
    }

    if (monthFilter && yearFilter) {
      list = list.filter((n) => {
        const createdAt = n.created_at ? new Date(n.created_at) : new Date();
        const month = (createdAt.getMonth() + 1).toString().padStart(2, "0");
        return month === monthFilter;
      });
    }

    return list;
  }, [allNotices, query, showExpired, dateFilter, yearFilter, monthFilter]);

  const pages = Math.max(1, Math.ceil(filtered.length / limit));
  const visibleNotices = useMemo(() => {
    const start = (page - 1) * limit;
    return filtered.slice(start, start + limit);
  }, [filtered, page, limit]);

  const openViewer = (src, title) => {
    if (!src) return;
    setViewerSrc(src);
    setViewerTitle(title || "Preview");
    setViewerOpen(true);
  };

  const closeViewer = () => setViewerOpen(false);

  const openNoticeViewer = (notice) => {
    setCurrentNotice(notice);
    setViewNoticeModalOpen(true);
  };
  const closeNoticeViewer = () => setViewNoticeModalOpen(false);

  return (
    <main className="container-fluid px-4">
      {/* Header */}
      <div className="page-header page-header-compact page-header-light border-bottom bg-white mb-4">
        <div className="d-flex align-items-center justify-content-between py-3 mx-5">
          <div>
            <h1 className="h4 mb-0 d-flex align-items-center">
              <i data-feather="file-text" className="me-2" />
              Notices
            </h1>
            <div className="small text-muted">
              Browse and preview notices (read-only)
            </div>
          </div>

          <div>
            <button className="btn btn-sm btn-light" onClick={() => loadList()}>
              <i className="me-1" data-feather="refresh-cw" /> Refresh
            </button>
          </div>
        </div>
      </div>
      {/* Filters Row (full width) */}
      <div className="row mb-4">
        <div className="col-12">
          <div className="card shadow-sm">
            <div className="card-body">
              <div className="row g-2 align-items-center">
                <div className="col-md-4">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Search title, note or URL..."
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>

                <div className="col-md-8">
                  <div className="row g-2 align-items-center">
                    <div className="col-6 col-md-3">
                      <select
                        className="form-select form-select-sm"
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

                    <div className="col-6 col-md-2">
                      <select
                        className="form-select form-select-sm"
                        value={yearFilter}
                        onChange={(e) => {
                          setYearFilter(e.target.value);
                          setMonthFilter("");
                          setPage(1);
                        }}
                      >
                        <option value="">All Years</option>
                        {years.map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-6 col-md-2">
                      <select
                        className="form-select form-select-sm"
                        value={monthFilter}
                        onChange={(e) => {
                          setMonthFilter(e.target.value);
                          setPage(1);
                        }}
                        disabled={!yearFilter}
                      >
                        {months.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-6 col-md-2">
                      <select
                        className="form-select form-select-sm"
                        value={limit}
                        onChange={(e) => {
                          setLimit(Number(e.target.value));
                          setPage(1);
                        }}
                      >
                        <option value={5}>5 / page</option>
                        <option value={10}>10 / page</option>
                        <option value={25}>25 / page</option>
                        <option value={50}>50 / page</option>
                      </select>
                    </div>

                    <div className="col-6 col-md-3 d-flex align-items-center gap-2">
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        title="Reset filters"
                        onClick={() => {
                          setQuery("");
                          setShowExpired(false);
                          setDateFilter("all");
                          setYearFilter("");
                          setMonthFilter("");
                          setPage(1);
                        }}
                      >
                        <i data-feather="refresh-ccw" />
                        Clear
                      </button>

                      <div className="ms-auto small text-muted d-none d-md-inline">
                        {loading || listLoading ? (
                          <span>
                            <LoadingSpinner size={14} /> Loading...
                          </span>
                        ) : (
                          <span>
                            Showing {(page - 1) * limit + 1} -{" "}
                            {Math.min(page * limit, filtered.length)} of{" "}
                            {filtered.length}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* mobile summary below filters */}
                  <div className="mt-2 d-md-none small text-muted">
                    {loading || listLoading ? (
                      <span>
                        <LoadingSpinner size={14} /> Loading...
                      </span>
                    ) : (
                      <span>
                        Showing {(page - 1) * limit + 1} -{" "}
                        {Math.min(page * limit, filtered.length)} of{" "}
                        {filtered.length}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>{" "}
      {/* end filters row */}
      {/* Notices table */}
      <div className="card mb-4 shadow-sm">
        <div className="card-body p-0">
          <div className="table-responsive">
            <table className="table table-hover mb-0 align-middle">
              <thead className="table-light">
                <tr>
                  <th style={{ minWidth: 260 }}>Title</th>
                  <th>Note</th>
                  <th style={{ width: 140 }}>Attachment</th>
                  <th style={{ width: 110 }}>Type</th>
                  <th style={{ width: 180 }}>Valid Till</th>
                  <th style={{ width: 110 }}>Actions</th>
                </tr>
              </thead>

              <tbody>
                {loading || listLoading ? (
                  <tr>
                    <td colSpan="6" className="text-center py-5">
                      <LoadingSpinner /> Loading...
                    </td>
                  </tr>
                ) : visibleNotices.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="text-center py-5 text-muted">
                      No notices found
                    </td>
                  </tr>
                ) : (
                  visibleNotices.map((n) => {
                    const attachmentType = inferType(n.doc_url || "");
                    const expired = isExpired(n);
                    return (
                      <tr key={n.id} className={expired ? "text-muted" : ""}>
                        <td style={{ verticalAlign: "middle" }}>
                          <div className="d-flex align-items-start">
                            <div className="me-3 mt-1">
                              <i data-feather="file-text" />
                            </div>
                            <div>
                              <div
                                style={{ cursor: "pointer" }}
                                className={`fw-medium ${expired ? "text-secondary" : "text-primary"}`}
                                onClick={() => openNoticeViewer(n)}
                              >
                                {n.title}
                              </div>
                              <div className="small text-muted">
                                {n.created_at ? formatDate(n.created_at) : "-"}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td>
                          {n.notice_note ? (
                            <div className="small text-muted">
                              {stripHtmlAndTruncate(n.notice_note, 120)}
                            </div>
                          ) : (
                            <em className="text-muted small">No note</em>
                          )}
                        </td>

                        <td>
                          {n.doc_url ? (
                            attachmentType === "image" ? (
                              <img
                                src={n.doc_url}
                                alt={n.title || "attachment"}
                                style={{
                                  width: 120,
                                  height: 72,
                                  objectFit: "cover",
                                  borderRadius: 6,
                                  cursor: "pointer",
                                }}
                                onClick={() => openViewer(n.doc_url, n.title)}
                              />
                            ) : attachmentType === "pdf" ? (
                              <div className="d-flex align-items-center small text-muted">
                                <i data-feather="file-text" className="me-2" />{" "}
                                PDF
                              </div>
                            ) : attachmentType === "doc" ? (
                              <div className="d-flex align-items-center small text-muted">
                                <i data-feather="file" className="me-2" />{" "}
                                Document
                              </div>
                            ) : (
                              <div className="d-flex align-items-center small text-muted">
                                <i data-feather="link" className="me-2" /> Link
                              </div>
                            )
                          ) : (
                            <span className="text-muted small">
                              No attachment
                            </span>
                          )}
                        </td>

                        <td>
                          <span className="badge bg-light text-dark">
                            {String(n.notice_type ?? "file").toUpperCase()}
                          </span>
                        </td>

                        <td>
                          {n.valid_till ? (
                            <div>
                              <div className="small">
                                {formatDate(n.valid_till)}
                              </div>
                              <div className="small text-muted">
                                {formatTime(n.valid_till)}
                              </div>
                            </div>
                          ) : (
                            <div className="small text-muted">
                              <em>Not set</em>
                            </div>
                          )}
                        </td>

                        <td>
                          <div className="d-flex">
                            <button
                              className="btn btn-sm btn-light me-1"
                              title="View details"
                              onClick={() => openNoticeViewer(n)}
                            >
                              <i data-feather="eye" />
                            </button>

                            <button
                              className="btn btn-sm btn-light"
                              title="Open attachment"
                              onClick={() =>
                                n.doc_url && openViewer(n.doc_url, n.title)
                              }
                              disabled={!n.doc_url}
                            >
                              <i data-feather="external-link" />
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

          {/* Footer (pagination + summary) */}
          <div className="d-flex justify-content-between align-items-center p-3 border-top bg-light">
            <div className="small text-muted">
              Showing {(page - 1) * limit + 1} -{" "}
              {Math.min(page * limit, filtered.length)} of {filtered.length}
            </div>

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

                <li className={`page-item ${page >= pages ? "disabled" : ""}`}>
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
      {/* Viewer modals */}
      <NoticeViewerModal
        open={viewNoticeModalOpen}
        notice={currentNotice}
        onClose={closeNoticeViewer}
      />
      <MediaViewer
        open={viewerOpen}
        src={viewerSrc}
        title={viewerTitle}
        onClose={closeViewer}
      />
    </main>
  );
}
