// src/pages/MeetingBookingPage.jsx
import React, { useEffect, useState } from "react";
import useMeetings from "../../hooks/useMeetings";
import useWing from "../../hooks/useWing";
import useSubwing from "../../hooks/useSubwing";
import useUser from "../../hooks/useUser";
import useEmail from "../../hooks/useEmail"; // ADD THIS IMPORT
import useAuth from "../../hooks/useAuth"; // ADD THIS IMPORT
import MeetingCalendar from "../../components/meeting/MeetingCalendar";
import MeetingCreateModal from "../../components/meeting/MeetingCreateModal";
import MeetingDetailsModal from "../../components/meeting/MeetingDetailsModal";
import feather from "feather-icons";

/**
 * MeetingBookingPage
 * - Rooms grid at top (4 cards per row)
 * - Calendar below rooms (full width)
 * - Show Create modal for new booking (preselected room from card)
 * - Show Room details modal when clicking eye icon (large image + details)
 * - Show Details modal on clicking events (read-only, nice layout)
 * - Edit/Delete available from Details modal
 *
 * NOTE: This file includes a small "Under development / coming soon" non-closable modal
 * that appears when the page loads. To remove it later, set the constant
 * SHOW_UNDER_DEV_MODAL to false (or delete the UnderDevModal & related wrapper).
 */

const SHOW_UNDER_DEV_MODAL = false; // <-- set to false or remove the modal code to disable

