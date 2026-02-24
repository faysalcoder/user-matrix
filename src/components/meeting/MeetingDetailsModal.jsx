// src/components/MeetingDetailsModal.jsx
import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom";
import feather from "feather-icons";

/**
 * Compact Meeting Details Modal
 */

function Feather({ name, size = 14, className = "" }) {
  const svg = feather.icons[name]
    ? feather.icons[name].toSvg({ width: size, height: size, class: className })
    : "";
  return <span aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />;
}

// Minimal Attendees Modal Component
function AttendeesModal({ attendees, onClose }) {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleEsc = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleEsc);
    };
  }, [onClose]);

  const getInitials = (name) => {
    if (!name) return "?";
    return name
      .split(" ")
      .map((word) => word.charAt(0))
      .slice(0, 2)
      .join("")
      .toUpperCase();
  };

  return ReactDOM.createPortal(
    <>
      <style>{`
        .attendees-modal-backdrop {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background-color: rgba(0, 0, 0, 0.3);
          z-index: 1060;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .attendees-modal {
          background: white;
          border-radius: 8px;
          width: 90%;
          max-width: 400px;
          max-height: 70vh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          box-shadow: 0 5px 20px rgba(0,0,0,0.15);
        }
        .attendees-modal-header {
          padding: 12px 16px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          border-bottom: 1px solid rgba(255,255,255,0.1);
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .attendees-modal-title {
          font-size: 14px;
          font-weight: 600;
          color: white;
          margin: 0;
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .attendees-close-btn {
          background: rgba(255,255,255,0.2);
          border: none;
          color: white;
          cursor: pointer;
          padding: 4px;
          border-radius: 50%;
          width: 24px;
          height: 24px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .attendees-modal-body {
          flex: 1;
          overflow-y: auto;
          padding: 0;
        }
        .attendee-list-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 16px;
          border-bottom: 1px solid #f1f5f9;
        }
        .attendee-list-avatar {
          width: 40px;
          height: 40px;
          border-radius: 8px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          font-size: 14px;
          flex-shrink: 0;
          overflow: hidden;
        }
        .attendee-list-avatar img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .attendee-list-info {
          flex: 1;
          min-width: 0;
        }
        .attendee-list-name {
          font-size: 14px;
          font-weight: 600;
          color: #2d3748;
          margin-bottom: 3px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .attendee-list-details {
          display: flex;
          flex-direction: column;
          gap: 2px;
          font-size: 12px;
          color: #718096;
        }
        .attendees-count {
          background: rgba(255,255,255,0.3);
          color: white;
          font-size: 11px;
          padding: 2px 8px;
          border-radius: 10px;
          margin-left: 6px;
        }
        .no-attendees {
          padding: 40px 16px;
          text-align: center;
          color: #a0aec0;
          font-size: 14px;
        }
        .attendee-designation {
          font-weight: 500;
          color: #4a5568;
        }
        .attendee-employee-id {
          color: #667eea;
          font-weight: 500;
        }
      `}</style>

      <div className="attendees-modal-backdrop" onClick={onClose}>
        <div className="attendees-modal" onClick={(e) => e.stopPropagation()}>
          <div className="attendees-modal-header">
            <h3 className="attendees-modal-title">
              <Feather name="users" size={16} />
              Attendees
              <span className="attendees-count">{attendees.length}</span>
            </h3>
            <button className="attendees-close-btn" onClick={onClose}>
              <Feather name="x" size={14} />
            </button>
          </div>
          <div className="attendees-modal-body">
            {attendees.length > 0 ? (
              attendees.map((attendee) => (
                <div key={attendee.attendant_id} className="attendee-list-item">
                  <div className="attendee-list-avatar">
                    {attendee.user?.profile_img ? (
                      <img
                        src={attendee.user.profile_img}
                        alt={attendee.user.name}
                        onError={(e) => {
                          e.target.style.display = "none";
                          e.target.parentElement.textContent = getInitials(
                            attendee.user?.name
                          );
                          e.target.parentElement.style.display = "flex";
                        }}
                      />
                    ) : (
                      getInitials(attendee.user?.name)
                    )}
                  </div>
                  <div className="attendee-list-info">
                    <div className="attendee-list-name">
                      {attendee.user?.name}
                    </div>
                    <div className="attendee-list-details">
                      {attendee.user?.designation && (
                        <span className="attendee-designation">
                          {attendee.user.designation}
                        </span>
                      )}
                      {attendee.user?.employee_id && (
                        <span className="attendee-employee-id">
                          ID: {attendee.user.employee_id}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="no-attendees">No attendees</div>
            )}
          </div>
        </div>
      </div>
    </>,
    document.body
  );
}

export default function MeetingDetailsModal({ meeting, onClose }) {
  const [copySuccess, setCopySuccess] = useState(false);
  const [showAttendeesModal, setShowAttendeesModal] = useState(false);

  useEffect(() => {
    if (!meeting) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    feather.replace?.();
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [meeting, onClose]);

  if (!meeting) return null;

  // Helper functions
  const formatDateTime = (dateString) => {
    if (!dateString) return "-";
    const date = new Date(dateString);
    if (isNaN(date)) return "-";
    return date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  const formatTimeOnly = (dateString) => {
    if (!dateString) return "-";
    const date = new Date(dateString);
    if (isNaN(date)) return "-";
    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  const formatDateOnly = (dateString) => {
    if (!dateString) return "-";
    const date = new Date(dateString);
    if (isNaN(date)) return "-";
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  };

  const calculateDuration = (start, end) => {
    if (!start || !end) return "-";
    const startDate = new Date(start);
    const endDate = new Date(end);
    if (isNaN(startDate) || isNaN(endDate)) return "-";
    const durationMs = endDate - startDate;
    const hours = Math.floor(durationMs / (1000 * 60 * 60));
    const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
    if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
    if (hours > 0) return `${hours}h`;
    return `${minutes}m`;
  };

  const getStatusBadge = (status) => {
    if (!status) return { class: "bg-secondary", text: "Unknown" };
    switch (status.toLowerCase()) {
      case "approved":
        return { class: "bg-success", text: "Approved" };
      case "pending":
        return { class: "bg-warning text-dark", text: "Pending" };
      case "declined":
        return { class: "bg-danger", text: "Declined" };
      case "cancelled":
        return { class: "bg-secondary", text: "Cancelled" };
      default:
        return {
          class: "bg-secondary",
          text: status.charAt(0).toUpperCase() + status.slice(1),
        };
    }
  };

  const getInitials = (name) => {
    if (!name) return "?";
    return name
      .split(" ")
      .map((word) => word.charAt(0))
      .slice(0, 2)
      .join("")
      .toUpperCase();
  };

  const downloadICS = () => {
    const uid = `meeting-${meeting.id}@meeting-scheduler`;
    const start = meeting.start_time ? new Date(meeting.start_time) : null;
    const end = meeting.end_time ? new Date(meeting.end_time) : null;
    const formatICSDate = (date) =>
      date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    const icsContent = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:${uid}`,
      `SUMMARY:${meeting.title || "Meeting"}`,
      `DTSTART:${start ? formatICSDate(start) : ""}`,
      `DTEND:${end ? formatICSDate(end) : ""}`,
      `DESCRIPTION:${(meeting.description || "").replace(/\n/g, "\\n")}`,
      `LOCATION:${meeting.room?.name || "Meeting Room"}`,
      `ORGANIZER;CN="${meeting.created_by?.name || "Organizer"}":mailto:${meeting.created_by?.email || ""}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const blob = new Blob([icsContent], {
      type: "text/calendar;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `meeting-${meeting.id}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const copyMeetingLink = async () => {
    const link = `${window.location.origin}/meetings/${meeting.id}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch (err) {
      const textArea = document.createElement("textarea");
      textArea.value = link;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand("copy");
      document.body.removeChild(textArea);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    }
  };

  const statusBadge = getStatusBadge(meeting.status?.status);
  const hasAttendees =
    Array.isArray(meeting.attendees) && meeting.attendees.length > 0;

  return ReactDOM.createPortal(
    <>
      <style>{`
        .meeting-modal-backdrop {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background-color: rgba(0, 0, 0, 0.4);
          z-index: 1040;
        }
        .meeting-modal-container {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          z-index: 1050;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 10px;
        }
        .meeting-modal {
          background: white;
          border-radius: 8px;
          box-shadow: 0 5px 25px rgba(0,0,0,0.2);
          width: 100%;
          max-width: 800px;
          max-height: 85vh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }
        .meeting-modal-header {
          padding: 12px 16px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          position: relative;
        }
        .meeting-modal-title {
          font-size: 16px;
          font-weight: 600;
          margin: 0 0 6px 0;
          color: white;
          line-height: 1.2;
        }
        .meeting-header-info {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 4px;
        }
        .meeting-id-badge {
          background: rgba(255,255,255,0.2);
          padding: 2px 8px;
          border-radius: 12px;
          font-size: 11px;
          font-weight: 500;
        }
        .wing-info-row {
          display: flex;
          align-items: center;
          gap: 4px;
          background: rgba(255,255,255,0.15);
          padding: 3px 8px;
          border-radius: 6px;
          font-size: 12px;
        }
        .wing-info-separator {
          color: rgba(255,255,255,0.5);
          font-size: 12px;
          margin: 0 2px;
        }
        .meeting-modal-close {
          position: absolute;
          right: 12px;
          top: 12px;
          background: rgba(255,255,255,0.2);
          border: none;
          color: white;
          width: 28px;
          height: 28px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          font-size: 14px;
        }
        .meeting-modal-body {
          flex: 1;
          overflow-y: auto;
          padding: 16px;
        }
        .info-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
        }
        .info-section {
          background: #f8fafc;
          border-radius: 6px;
          padding: 12px;
          border: 1px solid #e2e8f0;
          margin-bottom: 12px;
        }
        .section-title {
          font-size: 12px;
          font-weight: 600;
          color: #4a5568;
          margin-bottom: 8px;
          display: flex;
          align-items: center;
          gap: 5px;
          text-transform: uppercase;
          letter-spacing: 0.3px;
        }
        .info-item {
          margin-bottom: 6px;
        }
        .info-label {
          font-size: 11px;
          color: #718096;
          margin-bottom: 2px;
          display: flex;
          align-items: center;
          gap: 4px;
        }
        .info-value {
          font-size: 13px;
          color: #2d3748;
          font-weight: 500;
        }
        .time-display {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
          margin: 8px 0;
        }
        .time-box {
          background: white;
          border-radius: 6px;
          padding: 8px;
          border: 1px solid #e2e8f0;
          text-align: center;
        }
        .time-label {
          font-size: 10px;
          color: #718096;
          margin-bottom: 4px;
          text-transform: uppercase;
        }
        .time-value {
          font-size: 13px;
          color: #2d3748;
          font-weight: 600;
          margin-bottom: 2px;
        }
        .date-value {
          font-size: 11px;
          color: #4a5568;
        }
        .duration-badge {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          background: #e6fffa;
          color: #234e52;
          padding: 4px 8px;
          border-radius: 12px;
          font-size: 12px;
          font-weight: 500;
          margin-top: 6px;
        }
        .description-box {
          background: white;
          border-radius: 6px;
          padding: 8px;
          border: 1px solid #e2e8f0;
          min-height: 60px;
          font-size: 12px;
          line-height: 1.4;
          color: #4a5568;
          white-space: pre-wrap;
        }
        .description-box.empty {
          color: #a0aec0;
          font-style: italic;
        }
        .room-details-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 6px;
          margin-top: 6px;
        }
        .room-detail-item {
          background: white;
          border-radius: 4px;
          padding: 6px;
          border: 1px solid #e2e8f0;
        }
        .room-feature {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          background: #e6fffa;
          color: #234e52;
          padding: 3px 6px;
          border-radius: 4px;
          font-size: 11px;
          margin-top: 6px;
          font-weight: 500;
        }
        .creator-info {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .creator-avatar {
          width: 48px;
          height: 48px;
          border-radius: 8px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          font-size: 16px;
          flex-shrink: 0;
          overflow: hidden;
        }
        .creator-avatar img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .creator-details {
          flex: 1;
        }
        .creator-name {
          font-size: 14px;
          font-weight: 600;
          color: #2d3748;
          margin-bottom: 4px;
        }
        .creator-id {
          font-size: 11px;
          color: #718096;
          background: #edf2f7;
          padding: 2px 8px;
          border-radius: 4px;
          display: inline-block;
        }
        .creator-email {
          font-size: 12px;
          color: #667eea;
          margin-top: 2px;
        }
        .status-details {
          background: white;
          border-radius: 6px;
          padding: 10px;
          border: 1px solid #e2e8f0;
          margin-top: 8px;
        }
        .status-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 8px;
        }
        .approved-by {
          background: #f0fff4;
          border: 1px solid #c6f6d5;
          border-radius: 6px;
          padding: 10px;
          margin-top: 8px;
        }
        .approved-by-creator {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .approved-by-avatar {
          width: 36px;
          height: 36px;
          border-radius: 6px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          font-size: 12px;
          flex-shrink: 0;
          overflow: hidden;
        }
        .approved-by-avatar img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .action-buttons {
          display: grid;
          grid-template-columns: 1fr;
          gap: 8px;
          margin-top: 16px;
        }
        .action-button {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          padding: 8px;
          border-radius: 6px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s;
          border: none;
          font-size: 12px;
        }
        .action-button.primary {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
        }
        .action-button.secondary {
          background: #edf2f7;
          color: #4a5568;
          border: 1px solid #cbd5e0;
        }
        .copy-success {
          position: absolute;
          bottom: -25px;
          left: 50%;
          transform: translateX(-50%);
          background: #48bb78;
          color: white;
          padding: 2px 8px;
          border-radius: 4px;
          font-size: 10px;
          white-space: nowrap;
        }
        .metadata-row {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          font-size: 10px;
          color: #718096;
          margin-top: 16px;
          padding-top: 12px;
          border-top: 1px solid #e2e8f0;
        }
        .metadata-item {
          display: flex;
          align-items: center;
          gap: 3px;
        }
        @media (max-width: 768px) {
          .meeting-modal {
            max-height: 90vh;
          }
          .info-grid {
            grid-template-columns: 1fr;
          }
          .time-display {
            grid-template-columns: 1fr;
          }
          .room-details-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* Backdrop */}
      <div className="meeting-modal-backdrop" onClick={onClose} />

      {/* Modal Container */}
      <div className="meeting-modal-container">
        <div className="meeting-modal">
          {/* Header */}
          <div className="meeting-modal-header">
            <button
              className="meeting-modal-close"
              onClick={onClose}
              aria-label="Close"
            >
              <Feather name="x" size={16} />
            </button>

            <h2 className="meeting-modal-title">
              {meeting.title || `Meeting #${meeting.id}`}
            </h2>

            <div className="meeting-header-info">
              <span className="meeting-id-badge">#{meeting.id}</span>
              <span
                className={`badge ${statusBadge.class}`}
                style={{ fontSize: "11px", padding: "3px 8px" }}
              >
                {statusBadge.text}
              </span>

              <div className="wing-info-row">
                <Feather name="layers" size={12} />
                <span>{meeting.wing?.name || "-"}</span>
                {meeting.sub_wings?.name && (
                  <>
                    <span className="wing-info-separator">/</span>
                    <span>{meeting.sub_wings.name}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="meeting-modal-body">
            <div className="info-grid">
              {/* Left Column - Meeting Details */}
              <div>
                {/* Date & Time Section */}
                <div className="info-section">
                  <h3 className="section-title">
                    <Feather name="clock" size={12} />
                    Date & Time
                  </h3>

                  <div className="time-display">
                    <div className="time-box">
                      <div className="time-label">Start</div>
                      <div className="time-value">
                        {formatTimeOnly(meeting.start_time)}
                      </div>
                      <div className="date-value">
                        {formatDateOnly(meeting.start_time)}
                      </div>
                    </div>

                    <div className="time-box">
                      <div className="time-label">End</div>
                      <div className="time-value">
                        {formatTimeOnly(meeting.end_time)}
                      </div>
                      <div className="date-value">
                        {formatDateOnly(meeting.end_time)}
                      </div>
                    </div>
                  </div>

                  <div className="duration-badge">
                    <Feather name="watch" size={12} />
                    Duration:{" "}
                    {calculateDuration(meeting.start_time, meeting.end_time)}
                  </div>
                </div>

                {/* Description Section */}
                <div className="info-section">
                  <h3 className="section-title">
                    <Feather name="file-text" size={12} />
                    Description
                  </h3>

                  <div
                    className={`description-box ${!meeting.description ? "empty" : ""}`}
                  >
                    {meeting.description || "No description"}
                  </div>
                </div>

                {/* Status Details */}
                <div className="info-section">
                  <h3 className="section-title">
                    <Feather name="activity" size={12} />
                    Status Details
                  </h3>

                  <div className="status-details">
                    <div className="status-row">
                      <div>
                        <div className="info-label">Status</div>
                        <div className="info-value">
                          <span className={`badge ${statusBadge.class}`}>
                            {statusBadge.text}
                          </span>
                        </div>
                      </div>

                      <div>
                        <div className="info-label">Updated</div>
                        <div className="info-value">
                          {formatDateTime(meeting.status?.changed_at)}
                        </div>
                      </div>
                    </div>

                    {meeting.status?.approved_by_user && (
                      <div className="approved-by">
                        <div className="info-label">Approved By</div>
                        <div className="approved-by-creator">
                          <div className="approved-by-avatar">
                            {meeting.status.approved_by_user.profile_img ? (
                              <img
                                src={
                                  meeting.status.approved_by_user.profile_img
                                }
                                alt={meeting.status.approved_by_user.name}
                                onError={(e) => {
                                  e.target.style.display = "none";
                                  e.target.parentElement.textContent =
                                    getInitials(
                                      meeting.status.approved_by_user.name
                                    );
                                  e.target.parentElement.style.display = "flex";
                                }}
                              />
                            ) : (
                              getInitials(meeting.status.approved_by_user.name)
                            )}
                          </div>
                          <div>
                            <div
                              className="creator-name"
                              style={{ fontSize: "13px" }}
                            >
                              {meeting.status.approved_by_user.name}
                            </div>
                            <div
                              className="creator-id"
                              style={{ fontSize: "10px" }}
                            >
                              ID:{" "}
                              {meeting.status.approved_by_user.employee_id ||
                                "N/A"}
                            </div>
                            {meeting.status.approved_by_user.designation && (
                              <div
                                className="creator-email"
                                style={{ fontSize: "11px" }}
                              >
                                {meeting.status.approved_by_user.designation}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {meeting.status?.decline_reason && (
                      <div className="mt-2">
                        <div className="info-label text-danger">
                          <Feather name="alert-circle" size={10} />
                          Decline Reason
                        </div>
                        <div
                          className="info-value text-danger"
                          style={{ fontSize: "12px" }}
                        >
                          {meeting.status.decline_reason}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column - Room, Creator & Actions */}
              <div>
                {/* Room Details */}
                <div className="info-section">
                  <h3 className="section-title">
                    <Feather name="map-pin" size={12} />
                    Room Details
                  </h3>

                  <div className="info-item">
                    <div className="info-label">Room Name</div>
                    <div className="info-value">
                      {meeting.room?.name || "Not specified"}
                    </div>
                  </div>

                  <div className="room-details-grid">
                    <div className="room-detail-item">
                      <div className="info-label">Capacity</div>
                      <div className="info-value">
                        {meeting.room?.capacity || "-"} people
                      </div>
                    </div>

                    <div className="room-detail-item">
                      <div className="info-label">Seating</div>
                      <div className="info-value">
                        {meeting.room?.sitting || "-"}
                      </div>
                    </div>
                  </div>

                  {meeting.room?.presentation && (
                    <div className="room-feature">
                      <Feather name="tv" size={12} />
                      Presentation available
                    </div>
                  )}
                </div>

                {/* Created By */}
                <div className="info-section">
                  <h3 className="section-title">
                    <Feather name="user" size={12} />
                    Created By
                  </h3>

                  <div className="creator-info">
                    <div className="creator-avatar">
                      {meeting.created_by?.profile_img ? (
                        <img
                          src={meeting.created_by.profile_img}
                          alt={meeting.created_by.name}
                          onError={(e) => {
                            e.target.style.display = "none";
                            e.target.parentElement.textContent = getInitials(
                              meeting.created_by?.name
                            );
                            e.target.parentElement.style.display = "flex";
                          }}
                        />
                      ) : (
                        getInitials(meeting.created_by?.name)
                      )}
                    </div>
                    <div className="creator-details">
                      <div className="creator-name">
                        {meeting.created_by?.name || "Unknown"}
                      </div>
                      {meeting.created_by?.employee_id && (
                        <div className="creator-id">
                          ID: {meeting.created_by.employee_id}
                        </div>
                      )}
                      {meeting.created_by?.designation && (
                        <div className="creator-email">
                          {meeting.created_by.designation}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="action-buttons">
                  {/* Show Attendees Button (Primary) */}
                  {hasAttendees && (
                    <button
                      className="action-button primary"
                      onClick={() => setShowAttendeesModal(true)}
                    >
                      <Feather name="users" size={14} />
                      Show Attendees ({meeting.attendees.length})
                    </button>
                  )}
                  {/* 
                  Save to Calendar Button
                  <button
                    className={`action-button ${hasAttendees ? "secondary" : "primary"}`}
                    onClick={downloadICS}
                  >
                    <Feather name="calendar" size={14} />
                    Save to Calendar
                  </button> */}

                  {/* Copy Link Button (Only if attendees exist) */}
                  {hasAttendees && (
                    <div style={{ position: "relative" }}>
                      {/* <button
                        className="action-button secondary"
                        onClick={copyMeetingLink}
                      >
                        <Feather name="link" size={14} />
                        Copy Link
                      </button> */}

                      {copySuccess && (
                        <div className="copy-success">
                          <Feather name="check" size={10} /> Copied!
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Metadata */}
            <div className="metadata-row">
              <div className="metadata-item">
                <Feather name="calendar" size={10} />
                Created: {formatDateTime(meeting.created_at)}
              </div>

              <div className="metadata-item">
                <Feather name="refresh-cw" size={10} />
                Updated: {formatDateTime(meeting.updated_at)}
              </div>

              <div className="metadata-item">
                <Feather name="hash" size={10} />
                ID: {meeting.id}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Attendees Modal */}
      {showAttendeesModal && (
        <AttendeesModal
          attendees={meeting.attendees || []}
          onClose={() => setShowAttendeesModal(false)}
        />
      )}
    </>,
    document.body
  );
}
