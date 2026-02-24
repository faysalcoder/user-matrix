// src/components/NoticesAlertsDropdown.jsx
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import feather from "feather-icons";
import useNotice from "../hooks/useNotice";
import NoticeViewerModal from "./NoticeViewerModal";

export default function NoticesAlertsDropdown() {
  const { listNotices, listLoading } = useNotice();
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);

  // Count of notices created within last 48 hours (2 days)
  const [recentNoticesCount, setRecentNoticesCount] = useState(0);

  // Notice viewer modal state
  const [viewNoticeModalOpen, setViewNoticeModalOpen] = useState(false);
  const [currentNotice, setCurrentNotice] = useState(null);

  // Helper: check if notice is expired
  const isNoticeExpired = (notice) => {
    if (!notice || !notice.valid_till) return false;
    const validTill = new Date(notice.valid_till);
    const now = new Date();
    return validTill < now;
  };

  // Fetch recent notices
  useEffect(() => {
    fetchNotices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Run feather.replace when notices change
  useEffect(() => {
    feather && feather.replace();
  }, [notices]);

  const fetchNotices = async () => {
    setLoading(true);
    try {
      // ask for a few in case some are expired; we'll filter expired out
      const res = await listNotices({ limit: 10, offset: 0 });

      const arr = Array.isArray(res) ? res : [];

      // Sort by created_at (newest first)
      const sortedNotices = arr.sort(
        (a, b) => new Date(b.created_at) - new Date(a.created_at),
      );

      // Filter out expired notices
      const activeNotices = sortedNotices.filter((n) => !isNoticeExpired(n));

      // Keep only up to 5 most recent active notices
      setNotices(activeNotices.slice(0, 5));

      // Compute how many active notices were created within last 48 hours
      const now = Date.now();
      const twoDaysMs = 48 * 60 * 60 * 1000;
      const recentCount = activeNotices.filter((n) => {
        const created = new Date(n.created_at || n.createdAt || 0).getTime();
        const diff = now - created;
        return diff >= 0 && diff <= twoDaysMs;
      }).length;
      setRecentNoticesCount(recentCount);
    } catch (err) {
      console.error("Failed to fetch notices:", err);
      setRecentNoticesCount(0);
    } finally {
      setLoading(false);
    }
  };

  // Format date for display
  const formatNoticeDate = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);

    const day = date.getDate().toString().padStart(2, "0");
    const month = date.toLocaleString("en-US", { month: "long" });
    const year = date.getFullYear();

    const time = date.toLocaleString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

    return `${day} ${month} ${year} at ${time}`;
  };

  // Get notice icon based on type
  const getNoticeIcon = (notice) => {
    if (notice.notice_type === "url") {
      return "link";
    }

    // Check file type for file notices (many backends use file_url or doc_url)
    const url = (notice.doc_url || notice.file_url || "").toLowerCase();
    if (url.includes(".pdf")) return "file-text";
    if (
      url.includes(".jpg") ||
      url.includes(".jpeg") ||
      url.includes(".png") ||
      url.includes(".gif")
    )
      return "image";
    if (url.includes(".doc") || url.includes(".docx")) return "file";
    if (url.includes(".xls") || url.includes(".xlsx")) return "file-text";

    return "file-text";
  };

  // Get notice background color based on type
  const getNoticeBg = (notice) => {
    if (notice.notice_type === "url") {
      return "bg-info";
    }

    const url = (notice.doc_url || notice.file_url || "").toLowerCase();
    if (url.includes(".pdf")) return "bg-danger";
    if (
      url.includes(".jpg") ||
      url.includes(".jpeg") ||
      url.includes(".png") ||
      url.includes(".gif")
    )
      return "bg-success";

    return "bg-primary";
  };

  // Get status badge (Expired won't be present because we filtered already)
  const getStatusBadge = (notice) => {
    // In case a notice becomes expired after fetch, still safe to show Expired
    if (isNoticeExpired(notice)) {
      return (
        <small className="badge bg-danger bg-opacity-10 text-danger ms-2">
          Expired
        </small>
      );
    }
    return null;
  };

  // Handle notice click
  const handleNoticeClick = (notice) => {
    setCurrentNotice(notice);
    setViewNoticeModalOpen(true);
  };

  // Close notice viewer modal
  const closeNoticeViewer = () => {
    setViewNoticeModalOpen(false);
    setCurrentNotice(null);
  };

  return (
    <>
      <li className="nav-item dropdown no-caret d-none d-sm-block me-3 dropdown-notifications">
        <a
          className="btn btn-icon btn-transparent-dark dropdown-toggle position-relative"
          id="navbarDropdownNotices"
          href="#!"
          role="button"
          data-bs-toggle="dropdown"
          aria-haspopup="true"
          aria-expanded="false"
        >
          <i data-feather="bell"></i>

          {/* show only recent (last 48 hours) notices count; positioned top-right of the button */}
          {recentNoticesCount > 0 && (
            <span
              className="position-absolute translate-middle badge rounded-pill bg-danger"
              style={{
                top: "15px",
                right: "2px",
                fontSize: "8px",
                padding: "2px 3px",
                zIndex: 99999, // increased z-index so badge sits above header elements
                transform: "translate(50%, -50%)",
              }}
              aria-label={`${recentNoticesCount} new notices`}
            >
              {recentNoticesCount}
            </span>
          )}
        </a>
        <div
          className="dropdown-menu dropdown-menu-end border-0 shadow animated--fade-in-up"
          aria-labelledby="navbarDropdownNotices"
          style={{ minWidth: "350px" }}
        >
          <div className="dropdown-header dropdown-notifications-header d-flex justify-content-between align-items-center">
            <div>
              <i className="me-2" data-feather="bell"></i>
              <span className="fw-bold">Recent Notices</span>
            </div>
            {loading ? (
              <div
                className="spinner-border spinner-border-sm text-primary"
                role="status"
              >
                <span className="visually-hidden">Loading...</span>
              </div>
            ) : (
              <span className="badge bg-primary">{notices.length}</span>
            )}
          </div>

          {loading ? (
            <div className="dropdown-item text-center py-4">
              <div
                className="spinner-border spinner-border-sm text-primary"
                role="status"
              >
                <span className="visually-hidden">Loading...</span>
              </div>
              <p className="text-muted mb-0 mt-2">Loading notices...</p>
            </div>
          ) : notices.length === 0 ? (
            <div className="dropdown-item text-center py-4">
              <i
                data-feather="bell-off"
                className="text-muted mb-3"
                style={{ width: "48px", height: "48px", opacity: 0.5 }}
              ></i>
              <p className="text-muted mb-0">No recent notices</p>
              <small className="text-muted">
                Notices will appear here when created
              </small>
            </div>
          ) : (
            <>
              {/* NOTE: removed the scrollable wrapper so it is not scrollable */}
              <div className="dropdown-notifications-list">
                {notices.map((notice) => (
                  <a
                    key={notice.id}
                    className="dropdown-item dropdown-notifications-item py-3 border-bottom"
                    href="#!"
                    onClick={(e) => {
                      e.preventDefault();
                      handleNoticeClick(notice);
                    }}
                    style={{ cursor: "pointer" }}
                  >
                    <div className="d-flex align-items-start">
                      <div className="flex-shrink-0">
                        <div
                          className={`dropdown-notifications-item-icon ${getNoticeBg(
                            notice,
                          )}`}
                        >
                          <i data-feather={getNoticeIcon(notice)}></i>
                        </div>
                      </div>
                      <div className="flex-grow-1 ms-3">
                        <div className="d-flex justify-content-between align-items-start">
                          <div
                            className="dropdown-notifications-item-title fw-bold text-truncate mb-1"
                            style={{ maxWidth: "220px" }}
                          >
                            {notice.title || "Untitled Notice"}
                          </div>
                          {getStatusBadge(notice)}
                        </div>

                        {/* Notice note removed as requested */}

                        <div className="dropdown-notifications-item-details d-flex justify-content-between align-items-center mt-2">
                          <small className="text-muted">
                            <i
                              data-feather="calendar"
                              className="me-1"
                              style={{ width: "12px", height: "12px" }}
                            ></i>
                            {formatNoticeDate(notice.created_at)}
                          </small>
                          <small
                            className={`badge ${
                              notice.notice_type === "url"
                                ? "bg-info"
                                : "bg-primary"
                            }`}
                          ></small>
                        </div>
                      </div>
                    </div>
                  </a>
                ))}
              </div>

              <Link
                className="dropdown-item dropdown-notifications-footer text-center py-2"
                to="/notices"
              >
                <i
                  data-feather="external-link"
                  className="me-2"
                  style={{ width: "14px", height: "14px" }}
                ></i>
                View All Notices
              </Link>
            </>
          )}
        </div>
      </li>

      {/* Notice Viewer Modal */}
      {currentNotice && (
        <NoticeViewerModal
          open={viewNoticeModalOpen}
          notice={currentNotice}
          onClose={closeNoticeViewer}
        />
      )}
    </>
  );
}
