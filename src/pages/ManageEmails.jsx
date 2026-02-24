// src/pages/ManageEmails.jsx
import React, { useState, useEffect, useMemo, useCallback } from "react";
import useEmail from "../hooks/useEmail";
import { useToast } from "../contexts/ToastContext";
import API from "../api/axios";

export default function ManageEmails() {
  const {
    emails,
    listEmails,
    listLoading,
    listError,
    getEmail,
    downloadAttachment,
    sendEmail,
    sending,
    clearStatus,
    setEmails,
  } = useEmail();

  const { showToast } = useToast();

  // States
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [emailDetails, setEmailDetails] = useState(null);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [resendModalOpen, setResendModalOpen] = useState(false);
  const [emailToDelete, setEmailToDelete] = useState(null);
  const [emailToResend, setEmailToResend] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");
  const [sortBy, setSortBy] = useState("created_at_desc");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [selectedEmails, setSelectedEmails] = useState([]);
  const [bulkAction, setBulkAction] = useState("");
  const [stats, setStats] = useState({
    total: 0,
    sent: 0,
    failed: 0,
    pending: 0,
    today: 0,
    opened: 0,
    clicked: 0,
  });
  const [loadingStats, setLoadingStats] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);

  // Add this CSS for SB Admin Pro styling
  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = `
      .email-status-badge {
        font-size: 0.75rem;
        padding: 0.25rem 0.5rem;
        border-radius: 0.375rem;
      }
      .email-status-sent {
        background-color: rgba(25, 135, 84, 0.1);
        color: #198754;
        border: 1px solid rgba(25, 135, 84, 0.2);
      }
      .email-status-failed {
        background-color: rgba(220, 53, 69, 0.1);
        color: #dc3545;
        border: 1px solid rgba(220, 53, 69, 0.2);
      }
      .email-status-pending {
        background-color: rgba(255, 193, 7, 0.1);
        color: #ffc107;
        border: 1px solid rgba(255, 193, 7, 0.2);
      }
      .recipient-chip {
        background-color: #e7f1ff;
        border: 1px solid #cfe2ff;
        border-radius: 0.375rem;
        padding: 0.25rem 0.5rem;
        font-size: 0.875rem;
      }
      .email-body-preview {
        max-height: 300px;
        overflow-y: auto;
        border: 1px solid #dee2e6;
        border-radius: 0.375rem;
        padding: 1rem;
        background-color: #f8f9fa;
      }
      .stat-card {
        border-radius: 0.5rem;
        border: 1px solid #e0e0e0;
        transition: all 0.2s ease;
      }
      .stat-card:hover {
        transform: translateY(-2px);
        box-shadow: 0 4px 12px rgba(0,0,0,0.1);
      }
      .table-email-row:hover {
        background-color: #f8f9fa !important;
      }
      .attachment-card {
        border: 1px solid #dee2e6;
        border-radius: 0.375rem;
        padding: 0.75rem;
        margin-bottom: 0.5rem;
      }
      .email-content-preview {
        line-height: 1.6;
      }
      .recipient-preview {
        max-width: 300px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .recipient-status {
        font-size: 0.65rem;
        padding: 0.1rem 0.3rem;
        border-radius: 0.25rem;
      }
      .recipient-status-sent {
        background-color: #d1e7dd;
        color: #0f5132;
      }
      .recipient-status-pending {
        background-color: #fff3cd;
        color: #856404;
      }
      .recipient-status-failed {
        background-color: #f8d7da;
        color: #842029;
      }
    `;
    document.head.appendChild(style);
    return () => {
      document.head.removeChild(style);
    };
  }, []);

  // Fetch emails and stats on component mount
  useEffect(() => {
    fetchEmails();
    fetchStats();
  }, []);

  // Fetch emails with current filters
  const fetchEmails = useCallback(async () => {
    try {
      const params = {
        page: currentPage,
        limit: itemsPerPage,
        search: searchTerm,
        status: statusFilter !== "all" ? statusFilter : undefined,
        date: dateFilter !== "all" ? dateFilter : undefined,
        sort: sortBy,
      };

      Object.keys(params).forEach(
        (key) => params[key] === undefined && delete params[key],
      );

      await listEmails(params);
    } catch (error) {
      console.error("Failed to fetch emails:", error);
    }
  }, [currentPage, itemsPerPage, searchTerm, statusFilter, dateFilter, sortBy]);

  // Fetch email statistics
  const fetchStats = async () => {
    setLoadingStats(true);
    try {
      const response = await API.get("/api/v1/emails/stats");
      if (response.data?.success) {
        setStats(response.data.data);
      }
    } catch (error) {
      console.error("Failed to fetch email stats:", error);
    } finally {
      setLoadingStats(false);
    }
  };

  // Load email details
  const loadEmailDetails = async (emailId) => {
    try {
      const details = await getEmail(emailId);
      setEmailDetails(details);
      setSelectedEmail(details.email);
      setViewModalOpen(true);
    } catch (error) {
      showToast({
        type: "error",
        title: "Error",
        message: "Failed to load email details",
      });
    }
  };

  // Resend email – FIXED: now fetches full details first
  const handleResendEmail = async () => {
    if (!emailToResend) return;

    try {
      // 1. Fetch full email details to get complete recipient lists
      const fullDetails = await getEmail(emailToResend.id);
      const emailData = fullDetails.email || fullDetails; // handle different response shapes

      // 2. Build payload using the fresh data
      const payload = {
        subject: emailData.subject,
        email_body: emailData.email_body,
        recipients: fullDetails.recipients?.map((r) => r.recipient_email) || [],
        cc: fullDetails.cc?.map((r) => r.recipient_email) || [],
        bcc: fullDetails.bcc?.map((r) => r.recipient_email) || [],
        requester_id: emailData.requester_id,
        requester_email: emailData.requester_email,
        send_mode: emailData.send_mode || "recipients",
        priority: emailData.priority || "normal",
        // attachments are omitted because file data is not available
      };

      // 3. Send the email
      await sendEmail(payload);

      showToast({
        type: "success",
        title: "Email Resent",
        message: "Email has been queued for resending",
      });

      setResendModalOpen(false);
      setEmailToResend(null);
      fetchEmails();
      fetchStats();
    } catch (error) {
      console.error("Failed to resend email:", error);
      showToast({
        type: "error",
        title: "Resend Failed",
        message: error.response?.data?.message || "Failed to resend email",
      });
    }
  };

  // Delete email
  const handleDeleteEmail = async () => {
    if (!emailToDelete) return;

    try {
      const response = await API.delete(`/api/v1/emails/${emailToDelete.id}`);

      if (response.data?.success) {
        showToast({
          type: "success",
          title: "Email Deleted",
          message: "Email has been deleted successfully",
        });

        setEmails((prev) =>
          prev.filter((email) => email.id !== emailToDelete.id),
        );
        setDeleteModalOpen(false);
        setEmailToDelete(null);
        fetchStats();
      }
    } catch (error) {
      console.error("Failed to delete email:", error);
      showToast({
        type: "error",
        title: "Delete Failed",
        message: error.response?.data?.message || "Failed to delete email",
      });
    }
  };

  // Bulk delete emails
  const handleBulkDelete = async () => {
    if (selectedEmails.length === 0) return;

    try {
      const response = await API.delete("/api/v1/emails/bulk", {
        data: { email_ids: selectedEmails },
      });

      if (response.data?.success) {
        showToast({
          type: "success",
          title: "Bulk Delete Successful",
          message: `${selectedEmails.length} email(s) deleted`,
        });

        fetchEmails();
        setSelectedEmails([]);
        setBulkAction("");
        fetchStats();
      }
    } catch (error) {
      console.error("Bulk delete failed:", error);
      showToast({
        type: "error",
        title: "Bulk Delete Failed",
        message: error.response?.data?.message || "Failed to delete emails",
      });
    }
  };

  // Bulk mark as sent
  const handleBulkMarkSent = async () => {
    if (selectedEmails.length === 0) return;

    try {
      const response = await API.put("/api/v1/emails/bulk-mark-sent", {
        email_ids: selectedEmails,
      });

      if (response.data?.success) {
        showToast({
          type: "success",
          title: "Marked as Sent",
          message: `${selectedEmails.length} email(s) marked as sent`,
        });

        fetchEmails();
        setSelectedEmails([]);
        setBulkAction("");
        fetchStats();
      }
    } catch (error) {
      console.error("Bulk mark sent failed:", error);
      showToast({
        type: "error",
        title: "Update Failed",
        message: error.response?.data?.message || "Failed to update emails",
      });
    }
  };

  // Prepare for resend
  const prepareResend = (email) => {
    setEmailToResend(email);
    setResendModalOpen(true);
  };

  // Prepare for delete
  const prepareDelete = (email) => {
    setEmailToDelete(email);
    setDeleteModalOpen(true);
  };

  // Toggle email selection
  const toggleEmailSelection = (emailId) => {
    setSelectedEmails((prev) =>
      prev.includes(emailId)
        ? prev.filter((id) => id !== emailId)
        : [...prev, emailId],
    );
  };

  // Select all emails on current page
  const selectAllEmails = () => {
    if (selectedEmails.length === paginatedEmails.length) {
      setSelectedEmails([]);
    } else {
      setSelectedEmails(paginatedEmails.map((email) => email.id));
    }
  };

  // Apply bulk action
  const applyBulkAction = () => {
    if (bulkAction === "delete") {
      handleBulkDelete();
    } else if (bulkAction === "mark_sent") {
      handleBulkMarkSent();
    }
    setBulkAction("");
  };

  // Filter and sort emails
  const filteredEmails = useMemo(() => {
    if (!emails || !Array.isArray(emails)) return [];

    let filtered = [...emails];

    // Apply search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (email) =>
          email.subject?.toLowerCase().includes(term) ||
          email.requester_email?.toLowerCase().includes(term) ||
          email.status?.toLowerCase().includes(term) ||
          email.recipients?.some((r) =>
            r.recipient_email?.toLowerCase().includes(term),
          ) ||
          email.cc?.some((r) =>
            r.recipient_email?.toLowerCase().includes(term),
          ) ||
          email.bcc?.some((r) =>
            r.recipient_email?.toLowerCase().includes(term),
          ),
      );
    }

    // Apply status filter
    if (statusFilter !== "all") {
      filtered = filtered.filter(
        (email) => email.status?.toLowerCase() === statusFilter.toLowerCase(),
      );
    }

    // Apply date filter
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const thisWeek = new Date(today);
    thisWeek.setDate(thisWeek.getDate() - 7);
    const thisMonth = new Date(today);
    thisMonth.setMonth(thisMonth.getMonth() - 1);

    if (dateFilter !== "all") {
      filtered = filtered.filter((email) => {
        const emailDate = new Date(email.created_at);

        switch (dateFilter) {
          case "today":
            return emailDate >= today;
          case "yesterday":
            return emailDate >= yesterday && emailDate < today;
          case "this_week":
            return emailDate >= thisWeek;
          case "this_month":
            return emailDate >= thisMonth;
          default:
            return true;
        }
      });
    }

    // Apply sorting
    filtered.sort((a, b) => {
      const dateA = new Date(a.created_at);
      const dateB = new Date(b.created_at);

      switch (sortBy) {
        case "created_at_desc":
          return dateB - dateA;
        case "created_at_asc":
          return dateA - dateB;
        case "subject_asc":
          return (a.subject || "").localeCompare(b.subject || "");
        case "subject_desc":
          return (b.subject || "").localeCompare(a.subject || "");
        default:
          return dateB - dateA;
      }
    });

    return filtered;
  }, [emails, searchTerm, statusFilter, dateFilter, sortBy]);

  // Pagination
  const totalPages = Math.ceil(filteredEmails.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, filteredEmails.length);
  const paginatedEmails = filteredEmails.slice(startIndex, endIndex);

  // Format date
  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 60) {
      return `${diffMins} min${diffMins !== 1 ? "s" : ""} ago`;
    } else if (diffHours < 24) {
      return `${diffHours} hour${diffHours !== 1 ? "s" : ""} ago`;
    } else if (diffDays < 7) {
      return `${diffDays} day${diffDays !== 1 ? "s" : ""} ago`;
    } else {
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    }
  };

  // Get status badge class
  const getStatusBadge = (status) => {
    switch (status?.toLowerCase()) {
      case "sent":
        return (
          <span className="badge email-status-badge email-status-sent">
            Sent
          </span>
        );
      case "failed":
        return (
          <span className="badge email-status-badge email-status-failed">
            Failed
          </span>
        );
      case "pending":
        return (
          <span className="badge email-status-badge email-status-pending">
            Pending
          </span>
        );
      default:
        return (
          <span className="badge email-status-badge bg-secondary">Unknown</span>
        );
    }
  };

  // Get all recipients for display
  const getAllRecipientsForDisplay = (email) => {
    const allRecipients = [];

    if (email.recipients && Array.isArray(email.recipients)) {
      allRecipients.push(
        ...email.recipients.map((r) => ({
          id: r.id,
          email: r.recipient_email,
          user_id: r.recipient_user_id,
          delivered: r.delivered,
          error_message: r.error_message,
          created_at: r.created_at,
          type: "to",
          status: r.delivered
            ? "sent"
            : email.status === "sent"
              ? "sent"
              : "pending",
        })),
      );
    }

    if (email.cc && Array.isArray(email.cc)) {
      allRecipients.push(
        ...email.cc.map((r) => ({
          id: r.id,
          email: r.recipient_email,
          user_id: r.recipient_user_id,
          delivered: r.delivered,
          error_message: r.error_message,
          created_at: r.created_at,
          type: "cc",
          status: r.delivered
            ? "sent"
            : email.status === "sent"
              ? "sent"
              : "pending",
        })),
      );
    }

    if (email.bcc && Array.isArray(email.bcc)) {
      allRecipients.push(
        ...email.bcc.map((r) => ({
          id: r.id,
          email: r.recipient_email,
          user_id: r.recipient_user_id,
          delivered: r.delivered,
          error_message: r.error_message,
          created_at: r.created_at,
          type: "bcc",
          status: r.delivered
            ? "sent"
            : email.status === "sent"
              ? "sent"
              : "pending",
        })),
      );
    }

    return allRecipients;
  };

  // Get recipient preview text
  const getRecipientPreview = (recipients) => {
    if (recipients.length === 0) return "No recipients";
    const firstFew = recipients.slice(0, 3).map((r) => r.email);
    let preview = firstFew.join(", ");
    if (recipients.length > 3) {
      preview += `, +${recipients.length - 3} more`;
    }
    return preview;
  };

  // Get recipient status badge
  const getRecipientStatusBadge = (status) => {
    switch (status?.toLowerCase()) {
      case "sent":
        return (
          <span className="badge recipient-status recipient-status-sent">
            Sent
          </span>
        );
      case "pending":
        return (
          <span className="badge recipient-status recipient-status-pending">
            Pending
          </span>
        );
      case "failed":
        return (
          <span className="badge recipient-status recipient-status-failed">
            Failed
          </span>
        );
      default:
        return (
          <span className="badge recipient-status bg-secondary">
            {status || "Unknown"}
          </span>
        );
    }
  };

  // Download email report
  const downloadReport = async () => {
    setExportLoading(true);
    try {
      const response = await API.get("/api/v1/emails/report", {
        responseType: "blob",
        params: {
          format: "csv",
          start_date: new Date(
            Date.now() - 30 * 24 * 60 * 60 * 1000,
          ).toISOString(),
          end_date: new Date().toISOString(),
        },
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute(
        "download",
        `email-report-${new Date().toISOString().split("T")[0]}.csv`,
      );
      document.body.appendChild(link);
      link.click();
      link.remove();

      showToast({
        type: "success",
        title: "Report Downloaded",
        message: "Email report downloaded successfully",
      });
    } catch (error) {
      showToast({
        type: "error",
        title: "Download Failed",
        message: "Failed to download email report",
      });
    } finally {
      setExportLoading(false);
    }
  };

  // Copy to clipboard
  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text).then(() => {
      showToast({
        type: "success",
        title: "Copied",
        message: "Copied to clipboard",
      });
    });
  };

  // Refresh data
  const refreshData = () => {
    fetchEmails();
    fetchStats();
  };

  return (
    <div className="container-fluid px-4">
      {/* Page Header - minimal */}
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1 className="h3 text-dark mb-0">Email Management</h1>
        <div className="d-flex gap-2">
          <button
            className="btn btn-sm btn-outline-secondary"
            onClick={refreshData}
            disabled={listLoading}
          >
            <i className="fas fa-sync-alt me-1"></i>
            Refresh
          </button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="row mb-3">
        <div className="col-xl-3 col-md-6 mb-3">
          <div className="card stat-card shadow h-100 py-2">
            <div className="card-body py-2">
              <div className="row no-gutters align-items-center">
                <div className="col mr-2">
                  <div className="text-xs fw-bold text-primary text-uppercase mb-1">
                    Total
                  </div>
                  <div className="h5 mb-0 fw-bold text-gray-800">
                    {stats.total}
                  </div>
                </div>
                <div className="col-auto">
                  <i className="fas fa-envelope fa-2x text-gray-300"></i>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-xl-3 col-md-6 mb-3">
          <div className="card stat-card shadow h-100 py-2">
            <div className="card-body py-2">
              <div className="row no-gutters align-items-center">
                <div className="col mr-2">
                  <div className="text-xs fw-bold text-success text-uppercase mb-1">
                    Sent Today
                  </div>
                  <div className="h5 mb-0 fw-bold text-gray-800">
                    {stats.today}
                  </div>
                </div>
                <div className="col-auto">
                  <i className="fas fa-paper-plane fa-2x text-gray-300"></i>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-xl-3 col-md-6 mb-3">
          <div className="card stat-card shadow h-100 py-2">
            <div className="card-body py-2">
              <div className="row no-gutters align-items-center">
                <div className="col mr-2">
                  <div className="text-xs fw-bold text-info text-uppercase mb-1">
                    Success Rate
                  </div>
                  <div className="h5 mb-0 fw-bold text-gray-800">
                    {stats.total > 0
                      ? Math.round((stats.sent / stats.total) * 100)
                      : 0}
                    %
                  </div>
                </div>
                <div className="col-auto">
                  <i className="fas fa-chart-line fa-2x text-gray-300"></i>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-xl-3 col-md-6 mb-3">
          <div className="card stat-card shadow h-100 py-2">
            <div className="card-body py-2">
              <div className="row no-gutters align-items-center">
                <div className="col mr-2">
                  <div className="text-xs fw-bold text-warning text-uppercase mb-1">
                    Pending
                  </div>
                  <div className="h5 mb-0 fw-bold text-gray-800">
                    {stats.pending}
                  </div>
                </div>
                <div className="col-auto">
                  <i className="fas fa-clock fa-2x text-gray-300"></i>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filters Card */}
      <div className="card shadow mb-4">
        <div className="card-header py-2 d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center">
          <h6 className="m-0 fw-bold text-primary">Email List</h6>
          <div className="d-flex flex-wrap gap-2 mt-2 mt-md-0">
            <div
              className="input-group input-group-sm"
              style={{ width: "180px" }}
            >
              <span className="input-group-text bg-light border-end-0">
                <i className="fas fa-search"></i>
              </span>
              <input
                type="text"
                className="form-control"
                placeholder="Search..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <select
              className="form-select form-select-sm"
              style={{ width: "130px" }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Status</option>
              <option value="sent">Sent</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
            </select>
            <select
              className="form-select form-select-sm"
              style={{ width: "130px" }}
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            >
              <option value="all">All Time</option>
              <option value="today">Today</option>
              <option value="yesterday">Yesterday</option>
              <option value="this_week">This Week</option>
              <option value="this_month">This Month</option>
            </select>
            <button
              className="btn btn-sm btn-outline-secondary"
              onClick={downloadReport}
              disabled={exportLoading}
            >
              <i
                className={`fas ${exportLoading ? "fa-spinner fa-spin" : "fa-download"} me-1`}
              ></i>
              Export
            </button>
          </div>
        </div>

        {/* Bulk Actions Bar */}
        {selectedEmails.length > 0 && (
          <div className="card-body py-1 bg-light border-bottom">
            <div className="d-flex align-items-center justify-content-between">
              <div className="d-flex align-items-center gap-2">
                <span className="small fw-bold text-primary">
                  {selectedEmails.length} selected
                </span>
                <select
                  className="form-select form-select-sm"
                  style={{ width: "140px" }}
                  value={bulkAction}
                  onChange={(e) => setBulkAction(e.target.value)}
                >
                  <option value="">Bulk Actions</option>
                  <option value="mark_sent">Mark as Sent</option>
                  <option value="delete">Delete</option>
                </select>
                <button
                  className="btn btn-sm btn-primary"
                  onClick={applyBulkAction}
                  disabled={!bulkAction}
                >
                  Apply
                </button>
              </div>
              <button
                className="btn btn-sm btn-link text-danger p-0"
                onClick={() => setSelectedEmails([])}
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {/* Email Table */}
        <div className="card-body p-0">
          {listLoading ? (
            <div className="text-center py-4">
              <div
                className="spinner-border spinner-border-sm text-primary"
                role="status"
              >
                <span className="visually-hidden">Loading...</span>
              </div>
              <p className="mt-2 small text-muted">Loading emails...</p>
            </div>
          ) : listError ? (
            <div className="text-center py-4">
              <i className="fas fa-exclamation-triangle text-danger mb-2"></i>
              <p className="text-danger small mb-2">{listError}</p>
              <button className="btn btn-sm btn-primary" onClick={fetchEmails}>
                Retry
              </button>
            </div>
          ) : filteredEmails.length === 0 ? (
            <div className="text-center py-4">
              <i className="fas fa-envelope-open fa-2x text-muted mb-2"></i>
              <p className="text-muted small mb-3">No emails found</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-sm table-hover mb-0">
                <thead className="bg-light">
                  <tr>
                    <th style={{ width: "30px" }}>
                      <div className="form-check">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          checked={
                            selectedEmails.length === paginatedEmails.length &&
                            paginatedEmails.length > 0
                          }
                          onChange={selectAllEmails}
                        />
                      </div>
                    </th>
                    <th>Subject</th>
                    <th>Recipients</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th style={{ width: "90px" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedEmails.map((email) => {
                    const recipients = getAllRecipientsForDisplay(email);
                    return (
                      <tr key={email.id} className="table-email-row">
                        <td>
                          <div className="form-check">
                            <input
                              className="form-check-input"
                              type="checkbox"
                              checked={selectedEmails.includes(email.id)}
                              onChange={() => toggleEmailSelection(email.id)}
                            />
                          </div>
                        </td>
                        <td>
                          <div className="fw-bold text-dark small">
                            {email.subject || "No Subject"}
                          </div>
                          {email.requester_email && (
                            <div className="small text-muted">
                              From: {email.requester_email}
                            </div>
                          )}
                        </td>
                        <td>
                          <div className="small">
                            <span className="fw-bold">{recipients.length}</span>{" "}
                            recipient
                            {recipients.length !== 1 ? "s" : ""}
                            <div className="mt-1">
                              {recipients.slice(0, 2).map((r, idx) => (
                                <div key={idx} className="mb-1">
                                  <span
                                    className={`badge me-1 ${r.type === "to" ? "bg-primary" : r.type === "cc" ? "bg-info" : "bg-secondary"}`}
                                    style={{ fontSize: "0.6rem" }}
                                  >
                                    {r.type.toUpperCase()}
                                  </span>
                                  <span className="small">{r.email}</span>
                                  <span className="ms-1">
                                    {getRecipientStatusBadge(r.status)}
                                  </span>
                                </div>
                              ))}
                              {recipients.length > 2 && (
                                <div className="small text-muted">
                                  +{recipients.length - 2} more
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>{getStatusBadge(email.status)}</td>
                        <td>
                          <div className="small text-muted">
                            {formatDate(email.created_at)}
                          </div>
                        </td>
                        <td>
                          <div className="d-flex gap-1">
                            <button
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => loadEmailDetails(email.id)}
                              title="View"
                            >
                              <i className="fas fa-eye"></i>
                            </button>
                            <button
                              className="btn btn-sm btn-outline-success"
                              onClick={() => prepareResend(email)}
                              title="Resend"
                            >
                              <i className="fas fa-redo"></i>
                            </button>
                            <button
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => prepareDelete(email)}
                              title="Delete"
                            >
                              <i className="fas fa-trash"></i>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination */}
        {filteredEmails.length > 0 && (
          <div className="card-footer py-2 d-flex justify-content-between align-items-center">
            <div className="small text-muted">
              {startIndex + 1}–{endIndex} of {filteredEmails.length}
            </div>
            <nav>
              <ul className="pagination pagination-sm mb-0">
                <li
                  className={`page-item ${currentPage === 1 ? "disabled" : ""}`}
                >
                  <button
                    className="page-link"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                  >
                    <i className="fas fa-chevron-left"></i>
                  </button>
                </li>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum;
                  if (totalPages <= 5) {
                    pageNum = i + 1;
                  } else if (currentPage <= 3) {
                    pageNum = i + 1;
                  } else if (currentPage >= totalPages - 2) {
                    pageNum = totalPages - 4 + i;
                  } else {
                    pageNum = currentPage - 2 + i;
                  }
                  return (
                    <li
                      key={pageNum}
                      className={`page-item ${currentPage === pageNum ? "active" : ""}`}
                    >
                      <button
                        className="page-link"
                        onClick={() => setCurrentPage(pageNum)}
                      >
                        {pageNum}
                      </button>
                    </li>
                  );
                })}
                <li
                  className={`page-item ${currentPage === totalPages ? "disabled" : ""}`}
                >
                  <button
                    className="page-link"
                    onClick={() =>
                      setCurrentPage((p) => Math.min(totalPages, p + 1))
                    }
                    disabled={currentPage === totalPages}
                  >
                    <i className="fas fa-chevron-right"></i>
                  </button>
                </li>
              </ul>
            </nav>
          </div>
        )}
      </div>

      {/* View Email Details Modal */}
      {viewModalOpen && emailDetails && (
        <div
          className="modal fade show"
          style={{ display: "block", backgroundColor: "rgba(0,0,0,0.5)" }}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
            <div className="modal-content">
              <div className="modal-header bg-info text-white py-2">
                <h5 className="modal-title">
                  <i className="fas fa-eye me-2"></i>
                  Email Details
                </h5>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setViewModalOpen(false)}
                ></button>
              </div>
              <div className="modal-body">
                {/* Basic Info - no ID or priority */}
                <div className="row mb-3">
                  <div className="col-md-6">
                    <div className="card mb-2">
                      <div className="card-body py-2">
                        <h6 className="card-subtitle mb-1 text-muted small">
                          Subject
                        </h6>
                        <h6 className="card-title">
                          {emailDetails.email?.subject}
                        </h6>
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="card mb-2">
                      <div className="card-body py-2">
                        <h6 className="card-subtitle mb-1 text-muted small">
                          Status
                        </h6>
                        <div>{getStatusBadge(emailDetails.email?.status)}</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* From & Created */}
                <div className="row mb-3">
                  <div className="col-md-6">
                    <div className="card">
                      <div className="card-body py-2">
                        <h6 className="card-subtitle mb-1 text-muted small">
                          From
                        </h6>
                        <div>
                          {emailDetails.email?.requester_email || "System"}
                          {emailDetails.email?.requester_id && (
                            <small className="text-muted ms-2">
                              (ID: {emailDetails.email?.requester_id})
                            </small>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="card">
                      <div className="card-body py-2">
                        <h6 className="card-subtitle mb-1 text-muted small">
                          Created
                        </h6>
                        <div>{formatDate(emailDetails.email?.created_at)}</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Recipients */}
                <div className="card mb-3">
                  <div className="card-header py-2">
                    <h6 className="mb-0 small">
                      <i className="fas fa-users me-2"></i>
                      Recipients ({emailDetails.recipients?.length || 0})
                    </h6>
                  </div>
                  <div className="card-body py-2">
                    {emailDetails.recipients?.length > 0 ? (
                      <div className="row">
                        {emailDetails.recipients.map((recipient, index) => (
                          <div key={index} className="col-md-6 mb-2">
                            <div className="d-flex justify-content-between align-items-center p-1 border rounded small">
                              <div>
                                <i className="fas fa-envelope me-1 text-muted"></i>
                                <span className="fw-bold">
                                  {recipient.recipient_email}
                                </span>
                                {recipient.recipient_user_id && (
                                  <small className="text-muted ms-1">
                                    (ID: {recipient.recipient_user_id})
                                  </small>
                                )}
                              </div>
                              <span
                                className={`badge ${recipient.delivered ? "bg-success" : "bg-warning"}`}
                              >
                                {recipient.delivered ? "Delivered" : "Pending"}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center text-muted py-2 small">
                        No recipients
                      </div>
                    )}
                  </div>
                </div>

                {/* Email Content */}
                <div className="card mb-3">
                  <div className="card-header py-2">
                    <h6 className="mb-0 small">
                      <i className="fas fa-file-alt me-2"></i>
                      Content
                    </h6>
                  </div>
                  <div className="card-body">
                    <div className="email-body-preview p-2">
                      <div
                        className="email-content-preview small"
                        dangerouslySetInnerHTML={{
                          __html:
                            emailDetails.email?.email_body ||
                            "<p>No content</p>",
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Attachments */}
                {emailDetails.attachments?.length > 0 && (
                  <div className="card">
                    <div className="card-header py-2">
                      <h6 className="mb-0 small">
                        <i className="fas fa-paperclip me-2"></i>
                        Attachments ({emailDetails.attachments.length})
                      </h6>
                    </div>
                    <div className="card-body py-2">
                      <div className="row">
                        {emailDetails.attachments.map((attachment, index) => (
                          <div
                            key={attachment.id || index}
                            className="col-md-6 mb-2"
                          >
                            <div className="attachment-card p-2">
                              <div className="d-flex justify-content-between align-items-center">
                                <div>
                                  <i className="fas fa-file me-2 text-primary"></i>
                                  <span className="fw-bold small">
                                    {attachment.original_name}
                                  </span>
                                  <div className="text-muted small">
                                    {Math.round(attachment.size / 1024)} KB
                                  </div>
                                </div>
                                <button
                                  className="btn btn-sm btn-primary"
                                  onClick={() =>
                                    downloadAttachment(attachment.id)
                                  }
                                >
                                  <i className="fas fa-download"></i>
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <div className="modal-footer py-2">
                <button
                  type="button"
                  className="btn btn-sm btn-success"
                  onClick={() => {
                    setViewModalOpen(false);
                    prepareResend(emailDetails.email);
                  }}
                >
                  <i className="fas fa-redo me-1"></i>
                  Resend
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => setViewModalOpen(false)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Resend Confirmation Modal */}
      {resendModalOpen && emailToResend && (
        <div
          className="modal fade show"
          style={{ display: "block", backgroundColor: "rgba(0,0,0,0.5)" }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header bg-success text-white py-2">
                <h5 className="modal-title">
                  <i className="fas fa-redo me-2"></i>
                  Resend Email
                </h5>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setResendModalOpen(false)}
                ></button>
              </div>
              <div className="modal-body">
                <p className="small">Resend this email?</p>
                <div className="alert alert-info py-2 small">
                  <div className="fw-bold">{emailToResend.subject}</div>
                  <div>
                    To: {emailToResend.recipients?.length || 0} recipients
                  </div>
                </div>
                <p className="text-muted small mb-0">
                  Content and recipients will remain the same.
                </p>
              </div>
              <div className="modal-footer py-2">
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => setResendModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-success"
                  onClick={handleResendEmail}
                >
                  Confirm Resend
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModalOpen && emailToDelete && (
        <div
          className="modal fade show"
          style={{ display: "block", backgroundColor: "rgba(0,0,0,0.5)" }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header bg-danger text-white py-2">
                <h5 className="modal-title">
                  <i className="fas fa-exclamation-triangle me-2"></i>
                  Delete Email
                </h5>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setDeleteModalOpen(false)}
                ></button>
              </div>
              <div className="modal-body">
                <p className="small">Permanently delete this email?</p>
                <div className="alert alert-danger py-2 small">
                  <div className="fw-bold">{emailToDelete.subject}</div>
                  <div>Status: {emailToDelete.status}</div>
                  <div>Created: {formatDate(emailToDelete.created_at)}</div>
                </div>
                <p className="text-muted small mb-0">
                  This action cannot be undone.
                </p>
              </div>
              <div className="modal-footer py-2">
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => setDeleteModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={handleDeleteEmail}
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
