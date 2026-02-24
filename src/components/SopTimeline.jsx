// src/components/SopTimeline.jsx
import React, { useMemo, useState, useEffect, useCallback } from "react";

/**
 * SopTimeline.jsx
 *
 * - Minimal, modern timeline (Years -> Months -> Dates -> Files)
 * - Uses a small MediaViewer component for previews (images, video, pdf)
 * - Open (or clicking filename or icon) opens the MediaViewer
 *
 * Version calculation:
 * - Latest file gets the SOP version from database (e.g., "4.0")
 * - Previous files show decremented version numbers (e.g., 3.0, 2.0, 1.0)
 * - Each SOP maintains its own version sequence
 */

/* ------------------------- Small Icon helpers ------------------------- */
const Icon = ({ name, size = 18 }) => {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };
  const icons = {
    calendar: (
      <svg {...common}>
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
    file: (
      <svg {...common}>
        <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
        <polyline points="13 2 13 9 20 9" />
      </svg>
    ),
    image: (
      <svg {...common}>
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <polyline points="21 15 16 10 5 21" />
      </svg>
    ),
    video: (
      <svg {...common}>
        <polygon points="23 7 16 12 23 17 23 7" />
        <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
      </svg>
    ),
    pdf: (
      <svg {...common}>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
      </svg>
    ),
    close: (
      <svg {...common}>
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    ),
    chevron: (
      <svg {...common}>
        <polyline points="6 9 12 15 18 9" />
      </svg>
    ),
    eye: (
      <svg {...common}>
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    ),
  };
  return icons[name] || icons.file;
};

/* ------------------------- Small date/time helpers ------------------------- */
const formatDatePretty = (iso) => {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const formatTime = (dateString) => {
  if (!dateString) return "";
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }); // e.g. "2:00 PM"
};

const formatDateTime = (dateString) => {
  if (!dateString) return "";
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "";
  const dateStr = date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const timeStr = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return `${dateStr} · ${timeStr}`;
};