function RoomCard({ room, onBook, onView }) {
  const imgSrc =
    room?.room_img && typeof room.room_img === "string"
      ? room.room_img
      : "/static/img/room-placeholder.png";

  return (
    <div className="col-12 col-sm-6 col-md-3 mb-4">
      <div className="card h-100 shadow-sm">
        <div
          style={{
            height: 300,
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#f7f7f7",
          }}
        >
          <img
            src={imgSrc}
            alt={room.name || "Room image"}
            style={{ width: "100%", objectFit: "cover" }}
          />
        </div>

        <div className="card-body d-flex flex-column">
          <div className="d-flex justify-content-between align-items-start mb-2">
            <div>
              <h6 className="card-title mb-1">
                {room.name || `Room #${room.id}`}
              </h6>
              <div className="small text-muted">ID: {room.id}</div>
            </div>

            <div className="btn-group btn-group-sm" role="group">
              <button
                type="button"
                className="btn btn-outline-secondary"
                title="View room details"
                onClick={() => onView(room)}
              >
                <i data-feather="eye" />
              </button>
              <button
                type="button"
                className="btn btn-outline-primary"
                title="Book this room"
                onClick={() => onBook(room)}
              >
                <i data-feather="calendar" className="me-1" /> Book
              </button>
            </div>
          </div>

          <div className="mt-auto">
            <div className="mb-2">
              <span className="badge bg-info me-1">
                Sitting: {room.sitting ?? "-"}
              </span>
              <span className="badge bg-secondary me-1">
                Capacity: {room.capacity ?? "-"}
              </span>
              <span
                className={`badge ${
                  room.presentation ? "bg-success" : "bg-light text-dark"
                }`}
              >
                {room.presentation ? "Presentation ✅" : "No presentation"}
              </span>
            </div>

            {room.description && (
              <div
                className="small text-muted"
                style={{ maxHeight: 48, overflow: "hidden" }}
              >
                {room.description}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function RoomsPanel({ rooms, onBook, onView, onRefresh }) {
  return (
    <div className="card mb-4">
      <div className="card-header d-flex justify-content-between align-items-center">
        <h6 className="m-0">Rooms</h6>
        <div>
          <button
            className="btn btn-sm btn-outline-secondary me-2"
            onClick={onRefresh}
            title="Refresh rooms"
          >
            <i data-feather="refresh-ccw" /> Refresh
          </button>
        </div>
      </div>

      <div className="card-body">
        {Array.isArray(rooms) && rooms.length ? (
          <div className="row">
            {rooms.map((r) => (
              <RoomCard key={r.id} room={r} onBook={onBook} onView={onView} />
            ))}
          </div>
        ) : (
          <div>No rooms found</div>
        )}
      </div>
    </div>
  );
}

function RoomDetailsModal({ room, onClose }) {
  if (!room) return null;

  const imgSrc =
    room?.room_img && typeof room.room_img === "string"
      ? room.room_img
      : "/static/img/room-placeholder.png";

  return (
    <div className="modal show d-block" tabIndex="-1" role="dialog">
      <div
        className="modal-dialog modal-lg modal-dialog-centered"
        role="document"
      >
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title">{room.name || `Room #${room.id}`}</h5>
            <button
              type="button"
              className="btn-close"
              aria-label="Close"
              onClick={onClose}
            />
          </div>
          <div className="modal-body">
            <div className="mb-3 text-center">
              <img
                src={imgSrc}
                alt={room.name || "Room image"}
                style={{ width: "100%", maxHeight: 420, objectFit: "cover" }}
              />
            </div>

            <div className="mb-2">
              <strong>Capacity:</strong> {room.capacity ?? "-"}
            </div>
            <div className="mb-2">
              <strong>Sitting:</strong> {room.sitting ?? "-"}
            </div>
            <div className="mb-2">
              <strong>Presentation:</strong>{" "}
              {room.presentation ? "Available" : "Not available"}
            </div>

            {room.location && (
              <div className="mb-2">
                <strong>Location:</strong> {room.location}
              </div>
            )}

            {room.description && (
              <div className="mt-3">
                <strong>Description</strong>
                <p className="small text-muted">{room.description}</p>
              </div>
            )}
          </div>
          <div className="modal-footer">
            <button className="btn btn-secondary" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* --- Under development modal component --- */
function UnderDevModal() {
  // Non-closable "coming soon" modal, shown centered, with backdrop.
  return (
    <div
      aria-modal="true"
      role="dialog"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1080, // above bootstrap modals (which typically use 1050)
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        pointerEvents: "auto",
      }}
    >
      {/* backdrop */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "rgba(0,0,0,0.5)",
          backdropFilter: "blur(2px)",
        }}
      />
      {/* modal box */}
      <div
        role="document"
        style={{
          position: "relative",
          maxWidth: 640,
          width: "90%",
          borderRadius: 12,
          padding: "2rem",
          background: "#fff",
          boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
          textAlign: "center",
          zIndex: 1081,
        }}
      >
        <div style={{ marginBottom: 12 }}>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="48"
            height="48"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ display: "inline-block" }}
          >
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
            <line x1="12" y1="9" x2="12" y2="13"></line>
            <line x1="12" y1="17" x2="12.01" y2="17"></line>
          </svg>
        </div>
        <h4 style={{ marginBottom: 8 }}>Under Development</h4>
        <p style={{ marginBottom: 16 }} className="small text-muted">
          This page is under development and coming soon. Thank you.
        </p>
        <div className="small text-muted">We appreciate your patience.</div>
        {/* Intentionally no close button (non-cross, non-dismissible) */}
      </div>
    </div>
  );
}

/* --- Booking Notification Modal Component --- */
function BookingNotificationModal({ isOpen, onClose, remainingTime }) {
  if (!isOpen) return null;

  return (
    <div
      className="modal show d-block"
      tabIndex="-1"
      role="dialog"
      style={{ zIndex: 2000, position: "fixed", inset: 0 }}
    >
      <div className="modal-dialog modal-dialog-centered" role="document">
        <div
          className="modal-content border-0 shadow-lg"
          style={{ animation: "slideInDown 0.3s ease-out" }}
        >
          <div className="modal-body p-4 text-center">
            {/* Animated Success Icon */}
            <div className="mb-4">
              <div
                className="d-inline-flex align-items-center justify-content-center rounded-circle bg-primary bg-opacity-10 p-3"
                style={{
                  animation: "pulse 2s infinite",
                  border: "2px solid rgba(var(--bs-primary-rgb), 0.2)",
                }}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="64"
                  height="64"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-primary"
                >
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                  <polyline points="22 4 12 14.01 9 11.01"></polyline>
                </svg>
              </div>
            </div>

            {/* Title */}
            <h4 className="fw-bold text-primary mb-3">
              🎉 Booking Request Submitted!
            </h4>

            {/* Main Message */}
            <div className="mb-4">
              <p className="mb-2">
                Your meeting request has been successfully submitted and is now
                <span className="fw-bold text-info">
                  {" "}
                  under administrative review
                </span>
                .
              </p>
              <p className="text-muted mb-0">
                You will see it in your calendar once it's approved by the admin
                team.
              </p>
            </div>

            {/* Admin Review Info */}
            <div className="alert alert-info border-info bg-info bg-opacity-10 mb-4">
              <div className="d-flex align-items-start">
                <div className="me-3">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="text-info"
                  >
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                    <circle cx="9" cy="7" r="4"></circle>
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                    <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                  </svg>
                </div>
                <div className="text-start">
                  <small className="fw-medium">Admin Review Process</small>
                  <p className="small mb-0">
                    Our admin team will review your request and confirm
                    availability. You'll receive a notification once it's
                    approved.
                  </p>
                </div>
              </div>
            </div>

            {/* Progress Bar with Countdown */}
            <div className="mb-4">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <small className="text-muted">Auto-closing in:</small>
                <div className="d-flex align-items-center">
                  <div className="me-2">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="text-primary"
                    >
                      <circle cx="12" cy="12" r="10"></circle>
                      <polyline points="12 6 12 12 16 14"></polyline>
                    </svg>
                  </div>
                  <span className="fw-bold text-primary">{remainingTime}s</span>
                </div>
              </div>
              <div
                className="progress"
                style={{ height: "8px", borderRadius: "4px" }}
              >
                <div
                  className="progress-bar bg-primary progress-bar-striped progress-bar-animated"
                  role="progressbar"
                  style={{ width: `${(remainingTime / 15) * 100}%` }}
                  aria-valuenow={remainingTime}
                  aria-valuemin="0"
                  aria-valuemax="15"
                ></div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="d-flex justify-content-center gap-3">
              <button className="btn btn-primary btn-sm" onClick={onClose}>
                <i data-feather="check-circle" className="me-2"></i>
                Got it, thanks!
              </button>
              <button
                className="btn btn-outline-primary btn-sm"
                onClick={() => {
                  // Option to view pending bookings
                  console.log("View pending bookings clicked");
                  onClose();
                }}
              >
                <i data-feather="list" className="me-2"></i>
                View My Requests
              </button>
            </div>
          </div>

          {/* Close button in corner */}
          <button
            type="button"
            className="btn-close position-absolute top-0 end-0 m-3"
            aria-label="Close"
            onClick={onClose}
          />
        </div>
      </div>

      {/* Backdrop - separate from modal content for proper layering */}
      <div
        className="modal-backdrop show"
        style={{ backdropFilter: "blur(3px)", zIndex: -1 }}
      />
    </div>
  );
}

export default function MeetingBookingPage() {
  const {
    meetings,
    fetchMeetings,
    fetchMeeting,
    fetchRooms,
    rooms,
    parseServerDateTimeToLocal,
    listLoading,
    createMeeting,
    updateMeeting,
    deleteMeeting,
    clientSideOverlapCheck,
    error,
    success,
    clearStatus,
  } = useMeetings();

  const wingHook = useWing();
  const subwingHook = useSubwing();
  const userHook = useUser();
  const { sendEmail } = useEmail(); // ADD THIS
  const { user } = useAuth(); // ADD THIS

  const [loadingPage, setLoadingPage] = useState(false);
  const [events, setEvents] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [createInitialSlot, setCreateInitialSlot] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [detailsMeeting, setDetailsMeeting] = useState(null);
  const [editingMeeting, setEditingMeeting] = useState(null); // for passing into create modal for edit

  // room details modal state
  const [roomDetails, setRoomDetails] = useState(null);

  // booking notification modal state
  const [showBookingNotification, setShowBookingNotification] = useState(false);
  const [notificationTimer, setNotificationTimer] = useState(15);

  // control dev-modal via state so it's easy to toggle in future
  const [showDevModal] = useState(Boolean(SHOW_UNDER_DEV_MODAL));

  // ADD THIS: Function to fetch admin users (role=1)
  const fetchAdminUsers = async () => {
    try {
      const response = await fetch("/api/v1/users?role=1", {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch admin users: ${response.status}`);
      }

      const data = await response.json();

      // Return array of admin users with email
      if (data.data && Array.isArray(data.data)) {
        return data.data.filter((admin) => admin.email);
      } else if (Array.isArray(data)) {
        return data.filter((admin) => admin.email);
      }

      return [];
    } catch (error) {
      console.error("Error fetching admin users:", error);
      return [];
    }
  };

  // ADD THIS: Function to send meeting email to admin
  const sendMeetingEmailToAdmin = async (meeting) => {
    if (!meeting || !user) return;

    try {
      // Fetch admin users (role=1)
      const adminUsers = await fetchAdminUsers();

      if (adminUsers.length === 0) {
        console.warn("No admin users found to send email to");
        return;
      }

      // Extract admin emails
      const adminEmails = adminUsers
        .map((admin) => admin.email)
        .filter(Boolean);

      if (adminEmails.length === 0) {
        console.warn("No admin emails found");
        return;
      }

      // Format meeting dates
      const startDate = new Date(meeting.start_time);
      const endDate = new Date(meeting.end_time);
      const formattedStart = startDate.toLocaleString();
      const formattedEnd = endDate.toLocaleString();
      const durationHours =
        Math.round(((endDate - startDate) / (1000 * 60 * 60)) * 10) / 10;

      // Get room details
      const room = rooms.find((r) => r.id === meeting.room_id) || {};
      const roomName = room.name || `Room #${meeting.room_id}`;

      // Prepare email content
      const emailBody = `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 10px 10px 0 0; }
            .content { padding: 30px; background: #f9f9f9; border-radius: 0 0 10px 10px; }
            .meeting-info { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea; }
            .meeting-id { font-size: 24px; font-weight: bold; color: #667eea; }
            .label { font-weight: bold; color: #555; }
            .value { margin-bottom: 10px; }
            .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; color: #777; font-size: 14px; }
            .status-badge { 
              display: inline-block;
              padding: 4px 12px;
              border-radius: 20px;
              font-size: 12px;
              font-weight: bold;
              margin-left: 10px;
            }
            .pending { background: #fff3cd; color: #856404; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h2>📅 New Meeting Room Booking Request</h2>
            </div>
            <div class="content">
              <p>A new meeting room booking request has been submitted and requires your review.</p>
              
              <div class="meeting-info">
                <div class="meeting-id">Meeting #${meeting.id}</div>
                <br>
                <div class="value">
                  <span class="label">Meeting Title:</span><br>
                  ${meeting.title || "No title"}
                </div>
                <div class="value">
                  <span class="label">Description:</span><br>
                  ${meeting.description || "No description provided"}
                </div>
                <div class="value">
                  <span class="label">Room:</span><br>
                  ${roomName}
                  ${room.capacity ? ` (Capacity: ${room.capacity})` : ""}
                </div>
                <div class="value">
                  <span class="label">Date & Time:</span><br>
                  <strong>Start:</strong> ${formattedStart}<br>
                  <strong>End:</strong> ${formattedEnd}<br>
                  <strong>Duration:</strong> ${durationHours} hours
                </div>
                <div class="value">
                  <span class="label">Created by:</span><br>
                  ${user.name || user.username || "User"} (${user.email})
                </div>
                <div class="value">
                  <span class="label">Status:</span>
                  <span class="status-badge pending">PENDING APPROVAL</span>
                </div>
                <div class="value">
                  <span class="label">Created at:</span><br>
                  ${new Date().toLocaleString()}
                </div>
              </div>
              
              <p>
                <strong>Action Required:</strong><br>
                Please review this meeting request in the meeting room booking system and approve or reject it as appropriate.
              </p>
              
              <p>
                <strong>Room Details:</strong><br>
                ${room.description || "No additional details provided."}
                ${room.presentation ? "<br>✓ Presentation facilities available" : ""}
              </p>
              
              <div class="footer">
                <p>This is an automated notification from the Meeting Room Booking System.</p>
                <p>You can review the request by logging into the meeting room booking system.</p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `;

      // Prepare email payload - ONLY send to recipients (admins), NOT to requester
      const emailPayload = {
        subject: `New Meeting Booking: ${meeting.title || "Meeting #" + meeting.id}`,
        email_body: emailBody,
        recipients: adminEmails,
        requester_id: user.id,
        requester_email: user.email,
        // Set send_mode to 'recipients' to only send to admin recipients, not to requester
        send_mode: "recipients",
      };

      // Send email
      await sendEmail(emailPayload);
    } catch (error) {
      console.error("Failed to send meeting email to admin:", error);
      // Don't throw error to avoid breaking the meeting creation flow
    }
  };

  // initial load
  useEffect(() => {
    feather.replace();
    (async () => {
      setLoadingPage(true);
      try {
        await Promise.all([
          fetchMeetings({ limit: 1000, offset: 0 }),
          fetchRooms(),
          wingHook.listWings(),
          subwingHook.fetchSubwings(),
          userHook.fetchActiveUsers(),
        ]);
      } catch (e) {
        console.error("initial load error", e);
      } finally {
        setLoadingPage(false);
        // re-render icons after content loaded
        feather.replace();
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Notification timer effect
  useEffect(() => {
    let timer;
    if (showBookingNotification && notificationTimer > 0) {
      timer = setInterval(() => {
        setNotificationTimer((prev) => prev - 1);
      }, 1000);
    } else if (showBookingNotification && notificationTimer === 0) {
      setShowBookingNotification(false);
      setNotificationTimer(15);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [showBookingNotification, notificationTimer]);

  // re-run feather when rooms or modals change (to ensure icons inside cards/modals are rendered)
  useEffect(() => {
    feather.replace();
  }, [rooms, showCreate, roomDetails, showDetails, showBookingNotification]);

  // map meetings -> calendar events whenever meetings change
  useEffect(() => {
    if (!Array.isArray(meetings)) {
      setEvents([]);
      return;
    }
    const evs = meetings.map((m) => {
      const start = parseServerDateTimeToLocal
        ? parseServerDateTimeToLocal(m.start_time)
        : new Date(m.start_time);
      const end = parseServerDateTimeToLocal
        ? parseServerDateTimeToLocal(m.end_time)
        : new Date(m.end_time);
      return {
        id: m.id,
        title: m.title || `#${m.id}`,
        start,
        end,
        raw: m,
        room_id: m.room_id,
        status: m.status?.status,
      };
    });
    setEvents(evs);
  }, [meetings, parseServerDateTimeToLocal]);

  // open create modal from slot or quick Book button (room)
  const openCreateModal = (slot = null) => {
    setEditingMeeting(null);
    setCreateInitialSlot(slot);
    setShowCreate(true);
  };

  // open create modal and preselect a room (from room card)
  const handleBookRoom = (room) => {
    setEditingMeeting(null);
    setCreateInitialSlot({
      start: new Date(),
      end: new Date(Date.now() + 3600 * 1000),
      room_id: room.id,
    });
    setShowCreate(true);
  };

  // show room details modal (large image + details)
  const handleViewRoom = (room) => {
    setRoomDetails(room);
  };

  // close room details
  const closeRoomDetails = () => {
    setRoomDetails(null);
  };

  // show details modal on clicking event
  const handleSelectEvent = async (event) => {
    // event may contain id; fetch fresh meeting detail
    try {
      const res = await fetchMeeting(event.id);
      // fetchMeeting returns payload shape; normalize:
      const payload = res?.data ?? res;
      const payloadMeeting =
        (payload && payload.data) ||
        (payload && payload.meeting) ||
        payload ||
        null;
      setDetailsMeeting(payloadMeeting);
      setShowDetails(true);
    } catch (err) {
      console.error("Failed to load meeting details", err);
    }
  };

  // delete handler (from details modal)
  const handleDelete = async (meetingId) => {
    try {
      await deleteMeeting(meetingId);
      await fetchMeetings({ limit: 1000, offset: 0 });
      setShowDetails(false);
    } catch (err) {
      console.error("Delete failed", err);
    }
  };

  // edit handler (open create modal with meeting prefilled)
  const handleEdit = (meeting) => {
    setEditingMeeting(meeting);
    // prefill create modal with meeting data by passing meeting object into modal initialSlot
    setCreateInitialSlot({
      start: new Date(meeting.start_time),
      end: new Date(meeting.end_time),
      room_id: meeting.room_id,
      meetingId: meeting.id,
      existingEvent: meeting,
    });
    setShowCreate(true);
    setShowDetails(false);
  };

  // MODIFY THIS FUNCTION to send email notification
  const handleCreateSuccess = async (meeting) => {
    await fetchMeetings({ limit: 1000, offset: 0 });
    setShowCreate(false);
    setEditingMeeting(null);

    // Show booking notification modal
    setShowBookingNotification(true);
    setNotificationTimer(15);

    // Send email to admin users (role=1) ONLY
    if (user && meeting) {
      try {
        await sendMeetingEmailToAdmin(meeting);
      } catch (error) {
        console.error("Meeting email sending failed:", error);
        // Don't show error to user - email is secondary
      }
    }
  };

  const closeBookingNotification = () => {
    setShowBookingNotification(false);
    setNotificationTimer(15);
  };

  return (
    <>
      {/* Wrap all page content in a wrapper that becomes blurred & non-interactive
          while the non-closable "under development" modal is visible.
          To remove the modal later: set SHOW_UNDER_DEV_MODAL = false (at top)
          or delete the UnderDevModal component and this wrapper change. */}
      <div
        style={
          showDevModal
            ? {
                filter: "blur(4px)",
                pointerEvents: "none",
                userSelect: "none",
                WebkitUserSelect: "none",
              }
            : undefined
        }
        aria-hidden={showDevModal ? "true" : "false"}
      >
        <div className="container-fluid">
          <div className="d-sm-flex align-items-center justify-content-between mb-4">
            <h1 className="h3 mb-0 text-gray-800">Meeting Room Booking</h1>
            <div>
              <button
                className="btn btn-primary"
                onClick={() => {
                  setCreateInitialSlot(null);
                  setShowCreate(true);
                }}
              >
                <i data-feather="plus" className="me-1" /> New Meeting
              </button>
            </div>
          </div>

          {(error || success) && (
            <div className="mb-3">
              {error && <div className="alert alert-danger">{error}</div>}
              {success && <div className="alert alert-success">{success}</div>}
            </div>
          )}

          {/* Rooms at top: card with grid (4 cards per row on md and up) */}
          <div className="row">
            <div className="col-12">
              <RoomsPanel
                rooms={rooms}
                onBook={handleBookRoom}
                onView={handleViewRoom}
                onRefresh={() => {
                  fetchRooms();
                  feather.replace();
                }}
              />
            </div>
          </div>

          {/* Calendar below rooms: full width */}
          <div className="row">
            <div className="col-12">
              <div className="card shadow">
                <div className="card-body">
                  <MeetingCalendar
                    events={events}
                    onSelectSlot={(slotInfo) =>
                      openCreateModal({
                        start: slotInfo.start,
                        end: slotInfo.end,
                      })
                    }
                    onSelectEvent={handleSelectEvent}
                    loading={listLoading || loadingPage}
                    onRangeChange={async (start, end) => {
                      // optional: you can fetch meetings for the visible range
                      // await fetchMeetings({ date_from: ... , date_to: ... })
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {showCreate && (
            <MeetingCreateModal
              initialSlot={createInitialSlot}
              rooms={rooms}
              wings={wingHook.wings}
              subwings={subwingHook.subwings}
              users={userHook.users}
              onClose={() => {
                setShowCreate(false);
                setEditingMeeting(null);
                clearStatus();
              }}
              onCreated={handleCreateSuccess} // This now passes meeting data
              createMeeting={createMeeting}
              clientSideOverlapCheck={clientSideOverlapCheck}
              // pass editingMeeting if editing
              editingMeeting={editingMeeting}
              updateMeeting={updateMeeting}
            />
          )}

          {showDetails && detailsMeeting && (
            <MeetingDetailsModal
              meeting={detailsMeeting}
              onClose={() => setShowDetails(false)}
              onEdit={() => handleEdit(detailsMeeting)}
              onDelete={() => handleDelete(detailsMeeting.id)}
            />
          )}

          {/* Room details modal (large image + details) */}
          {roomDetails && (
            <RoomDetailsModal room={roomDetails} onClose={closeRoomDetails} />
          )}
        </div>
      </div>

      {/* The non-closable "Under Development / Coming Soon" modal overlay.
          It's intentionally rendered outside the blurred wrapper so it remains interactive.
          To remove: set SHOW_UNDER_DEV_MODAL = false at top of file. */}
      {showDevModal && <UnderDevModal />}

      {/* Booking Notification Modal - Rendered at root level with high z-index */}
      <BookingNotificationModal
        isOpen={showBookingNotification}
        onClose={closeBookingNotification}
        remainingTime={notificationTimer}
      />

      {/* Add CSS animations for the notification modal */}
      <style jsx="true">{`
        @keyframes pulse {
          0% {
            transform: scale(1);
            opacity: 1;
          }
          50% {
            transform: scale(1.05);
            opacity: 0.9;
          }
          100% {
            transform: scale(1);
            opacity: 1;
          }
        }

        @keyframes slideInDown {
          from {
            transform: translateY(-30px);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }

        .progress-bar-animated {
          background-image: linear-gradient(
            45deg,
            rgba(255, 255, 255, 0.15) 25%,
            transparent 25%,
            transparent 50%,
            rgba(255, 255, 255, 0.15) 50%,
            rgba(255, 255, 255, 0.15) 75%,
            transparent 75%,
            transparent
          );
          background-size: 1rem 1rem;
          animation: progress-bar-stripes 1s linear infinite;
        }

        @keyframes progress-bar-stripes {
          0% {
            background-position: 1rem 0;
          }
          100% {
            background-position: 0 0;
          }
        }

        .modal-backdrop.show {
          opacity: 0.5;
        }
      `}</style>
    </>
  );
}
