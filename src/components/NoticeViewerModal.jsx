// src/components/NoticeViewerModal.jsx
import React, { useEffect } from "react";
import feather from "feather-icons";

const NoticeViewerModal = ({ open, notice, onClose }) => {
  useEffect(() => {
    if (open && feather) {
      feather.replace();
    }
  }, [open]);

  if (!open || !notice) return null;

  const getAttachmentInfo = (url) => {
    if (!url) return { type: "none", icon: "link", color: "secondary" };

    const ext = (url.split(".").pop() || "").split(/\#|\?/)[0].toLowerCase();
    if (!ext) return { type: "link", icon: "link", color: "secondary" };

    if (["png", "jpg", "jpeg", "gif", "webp", "bmp"].includes(ext))
      return { type: "image", icon: "image", color: "success" };
    if (["mp4", "m4v", "webm", "ogv", "ogg"].includes(ext))
      return { type: "video", icon: "video", color: "warning" };
    if (ext === "pdf")
      return { type: "pdf", icon: "file-text", color: "danger" };
    if (["doc", "docx", "ppt", "pptx", "xls", "xlsx"].includes(ext))
      return { type: "document", icon: "file", color: "primary" };

    return { type: "other", icon: "file", color: "secondary" };
  };

  const attachmentInfo = getAttachmentInfo(notice.doc_url);

  return (
    <div
      className="modal-backdrop"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.45)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 13000,
      }}
    >
      <div
        className="modal d-block"
        role="dialog"
        tabIndex="-1"
        onClick={onClose}
      >
        <div
          className="modal-dialog modal-xl"
          role="document"
          onClick={(e) => e.stopPropagation()}
          style={{ maxWidth: "1000px" }}
        >
          <div className="modal-content border-0 shadow-lg">
            {/* Modal Header */}
            <div className="modal-header bg-light border-bottom">
              <div className="d-flex align-items-center justify-content-between w-100">
                <div>
                  <h5 className="modal-title mb-0 fw-bold text-dark">
                    <i data-feather="file-text" className="me-2 text-primary" />
                    {notice.title || "Notice Details"}
                  </h5>
                </div>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close"
                  onClick={onClose}
                />
              </div>
            </div>

            {/* Horizontal Notice Information Bar */}
            <div className="border-bottom bg-white">
              <div className="row g-0">
                <div className="col-md-3 border-end">
                  <div className="p-3">
                    <div className="small text-muted mb-1">Type</div>
                    <div className="fw-semibold">
                      <span
                        className={`badge bg-${notice.notice_type === "url" ? "info" : "primary"}`}
                      >
                        {String(notice.notice_type || "file").toUpperCase()}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="col-md-3 border-end">
                  <div className="p-3">
                    <div className="small text-muted mb-1">Valid Till</div>
                    <div className="fw-semibold">
                      {notice.valid_till ? (
                        <>
                          <div>
                            {new Date(notice.valid_till).toLocaleDateString()}
                          </div>
                          <div className="small text-muted">
                            {new Date(notice.valid_till).toLocaleTimeString(
                              [],
                              { hour: "2-digit", minute: "2-digit" }
                            )}
                          </div>
                        </>
                      ) : (
                        <span className="text-muted fst-italic">
                          Not specified
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="col-md-3 border-end">
                  <div className="p-3">
                    <div className="small text-muted mb-1">Created</div>
                    <div className="fw-semibold">
                      {notice.created_at
                        ? new Date(notice.created_at).toLocaleString()
                        : "-"}
                    </div>
                  </div>
                </div>
                <div className="col-md-3">
                  <div className="p-3">
                    <div className="small text-muted mb-1">Updated</div>
                    <div className="fw-semibold">
                      {notice.updated_at
                        ? new Date(notice.updated_at).toLocaleString()
                        : "-"}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Main Content Area */}
            <div
              className="modal-body"
              style={{ maxHeight: "70vh", overflowY: "auto" }}
            >
              <div className="row g-4">
                {/* Notice Content - Left Column */}
                <div className="col-lg-8">
                  <div className="card border-0 shadow-sm h-100">
                    <div className="card-header bg-white border-bottom">
                      <h6 className="mb-0 fw-semibold">
                        <i
                          data-feather="align-left"
                          className="me-2 text-primary"
                        />
                        Notice Content
                      </h6>
                    </div>
                    <div className="card-body p-4">
                      {notice.notice_note ? (
                        <div
                          className="notice-content"
                          style={{
                            lineHeight: "1.8",
                            overflowWrap: "break-word",
                          }}
                        >
                          <div
                            dangerouslySetInnerHTML={{
                              __html: notice.notice_note,
                            }}
                            style={{
                              fontFamily:
                                "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
                              fontSize: "15px",
                              color: "#2c3e50",
                            }}
                          />
                        </div>
                      ) : (
                        <div className="text-center py-5">
                          <i
                            data-feather="file-text"
                            className="text-muted mb-3"
                            style={{ width: "48px", height: "48px" }}
                          />
                          <p className="text-muted mb-0">
                            No content available for this notice
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Attachment - Right Column */}
                <div className="col-lg-4">
                  <div className="card border-0 shadow-sm h-100">
                    <div className="card-header bg-white border-bottom">
                      <h6 className="mb-0 fw-semibold">
                        <i
                          data-feather="paperclip"
                          className="me-2 text-primary"
                        />
                        Attachment
                      </h6>
                    </div>
                    <div className="card-body p-4">
                      {notice.doc_url ? (
                        <div className="text-center">
                          {/* Image or Icon */}
                          {attachmentInfo.type === "image" ? (
                            <div className="mb-4">
                              <img
                                src={notice.doc_url}
                                alt="Attachment"
                                className="img-fluid rounded border"
                                style={{
                                  maxHeight: "200px",
                                  objectFit: "contain",
                                }}
                              />
                            </div>
                          ) : (
                            <div className="mb-4">
                              <div
                                className={`bg-${attachmentInfo.color}-subtle text-${attachmentInfo.color} rounded-circle d-inline-flex align-items-center justify-content-center`}
                                style={{ width: "120px", height: "120px" }}
                              >
                                <i
                                  data-feather={attachmentInfo.icon}
                                  style={{ width: "48px", height: "48px" }}
                                />
                              </div>
                              <div className="mt-3">
                                <div className="fw-semibold">
                                  {attachmentInfo.type.toUpperCase()}
                                </div>
                                <div className="small text-muted">
                                  {notice.notice_type === "url"
                                    ? "External Link"
                                    : "Uploaded File"}
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Download/Open Button */}
                          <div className="mb-3">
                            <a
                              href={notice.doc_url}
                              target="_blank"
                              rel="noreferrer"
                              className={`btn btn-${attachmentInfo.color} w-100`}
                            >
                              <i
                                data-feather={
                                  notice.notice_type === "url"
                                    ? "external-link"
                                    : "download"
                                }
                                className="me-2"
                              />
                              {notice.notice_type === "url"
                                ? "Open Link"
                                : "Download File"}
                            </a>
                          </div>

                          {/* Preview Button */}
                          {(attachmentInfo.type === "image" ||
                            attachmentInfo.type === "pdf") && (
                            <div>
                              <button
                                type="button"
                                className="btn btn-outline-secondary w-100"
                                onClick={() => {
                                  if (typeof window.openViewer === "function") {
                                    window.openViewer(
                                      notice.doc_url,
                                      notice.title || "Preview"
                                    );
                                  }
                                }}
                              >
                                <i data-feather="maximize" className="me-2" />
                                Preview{" "}
                                {attachmentInfo.type === "pdf"
                                  ? "PDF"
                                  : "Image"}
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-center py-5">
                          <i
                            data-feather="paperclip"
                            className="text-muted mb-3"
                            style={{ width: "48px", height: "48px" }}
                          />
                          <p className="text-muted mb-0">
                            No attachment available
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="modal-footer bg-light border-top">
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={onClose}
              >
                <i data-feather="x" className="me-1" />
                Close
              </button>
              {notice.doc_url && (
                <a
                  href={notice.doc_url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-primary"
                >
                  <i
                    data-feather={
                      notice.notice_type === "url"
                        ? "external-link"
                        : "download"
                    }
                    className="me-1"
                  />
                  {notice.notice_type === "url" ? "Open Link" : "Download"}
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .notice-content h1, .notice-content h2, .notice-content h3, .notice-content h4 {
          margin-top: 1.5rem;
          margin-bottom: 1rem;
          color: #2c3e50;
          font-weight: 600;
        }
        .notice-content p {
          margin-bottom: 1rem;
          line-height: 1.6;
        }
        .notice-content ul, .notice-content ol {
          padding-left: 1.5rem;
          margin-bottom: 1rem;
        }
        .notice-content li {
          margin-bottom: 0.5rem;
        }
        .notice-content blockquote {
          border-left: 4px solid #0d6efd;
          padding-left: 1rem;
          margin-left: 0;
          font-style: italic;
          color: #6c757d;
        }
        .notice-content pre {
          background: #f8f9fa;
          padding: 1rem;
          border-radius: 6px;
          overflow-x: auto;
          margin-bottom: 1rem;
        }
        .notice-content code {
          background: #f1f3f5;
          padding: 0.2rem 0.4rem;
          border-radius: 4px;
          font-size: 0.9em;
          color: #d63384;
        }
        .notice-content table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 1rem;
        }
        .notice-content table th,
        .notice-content table td {
          border: 1px solid #dee2e6;
          padding: 0.75rem;
          text-align: left;
        }
        .notice-content table th {
          background-color: #f8f9fa;
          font-weight: 600;
        }
        .bg-primary-subtle {
          background-color: rgba(13, 110, 253, 0.1) !important;
        }
        .bg-success-subtle {
          background-color: rgba(25, 135, 84, 0.1) !important;
        }
        .bg-danger-subtle {
          background-color: rgba(220, 53, 69, 0.1) !important;
        }
        .bg-warning-subtle {
          background-color: rgba(255, 193, 7, 0.1) !important;
        }
        .bg-info-subtle {
          background-color: rgba(13, 202, 240, 0.1) !important;
        }
      `}</style>
    </div>
  );
};

export default NoticeViewerModal;