/* ------------------------- MediaViewer component ------------------------- */
function MediaViewer({ file, onClose }) {
  const url = file?.doc_url || file?.file_url || file?.url || "";
  const ext = (
    url.split("?")[0].split("#")[0].split(".").pop() || ""
  ).toLowerCase();

  useEffect(() => {
    if (!file) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [file, onClose]);

  if (!file) return null;

  const createdAt = file.created_at || file.timestamp || null;

  return (
    <div
      className="mv-overlay"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div className="mv-panel" onClick={(e) => e.stopPropagation()}>
        <div className="mv-header">
          <div className="mv-title">
            <div className="mv-icon" aria-hidden>
              {["png", "jpg", "jpeg", "gif", "webp", "bmp"].includes(ext) ? (
                <Icon name="image" />
              ) : ["mp4", "webm", "m4v"].includes(ext) ? (
                <Icon name="video" />
              ) : ext === "pdf" ? (
                <Icon name="pdf" />
              ) : (
                <Icon name="file" />
              )}
            </div>
            <div className="mv-name-group">
              <div className="mv-name">
                {file.doc_name || file.file_name || "Untitled file"}
              </div>
              <div className="mv-sub">
                {createdAt
                  ? formatDateTime(createdAt)
                  : ext
                    ? ext.toUpperCase()
                    : "Unknown"}
              </div>
            </div>
          </div>

          <button
            className="mv-close"
            onClick={onClose}
            aria-label="Close preview"
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="mv-body">
          {!url && (
            <div className="mv-empty">No preview available for this file.</div>
          )}

          {url &&
            ["png", "jpg", "jpeg", "gif", "webp", "bmp"].includes(ext) && (
              <img
                src={url}
                alt={file.doc_name || file.file_name || "preview"}
                className="mv-media-image"
              />
            )}

          {url && ["mp4", "webm", "m4v"].includes(ext) && (
            <video controls src={url} className="mv-media-video" />
          )}

          {url && ext === "pdf" && (
            <iframe title="pdf-preview" src={url} className="mv-media-pdf" />
          )}

          {url &&
            ![
              "png",
              "jpg",
              "jpeg",
              "gif",
              "webp",
              "bmp",
              "mp4",
              "webm",
              "m4v",
              "pdf",
            ].includes(ext) && (
              <div className="mv-unsupported">
                <div>No inline preview for this file type.</div>
                <a
                  className="mv-open"
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open in new tab
                </a>
              </div>
            )}
        </div>

        <div className="mv-footer">
          <div className="mv-meta">
            {file.file_size
              ? `${(file.file_size / 1024 / 1024).toFixed(2)} MB`
              : ""}
          </div>
          <div className="mv-actions">
            {url && (
              <button
                className="mv-btn"
                onClick={() => window.open(url, "_blank", "noopener")}
              >
                Open
              </button>
            )}
            <button className="mv-btn mv-btn-close" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>

      <style>{`
        .mv-overlay { position: fixed; inset:0; background: rgba(2,6,23,0.55); display:flex; align-items:center; justify-content:center; z-index: 9999; padding: 20px; }
        .mv-panel { width: 100%; max-width: 960px; max-height: 90vh; background: #fff; border-radius: 12px; overflow: hidden; display:flex; flex-direction:column; box-shadow: 0 18px 60px rgba(15,23,42,0.2); }
        .mv-header { display:flex; align-items:center; justify-content:space-between; padding: 14px 16px; border-bottom: 1px solid #eef2ff; }
        .mv-title { display:flex; align-items:center; gap:12px; }
        .mv-icon { width: 36px; height: 36px; display:flex; align-items:center; justify-content:center; border-radius:8px; background:#f8fafc; border:1px solid #eef2ff; }
        .mv-name-group { display:flex; flex-direction:column; }
        .mv-name { font-weight:700; font-size:15px; }
        .mv-sub { color:#6b7280; font-size:13px; margin-top:3px; }
        .mv-close { background:transparent; border:none; cursor:pointer; padding:8px; border-radius:8px; }
        .mv-body { padding: 18px; display:flex; align-items:center; justify-content:center; flex:1; overflow:auto; min-height:240px; }
        .mv-media-image { max-width:100%; max-height:70vh; border-radius:8px; }
        .mv-media-video { width:100%; max-height:70vh; border-radius:8px; background:#000; }
        .mv-media-pdf { width:100%; height:70vh; border: none; border-radius:8px; }
        .mv-unsupported { display:flex; flex-direction:column; gap:12px; align-items:center; justify-content:center; }
        .mv-open { color:#2563eb; font-weight:700; text-decoration:none; }
        .mv-footer { display:flex; justify-content:space-between; align-items:center; padding:12px 16px; border-top: 1px solid #eef2ff; }
        .mv-meta { color:#6b7280; font-size:13px; }
        .mv-actions { display:flex; gap:8px; }
        .mv-btn { background:#2563eb; color:#fff; border:none; padding:8px 12px; border-radius:8px; cursor:pointer; font-weight:600; }
        .mv-btn-close { background:transparent; color:#0f172a; border: 1px solid #e6eefc; }
        @media (max-width: 720px) {
          .mv-panel { max-width: 98%; }
          .mv-body { padding: 12px; }
        }
      `}</style>
    </div>
  );
}

/* ------------------------- Timeline component ------------------------- */
export default function SopTimeline({ sops = [], onViewSop, onUploadSop }) {
  const [expandedYears, setExpandedYears] = useState({});
  const [selectedYear, setSelectedYear] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(null);
  const [viewerFile, setViewerFile] = useState(null);

  // Helper to parse version numbers
  const parseVersion = (versionStr) => {
    if (!versionStr) return 1;
    const match = versionStr.toString().match(/(\d+(?:\.\d+)?)/);
    return match ? parseFloat(match[1]) : 1;
  };

  // Helper to format version as "vX.0"
  const formatVersion = (versionNum) => {
    return `v${parseFloat(versionNum).toFixed(1)}`;
  };

  // Build timeline with proper version calculation
  const timeline = useMemo(() => {
    const years = {};

    // Process each SOP and its files
    sops.forEach((sop) => {
      const sopFiles = Array.isArray(sop.files) ? sop.files.slice() : [];
      if (sopFiles.length === 0) return;

      // Sort files by date (newest first)
      const sortedFiles = sopFiles.sort((a, b) => {
        const t1 = new Date(a.created_at || a.timestamp || 0).getTime();
        const t2 = new Date(b.created_at || b.timestamp || 0).getTime();
        return t2 - t1; // descending
      });

      // Get SOP version from database
      const sopVersion = parseVersion(sop.version || "1.0");

      // Assign versions to files
      // Latest file gets the SOP version, previous files get decremented versions
      const filesWithVersions = sortedFiles.map((file, index) => {
        // Calculate version: latest file gets sopVersion, then decrement for older files
        let versionNum = sopVersion - index;
        // Ensure version doesn't go below 1.0
        versionNum = Math.max(versionNum, 1);

        return {
          ...file,
          _sopId: sop.id,
          _sopTitle: sop.title || "Untitled SOP",
          _sopVersion: sop.version || "1.0",
          _computedVersion: formatVersion(versionNum),
          _isLatest: index === 0, // Mark latest file
        };
      });

      // Add files to timeline by date
      filesWithVersions.forEach((file) => {
        const dateStr = file.created_at || file.timestamp;
        if (!dateStr) return;

        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return;

        const year = String(d.getFullYear());
        const month = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        const iso = `${year}-${month}-${day}`;

        if (!years[year]) years[year] = { count: 0, months: {} };
        if (!years[year].months[month])
          years[year].months[month] = { count: 0, dates: {} };

        years[year].count += 1;
        years[year].months[month].count += 1;

        if (!years[year].months[month].dates[iso])
          years[year].months[month].dates[iso] = [];
        years[year].months[month].dates[iso].push(file);
      });
    });

    // Sort years, months, and dates in descending order
    const sorted = Object.keys(years)
      .sort((a, b) => parseInt(b) - parseInt(a))
      .reduce((acc, y) => {
        const months = years[y].months;
        const sortedMonths = Object.keys(months)
          .sort((a, b) => parseInt(b) - parseInt(a))
          .reduce((mAcc, m) => {
            const dates = months[m].dates;
            const sortedDates = Object.keys(dates)
              .sort((a, b) => (a < b ? 1 : -1))
              .reduce((dAcc, d) => {
                dAcc[d] = dates[d];
                return dAcc;
              }, {});
            mAcc[m] = { count: months[m].count, dates: sortedDates };
            return mAcc;
          }, {});
        acc[y] = { count: years[y].count, months: sortedMonths };
        return acc;
      }, {});
    return sorted;
  }, [sops]);

  // Set default selected year
  useEffect(() => {
    const years = Object.keys(timeline);
    if (!selectedYear && years.length) {
      setSelectedYear(years[0]);
      setExpandedYears({ [years[0]]: true });
    }
  }, [timeline, selectedYear]);

  // Reset selected month when year changes
  useEffect(() => setSelectedMonth(null), [selectedYear]);

  // Get month name
  const monthName = (mm) =>
    new Date(`${mm}-01-2000`).toLocaleString("default", { month: "short" });

  // Helper functions
  const fileUrl = (f) => f?.doc_url || f?.file_url || f?.url || "";
  const extFromUrl = (u) =>
    u ? u.split("?")[0].split("#")[0].split(".").pop().toLowerCase() : "";
  const filesizeToMB = (b) =>
    b || b === 0 ? `${(b / 1024 / 1024).toFixed(2)} MB` : "";

  const openViewer = useCallback((file) => {
    setViewerFile(file);
  }, []);
  const closeViewer = useCallback(() => setViewerFile(null), []);

  const typeEmoji = (ext) => {
    if (!ext) return "📁";
    if (["png", "jpg", "jpeg", "gif", "webp", "bmp"].includes(ext)) return "🖼️";
    if (["mp4", "webm", "m4v"].includes(ext)) return "🎬";
    if (ext === "pdf") return "📄";
    return "📎";
  };

  // Get file icon color
  const getFileIconColor = (fileUrl) => {
    if (!fileUrl) return "#6b7280";
    const extension = fileUrl.split(".").pop().toLowerCase();

    if (["pdf"].includes(extension)) return "#ef4444";
    if (["doc", "docx"].includes(extension)) return "#3b82f6";
    if (["xls", "xlsx"].includes(extension)) return "#10b981";
    if (["ppt", "pptx"].includes(extension)) return "#f59e0b";
    if (["png", "jpg", "jpeg", "gif", "webp", "bmp"].includes(extension))
      return "#8b5cf6";
    if (["mp4", "m4v", "webm", "ogv", "ogg"].includes(extension))
      return "#ec4899";
    return "#6b7280";
  };

  return (
    <div className="st-root">
      <div className="st-inner">
        <aside className="st-sidebar">
          <div className="st-sidebar-header">
            <div>
              <div className="st-title">Timeline</div>
              <div className="st-sub">Files by year & month</div>
            </div>
            <div className="st-total">
              {Object.values(timeline).reduce((s, y) => s + (y.count || 0), 0)}
            </div>
          </div>

          <div className="st-years">
            {Object.keys(timeline).length === 0 && (
              <div className="muted">No file events</div>
            )}
            {Object.entries(timeline).map(([year, ydata]) => {
              const isSelected = selectedYear === year;
              return (
                <div key={year} className="st-year-block">
                  <button
                    className={`st-year-btn ${isSelected ? "selected" : ""}`}
                    onClick={() => {
                      setSelectedYear(year);
                      setExpandedYears((s) => ({ ...s, [year]: !s[year] }));
                      setSelectedMonth(null);
                    }}
                    aria-expanded={!!expandedYears[year]}
                  >
                    <div className="st-year-left">
                      <div className="st-year">{year}</div>
                      <div className="st-year-count">{ydata.count}</div>
                    </div>
                    <div className="st-chevron">
                      {expandedYears[year] ? "▲" : "▾"}
                    </div>
                  </button>

                  {expandedYears[year] && (
                    <div className="st-months">
                      {Object.entries(ydata.months).map(([mm, mdata]) => {
                        const monthSelected =
                          isSelected && selectedMonth === mm;
                        return (
                          <button
                            key={mm}
                            className={`st-month-btn ${monthSelected ? "active" : ""}`}
                            onClick={() => {
                              setSelectedYear(year);
                              setSelectedMonth(mm);
                            }}
                          >
                            <span className="st-month-name">
                              {monthName(mm)}
                            </span>
                            <span className="st-month-count">
                              {mdata.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        <main className="st-main">
          <header className="st-main-header">
            <div>
              <div className="st-main-title">
                {selectedYear && selectedMonth
                  ? `${monthName(selectedMonth)} ${selectedYear}`
                  : selectedYear
                    ? `${selectedYear}`
                    : "Select a year & month"}
              </div>
              <div className="st-main-sub">
                {selectedYear && selectedMonth
                  ? "Files uploaded this month (grouped by date)"
                  : selectedYear
                    ? "Choose a month to view files"
                    : "Choose a year to start"}
              </div>
            </div>
            <div className="st-main-meta muted">
              {selectedYear && selectedMonth
                ? `${timeline[selectedYear]?.months?.[selectedMonth]?.count || 0} files`
                : selectedYear
                  ? `${Object.values(timeline[selectedYear]?.months || {}).reduce((s, m) => s + (m.count || 0), 0)} files`
                  : `${Object.values(timeline).reduce((s, y) => s + (y.count || 0), 0)} total`}
            </div>
          </header>

          <section className="st-content">
            {!selectedYear && <div className="muted">No year selected.</div>}
            {selectedYear && !selectedMonth && (
              <div className="muted">
                Select a month on the left to view files for that month.
              </div>
            )}

            {selectedYear &&
              selectedMonth &&
              (() => {
                const monthData =
                  timeline[selectedYear]?.months?.[selectedMonth];
                if (!monthData)
                  return <div className="muted">No files for this month.</div>;
                return (
                  <div className="st-dates">
                    {Object.entries(monthData.dates).map(([dateIso, files]) => (
                      <article key={dateIso} className="st-date-card">
                        <div className="st-date-header">
                          <div className="st-date-label">
                            {formatDatePretty(dateIso)}
                          </div>
                          <div className="st-date-count">
                            {files.length} file{files.length > 1 ? "s" : ""}
                          </div>
                        </div>

                        <div className="st-file-list">
                          {files.map((f) => {
                            const url = fileUrl(f);
                            const ext =
                              extFromUrl(url) ||
                              (f.file_type || "").toLowerCase();
                            const createdAt =
                              f.created_at || f.timestamp || null;
                            const versionLabel = f._computedVersion || "";
                            const isLatest = f._isLatest;
                            const iconColor = getFileIconColor(url);

                            return (
                              <div
                                key={
                                  f.id ||
                                  `${f._sopId}-${f.created_at || f.timestamp}-${Math.random()}`
                                }
                                className="st-file-row"
                              >
                                <div className="st-file-left">
                                  <div
                                    className="st-file-icon"
                                    style={{
                                      backgroundColor: `${iconColor}15`,
                                    }}
                                    onClick={() => url && openViewer(f)}
                                    role={url ? "button" : undefined}
                                    tabIndex={url ? 0 : undefined}
                                    onKeyDown={(e) => {
                                      if (!url) return;
                                      if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        openViewer(f);
                                      }
                                    }}
                                    aria-label={
                                      url
                                        ? `Open ${f.doc_name || f.file_name}`
                                        : undefined
                                    }
                                  >
                                    <span className="st-file-icon-emoji">
                                      {typeEmoji(ext)}
                                    </span>
                                  </div>
                                  <div className="st-file-info">
                                    <div className="st-file-info-top">
                                      <div
                                        className={`st-file-name ${url ? "clickable" : "no-link"}`}
                                        onClick={() => url && openViewer(f)}
                                      >
                                        {f.doc_name ||
                                          f.file_name ||
                                          "Unnamed file"}
                                      </div>
                                      {versionLabel && (
                                        <div className="st-version-badge">
                                          {versionLabel}
                                          {isLatest && (
                                            <span className="st-latest-badge">
                                              Latest
                                            </span>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                    <div className="st-file-meta muted">
                                      <span className="st-file-sop">
                                        {f._sopTitle}
                                      </span>
                                      {createdAt && (
                                        <span className="st-file-time">
                                          • {formatTime(createdAt)}
                                        </span>
                                      )}
                                      {f.file_size && (
                                        <span className="st-file-size">
                                          • {filesizeToMB(f.file_size)}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="st-file-right">
                                  {url ? (
                                    <button
                                      className="st-open-link"
                                      onClick={() => openViewer(f)}
                                    >
                                      Open
                                    </button>
                                  ) : (
                                    <div className="muted">No URL</div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </article>
                    ))}
                  </div>
                );
              })()}
          </section>
        </main>
      </div>

      {viewerFile && <MediaViewer file={viewerFile} onClose={closeViewer} />}

      {/* ------------------- styles ------------------- */}
      <style>{`
        :root {
          --bg: #f8fafc;
          --card: #fff;
          --muted: #6b7280;
          --accent: #2563eb;
          --soft: rgba(37,99,235,0.08);
          --shadow: 0 10px 30px rgba(15,23,42,0.06);
          --radius: 12px;
        }

        .st-root { padding: 18px; font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial; color: #0f172a; }
        .st-inner { display:flex; gap:18px; align-items:flex-start; }

        /* Sidebar */
        .st-sidebar { width: 220px; min-width:160px; background:var(--card); border-radius: var(--radius); padding:14px; box-shadow: var(--shadow); border: 1px solid #eef2ff; }
        .st-sidebar-header { display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; }
        .st-title { font-weight:700; font-size:15px; }
        .st-sub { font-size:12px; color:var(--muted); }
        .st-total { background:var(--soft); color:var(--accent); padding:6px 10px; border-radius:999px; font-weight:700; font-size:13px; }

        .st-years { display:flex; flex-direction:column; gap:8px; max-height: 58vh; overflow:auto; padding-right:4px; }
        .st-year-block {}
        .st-year-btn { display:flex; justify-content:space-between; align-items:center; width:100%; padding:8px 10px; border-radius:8px; border:none; cursor:pointer; background:transparent; text-align:left; }
        .st-year-btn:hover { background: #fbfdff; }
        .st-year-btn.selected { background: linear-gradient(90deg, rgba(59,130,246,0.08), rgba(99,102,241,0.03)); box-shadow: 0 6px 18px rgba(37,99,235,0.05); }
        .st-year-left { display:flex; gap:10px; align-items:center; }
        .st-year { font-weight:700; font-size:14px; }
        .st-year-count { background:#eef2ff; color:var(--accent); padding:4px 8px; border-radius:999px; font-weight:600; font-size:13px; }

        .st-months { margin-top:8px; padding-left:8px; display:flex; flex-direction:column; gap:6px; }
        .st-month-btn { display:flex; justify-content:space-between; padding:6px 8px; border-radius:8px; border:none; background:transparent; cursor:pointer; }
        .st-month-btn:hover { background:#fbfdff; }
        .st-month-btn.active { background:#f1f5ff; box-shadow:0 6px 12px rgba(59,130,246,0.04); }
        .st-month-name { font-size:13px; font-weight:600; }
        .st-month-count { color:var(--muted); font-size:13px; }

        /* Main */
        .st-main { flex:1; display:flex; flex-direction:column; gap:12px; }
        .st-main-header { display:flex; justify-content:space-between; align-items:flex-end; }
        .st-main-title { font-weight:700; font-size:16px; }
        .st-main-sub { font-size:13px; color:var(--muted); margin-top:4px; }
        .st-main-meta { font-size:13px; color:var(--muted); }

        .st-content { background:var(--card); border-radius: var(--radius); padding:14px; box-shadow: var(--shadow); border: 1px solid #f1f5ff; min-height:220px; max-height:66vh; overflow:auto; }

        .muted { color:var(--muted); font-size:13px; }

        .st-dates { display:flex; flex-direction:column; gap:12px; }
        .st-date-card { border:1px solid #f1f5f9; border-radius:10px; padding:12px; background: linear-gradient(0deg, rgba(255,255,255,0.6), rgba(255,255,255,0.6)); }
        .st-date-header { display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; }
        .st-date-label { font-weight:700; color:#0f172a; }
        .st-date-count { font-size:13px; color:var(--muted); }

        .st-file-list { display:flex; flex-direction:column; gap:8px; }
        .st-file-row { display:flex; justify-content:space-between; align-items:center; padding:8px; border-radius:8px; transition: background .12s ease, transform .08s ease; }
        .st-file-row:hover { background:#fbfdff; transform: translateY(-2px); }
        .st-file-left { display:flex; gap:12px; align-items:center; flex:1; min-width:0; }
        .st-file-icon { width:40px; height:40px; display:flex; align-items:center; justify-content:center; border-radius:8px; cursor:pointer; flex-shrink:0; border:1px solid rgba(0,0,0,0.05); }
        .st-file-icon-emoji { font-size:18px; }
        .st-file-info { flex:1; min-width:0; }
        .st-file-info-top { display:flex; align-items:center; gap:8px; margin-bottom:4px; }
        .st-file-name { font-weight:600; font-size:14px; color:#0f172a; cursor:pointer; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .st-file-name.clickable:hover { text-decoration:underline; }
        .st-file-name.no-link { cursor: default; }
        .st-version-badge { display:inline-flex; align-items:center; gap:4px; background:#e0e7ff; color:#3730a3; padding:2px 8px; border-radius:6px; font-size:12px; font-weight:600; flex-shrink:0; }
        .st-latest-badge { background:#10b981; color:white; padding:1px 6px; border-radius:4px; font-size:10px; font-weight:600; }
        .st-file-meta { display:flex; align-items:center; gap:6px; color:var(--muted); font-size:12px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .st-file-sop { font-weight:500; }
        .st-file-time, .st-file-size { flex-shrink:0; }
        .st-file-right { min-width:80px; text-align:right; flex-shrink:0; }
        .st-open-link { color:var(--accent); font-weight:600; text-decoration:none; padding:6px 12px; border-radius:6px; border: 1px solid rgba(37,99,235,0.1); background: rgba(37,99,235,0.05); cursor: pointer; font-size:13px; transition:all 0.2s; }
        .st-open-link:hover { background: rgba(37,99,235,0.1); }

        @media (max-width: 880px) {
          .st-inner { flex-direction: column; }
          .st-sidebar { width:100%; display:flex; overflow:auto; }
          .st-main { width:100%; }
          .st-file-info-top { flex-wrap:wrap; }
          .st-file-name { max-width:100%; }
        }
        
        @media (max-width: 480px) {
        .st-sidebar { flex-direction:column; }
          .st-file-row { flex-direction:row; align-items:flex-start; gap:8px; }
          .st-file-right { align-self:flex-end; }
          .st-file-meta { flex-wrap:wrap; }
        }
      `}</style>
    </div>
  );
}
