// src/components/modals/EmailDetailModal.jsx
import React, { useEffect, useState } from "react";
import feather from "feather-icons";

/**
 * Minimal EmailDetailModal.jsx
 * - Compact modal design showing essential email information
 * - Clean, focused layout without being too large or landscape
 */
export default function EmailDetailModal({ email, user, onClose }) {
  // Run feather.replace when modal is shown
  useEffect(() => {
    try {
      feather.replace();
    } catch (e) {
      // ignore if feather not available
    }
  }, [email]);

  // State for expanded email body
  const [isExpanded, setIsExpanded] = useState(false);

  if (!email) return null;

  // Format date and time
  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now - date) / (1000 * 60 * 60));

    if (diffInHours < 24) {
      return `Today at ${date.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })}`;
    } else if (diffInHours < 48) {
      return `Yesterday at ${date.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })}`;
    } else {
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year:
          new Date().getFullYear() !== date.getFullYear()
            ? "numeric"
            : undefined,
      });
    }
  };

  // Get recipient count
  const getRecipientCount = () => {
    if (!email.recipients || !Array.isArray(email.recipients)) return 0;
    return email.recipients.length;
  };

  // Check if user is sender
  const isSender = email.requester_id === user?.id;

  // Truncate text for display
  const truncateText = (text, length = 100) => {
    if (!text) return "";
    if (text.length <= length) return text;
    return text.substring(0, length) + "...";
  };

  // Get email preview (first line)
  const getEmailPreview = () => {
    if (!email.email_body) return "";
    // Get first non-empty line
    const lines = email.email_body
      .split("\n")
      .filter((line) => line.trim().length > 0);
    return lines[0] || "";
  };

  return (
    <div
      className="modal fade show"
      style={{
        display: "block",
        backgroundColor: "rgba(0,0,0,0.4)",
        backdropFilter: "blur(2px)",
      }}
      tabIndex="-1"
      role="dialog"
      aria-labelledby="emailModalLabel"
      aria-hidden="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-dialog modal-dialog-centered modal-sm"
        role="document"
        style={{ maxWidth: "420px" }}
      >
        <div className="modal-content border-0 shadow">
          {/* Header - Minimal */}
          <div className="modal-header border-bottom pb-2 pt-3 px-3">
            <div className="d-flex align-items-center w-100">
              <div
                className={`rounded-circle p-2 me-2 ${isSender ? "bg-primary bg-opacity-10" : "bg-success bg-opacity-10"}`}
              >
                <i
                  data-feather={isSender ? "send" : "mail"}
                  className={isSender ? "text-primary" : "text-success"}
                  style={{ width: "16px", height: "16px" }}
                ></i>
              </div>
              <div className="flex-grow-1">
                <h6
                  className="modal-title mb-0 fw-bold text-truncate"
                  style={{ fontSize: "0.95rem" }}
                >
                  {email.subject || "No Subject"}
                </h6>
                <small className="text-muted">
                  {formatDate(email.created_at)}
                </small>
              </div>
              <button
                type="button"
                className="btn-close"
                onClick={onClose}
                aria-label="Close"
                style={{ fontSize: "0.7rem" }}
              ></button>
            </div>
          </div>

          {/* Body - Compact */}
          <div
            className="modal-body px-3 py-3"
            style={{ fontSize: "0.875rem" }}
          >
            {/* Sender/Recipient Info */}
            <div className="mb-3">
              <div className="d-flex align-items-start mb-2">
                <small className="text-muted me-3" style={{ minWidth: "40px" }}>
                  From:
                </small>
                <div className="flex-grow-1">
                  <div className="fw-medium">
                    {email.requester_email || "System"}
                    {isSender && (
                      <span
                        className="badge bg-primary bg-opacity-25 text-primary ms-2"
                        style={{ fontSize: "0.65rem" }}
                      >
                        You
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="d-flex align-items-start">
                <small className="text-muted me-3" style={{ minWidth: "40px" }}>
                  To:
                </small>
                <div className="flex-grow-1">
                  <div className="fw-medium">
                    {getRecipientCount()} recipient
                    {getRecipientCount() !== 1 ? "s" : ""}
                  </div>
                  {email.recipients && Array.isArray(email.recipients) && (
                    <div className="mt-1 small text-muted">
                      {email.recipients.slice(0, 2).map((recipient, idx) => {
                        const isCurrentUser =
                          typeof recipient === "object"
                            ? recipient.user_id === user?.id ||
                              recipient.email === user?.email
                            : recipient === user?.email;

                        return (
                          <div
                            key={idx}
                            className="d-flex align-items-center mb-1"
                          >
                            <i
                              data-feather="user"
                              className="me-1"
                              style={{ width: "12px", height: "12px" }}
                            ></i>
                            <span
                              className="text-truncate"
                              style={{ maxWidth: "220px" }}
                            >
                              {typeof recipient === "object"
                                ? recipient.name || recipient.email || "Unknown"
                                : recipient}
                              {isCurrentUser && (
                                <span
                                  className="badge bg-primary bg-opacity-25 text-primary ms-1"
                                  style={{ fontSize: "0.6rem" }}
                                >
                                  You
                                </span>
                              )}
                            </span>
                          </div>
                        );
                      })}
                      {email.recipients.length > 2 && (
                        <div className="text-muted mt-1">
                          +{email.recipients.length - 2} more
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Email Content - Minimal */}
            <div className="mb-3">
              <div className="border rounded p-3 bg-light bg-opacity-25">
                {email.email_body ? (
                  <>
                    <div
                      className={`email-content ${!isExpanded ? "text-truncate" : ""}`}
                      style={{
                        fontSize: "0.85rem",
                        lineHeight: "1.5",
                        maxHeight: isExpanded ? "200px" : "60px",
                        overflowY: isExpanded ? "auto" : "hidden",
                        whiteSpace: isExpanded ? "pre-wrap" : "nowrap",
                      }}
                    >
                      {email.email_body}
                    </div>
                    {!isExpanded && email.email_body.length > 100 && (
                      <button
                        className="btn btn-link btn-sm p-0 mt-2 text-decoration-none"
                        onClick={() => setIsExpanded(true)}
                        style={{ fontSize: "0.8rem" }}
                      >
                        <i
                          data-feather="chevron-down"
                          className="me-1"
                          style={{ width: "12px", height: "12px" }}
                        ></i>
                        Read more
                      </button>
                    )}
                  </>
                ) : (
                  <div className="text-center text-muted py-2">
                    <i
                      data-feather="file-text"
                      style={{ width: "20px", height: "20px" }}
                      className="mb-1"
                    ></i>
                    <div>No message content</div>
                  </div>
                )}
              </div>
            </div>

            {/* Attachments - Minimal */}
            {email.attachments && email.attachments.length > 0 && (
              <div className="mb-3">
                <div className="d-flex align-items-center mb-2">
                  <i
                    data-feather="paperclip"
                    className="me-2 text-muted"
                    style={{ width: "14px", height: "14px" }}
                  ></i>
                  <small className="text-muted fw-medium">
                    Attachments ({email.attachments.length})
                  </small>
                </div>
                <div className="list-group list-group-flush small">
                  {email.attachments.slice(0, 2).map((attachment, index) => (
                    <div
                      key={index}
                      className="list-group-item border-0 px-0 py-1"
                    >
                      <div className="d-flex align-items-center">
                        <div className="bg-info bg-opacity-10 rounded p-1 me-2">
                          <i
                            data-feather="file"
                            className="text-info"
                            style={{ width: "12px", height: "12px" }}
                          ></i>
                        </div>
                        <div
                          className="text-truncate flex-grow-1"
                          style={{ fontSize: "0.8rem" }}
                        >
                          {attachment.name ||
                            attachment.filename ||
                            `File ${index + 1}`}
                        </div>
                      </div>
                    </div>
                  ))}
                  {email.attachments.length > 2 && (
                    <div
                      className="text-muted mt-1"
                      style={{ fontSize: "0.75rem" }}
                    >
                      +{email.attachments.length - 2} more files
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Email Metadata - Minimal */}
            <div className="border-top pt-3">
              <div className="row g-2 small text-muted">
                <div className="col-6">
                  <div className="d-flex align-items-center">
                    <i
                      data-feather="hash"
                      className="me-1"
                      style={{ width: "12px", height: "12px" }}
                    ></i>
                    <span>ID: {email.id}</span>
                  </div>
                </div>
                <div className="col-6 text-end">
                  <div className="d-flex align-items-center justify-content-end">
                    <i
                      data-feather="check-circle"
                      className="me-1"
                      style={{ width: "12px", height: "12px" }}
                    ></i>
                    <span className="text-capitalize">
                      {email.status || "sent"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer - Minimal */}
          <div className="modal-footer border-top-0 pt-2 pb-3 px-3">
            <div className="d-flex justify-content-between w-100">
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={onClose}
                style={{ fontSize: "0.8rem", padding: "0.25rem 0.75rem" }}
              >
                <i
                  data-feather="x"
                  className="me-1"
                  style={{ width: "12px", height: "12px" }}
                ></i>
                Close
              </button>
              <div className="d-flex gap-2">
                {isExpanded && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    onClick={() => setIsExpanded(false)}
                    style={{ fontSize: "0.8rem", padding: "0.25rem 0.75rem" }}
                  >
                    <i
                      data-feather="chevron-up"
                      className="me-1"
                      style={{ width: "12px", height: "12px" }}
                    ></i>
                    Show less
                  </button>
                )}
                {!isSender && (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => {
                      // Reply functionality can be added here
                      console.log("Reply to email:", email.id);
                      onClose();
                    }}
                    style={{ fontSize: "0.8rem", padding: "0.25rem 0.75rem" }}
                  >
                    <i
                      data-feather="corner-up-left"
                      className="me-1"
                      style={{ width: "12px", height: "12px" }}
                    ></i>
                    Reply
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
