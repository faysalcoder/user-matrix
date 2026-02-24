// src/components/helpDesk/TicketDetailsModal.jsx
import React, { useMemo } from "react";

/**
 * TicketDetailsModal
 *
 * Props:
 *  - show (bool)
 *  - ticket (object) - fields supported:
 *      id, ticket_no, title, user_id, user_name, user_designation,
 *      details, doc_url (or doc, attachment), request_category,
 *      assigned_to (int), assigned_to_name (string),
 *      assigned_to_ids (array of ids), assigned_to_users (array of user objects),
 *      assigned_by (int), assigned_by_name (string), assigned_by_email (string),
 *      status, priority, request_time, created_at, last_update_time, updated_at,
 *      resolve_time, location_id, location (object), etc.
 *  - onClose() - required
 *  - onOpenMedia({ open, src, type, title }) - optional; used to open MediaViewer
 *
 * Backward-compatible: if backend returns single-assignee fields only, modal still works.
 */

const Icon = {
  Close: (props) => (
    <svg viewBox="0 0 24 24" width="16" height="16" {...props}>
      <path
        fill="currentColor"
        d="M18.3 5.71a1 1 0 0 0-1.42 0L12 10.59 7.12 5.7A1 1 0 0 0 5.7 7.12L10.59 12l-4.88 4.88a1 1 0 1 0 1.41 1.41L12 13.41l4.88 4.88a1 1 0 0 0 1.41-1.41L13.41 12l4.88-4.88a1 1 0 0 0 0-1.41z"
      />
    </svg>
  ),
  Pdf: (props) => (
    <svg viewBox="0 0 24 24" width="42" height="42" {...props}>
      <path
        fill="currentColor"
        d="M6 2h7l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM13 3.5V9h5.5L13 3.5z"
      />
    </svg>
  ),
  File: (props) => (
    <svg viewBox="0 0 24 24" width="42" height="42" {...props}>
      <path
        fill="currentColor"
        d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"
      />
    </svg>
  ),
  Open: (props) => (
    <svg viewBox="0 0 24 24" width="14" height="14" {...props}>
      <path
        fill="currentColor"
        d="M14 3h7v7h-2V6.41l-9.29 9.3-1.42-1.42 9.3-9.29H14V3zM5 5h6v2H7v10h10v-4h2v6H5z"
      />
    </svg>
  ),
  Download: (props) => (
    <svg viewBox="0 0 24 24" width="14" height="14" {...props}>
      <path
        fill="currentColor"
        d="M12 3v10.59l3.3-3.29 1.4 1.42L12 17.41 6.3 11.72l1.4-1.42L11 13.59V3zM5 19h14v2H5z"
      />
    </svg>
  ),
  Location: (props) => (
    <svg viewBox="0 0 24 24" width="14" height="14" {...props}>
      <path
        fill="currentColor"
        d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z"
      />
    </svg>
  ),
};

