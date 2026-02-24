// src/components/raci/ViewTaskModal.jsx
import React from "react";
import feather from "feather-icons";

export default function ViewTaskModal({
  visible,
  task,
  usersMap,
  wings,
  subwings,
  onClose,
}) {
  React.useEffect(() => {
    if (visible && feather) {
      feather.replace();
    }
  }, [visible]);

  if (!visible || !task) return null;

  // --- Helpers ---

  // Helper to get status badge class
  const getStatusBadgeClass = (status) => {
    const s = String(status || "").toLowerCase();
    if (s.includes("completed")) return "bg-success";
    if (s.includes("overdue")) return "bg-danger";
    if (s.includes("on hold")) return "bg-warning text-dark";
    if (s.includes("not started")) return "bg-secondary";
    return "bg-primary"; // In Progress
  };

  // Helper to find wing/subwing names
  const getWingName = () => {
    if (task.wing_name) return task.wing_name;
    const w = wings.find((x) => String(x.id) === String(task.wing_id));
    return w ? w.name : task.wing_id || "—";
  };

  const getSubwingName = () => {
    if (task.subwing_name) return task.subwing_name;
    const s = subwings.find((x) => String(x.id) === String(task.subwing_id));
    return s ? s.name : task.subwing_id || "—";
  };

  // Format Date Helper (10 jan 2026)
  const formatDateDisplay = (val) => {
    if (!val) return "—";
    const d = new Date(val);
    if (isNaN(d)) return "—";
    const day = d.getDate();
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
    const month = months[d.getMonth()];
    const year = d.getFullYear();
    return `${day} ${month} ${year}`;
  };

  // Format Time Helper (6:00pm)
  const formatTimeDisplay = (val) => {
    if (!val) return "";
    let d = new Date(val);
    // Handle "HH:mm" strings manually if standard parse fails
    if (isNaN(d) && val.includes(":")) {
      const parts = val.split(":");
      if (parts.length >= 2) {
        d = new Date();
        d.setHours(parseInt(parts[0], 10), parseInt(parts[1], 10));
      }
    }
    if (isNaN(d)) return "";

    let hours = d.getHours();
    const minutes = d.getMinutes().toString().padStart(2, "0");
    const ampm = hours >= 12 ? "pm" : "am";
    hours = hours % 12;
    hours = hours ? hours : 12; // the hour '0' should be '12'
    return `${hours}:${minutes}${ampm}`;
  };

  // Group roles for display
  const rolesGrouped = { R: [], A: [], C: [], I: [] };
  if (Array.isArray(task.roles)) {
    task.roles.forEach((r) => {
      if (rolesGrouped[r.role]) {
        rolesGrouped[r.role].push(r);
      }
    });
  }

  // --- New Component: User Mini Card ---
  // Renders a small organized card for each user: Profile + Name
  const renderUserMiniCard = (userId, roleLetter) => {
    const user = usersMap[userId];
    if (!user) return null;

    return (
      <div
        key={userId}
        className="d-flex flex-column align-items-center justify-content-center p-2 bg-white border rounded-3 shadow-sm"
        style={{
          minHeight: "90px",
          transition: "transform 0.2s, box-shadow 0.2s",
          cursor: "default",
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = "translateY(-3px)";
          e.currentTarget.style.boxShadow = "0 4px 8px rgba(0,0,0,0.1)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = "translateY(0)";
          e.currentTarget.style.boxShadow =
            "0 0.125rem 0.25rem rgba(0,0,0,0.075)";
        }}
      >
        {/* Profile Image */}
        {user.profile_img ? (
          <img
            src={user.profile_img}
            alt={user.name}
            className="rounded-circle mb-1 shadow-sm"
            style={{
              width: 36,
              height: 36,
              objectFit: "cover",
              border: "2px solid #f8f9fa",
            }}
          />
        ) : (
          <div
            className="rounded-circle bg-light text-secondary fw-bold d-flex align-items-center justify-content-center mb-1"
            style={{
              width: 36,
              height: 36,
              fontSize: "14px",
              border: "2px solid #f8f9fa",
            }}
          >
            {user.name.charAt(0)}
          </div>
        )}

        {/* User Name */}
        <div
          className="small fw-bold text-dark text-center w-100 text-truncate"
          style={{ fontSize: "12px", lineHeight: "1.2" }}
          title={user.name}
        >
          {user.name}
        </div>

        {/* Wing Name (Optional, very small) */}
        {user.wing_name && (
          <div
            className="text-muted text-center w-100 text-truncate"
            style={{ fontSize: "9px", marginTop: "2px" }}
            title={user.wing_name}
          >
            {user.wing_name}
          </div>
        )}
      </div>
    );
  };

  // Helper to render a Role Card (R, A, C, I)
  const renderRoleCard = (letter, title, colorClass) => {
    const roles = rolesGrouped[letter] || [];

    return (
      <div className={`card h-100 border-${colorClass} bg-light shadow-sm`}>
        <div className="card-header bg-white border-bottom border-${colorClass} py-2 px-3 d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center gap-2">
            <span
              className={`badge bg-${colorClass} rounded-circle`}
              style={{
                width: 28,
                height: 28,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "0.85rem",
                fontWeight: "bold",
              }}
            >
              {letter}
            </span>
            <span className="fw-bold text-dark small text-uppercase">
              {title}
            </span>
          </div>
          <span
            className={`badge bg-${colorClass} bg-opacity-10 text-${colorClass} border border-${colorClass} border-opacity-25`}
          >
            {roles.length}
          </span>
        </div>
        <div
          className="card-body py-3 px-3"
          style={{ maxHeight: 220, overflowY: "auto" }}
        >
          {roles.length > 0 ? (
            <div className="row g-2 row-cols-2">
              {roles.map((r) => (
                <div key={r.user_id} className="col">
                  {renderUserMiniCard(r.user_id, letter)}
                </div>
              ))}
            </div>
          ) : (
            <div className="h-100 d-flex flex-column align-items-center justify-content-center text-muted fst-italic small">
              <i
                data-feather="user-x"
                className="mb-1"
                style={{ width: 16 }}
              ></i>
              <span>No users assigned</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    // FIXED POSITIONING WITH BACKGROUND BLUR
    // Added onClick to handle clicking outside
    <div
      className="modal fade show d-block"
      tabIndex="-1"
      role="dialog"
      onClick={(e) => {
        // Only close if the click target is the backdrop (currentTarget),
        // not the modal dialog itself
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      style={{
        // The Blurry Backdrop Effect
        backdropFilter: "blur(6px)",
        backgroundColor: "rgba(255, 255, 255, 0.4)", // Faint white wash

        zIndex: 10500, // High Z-Index to sit on top of Header/Nav
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        overflowY: "auto",
      }}
    >
      <div
        className="modal-dialog modal-xl modal-dialog-centered"
        role="document"
        style={{ zIndex: 10501, maxWidth: "1000px" }}
        onClick={(e) => e.stopPropagation()} // Prevent clicks inside modal from closing it
      >
        <div className="modal-content shadow-lg rounded-4 border-0 overflow-hidden">
          {/* Modal Header */}
          <div className="modal-header bg-white border-bottom px-4 py-3">
            <div className="d-flex align-items-center">
              <div className="p-2 bg-primary bg-opacity-10 rounded-circle me-3 text-primary">
                <i data-feather="file-text"></i>
              </div>
              <div>
                <h5 className="modal-title fw-bold text-dark mb-0">
                  Task Details
                </h5>
                <span className="small text-muted">ID: {task.id}</span>
              </div>
            </div>
            <button
              type="button"
              className="btn-close"
              onClick={onClose}
              aria-label="Close"
            ></button>
          </div>

          {/* Modal Body */}
          <div className="modal-body p-4 bg-light">
            {/* Title and Status */}
            <div className="d-flex justify-content-between align-items-start mb-4 p-3 bg-white rounded-3 shadow-sm border">
              <div className="flex-grow-1 pe-3">
                <h3 className="fw-bold mb-2 text-dark">
                  {task.title || "Untitled Task"}
                </h3>
              </div>
              <div className="text-end d-none d-md-block">
                {/* <div className="small text-muted text-uppercase fw-bold">
                  Actions
                </div> */}
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <span
                    className={`badge ${getStatusBadgeClass(
                      task.status,
                    )} px-3 py-2 rounded-pill shadow-sm`}
                  >
                    {task.status || "Unknown"}
                  </span>
                </div>
              </div>
            </div>

            <div className="row g-4 mb-4">
              {/* Left Column: Metadata */}
              <div className="col-md-4">
                <div className="card border-0 shadow-sm h-100 bg-white">
                  <div className="card-body">
                    <h6 className="fw-bold text-uppercase text-muted small mb-4 border-start border-4 border-primary ps-2">
                      Information
                    </h6>

                    <div className="mb-3 pb-2 border-bottom border-light">
                      <label className="small text-muted fw-bold mb-1">
                        Wing
                      </label>
                      <div className="d-flex align-items-center">
                        <i
                          data-feather="home"
                          className="feather-sm me-2 text-primary"
                        ></i>
                        <span className="fw-medium text-dark">
                          {getWingName()}
                        </span>
                      </div>
                    </div>

                    <div className="mb-3 pb-2 border-bottom border-light">
                      <label className="small text-muted fw-bold mb-1">
                        Subwing
                      </label>
                      <div className="d-flex align-items-center">
                        <i
                          data-feather="layers"
                          className="feather-sm me-2 text-primary"
                        ></i>
                        <span className="fw-medium text-dark">
                          {getSubwingName()}
                        </span>
                      </div>
                    </div>

                    <div className="mb-3 pb-2 border-bottom border-light">
                      <label className="small text-muted fw-bold mb-1">
                        Start Date
                      </label>
                      <div className="d-flex align-items-center flex-wrap">
                        <i
                          data-feather="calendar"
                          className="feather-sm me-2 text-primary"
                        ></i>
                        <span style={{ fontSize: "0.9rem" }}>
                          {formatDateDisplay(task.start_date)}
                        </span>
                        {task.start_time && (
                          <span
                            className="ms-1"
                            style={{ fontSize: "0.9rem", color: "#6c757d" }}
                          >
                            {formatTimeDisplay(task.start_time)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mb-0">
                      <label className="small text-muted fw-bold mb-1">
                        Deadline
                      </label>
                      <div className="d-flex align-items-center flex-wrap">
                        <i
                          data-feather="clock"
                          className="feather-sm me-2 text-danger"
                        ></i>
                        <span
                          style={{
                            fontSize: "0.9rem",
                            color:
                              task.status &&
                              task.status.toLowerCase().includes("overdue")
                                ? "red"
                                : "black",
                          }}
                        >
                          {formatDateDisplay(task.deadline_date)}
                        </span>
                        {task.deadline_time && (
                          <span
                            className="ms-1"
                            style={{ fontSize: "0.9rem", color: "#6c757d" }}
                          >
                            {formatTimeDisplay(task.deadline_time)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: RACI Matrix (Organized Grid) */}
              <div className="col-md-8">
                <div className="h-100">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h6 className="fw-bold text-uppercase text-muted small mb-0 border-start border-4 border-primary ps-2">
                      RACI Matrix
                    </h6>
                  </div>

                  <div className="row g-3">
                    {/* Row 1: Responsible & Accountable */}
                    <div className="col-sm-6">
                      {renderRoleCard("R", "Responsible", "primary")}
                    </div>
                    <div className="col-sm-6">
                      {renderRoleCard("A", "Accountable", "danger")}
                    </div>

                    {/* Row 2: Consulted & Informed */}
                    <div className="col-sm-6">
                      {renderRoleCard("C", "Consulted", "info")}
                    </div>
                    <div className="col-sm-6">
                      {renderRoleCard("I", "Informed", "secondary")}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Notes Section */}
            <div className="card border-0 bg-white shadow-sm">
              <div className="card-body p-3">
                <h6 className="fw-bold text-dark mb-2">
                  <i data-feather="file-text" className="feather-sm me-2"></i>
                  Notes
                </h6>
                <div
                  className="p-3 bg-light rounded-3 text-dark"
                  style={{
                    whiteSpace: "pre-wrap",
                    minHeight: 60,
                    maxHeight: 120,
                    overflowY: "auto",
                    fontSize: "0.95rem",
                    lineHeight: 1.6,
                  }}
                >
                  {task.notes ? (
                    <span>{task.notes}</span>
                  ) : (
                    <span className="text-muted fst-italic">
                      No notes provided for this task.
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
