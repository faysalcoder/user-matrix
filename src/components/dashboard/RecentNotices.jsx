// src/components/dashboard/RecentNotices.jsx
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ReactDOM from "react-dom";
import API from "../../api/axios";
import NoticeViewerModal from "../NoticeViewerModal";

/**
 * RecentNotices
 *
 * Props:
 *  - notices (optional) : array of notice objects (if provided, component is purely presentational)
 *  - limit (optional) : number of notices to show when fetching (default 5)
 *  - fetchUrl (optional) : custom URL to fetch notices if your API differs (default '/api/v1/notices?limit=<limit>')
 *
 * Notice object fields used:
 *  - id, title, date, summary, valid_till, created_at
 *
 * If notices prop is NOT provided, component will attempt to fetch from the API.
 * If fetch fails or returns empty, the component shows "No notices available" (no dummy data).
 *
 * Only notices that are still valid (valid_till is null or in the future) are shown.
 * Notices are sorted by created_at (newest first) and limited to `limit`.
 */
export default function RecentNotices({
  notices: noticesProp = null,
  limit = 5,
  fetchUrl = null,
}) {
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Modal state
  const [selectedNotice, setSelectedNotice] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  // build default fetch URL if not provided
  const defaultUrl = `/api/v1/notices?limit=${encodeURIComponent(limit)}`;
  const urlToUse = fetchUrl || defaultUrl;

  // Helper to check if a notice is still valid
  const isNoticeValid = (notice) => {
    if (!notice.valid_till) return true; // no expiry = always valid
    const now = new Date();
    const expiry = new Date(notice.valid_till);
    return expiry > now;
  };

  // Process notices: filter valid, sort by created_at desc, slice to limit
  const processNotices = (rawNotices) => {
    if (!Array.isArray(rawNotices)) return [];
    return rawNotices
      .filter(isNoticeValid)
      .sort((a, b) => {
        const dateA = a.created_at ? new Date(a.created_at) : new Date(0);
        const dateB = b.created_at ? new Date(b.created_at) : new Date(0);
        return dateB - dateA; // newest first
      })
      .slice(0, limit);
  };

  useEffect(() => {
    let mounted = true;

    // If notices passed from parent, just process them directly
    if (noticesProp) {
      const processed = processNotices(noticesProp);
      if (mounted) setNotices(processed);
      return () => (mounted = false);
    }

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await API.get(urlToUse);
        // assume data structure: { data: [...] } or res.data is the array
        const data = res?.data ?? [];
        // if backend wraps with { data: { items: [...] } } adjust accordingly in your app
        const list = Array.isArray(data) ? data : (data?.data ?? []);
        const processed = processNotices(list);
        if (!mounted) return;
        setNotices(processed);
      } catch (err) {
        if (!mounted) return;
        setError(err?.message || "Failed to load notices");
        setNotices([]); // show empty
      } finally {
        if (mounted) setLoading(false);
      }
    }

    load();

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noticesProp, urlToUse, limit]);

  // Handlers for the modal
  const handleViewNotice = (notice) => {
    setSelectedNotice(notice);
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setSelectedNotice(null);
  };

  function shortMonthLower(date) {
    const months = [
      "jan",
      "feb",
      "mar",
      "apr",
      "may",
      "jun",
      "jul",
      "aug",
      "sep",
      "oct",
      "nov",
      "dec",
    ];
    return months[date.getMonth()];
  }
  function formatBigDate(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    const dd = String(d.getDate()).padStart(2, "0");
    const mon = shortMonthLower(d);
    const yyyy = d.getFullYear();
    return `${dd} ${mon} ${yyyy}`;
  }

  const recentNotices = notices || [];

  return (
    <div className="card notice-card shadow-sm h-100">
      <div className="card-body d-flex flex-column h-100">
        <div className="d-flex justify-content-between align-items-start mb-3">
          <div>
            <h5 className="mb-1">Notices & Announcements</h5>
            <div className="small text-muted">Latest company updates</div>
          </div>
          <div>
            <Link to="/notices" className="btn btn-sm btn-outline-primary">
              See all
            </Link>
          </div>
        </div>

        <div className="mt-3 flex-grow-1">
          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border" role="status" aria-hidden></div>
              <p className="text-muted small mt-2">Loading notices…</p>
            </div>
          ) : error ? (
            <div className="text-center py-4">
              <i className="fas fa-exclamation-triangle fa-2x text-warning mb-3"></i>
              <p className="text-muted small mb-0">Unable to load notices</p>
              <div className="small text-muted mt-2">{error}</div>
            </div>
          ) : recentNotices.length === 0 ? (
            <div className="text-center py-4">
              <i className="fas fa-bell fa-2x text-muted opacity-50 mb-3"></i>
              <p className="text-muted small mb-0">No notices available</p>
            </div>
          ) : (
            <div className="list-group list-group-flush">
              {recentNotices.map((n) => (
                <div
                  key={n.id}
                  className="list-group-item border-0 px-0 py-3"
                  style={{ borderBottom: "1px solid rgba(0,0,0,.125)" }}
                >
                  <div className="d-flex">
                    <div className="me-3 text-primary">
                      <i className="fas fa-bullhorn"></i>
                    </div>
                    <div className="flex-grow-1">
                      <h6 className="mb-1" title={n.title}>
                        {n.title}
                      </h6>
                      <div className="d-flex justify-content-between align-items-center">
                        <small className="text-muted">
                          <i className="fas fa-calendar me-1"></i>
                          {formatBigDate(n.created_at)}
                        </small>
                        <button
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => handleViewNotice(n)}
                        >
                          View
                        </button>
                      </div>
                      {n.summary && (
                        <p className="small text-muted mt-2 mb-0">
                          {n.summary}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-3 pt-3 border-top">
          <div className="d-flex justify-content-between align-items-center">
            <small className="text-muted">
              <i className="fas fa-info-circle me-1"></i>
              {recentNotices.length} recent notices
            </small>
            {/* <Link to="/notices/create" className="small text-decoration-none">
              <i className="fas fa-plus me-1"></i>
              Create Notice
            </Link> */}
          </div>
        </div>
      </div>

      {/* Render modal via portal to avoid positioning issues caused by parent transforms */}
      {modalOpen &&
        ReactDOM.createPortal(
          <NoticeViewerModal
            open={modalOpen}
            notice={selectedNotice}
            onClose={handleCloseModal}
          />,
          document.body,
        )}
    </div>
  );
}
