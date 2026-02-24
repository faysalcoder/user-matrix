// src/components/helpDesk/EditTicketModal.jsx
import React, { useEffect, useState } from "react";
import useLocation from "../../hooks/useLocation"; // Add location hook

const CATEGORIES = [
  { value: "", label: "Select (optional)" },
  { value: "IT", label: "IT" },
  { value: "Supplies Request", label: "Supplies Request" },
  { value: "Cleaning & Housekeeping", label: "Cleaning & Housekeeping" },
  { value: "General Maintenance", label: "General Maintenance" },
  { value: "Administrative support", label: "Administrative support" },
  { value: "other", label: "Other" },
];

export default function EditTicketModal({
  show,
  ticket,
  onClose,
  onSave,
  loading = false,
}) {
  const { listLocations, listLoading, listError } = useLocation(); // Add location hook

  const [form, setForm] = useState({
    title: "",
    details: "",
    request_category: "",
    priority: "", // Add priority field
    location_id: "", // Add location_id field
    doc_url: "",
  });
  const [otherCategory, setOtherCategory] = useState("");
  const [file, setFile] = useState(null);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState(null);
  const [locations, setLocations] = useState([]);
  const [loadingLocations, setLoadingLocations] = useState(false);

  // Fetch locations when modal opens
  useEffect(() => {
    if (show) {
      fetchLocations();
    }
  }, [show]);

  useEffect(() => {
    if (ticket) {
      setForm({
        title: ticket.title || "",
        details: ticket.details || "",
        request_category: ticket.request_category || "",
        priority: ticket.priority || "", // Set priority from ticket
        location_id: ticket.location_id || "", // Set location_id from ticket
        doc_url: ticket.doc_url || ticket.doc || ticket.doc_link || "",
      });

      // Handle "other" category
      if (
        ticket.request_category &&
        !CATEGORIES.find((c) => c.value === ticket.request_category)
      ) {
        setOtherCategory(ticket.request_category);
        setForm((prev) => ({ ...prev, request_category: "other" }));
      } else {
        setOtherCategory("");
      }

      setFile(null);
      setFileName("");
      setError(null);
    }
  }, [ticket]);

  const fetchLocations = async () => {
    setLoadingLocations(true);
    try {
      // Fetch active locations (open status)
      const locationData = await listLocations({ status: "active" });

      // Ensure we have an array
      if (Array.isArray(locationData)) {
        setLocations(locationData);
      } else if (locationData && Array.isArray(locationData.data)) {
        setLocations(locationData.data);
      } else if (
        locationData &&
        locationData.data &&
        Array.isArray(locationData.data.data)
      ) {
        setLocations(locationData.data.data);
      } else {
        setLocations([]);
      }
    } catch (err) {
      console.error("Failed to fetch locations:", err);
      setLocations([]);
    } finally {
      setLoadingLocations(false);
    }
  };

  const resetForm = () => {
    setForm({
      title: "",
      details: "",
      request_category: "",
      priority: "",
      location_id: "",
      doc_url: "",
    });
    setOtherCategory("");
    setFile(null);
    setFileName("");
    setError(null);
  };

  const handleChange = (key, val) =>
    setForm((prev) => ({ ...prev, [key]: val }));

  const handleFile = (e) => {
    setError(null);
    const f = e.target.files[0] || null;
    if (f) {
      if (f.size > 5 * 1024 * 1024) {
        setError("Attachment must be 5MB or smaller.");
        setFile(null);
        setFileName("");
        e.target.value = "";
        return;
      }
      setFile(f);
      setFileName(f.name);
    } else {
      setFile(null);
      setFileName("");
    }
  };

  const removeFile = () => {
    setFile(null);
    setFileName("");
    setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!form.title.trim()) {
      setError("Title is required.");
      return;
    }

    if (!ticket || !ticket.id) {
      setError("Ticket not selected.");
      return;
    }

    try {
      const fd = new FormData();
      fd.append("title", form.title.trim());
      fd.append("details", form.details || "");
      const categoryValue =
        form.request_category === "other"
          ? otherCategory || ""
          : form.request_category || "";
      if (categoryValue) fd.append("request_category", categoryValue);

      // Add priority if it exists
      if (form.priority) {
        fd.append("priority", form.priority);
      }

      // Add location_id if selected (will be normalized by updateTicket)
      if (form.location_id && form.location_id !== "") {
        fd.append("location_id", form.location_id);
      } else {
        // Send empty string so server can normalize to null
        fd.append("location_id", "");
      }

      if (file) fd.append("doc", file);
      if (form.doc_url) fd.append("doc_url", form.doc_url);

      if (onSave) {
        await onSave(ticket.id, fd);
      }
      resetForm();
      onClose();
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to update ticket",
      );
    }
  };

  if (!show) return null;

  // Format location display text
  const getLocationDisplay = (location) => {
    if (!location) return "";

    let display = location.address || "";
    if (location.country) {
      display = display ? `${display}, ${location.country}` : location.country;
    }

    // Add type in parentheses if available
    if (location.type) {
      const typeMap = {
        office: "Head Office",
        showroom: "Showroom",
        franchise: "Franchise",
        other: "Other",
      };
      const typeDisplay = typeMap[location.type] || location.type;
      display = display ? `${display} (${typeDisplay})` : typeDisplay;
    }

    return display || `Location #${location.id}`;
  };

  const backdropStyle = {
    zIndex: 1050,
    position: "fixed",
    inset: 0,
    backgroundColor: "rgba(8,12,20,0.48)",
    backdropFilter: "blur(2px)",
  };

  const modalWrapperStyle = {
    zIndex: 1060,
    position: "fixed",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflowY: "auto",
    padding: "2rem",
  };

  return (
    <>
      <div
        className="modal-backdrop fade show"
        style={backdropStyle}
        onClick={() => !loading && onClose()}
        aria-hidden="true"
      />

      <div
        className="modal fade show"
        tabIndex="-1"
        role="dialog"
        aria-modal="true"
        aria-labelledby="editTicketModalLabel"
        style={modalWrapperStyle}
      >
        <div
          className="modal-dialog modal-dialog-centered"
          role="document"
          style={{ maxWidth: 920, width: "100%", margin: "0 auto" }}
        >
          <div className="modal-content modern-modal">
            <style>{`
              .modern-modal {
                border-radius: 14px;
                overflow: hidden;
                box-shadow: 0 12px 40px rgba(2,6,23,0.24);
                animation: modalIn 180ms ease;
                border: 1px solid rgba(255,255,255,0.04);
                background: linear-gradient(180deg, rgba(255,255,255,0.98), #ffffff);
              }
              @keyframes modalIn {
                from { transform: translateY(8px) scale(0.995); opacity: 0; }
                to { transform: translateY(0) scale(1); opacity: 1; }
              }
              .modern-modal .modal-header {
                align-items: center;
                gap: 12px;
                padding: 18px 22px;
                border-bottom: 0;
              }
              .modern-modal .modal-title {
                display: flex;
                align-items: center;
                gap: 12px;
                font-size: 18px;
                margin: 0;
              }
              .modern-modal .title-icon {
                width: 40px;
                height: 40px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border-radius: 10px;
                background: linear-gradient(135deg,#7ad0ff,#5b8cff);
                color: white;
                font-weight: 700;
                box-shadow: 0 6px 18px rgba(91,140,255,0.18);
              }
              .modern-modal .modal-sub {
                color: #6b7280;
                font-size: 13px;
                margin-top: 4px;
              }
              .modern-modal .modal-body { padding: 18px 22px 16px; }
              .modern-modal .form-label { font-weight: 600; font-size: 13px; }
              .modern-modal .form-control { border-radius: 8px; }
              .modern-modal .info-panel {
                background: linear-gradient(180deg,#fbfdff,#f7fbff);
                border-radius: 10px;
                padding: 14px;
                border: 1px solid rgba(10, 70, 150, 0.04);
                box-shadow: inset 0 2px 6px rgba(255,255,255,0.6);
              }
              .modern-modal .btn-primary {
                box-shadow: 0 8px 20px rgba(59,130,246,0.14);
                border-radius: 10px;
                padding: 8px 18px;
                font-weight: 600;
              }
              .modern-modal .btn-ghost {
                background: transparent;
                border: 1px solid rgba(16,24,40,0.06);
                border-radius: 10px;
                padding: 7px 14px;
              }
              .modern-modal .small-muted { color: #6b7280; font-size: 13px; }
              .modern-modal .file-chip {
                display:flex;
                align-items:center;
                gap:10px;
                background: rgba(13,110,253,0.06);
                padding:8px 10px;
                border-radius: 8px;
                font-size: 13px;
              }
              .modern-modal .error-box { color: #b91c1c; font-size: 13px; }
              .modern-modal .location-loading {
                padding: 8px;
                text-align: center;
                color: #6b7280;
                font-size: 13px;
              }
              .modern-modal .location-error {
                padding: 8px;
                text-align: center;
                color: #b91c1c;
                font-size: 13px;
                background: rgba(185,28,28,0.05);
                border-radius: 6px;
                margin-bottom: 12px;
              }
            `}</style>

            <form onSubmit={handleSubmit}>
              <div className="modal-header">
                <div>
                  <div className="modal-title">
                    <div className="title-icon">✏️</div>
                    <div>
                      <div>Edit Ticket #{ticket?.id}</div>
                      <div className="modal-sub">
                        Update ticket details and attachments
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="modal-body">
                <div className="container-fluid">
                  <div className="row gx-4">
                    <div className="col-lg-7">
                      <div className="mb-3">
                        <label htmlFor="ticketTitle" className="form-label">
                          Subject <span style={{ color: "#ef4444" }}>*</span>
                        </label>
                        <input
                          id="ticketTitle"
                          className="form-control form-control-lg"
                          value={form.title}
                          onChange={(e) =>
                            handleChange("title", e.target.value)
                          }
                          placeholder="Brief summary of the issue"
                          required
                          autoFocus
                          disabled={loading}
                        />
                      </div>

                      <div className="mb-3">
                        <label htmlFor="ticketDetails" className="form-label">
                          Details
                        </label>
                        <textarea
                          id="ticketDetails"
                          className="form-control"
                          rows={5}
                          value={form.details}
                          onChange={(e) =>
                            handleChange("details", e.target.value)
                          }
                          placeholder="Describe the issue in detail"
                          disabled={loading}
                        />
                      </div>

                      <div className="row gx-3">
                        <div className="col-md-6 mb-3">
                          <label
                            htmlFor="ticketLocation"
                            className="form-label"
                          >
                            Location{" "}
                            <span className="small-muted">(optional)</span>
                          </label>
                          {loadingLocations ? (
                            <div className="location-loading">
                              Loading locations...
                            </div>
                          ) : listError ? (
                            <div className="location-error">
                              Failed to load locations
                            </div>
                          ) : (
                            <select
                              id="ticketLocation"
                              className="form-select"
                              value={form.location_id}
                              onChange={(e) =>
                                handleChange("location_id", e.target.value)
                              }
                              disabled={loading}
                            >
                              <option value="">
                                Select location (optional)
                              </option>
                              {locations.map((location) => (
                                <option key={location.id} value={location.id}>
                                  {getLocationDisplay(location)}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>

                        <div className="col-md-6 mb-3">
                          <label
                            htmlFor="ticketCategory"
                            className="form-label"
                          >
                            Category
                            <span className="small-muted"> (optional)</span>
                          </label>
                          <select
                            id="ticketCategory"
                            className="form-select"
                            value={form.request_category}
                            onChange={(e) =>
                              handleChange("request_category", e.target.value)
                            }
                            disabled={loading}
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c.value || "empty"} value={c.value}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="row gx-3">
                        <div className="col-md-6 mb-3">
                          <label
                            htmlFor="ticketPriority"
                            className="form-label"
                          >
                            Priority
                          </label>
                          <select
                            id="ticketPriority"
                            className="form-select"
                            value={form.priority}
                            onChange={(e) =>
                              handleChange("priority", e.target.value)
                            }
                            disabled={loading}
                          >
                            <option value="">Select priority</option>
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="urgent">Urgent</option>
                            <option value="not_set">Not set</option>
                          </select>
                        </div>

                        {form.request_category === "other" && (
                          <div className="col-md-6 mb-3">
                            <label
                              htmlFor="otherCategory"
                              className="form-label"
                            >
                              Other category
                            </label>
                            <input
                              id="otherCategory"
                              className="form-control"
                              value={otherCategory}
                              onChange={(e) => setOtherCategory(e.target.value)}
                              placeholder="Custom category name"
                              disabled={loading}
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="col-lg-5">
                      <div className="info-panel">
                        <div className="d-flex align-items-start justify-content-between mb-2">
                          <div>
                            <div style={{ fontWeight: 600 }}>Attachment</div>
                            <div className="small-muted">
                              Optional — .png .jpg .pdf .docx
                            </div>
                          </div>
                        </div>

                        <div className="mb-2">
                          <input
                            type="file"
                            className="form-control"
                            onChange={handleFile}
                            accept=".jpg,.jpeg,.png,.gif,.pdf,.doc,.docx"
                            disabled={loading}
                          />
                          <div className="small-muted" style={{ marginTop: 6 }}>
                            Max 5MB
                          </div>
                        </div>

                        {fileName && (
                          <div className="mb-2 file-chip">
                            <div style={{ flex: 1, overflow: "hidden" }}>
                              <div
                                style={{
                                  fontWeight: 600,
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                }}
                                title={fileName}
                              >
                                {fileName}
                              </div>
                              <div className="small-muted">Selected file</div>
                            </div>
                            <div>
                              <button
                                type="button"
                                className="btn btn-sm btn-ghost"
                                onClick={removeFile}
                                disabled={loading}
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="mb-3">
                          <label htmlFor="docUrl" className="form-label">
                            Or provide a URL
                          </label>
                          <input
                            id="docUrl"
                            className="form-control"
                            value={form.doc_url}
                            onChange={(e) =>
                              handleChange("doc_url", e.target.value)
                            }
                            placeholder="https://..."
                            disabled={loading}
                          />
                        </div>

                        <hr
                          style={{
                            border: "none",
                            borderTop: "1px solid rgba(10,20,40,0.04)",
                            margin: "12px 0",
                          }}
                        />

                        <div style={{ fontWeight: 600, marginBottom: 8 }}>
                          Tips
                        </div>
                        <ul
                          style={{
                            paddingLeft: 18,
                            margin: 0,
                            color: "#6b7280",
                            fontSize: 13,
                          }}
                        >
                          <li>Be specific about the issue location</li>
                          <li>Attach screenshots if applicable</li>
                          <li>Update details if the situation changes</li>
                        </ul>
                      </div>

                      {error && <div className="mt-3 error-box">{error}</div>}
                    </div>
                  </div>
                </div>
              </div>

              <div
                className="modal-footer"
                style={{
                  padding: "12px 22px",
                  borderTop: "1px solid rgba(0,0,0,0.06)",
                }}
              >
                <div style={{ flex: 1 }} className="small-muted">
                  Changes will be visible to assigned staff
                </div>

                <div style={{ display: "flex", gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      resetForm();
                      onClose();
                    }}
                    disabled={loading}
                    aria-label="Cancel"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={loading}
                    aria-label="Save changes"
                  >
                    {loading ? (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <span
                          className="spinner-border spinner-border-sm"
                          role="status"
                          aria-hidden="true"
                        />
                        Saving...
                      </span>
                    ) : (
                      "Save Changes"
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