export default function TicketDetailsModal({
  show,
  ticket,
  onClose,
  onOpenMedia,
}) {
  if (!show || !ticket) return null;
  console.log("Rendering TicketDetailsModal for ticket:", ticket);
  // helpers
  const inferType = (url) => {
    if (!url) return "other";
    const ext = (String(url).split(".").pop() || "")
      .split(/\#|\?/)[0]
      .toLowerCase();
    if (["png", "jpg", "jpeg", "gif", "webp", "bmp"].includes(ext))
      return "image";
    if (["mp4", "m4v", "webm", "ogv", "ogg"].includes(ext)) return "video";
    if (ext === "pdf") return "pdf";
    if (["doc", "docx", "ppt", "pptx", "xls", "xlsx"].includes(ext))
      return "doc";
    return "other";
  };

  const getDocUrl = (p) => {
    if (!p) return null;
    return String(p);
  };

  const formatDateTime = (iso) => {
    if (!iso) return null;
    const d = new Date(iso);
    if (isNaN(d)) return iso;
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    let hh = d.getHours();
    const min = String(d.getMinutes()).padStart(2, "0");
    const ampm = hh >= 12 ? "PM" : "AM";
    hh = hh % 12;
    hh = hh === 0 ? 12 : hh;
    return `${dd}-${mm}-${yyyy} • ${hh}:${min} ${ampm}`;
  };

  const priorityLabel = (p) =>
    p ? p.replace(/_/g, " ").replace(/\b\w/g, (s) => s.toUpperCase()) : "-";
  const statusLabel = (s) =>
    s ? s.replace(/_/g, " ").replace(/\b\w/g, (t) => t.toUpperCase()) : "-";

  const docUrl = useMemo(
    () => getDocUrl(ticket.doc_url || ticket.doc || ticket.attachment),
    [ticket],
  );
  const mediaType = useMemo(() => inferType(docUrl), [docUrl]);

  const openMedia = (src) => {
    if (!src) return;
    const type = inferType(src);
    if (onOpenMedia) {
      onOpenMedia({ open: true, src, type, title: ticket.title || "Preview" });
    } else {
      window.open(src, "_blank", "noopener,noreferrer");
    }
  };

  const showIf = (v) => v !== undefined && v !== null && v !== "";

  // ---- Multi-assignee support for Assigned To ----
  const assignedUsers = useMemo(() => {
    if (
      Array.isArray(ticket.assigned_to_users) &&
      ticket.assigned_to_users.length
    )
      return ticket.assigned_to_users.map((u) => ({
        id: u.id,
        name: u.name || `User #${u.id}`,
        email: u.email || "",
        designation: u.designation || "",
      }));

    if (
      Array.isArray(ticket.assigned_to_ids) &&
      ticket.assigned_to_ids.length
    ) {
      return ticket.assigned_to_ids.map((id) => ({
        id,
        name: `User #${id}`,
        email: "",
        designation: "",
      }));
    }

    if (ticket.assigned_to) {
      const id = Number(ticket.assigned_to) || null;
      return [
        {
          id,
          name: ticket.assigned_to_name || `User #${id ?? "?"}`,
          email: ticket.assigned_to_email || "",
          designation: ticket.assigned_to_designation || "",
        },
      ];
    }
    return [];
  }, [ticket]);

  const assignedNamesDisplay = useMemo(() => {
    if (!assignedUsers.length) return ticket.assigned_to_name || "Unassigned";
    const names = assignedUsers.map((u) => u.name || `User #${u.id}`);
    if (names.length <= 3) return names.join(", ");
    return `${names.slice(0, 2).join(", ")} +${names.length - 2} more`;
  }, [assignedUsers, ticket]);

  const assignedFullNames = useMemo(
    () =>
      assignedUsers.length
        ? assignedUsers.map((u) => u.name || `User #${u.id}`)
        : [],
    [assignedUsers],
  );

  // ---- Assigned By (single user) ----
  const assignedByName =
    ticket.assigned_by_name || ticket.assigned_by_username || null;
  const assignedByEmail = ticket.assigned_by_email || null;

  // ---- Location display ----
  const getLocationDisplay = useMemo(() => {
    if (!ticket.location_id && !ticket.location) return null;

    // If location is an object with details
    if (ticket.location && typeof ticket.location === "object") {
      const loc = ticket.location;
      let display = loc.address || "";

      if (loc.name) {
        display = display ? `${display}, ${loc.name}` : loc.name;
      }

      // Add type if available
      if (loc.type) {
        const typeMap = {
          office: "Head Office",
          showroom: "Showroom",
          franchise: "Franchise",
          other: "Other",
        };
        const typeDisplay = typeMap[loc.type] || loc.type;
        if (display) {
          display = `${display} (${typeDisplay})`;
        } else {
          display = typeDisplay;
        }
      }

      return display || `Location #${loc.id || ticket.location_id}`;
    }

    // If we have location fields directly on ticket
    let display = ticket.location_address || "";
    if (ticket.location_country) {
      display = display
        ? `${display}, ${ticket.location_country}`
        : ticket.location_country;
    }

    if (ticket.location_type) {
      const typeMap = {
        office: "Head Office",
        showroom: "Showroom",
        franchise: "Franchise",
        other: "Other",
      };
      const typeDisplay = typeMap[ticket.location_type] || ticket.location_type;
      if (display) {
        display = `${display} (${typeDisplay})`;
      } else {
        display = typeDisplay;
      }
    }

    return (
      display || (ticket.location_id ? `Location #${ticket.location_id}` : null)
    );
  }, [ticket]);

  const ticketNo = ticket.ticket_no || (ticket.id ? `TKT-${ticket.id}` : "—");

  // Determine whether to show resolved time based on route:
  // - If opened from /help-desk/my-tickets => do NOT show resolved time
  // - If opened from /help-desk/dashboard => show resolved time (if present)
  // - Otherwise fallback to original behavior (show if resolve_time exists)
  const showResolved = useMemo(() => {
    const hasResolve =
      ticket.resolve_time !== undefined &&
      ticket.resolve_time !== null &&
      ticket.resolve_time !== "";
    if (!hasResolve) return false;
    if (typeof window === "undefined") return true;
    const path = window.location.pathname || "";
    if (path.startsWith("/help-desk/my-tickets")) return false;
    if (path.startsWith("/help-desk/dashboard")) return true;
    return true;
  }, [ticket]);

  // Pills
  const Pill = ({ children, style = {} }) => (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "6px 10px",
        borderRadius: 999,
        fontWeight: 700,
        fontSize: 13,
        ...style,
      }}
    >
      {children}
    </span>
  );

  const PriorityPill = ({ p }) => {
    const map = {
      urgent: { bg: "#ffecec", color: "#9b2b2b" },
      high: { bg: "#fff7ed", color: "#a54f00" },
      medium: { bg: "#fffdf0", color: "#7a5a00" },
      low: { bg: "#f1f5f9", color: "#374151" },
    };
    const s = map[p] || { bg: "#f1f5f9", color: "#374151" };
    return (
      <Pill style={{ background: s.bg, color: s.color }}>
        {priorityLabel(p)}
      </Pill>
    );
  };

  const StatusPill = ({ s }) => {
    const map = {
      open: { bg: "#e6f0ff", color: "#0b4fe6" },
      in_progress: { bg: "#eef6ff", color: "#0b61ff" },
      on_hold: { bg: "#fff7ed", color: "#a55a00" },
      resolved: { bg: "#e9fff3", color: "#047a4f" },
      archived: { bg: "#f1f5f9", color: "#374151" },
      trash: { bg: "#fafafa", color: "#222" },
    };
    const st = map[s] || { bg: "#f1f5f9", color: "#374151" };
    return (
      <Pill style={{ background: st.bg, color: st.color }}>
        {statusLabel(s)}
      </Pill>
    );
  };

  return (
    <>
      {/* Backdrop */}
      <div className="tdm-backdrop" onClick={onClose} aria-hidden="true" />

      <div
        className="modal fade show d-block"
        tabIndex="-1"
        role="dialog"
        aria-modal="true"
      >
        <div
          className="modal-dialog modal-lg modal-dialog-centered"
          role="document"
        >
          <div
            className="modal-content"
            style={{
              borderRadius: 12,
              overflow: "hidden",
              fontFamily:
                "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial",
              color: "#0f172a",
            }}
          >
            {/* Header */}
            <div
              className="modal-header"
              style={{
                padding: 14,
                borderBottom: "1px solid rgba(15,23,42,0.06)",
                display: "flex",
                gap: 12,
                alignItems: "center",
              }}
            >
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <div
                  style={{ fontWeight: 800, fontSize: 14, color: "#111827" }}
                >
                  {ticketNo}
                </div>
                <div style={{ fontWeight: 800, fontSize: 16 }}>
                  {ticket.title || "-"}
                </div>
              </div>

              <div
                style={{
                  marginLeft: "auto",
                  display: "flex",
                  gap: 10,
                  alignItems: "center",
                }}
              >
                {showIf(ticket.priority) && (
                  <PriorityPill p={ticket.priority} />
                )}
                {showIf(ticket.status) && <StatusPill s={ticket.status} />}
                <button
                  type="button"
                  className="btn"
                  aria-label="Close"
                  onClick={onClose}
                  style={{
                    background: "transparent",
                    border: "none",
                    padding: 8,
                    cursor: "pointer",
                    color: "#6b7280",
                  }}
                >
                  <Icon.Close />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="modal-body" style={{ padding: 18 }}>
              <div className="row g-3">
                {/* Left: Media */}
                <div className="col-md-5">
                  <div
                    className="media-card"
                    role={docUrl ? "button" : undefined}
                    onClick={() => docUrl && openMedia(docUrl)}
                    tabIndex={docUrl ? 0 : -1}
                    onKeyDown={(e) =>
                      (e.key === "Enter" || e.key === " ") &&
                      docUrl &&
                      openMedia(docUrl)
                    }
                    style={{
                      borderRadius: 8,
                      border: "1px solid rgba(15,23,42,0.06)",
                      padding: 16,
                      minHeight: 200,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: "#fbfdff",
                      cursor: docUrl ? "pointer" : "default",
                      textAlign: "center",
                    }}
                    title={
                      docUrl ? "Click to preview attachment" : "No attachment"
                    }
                  >
                    {docUrl ? (
                      (() => {
                        if (mediaType === "image") {
                          return (
                            <img
                              src={docUrl}
                              alt={ticket.title || "attachment"}
                              style={{
                                maxWidth: "100%",
                                maxHeight: 260,
                                borderRadius: 8,
                                objectFit: "cover",
                                boxShadow: "0 8px 24px rgba(2,6,23,0.06)",
                              }}
                            />
                          );
                        }
                        if (mediaType === "pdf") {
                          return (
                            <div
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                              }}
                            >
                              <Icon.Pdf style={{ color: "#d43d3d" }} />
                              <div
                                style={{
                                  fontWeight: 800,
                                  fontSize: 14,
                                  marginTop: 8,
                                }}
                              >
                                PDF Document
                              </div>
                              <div
                                style={{
                                  color: "#64748b",
                                  marginTop: 6,
                                  fontSize: 13,
                                }}
                              >
                                {String(docUrl).split("/").pop()}
                              </div>
                              <div
                                style={{
                                  fontSize: 12,
                                  color: "#94a3b8",
                                  marginTop: 8,
                                }}
                              >
                                Click to preview
                              </div>
                            </div>
                          );
                        }
                        if (mediaType === "doc") {
                          return (
                            <div
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                              }}
                            >
                              <Icon.File style={{ color: "#2b6fb5" }} />
                              <div
                                style={{
                                  fontWeight: 800,
                                  fontSize: 14,
                                  marginTop: 8,
                                }}
                              >
                                Document
                              </div>
                              <div
                                style={{
                                  color: "#64748b",
                                  marginTop: 6,
                                  fontSize: 13,
                                }}
                              >
                                {String(docUrl).split("/").pop()}
                              </div>
                              <div
                                style={{
                                  fontSize: 12,
                                  color: "#94a3b8",
                                  marginTop: 8,
                                }}
                              >
                                Click to open
                              </div>
                            </div>
                          );
                        }
                        return (
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "center",
                            }}
                          >
                            <Icon.File style={{ color: "#475569" }} />
                            <div
                              style={{
                                fontWeight: 800,
                                fontSize: 14,
                                marginTop: 8,
                              }}
                            >
                              Attachment
                            </div>
                            <div
                              style={{
                                color: "#64748b",
                                marginTop: 6,
                                fontSize: 13,
                              }}
                            >
                              {String(docUrl).split("/").pop()}
                            </div>
                            <div
                              style={{
                                fontSize: 12,
                                color: "#94a3b8",
                                marginTop: 8,
                              }}
                            >
                              Click to open / download
                            </div>
                          </div>
                        );
                      })()
                    ) : (
                      <div style={{ color: "#64748b" }}>
                        <div style={{ fontWeight: 800, fontSize: 14 }}>
                          No Attachment
                        </div>
                        <div style={{ fontSize: 13, marginTop: 6 }}>
                          No picture or file provided
                        </div>
                      </div>
                    )}
                  </div>

                  {docUrl && (
                    <div
                      style={{
                        marginTop: 12,
                        display: "flex",
                        gap: 8,
                        flexWrap: "wrap",
                        justifyContent: "center",
                      }}
                    >
                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm"
                        onClick={() => openMedia(docUrl)}
                        title="Preview"
                      >
                        <Icon.Open style={{ marginRight: 8 }} /> Preview
                      </button>
                      <a
                        href={docUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-outline-secondary btn-sm"
                        title="Open in new tab"
                      >
                        <Icon.Download style={{ marginRight: 8 }} /> Open /
                        Download
                      </a>
                    </div>
                  )}
                </div>

                {/* Right: Meta */}
                <div
                  className="col-md-7"
                  style={{ display: "flex", flexDirection: "column", gap: 10 }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 12,
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      {showIf(ticket.user_name) && (
                        <>
                          <div className="small text-muted">Created By</div>
                          <div style={{ fontWeight: 800, fontSize: 15 }}>
                            {ticket.user_name}
                          </div>
                          {ticket.user_designation && (
                            <div className="small text-muted">
                              {ticket.user_designation}
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    <div style={{ width: 220 }}>
                      {showIf(ticket.request_category) && (
                        <>
                          <div className="small text-muted">Category</div>
                          <div style={{ fontWeight: 700 }}>
                            {ticket.request_category}
                          </div>
                        </>
                      )}

                      {/* Location Display */}
                      {getLocationDisplay && (
                        <div style={{ marginTop: 10 }}>
                          <div className="small text-muted">Location</div>
                          <div
                            style={{
                              fontWeight: 700,
                              display: "flex",
                              gap: 6,
                              alignItems: "flex-start",
                              fontSize: 14,
                            }}
                          >
                            <Icon.Location
                              style={{ color: "#6b7280", marginTop: 2 }}
                            />
                            <div
                              style={{
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                            >
                              {getLocationDisplay}
                            </div>
                          </div>
                        </div>
                      )}

                      <div style={{ marginTop: 10 }}>
                        <div className="small text-muted">Assigned To</div>
                        <div
                          style={{
                            fontWeight: 700,
                            display: "flex",
                            gap: 8,
                            alignItems: "center",
                          }}
                        >
                          <div
                            title={assignedFullNames.join(", ") || ""}
                            style={{
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {assignedNamesDisplay}
                          </div>
                          {assignedUsers.length > 1 && (
                            <span
                              style={{
                                background: "#eef2ff",
                                color: "#3730a3",
                                padding: "3px 8px",
                                borderRadius: 999,
                                fontWeight: 700,
                                fontSize: 12,
                              }}
                            >
                              {assignedUsers.length}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Assigned By */}
                      <div style={{ marginTop: 10 }}>
                        <div className="small text-muted">Assigned By</div>
                        <div style={{ fontWeight: 700 }}>
                          {assignedByName ? (
                            <>
                              <span>{assignedByName}</span>
                              {assignedByEmail ? (
                                <span
                                  style={{
                                    marginLeft: 8,
                                    color: "#6b7280",
                                    fontWeight: 500,
                                  }}
                                ></span>
                              ) : null}
                            </>
                          ) : (
                            <span className="small text-muted">—</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Note */}
                  <div>
                    <div className="small text-muted">Details</div>
                    <div
                      style={{
                        background: "#f8fafc",
                        padding: 12,
                        borderRadius: 8,
                        marginTop: 8,
                        fontSize: 14,
                        whiteSpace: "pre-wrap",
                        minHeight: 56,
                      }}
                    >
                      {ticket.details ? (
                        ticket.details
                      ) : (
                        <span style={{ color: "#94a3b8" }}>
                          No details provided
                        </span>
                      )}
                    </div>
                  </div>
                  {/* Remarks */}

                  <div>
                    <div className="small text-muted">Remarks</div>
                    <div
                      style={{
                        background: "#f8fafc",
                        padding: 12,
                        borderRadius: 8,
                        marginTop: 8,
                        fontSize: 14,
                        whiteSpace: "pre-wrap",
                        minHeight: 56,
                      }}
                    >
                      {ticket.remarks ? (
                        ticket.remarks
                      ) : (
                        <span style={{ color: "#94a3b8" }}>
                          No remarks provided
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Timestamps */}
                  <div
                    style={{
                      display: "flex",
                      gap: 18,
                      marginTop: 4,
                      flexWrap: "wrap",
                      flexDirection: "column",
                    }}
                  >
                    {showIf(ticket.created_at || ticket.request_time) && (
                      <div>
                        <div className="small text-muted">Created</div>
                        <div style={{ fontWeight: 700 }}>
                          {formatDateTime(
                            ticket.created_at || ticket.request_time,
                          )}
                        </div>
                      </div>
                    )}

                    {showIf(ticket.last_update_time || ticket.updated_at) && (
                      <div>
                        <div className="small text-muted">Last Updated</div>
                        <div style={{ fontWeight: 700 }}>
                          {formatDateTime(
                            ticket.last_update_time || ticket.updated_at,
                          )}
                        </div>
                      </div>
                    )}

                    {showResolved && (
                      <div>
                        <div className="small text-muted">Resolved</div>
                        <div style={{ fontWeight: 700 }}>
                          {formatDateTime(ticket.resolve_time)}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div
              className="modal-footer"
              style={{
                padding: 12,
                gap: 8,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  className="btn btn-light btn-sm"
                  onClick={onClose}
                  style={{ fontWeight: 700 }}
                >
                  Back
                </button>
              </div>

              <div>
                <button
                  className="btn btn-outline-secondary btn-sm"
                  onClick={onClose}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Scoped styles */}
      <style>{`
        .tdm-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(6,8,15,0.45);
          z-index: 1050;
        }
        .modal.fade.show.d-block { z-index: 1100; }
        @media (max-width: 768px) {
          .modal-dialog.modal-lg { max-width: 94%; margin: 10px; }
          .media-card img { max-height: 180px; }
        }
      `}</style>
    </>
  );
}
