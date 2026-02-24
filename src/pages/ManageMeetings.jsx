// src/pages/ManageMeetings.jsx
import React, { useEffect, useState, useMemo } from "react";
import feather from "feather-icons";
import useMeetings from "../hooks/useMeetings";
import useWing from "../hooks/useWing";
import useSubwing from "../hooks/useSubwing";
import useUser from "../hooks/useUser";
import useEmail from "../hooks/useEmail";
import useAuth from "../hooks/useAuth";
import MeetingCreateModal from "../components/meeting/MeetingCreateModal";
import MeetingDetailsModal from "../components/meeting/MeetingDetailsModal";

/**
 * ManageMeetings page
 *
 * - Preserves all existing hooks and operations (create/update/delete, room ops, etc.)
 * - Adds: Status dropdown in the Status column
 *   -> changing selects opens a confirmation modal (if declined, reason is required)
 * - Adds: Single "Actions" compact menu per row (View / Edit / Delete)
 *
 * Date/time display updated to two-line styled format:
 *   01 jan 2026
 *    01: 00 AM
 *
 * NOTE: Only presentation for start/end cells changed. All logic unchanged.
 */

/* --------------------- Helpers --------------------- */
function toDateTimeLocalString(date) {
  if (!date) return "";
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d)) return "";
  const pad = (n) => (n < 10 ? `0${n}` : `${n}`);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}
function localDisplay(dt, fallback = "-") {
  if (!dt) return fallback;
  const d = dt instanceof Date ? dt : new Date(dt);
  if (isNaN(d)) return fallback;
  return d.toLocaleString();
}
const formatFileSize = (bytes) => {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
};

/* --------------------- New date/time two-line formatter ---------------------
   Desired style:
     01 jan 2026
      01: 00 AM
   (month short name lowercased; time includes a space after colon)
------------------------------------------------------------------------- */
function formatDateTimeLines(dateOrString) {
  if (!dateOrString) return { dateLine: "-", timeLine: "-" };
  const d =
    dateOrString instanceof Date ? dateOrString : new Date(dateOrString);
  if (isNaN(d)) return { dateLine: "-", timeLine: "-" };

  const pad = (n) => (n < 10 ? `0${n}` : `${n}`);
  const day = pad(d.getDate());
  const monthsLower = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const month = monthsLower[d.getMonth()] || "";
  const year = d.getFullYear();

  let hours = d.getHours();
  const minutes = pad(d.getMinutes());
  const ampm = hours >= 12 ? "PM" : "AM";
  const hours12 = hours % 12 === 0 ? 12 : hours % 12;
  const hoursStr = pad(hours12);

  // Note: user requested "01: 00 AM" (with space after colon). We'll match that spacing.
  const timeLine = `${hoursStr}: ${minutes} ${ampm}`;
  const dateLine = `${day} ${month} ${year}`;

  return { dateLine, timeLine };
}

/* Improved status badge with icon (keeps appearance inline) */
const StatusBadge = ({ statusObj }) => {
  const status =
    (statusObj &&
      (statusObj.status || (typeof statusObj === "string" && statusObj))) ||
    "unknown";
  const declineReason = statusObj?.decline_reason || statusObj?.note || null;
  const updatedAt = statusObj?.updated_at || statusObj?.updated_at;
  const getConfig = (s) => {
    if (!s)
      return {
        className: "bg-secondary",
        text: "Unknown",
        icon: "help-circle",
      };
    switch (s.toLowerCase()) {
      case "approved":
        return {
          className: "bg-success",
          text: "Approved",
          icon: "check-circle",
        };
      case "pending":
        return {
          className: "bg-warning text-dark",
          text: "Pending",
          icon: "clock",
        };
      case "declined":
        return { className: "bg-danger", text: "Declined", icon: "x-circle" };
      case "cancelled":
        return { className: "bg-secondary", text: "Cancelled", icon: "slash" };
      default:
        return {
          className: "bg-secondary",
          text: s.charAt(0).toUpperCase() + s.slice(1),
          icon: "info",
        };
    }
  };
  const cfg = getConfig(status);
  const titleParts = [cfg.text];
  if (declineReason) titleParts.push(`Reason: ${declineReason}`);
  if (updatedAt) titleParts.push(`Updated: ${localDisplay(updatedAt)}`);
  return (
    <span
      className={`badge ${cfg.className}`}
      style={{
        fontSize: "0.8em",
        padding: "0.35em 0.6em",
        display: "inline-flex",
        gap: 6,
        alignItems: "center",
      }}
      title={titleParts.join(" • ")}
      aria-label={cfg.text}
    >
      <i data-feather={cfg.icon} style={{ width: 14, height: 14 }} />
      <span style={{ lineHeight: 1 }}>{cfg.text}</span>
    </span>
  );
};

/* --------------------- Component --------------------- */
export default function ManageMeetings() {
  // tabs
  const [activeTab, setActiveTab] = useState("meetings");

  // hooks (preserved)
  const {
    meetings,
    meeting,
    rooms,
    fetchMeetings,
    fetchMeeting,
    fetchRooms,
    createMeeting,
    updateMeeting,
    deleteMeeting,
    addAttendee,
    removeAttendee,
    createStatus,
    createRoom,
    updateRoom,
    deleteRoom,
    parseServerDateTimeToLocal,
    listLoading,
    creating,
    updating,
    deleting,
    creatingRoom,
    updatingRoom,
    deletingRoom,
    error,
    success,
    clearStatus,
  } = useMeetings();

  const { sendEmail } = useEmail();
  const { user: adminUser } = useAuth();

  const [localError, setLocalError] = useState(null);
  const clearAllStatus = () => {
    clearStatus();
    setLocalError(null);
  };

  // other hooks
  const wingHook = useWing();
  const subwingHook = useSubwing();
  const userHook = useUser();

  // rows / selections
  const [meetingRows, setMeetingRows] = useState([]);
  const [selectedMeeting, setSelectedMeeting] = useState(null);
  const [showDeleteMeetingConfirm, setShowDeleteMeetingConfirm] =
    useState(false);

  // modals
  const [showMeetingCreateModal, setShowMeetingCreateModal] = useState(false);
  const [meetingModalMode, setMeetingModalMode] = useState("create");
  const [showMeetingDetailsModal, setShowMeetingDetailsModal] = useState(false);

  // room management (preserved)
  const [roomRows, setRoomRows] = useState([]);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [showCreateRoomModal, setShowCreateRoomModal] = useState(false);
  const [showEditRoomModal, setShowEditRoomModal] = useState(false);
  const [showDeleteRoomConfirm, setShowDeleteRoomConfirm] = useState(false);
  const [roomImage, setRoomImage] = useState(null);
  const [roomImagePreview, setRoomImagePreview] = useState(null);
  const [roomRemoveImage, setRoomRemoveImage] = useState(false);
  const defaultRoomForm = {
    name: "",
    capacity: "",
    sitting: "",
    presentation: "no",
  };
  const [roomForm, setRoomForm] = useState({ ...defaultRoomForm });

  const wings = wingHook.wings || [];
  const subwings = subwingHook.subwings || [];
  const users = userHook.users || [];
  const roomList = rooms || [];

  const currentUser = useMemo(() => {
    return {
      id: userHook.currentUser?.id || 1,
      name: userHook.currentUser?.name || "Admin",
      email: userHook.currentUser?.email || "admin@example.com",
    };
  }, [userHook.currentUser]);

  // NEW: status change modal state
  const [pendingStatusChange, setPendingStatusChange] = useState(null);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statusReason, setStatusReason] = useState("");
  const [statusSubmitting, setStatusSubmitting] = useState(false);

  // NEW: simple per-row action menu control (stores open row id)
  const [actionMenuOpenId, setActionMenuOpenId] = useState(null);

  /* ------------------ New: Month & Room Filter state ------------------ */
  // viewMonthDate stores the first day of the month currently viewed
  const getStartOfCurrentMonth = () => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  };
  const [viewMonthDate, setViewMonthDate] = useState(getStartOfCurrentMonth());
  // selectedRoomFilter: 'all' or room id (string/number). default 'all'
  const [selectedRoomFilter, setSelectedRoomFilter] = useState("all");

  useEffect(() => {
    feather.replace();
    loadInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    feather.replace();
  }, [
    meetingRows,
    roomRows,
    statusModalOpen,
    actionMenuOpenId,
    viewMonthDate,
    selectedRoomFilter,
  ]);

  async function loadInitialData() {
    try {
      await Promise.all([
        fetchMeetings({ limit: 1000, offset: 0 }).then((r) => {
          const arr = normalizeArray(r);
          setMeetingRows(arr);
        }),
        fetchRooms().then((r) => {
          const arr = normalizeArray(r);
          setRoomRows(arr);
        }),
        wingHook.listWings().catch(() => {}),
        subwingHook.fetchSubwings().catch(() => {}), // FIXED: Added this line to load subwings
        userHook.fetchActiveUsers().catch(() => {}),
      ]);
    } catch (e) {
      console.error("Load initial data error", e);
    } finally {
      feather.replace();
    }
  }

  function normalizeArray(data) {
    return (
      (data && data.data && Array.isArray(data.data) && data.data) ||
      (Array.isArray(data) && data) ||
      (data && Array.isArray(data.data) ? data.data : []) ||
      []
    );
  }

  /* --------------------- Meetings CRUD wrappers (preserved) --------------------- */
  const handleCreateMeeting = async (payload) => {
    clearAllStatus();
    try {
      await createMeeting(payload, { preflight: true });
      await fetchMeetings({ limit: 1000, offset: 0 }).then((r) =>
        setMeetingRows(normalizeArray(r)),
      );
      return { success: true };
    } catch (err) {
      console.error("Create meeting failed", err);
      return { success: false, error: err };
    }
  };

  const handleUpdateMeeting = async (meetingId, payload) => {
    clearAllStatus();
    try {
      await updateMeeting(meetingId, payload, { preflight: true });
      await fetchMeetings({ limit: 1000, offset: 0 }).then((r) =>
        setMeetingRows(normalizeArray(r)),
      );
      return { success: true };
    } catch (err) {
      console.error("Update meeting failed", err);
      return { success: false, error: err };
    }
  };

  const handleDeleteMeeting = async () => {
    if (!selectedMeeting) return;
    clearAllStatus();
    try {
      await deleteMeeting(selectedMeeting.id);
      await fetchMeetings({ limit: 1000, offset: 0 }).then((r) =>
        setMeetingRows(normalizeArray(r)),
      );
      setShowDeleteMeetingConfirm(false);
    } catch (err) {
      console.error("Delete failed", err);
    }
  };

  /* --------------------- ADD THIS: Function to send status email to meeting creator --------------------- */
  const sendStatusEmailToCreator = async (
    meeting,
    newStatus,
    declineReason = "",
  ) => {
    if (!meeting) return;

    try {
      // Get the creator's information - assuming meeting has a user_id or created_by field
      // Adjust this based on your actual data structure
      const creatorId = meeting.user_id || meeting.created_by;
      if (!creatorId) {
        console.warn("No creator ID found for meeting", meeting.id);
        return;
      }

      // Find the creator in users list
      const creator = users.find((u) => u.id === creatorId);
      if (!creator || !creator.email) {
        console.warn("Creator not found or no email for meeting", meeting.id);
        return;
      }

      // Format meeting dates
      const startDate = new Date(meeting.start_time);
      const endDate = new Date(meeting.end_time);
      const formattedStart = startDate.toLocaleString();
      const formattedEnd = endDate.toLocaleString();

      // Get room details
      const room = roomList.find((r) => r.id === meeting.room_id) || {};
      const roomName = room.name || `Room #${meeting.room_id}`;

      // Prepare email content based on status
      let statusText = "";
      let statusColor = "";
      let statusIcon = "";

      switch (newStatus.toLowerCase()) {
        case "approved":
          statusText = "APPROVED";
          statusColor = "#28a745";
          statusIcon = "✅";
          break;
        case "declined":
          statusText = "DECLINED";
          statusColor = "#dc3545";
          statusIcon = "❌";
          break;
        case "pending":
          statusText = "PENDING REVIEW";
          statusColor = "#ffc107";
          statusIcon = "⏳";
          break;
        default:
          statusText = newStatus.toUpperCase();
          statusColor = "#6c757d";
          statusIcon = "ℹ️";
      }

      const emailBody = `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, ${statusColor} 0%, ${statusColor}88 100%); color: white; padding: 20px; border-radius: 10px 10px 0 0; }
            .content { padding: 30px; background: #f9f9f9; border-radius: 0 0 10px 10px; }
            .meeting-info { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid ${statusColor}; }
            .meeting-id { font-size: 24px; font-weight: bold; color: ${statusColor}; }
            .label { font-weight: bold; color: #555; }
            .value { margin-bottom: 10px; }
            .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; color: #777; font-size: 14px; }
            .status-badge { 
              display: inline-block;
              padding: 6px 16px;
              border-radius: 20px;
              font-size: 14px;
              font-weight: bold;
              background: ${statusColor}22;
              color: ${statusColor};
              border: 1px solid ${statusColor}44;
            }
            .reason-box { 
              background: #fff3cd; 
              border-left: 4px solid #ffc107;
              padding: 12px;
              margin: 15px 0;
              border-radius: 4px;
            }
            .admin-note {
              font-style: italic;
              color: #666;
              font-size: 0.9em;
              margin-top: 20px;
              padding-top: 10px;
              border-top: 1px dashed #ddd;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h2>${statusIcon} Meeting Room Booking ${statusText}</h2>
            </div>
            <div class="content">
              <p>Dear ${creator.name || "User"},</p>
              
              <p>Your meeting room booking request has been <strong>${statusText}</strong> by the administration team.</p>
              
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
                  <strong>End:</strong> ${formattedEnd}
                </div>
                <div class="value">
                  <span class="label">Status:</span><br>
                  <span class="status-badge">${statusText}</span>
                </div>
                ${
                  declineReason
                    ? `
                <div class="value">
                  <span class="label">Reason for Decline:</span>
                  <div class="reason-box">
                    ${declineReason}
                  </div>
                </div>
                `
                    : ""
                }
              </div>
              
              ${
                newStatus.toLowerCase() === "approved"
                  ? `
              <p>
                <strong>✅ Your booking is confirmed!</strong><br>
                The room has been reserved for your meeting as requested.
              </p>
              `
                  : ""
              }
              
              ${
                newStatus.toLowerCase() === "declined"
                  ? `
              <p>
                <strong>Note:</strong> Your meeting request could not be approved at this time. 
                ${declineReason ? "Please see the reason above." : "Please contact the administration for more details."}
              </p>
              `
                  : ""
              }
              
              <div class="admin-note">
                <p>This action was performed by: ${adminUser?.name || "Administrator"} (${adminUser?.email || "Admin"})</p>
                <p>Date: ${new Date().toLocaleString()}</p>
              </div>
              
              <div class="footer">
                <p>This is an automated notification from the Meeting Room Booking System.</p>
                <p>If you have any questions, please contact the administration.</p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `;

      // Prepare email payload
      const emailPayload = {
        subject: `Meeting Booking ${statusText}: ${meeting.title || "Meeting #" + meeting.id}`,
        email_body: emailBody,
        recipients: [creator.email],
        requester_id: adminUser?.id,
        requester_email: adminUser?.email,
        send_mode: "recipients", // Only send to the recipient (creator)
      };

      // Send email
      await sendEmail(emailPayload);
      console.log(
        `Status email sent to ${creator.email} for meeting ${meeting.id}`,
      );
    } catch (error) {
      console.error("Failed to send status email to creator:", error);
      // Don't throw error to avoid breaking the status change flow
    }
  };

  /* --------------------- legacy quick approve/decline (kept) --------------------- */
  const handleApproveMeeting = async (meetingId) => {
    clearAllStatus();
    try {
      await createStatus(meetingId, { status: "approved" });
      await fetchMeetings({ limit: 1000, offset: 0 }).then((r) =>
        setMeetingRows(normalizeArray(r)),
      );
    } catch (err) {
      console.error("Approve meeting failed", err);
    }
  };
  const handleDeclineMeeting = async (meetingId) => {
    clearAllStatus();
    try {
      await createStatus(meetingId, {
        status: "declined",
        decline_reason: "Declined by admin",
      });
      await fetchMeetings({ limit: 1000, offset: 0 }).then((r) =>
        setMeetingRows(normalizeArray(r)),
      );
    } catch (err) {
      console.error("Decline meeting failed", err);
    }
  };

  /* --------------------- open modals for edit/details (preserved) --------------------- */
  const openCreateMeetingModal = () => {
    setMeetingModalMode("create");
    setShowMeetingCreateModal(true);
  };
  const openEditMeetingModal = async (meeting) => {
    try {
      const res = await fetchMeeting(meeting.id);
      const payload = res?.data ?? res;
      const theMeeting =
        payload?.data || payload?.meeting || payload || meeting;
      setSelectedMeeting(theMeeting);
      setMeetingModalMode("edit");
      setShowMeetingCreateModal(true);
    } catch (err) {
      console.error("Failed to load meeting for edit", err);
    }
  };
  const openMeetingDetails = async (meeting) => {
    try {
      const res = await fetchMeeting(meeting.id);
      const payload = res?.data ?? res;
      const theMeeting =
        payload?.data || payload?.meeting || payload || meeting;
      setSelectedMeeting(theMeeting);
      setShowMeetingDetailsModal(true);
    } catch (err) {
      console.error("Failed to load meeting details", err);
    }
  };

  /* --------------------- client-side overlap check (preserved) --------------------- */
  const clientSideOverlapCheck = async ({
    room_id,
    start_time,
    end_time,
    ignoreMeetingId,
  }) => {
    try {
      const overlapping = meetingRows.filter((m) => {
        if (ignoreMeetingId && m.id === ignoreMeetingId) return false;
        if (m.room_id !== room_id) return false;
        const mStart = parseServerDateTimeToLocal
          ? parseServerDateTimeToLocal(m.start_time)
          : new Date(m.start_time);
        const mEnd = parseServerDateTimeToLocal
          ? parseServerDateTimeToLocal(m.end_time)
          : new Date(m.end_time);
        return (
          (start_time < mEnd && end_time > mStart) ||
          (start_time <= mStart && end_time >= mEnd)
        );
      });
      if (overlapping.length > 0) return overlapping[0];
      return null;
    } catch (err) {
      console.error("Overlap check error:", err);
      return null;
    }
  };

  /* --------------------- Update: render formatted start/end as two-line styled display --------------------- */
  const formatMeetingStart = (m) => {
    if (!m) return { dateLine: "-", timeLine: "-" };
    const d = parseServerDateTimeToLocal
      ? parseServerDateTimeToLocal(m.start_time)
      : new Date(m.start_time);
    return formatDateTimeLines(d);
  };
  const formatMeetingEnd = (m) => {
    if (!m) return { dateLine: "-", timeLine: "-" };
    const d = parseServerDateTimeToLocal
      ? parseServerDateTimeToLocal(m.end_time)
      : new Date(m.end_time);
    return formatDateTimeLines(d);
  };

  /* --------------------- ROOM ops (preserved with small helper) --------------------- */
  const handleFetchRooms = async () => {
    setLoadingRooms(true);
    try {
      const response = await fetchRooms();
      setRoomRows(normalizeArray(response));
    } catch (err) {
      console.error("Failed to fetch rooms", err);
    } finally {
      setLoadingRooms(false);
    }
  };
  const handleRoomImageChange = (e) => {
    const file = e.target.files[0];
    clearAllStatus();
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        setLocalError("File size must be less than 2MB");
        e.target.value = "";
        setRoomImage(null);
        setRoomImagePreview(null);
        setRoomRemoveImage(false);
        return;
      }
      const allowedTypes = ["image/jpeg", "image/jpg", "image/png"];
      if (!allowedTypes.includes(file.type)) {
        setLocalError("Invalid file type. Allowed: JPG, PNG");
        e.target.value = "";
        setRoomImage(null);
        setRoomImagePreview(null);
        setRoomRemoveImage(false);
        return;
      }
      setRoomImage(file);
      setRoomRemoveImage(false);
      const reader = new FileReader();
      reader.onloadend = () => setRoomImagePreview(reader.result);
      reader.onload = () => setRoomImagePreview(reader.result);
      reader.onerror = () => {
        console.error("Failed to read file");
        setLocalError("Failed to preview image");
        setRoomImage(null);
        setRoomImagePreview(null);
        setRoomRemoveImage(false);
      };
      reader.readAsDataURL(file);
    } else {
      setRoomImage(null);
      setRoomImagePreview(null);
      setRoomRemoveImage(false);
    }
  };
  const validateRoomForm = () => {
    const errors = [];
    if (!roomForm.name || !roomForm.name.trim())
      errors.push("Room name is required");
    if (
      roomForm.capacity &&
      (isNaN(roomForm.capacity) || roomForm.capacity < 1)
    )
      errors.push("Capacity must be a positive number");
    if (roomImage) {
      if (roomImage.size > 2 * 1024 * 1024)
        errors.push(
          `Image must be less than 2MB (current: ${formatFileSize(roomImage.size)})`,
        );
      const allowedTypes = ["image/jpeg", "image/jpg", "image/png"];
      if (!allowedTypes.includes(roomImage.type))
        errors.push("Invalid image type. Allowed: JPG, PNG");
    }
    return errors;
  };
  const handleCreateRoom = async (e) => {
    e.preventDefault();
    clearAllStatus();
    const errors = validateRoomForm();
    if (errors.length > 0) {
      setLocalError(errors.join(", "));
      return;
    }
    try {
      await createRoom(roomForm, roomImage);
      await handleFetchRooms();
      setShowCreateRoomModal(false);
      resetRoomForm();
    } catch (err) {
      console.error("Create room error:", err);
    }
  };
  const handleUpdateRoom = async (e) => {
    e.preventDefault();
    if (!selectedRoom) {
      setLocalError("No room selected");
      return;
    }
    clearAllStatus();
    const errors = validateRoomForm();
    if (errors.length > 0) {
      setLocalError(errors.join(", "));
      return;
    }
    try {
      if (roomRemoveImage) setRoomForm((f) => ({ ...f, room_img: null }));
      await updateRoom(selectedRoom.id, roomForm, roomImage);
      await handleFetchRooms();
      setShowEditRoomModal(false);
      resetRoomForm();
    } catch (err) {
      console.error("Update room error:", err);
    }
  };
  const handleDeleteRoom = async () => {
    if (!selectedRoom) return;
    try {
      await deleteRoom(selectedRoom.id);
      await handleFetchRooms();
      setShowDeleteRoomConfirm(false);
    } catch (err) {
      console.error("Delete room error:", err);
    }
  };
  const resetRoomForm = () => {
    setRoomForm({ ...defaultRoomForm });
    setRoomImage(null);
    setRoomImagePreview(null);
    setSelectedRoom(null);
    setRoomRemoveImage(false);
    clearAllStatus();
  };
  const openCreateRoom = () => {
    resetRoomForm();
    setShowCreateRoomModal(true);
    feather.replace();
  };
  const openEditRoom = (room) => {
    setSelectedRoom(room);
    setRoomForm({
      name: room.name || "",
      capacity: room.capacity || "",
      sitting: room.sitting || "",
      presentation: room.presentation || "no",
    });
    setRoomImagePreview(room.room_img || null);
    setRoomImage(null);
    setRoomRemoveImage(false);
    setShowEditRoomModal(true);
    clearAllStatus();
    feather.replace();
  };
  const removeRoomImage = () => {
    setRoomImage(null);
    setRoomImagePreview(null);
    if (selectedRoom) {
      setRoomRemoveImage(true);
      setRoomForm((f) => ({ ...f, room_img: null }));
    } else {
      setRoomRemoveImage(false);
    }
    const fileInput = document.querySelector('input[type="file"]');
    if (fileInput) fileInput.value = "";
    clearAllStatus();
  };
  const formatPresentation = (value) => {
    if (value === null || value === undefined) return "No";
    if (
      value === "yes" ||
      value === "Yes" ||
      value === 1 ||
      value === "1" ||
      value === true ||
      value === "true"
    ) {
      return "Yes";
    }
    return "No";
  };
  const onRoomFormChange = (key, value) =>
    setRoomForm((f) => ({ ...f, [key]: value }));

  /* --------------------- NEW: Status dropdown & confirmation modal (preserved) --------------------- */
  // status options
  const STATUS_OPTIONS = [
    { value: "pending", label: "Pending" },
    { value: "approved", label: "Approved" },
    { value: "declined", label: "Declined" },
    { value: "cancelled", label: "Cancelled" },
  ];

  const handleStatusSelect = (meeting, newStatus) => {
    const current =
      meeting.status?.status ||
      (typeof meeting.status === "string" ? meeting.status : null);
    if ((current || "pending") === newStatus) return;
    setPendingStatusChange({ meeting, newStatus });
    setStatusReason("");
    setStatusModalOpen(true);
  };

  const closeStatusModal = () => {
    setPendingStatusChange(null);
    setStatusReason("");
    setStatusModalOpen(false);
  };

  /* --------------------- UPDATED: confirmStatusChange with email notification --------------------- */
  const confirmStatusChange = async () => {
    if (!pendingStatusChange) return;
    const { meeting, newStatus } = pendingStatusChange;
    if (newStatus === "declined" && (!statusReason || !statusReason.trim())) {
      setLocalError("Please provide a reason for declining the meeting.");
      return;
    }
    setStatusSubmitting(true);
    clearAllStatus();
    try {
      const payload =
        newStatus === "declined"
          ? { status: newStatus, decline_reason: statusReason }
          : { status: newStatus };

      // Update the meeting status
      await createStatus(meeting.id, payload);

      // Send email notification to the creator for approved or declined status
      if (newStatus === "approved" || newStatus === "declined") {
        try {
          await sendStatusEmailToCreator(meeting, newStatus, statusReason);
        } catch (emailError) {
          console.error(
            "Email sending failed, but status was updated:",
            emailError,
          );
          // Don't fail the whole operation if email fails
        }
      }

      // Refresh the meetings list
      await fetchMeetings({ limit: 1000, offset: 0 }).then((r) =>
        setMeetingRows(normalizeArray(r)),
      );

      closeStatusModal();
    } catch (err) {
      console.error("Failed to change status", err);
      setLocalError("Failed to change status. See console for details.");
    } finally {
      setStatusSubmitting(false);
    }
  };

  /* --------------------- Actions menu helpers --------------------- */
  const toggleActionMenu = (id) => {
    setActionMenuOpenId((prev) => (prev === id ? null : id));
  };

  const renderActionsMenu = (m) => {
    return (
      <div style={{ position: "relative", display: "inline-block" }}>
        <button
          className="btn btn-sm btn-outline-secondary"
          onClick={() => toggleActionMenu(m.id)}
          aria-expanded={actionMenuOpenId === m.id}
          title="Actions"
        >
          <i data-feather="menu" />
        </button>

        {actionMenuOpenId === m.id && (
          <div
            className="card shadow-sm"
            style={{
              position: "absolute",
              right: 0,
              top: "36px",
              zIndex: 2000,
              minWidth: 160,
            }}
            onMouseLeave={() => setActionMenuOpenId(null)}
          >
            <div className="list-group list-group-flush">
              <button
                className="list-group-item list-group-item-action"
                onClick={() => {
                  setActionMenuOpenId(null);
                  openMeetingDetails(m);
                }}
              >
                <i data-feather="eye" className="me-2" /> View
              </button>
              <button
                className="list-group-item list-group-item-action"
                onClick={() => {
                  setActionMenuOpenId(null);
                  openEditMeetingModal(m);
                }}
              >
                <i data-feather="edit" className="me-2" /> Edit
              </button>
              <button
                className="list-group-item list-group-item-action text-danger"
                onClick={() => {
                  setActionMenuOpenId(null);
                  setSelectedMeeting(m);
                  setShowDeleteMeetingConfirm(true);
                }}
              >
                <i data-feather="trash-2" className="me-2" /> Delete
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  /* ------------------ New: Helpers for month navigation & filtering ------------------ */
  const prevMonth = () => {
    setViewMonthDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  };
  const nextMonth = () => {
    setViewMonthDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));
  };

  // month and year select handlers
  const handleMonthChange = (monthIndex) => {
    setViewMonthDate((d) => new Date(d.getFullYear(), Number(monthIndex), 1));
  };
  const handleYearChange = (year) => {
    setViewMonthDate((d) => new Date(Number(year), d.getMonth(), 1));
  };

  // build year options (currentYear +/- 5)
  const currentYear = new Date().getFullYear();
  const yearOptions = [];
  for (let y = currentYear - 5; y <= currentYear + 5; y++) yearOptions.push(y);

  // derive displayed meetings based on current month and selected room filter
  const displayedMeetings = useMemo(() => {
    if (!meetingRows || meetingRows.length === 0) return [];

    const startMonth = viewMonthDate.getMonth();
    const startYear = viewMonthDate.getFullYear();

    const filtered = meetingRows.filter((m) => {
      try {
        const dt = parseServerDateTimeToLocal
          ? parseServerDateTimeToLocal(m.start_time)
          : new Date(m.start_time);
        if (!dt || isNaN(dt)) return false;
        if (dt.getMonth() !== startMonth || dt.getFullYear() !== startYear)
          return false;
        if (selectedRoomFilter && selectedRoomFilter !== "all") {
          // allow loose equality since ids might be string/number
          if (m.room_id == selectedRoomFilter) return true;
          return false;
        }
        return true;
      } catch (err) {
        return false;
      }
    });

    // sort so latest meeting (most recent start) is on top
    filtered.sort((a, b) => {
      const aDt = parseServerDateTimeToLocal
        ? parseServerDateTimeToLocal(a.start_time)
        : new Date(a.start_time);
      const bDt = parseServerDateTimeToLocal
        ? parseServerDateTimeToLocal(b.start_time)
        : new Date(b.start_time);
      // descending: later dates first
      return (bDt?.getTime() || 0) - (aDt?.getTime() || 0);
    });

    return filtered;
  }, [
    meetingRows,
    viewMonthDate,
    selectedRoomFilter,
    parseServerDateTimeToLocal,
  ]);

  /* --------------------- Render --------------------- */
  return (
    <div className="container-fluid">
      {/* Small embedded styles for the two-line date/time blocks */}
      <style>{`
        .dt-compact { display: flex; flex-direction: column; line-height: 1; }
        .dt-date { font-size: 0.90rem; color: #495057; text-transform: none; }
        .dt-time { font-size: 0.95rem; font-weight: 600; color: #0d6efd; margin-top: 4px; }
        .meeting-title-clickable { cursor: pointer; }
        /* adjust small screens */
        @media (max-width: 575px) {
          .dt-date { font-size: 0.85rem; }
          .dt-time { font-size: 0.9rem; }
        }
      `}</style>

      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">Manage Meetings & Rooms</h1>
        <div>
          {activeTab === "meetings" && (
            <button
              className="btn btn-primary"
              onClick={openCreateMeetingModal}
            >
              <i data-feather="plus" className="me-1" /> New Meeting
            </button>
          )}
          {activeTab === "rooms" && (
            <button className="btn btn-primary" onClick={openCreateRoom}>
              <i data-feather="plus" className="me-1" /> New Room
            </button>
          )}
        </div>
      </div>

      <ul className="nav nav-tabs mb-4">
        <li className="nav-item">
          <button
            className={`nav-link ${activeTab === "meetings" ? "active" : ""}`}
            onClick={() => setActiveTab("meetings")}
          >
            <i data-feather="calendar" className="me-1" /> Meetings
          </button>
        </li>
        <li className="nav-item">
          <button
            className={`nav-link ${activeTab === "rooms" ? "active" : ""}`}
            onClick={() => setActiveTab("rooms")}
          >
            <i data-feather="home" className="me-1" /> Rooms
          </button>
        </li>
      </ul>

      {(localError || error || success) && (
        <div className="mb-3">
          {localError && <div className="alert alert-danger">{localError}</div>}
          {!localError && error && (
            <div className="alert alert-danger">{error}</div>
          )}
          {success && <div className="alert alert-success">{success}</div>}
        </div>
      )}

      {/* ---------------- Meetings Tab ---------------- */}
      {activeTab === "meetings" && (
        <div className="card shadow mb-4">
          {/* ========== RESPONSIVE CARD HEADER (MODIFIED) ========== */}
          <div className="card-header py-3 d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center">
            <div>
              <h6 className="m-0 font-weight-bold text-primary">Meetings</h6>
              <div className="small text-muted">Showing monthly view</div>
            </div>

            {/* Filter controls – stack vertically on mobile, row on larger screens */}
            <div className="d-flex flex-column flex-sm-row align-items-stretch align-items-sm-center gap-2 w-100 w-sm-auto mt-2 mt-sm-0">
              {/* Month navigation buttons (remain side by side) */}
              <div className="d-flex gap-2 w-100 w-sm-auto">
                <button
                  className="btn btn-sm btn-outline-secondary flex-fill flex-sm-grow-0"
                  onClick={prevMonth}
                  title="Previous month"
                >
                  <i data-feather="chevron-left" />
                </button>
                <button
                  className="btn btn-sm btn-outline-secondary flex-fill flex-sm-grow-0"
                  onClick={nextMonth}
                  title="Next month"
                >
                  <i data-feather="chevron-right" />
                </button>
              </div>

              {/* Month selector */}
              <div className="w-100 w-sm-auto" style={{ minWidth: "140px" }}>
                <div className="small text-muted d-sm-none">Month</div>
                <select
                  className="form-select form-select-sm"
                  value={viewMonthDate.getMonth()}
                  onChange={(e) => handleMonthChange(e.target.value)}
                >
                  <option value={0}>January</option>
                  <option value={1}>February</option>
                  <option value={2}>March</option>
                  <option value={3}>April</option>
                  <option value={4}>May</option>
                  <option value={5}>June</option>
                  <option value={6}>July</option>
                  <option value={7}>August</option>
                  <option value={8}>September</option>
                  <option value={9}>October</option>
                  <option value={10}>November</option>
                  <option value={11}>December</option>
                </select>
              </div>

              {/* Year selector */}
              <div className="w-100 w-sm-auto" style={{ minWidth: "120px" }}>
                <div className="small text-muted d-sm-none">Year</div>
                <select
                  className="form-select form-select-sm"
                  value={viewMonthDate.getFullYear()}
                  onChange={(e) => handleYearChange(e.target.value)}
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              {/* Room filter */}
              <div className="w-100 w-sm-auto" style={{ minWidth: "220px" }}>
                <div className="small text-muted d-sm-none">Filter by room</div>
                <select
                  className="form-select form-select-sm"
                  value={selectedRoomFilter}
                  onChange={(e) => setSelectedRoomFilter(e.target.value)}
                  aria-label="Filter meetings by room"
                >
                  <option value="all">All rooms</option>
                  {roomList &&
                    roomList.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                </select>
              </div>

              {/* Refresh button */}
              <div className="w-100 w-sm-auto">
                <button
                  className="btn btn-sm btn-outline-secondary w-100 w-sm-auto"
                  onClick={async () => {
                    await fetchMeetings({ limit: 1000, offset: 0 }).then((r) =>
                      setMeetingRows(normalizeArray(r)),
                    );
                    feather.replace();
                  }}
                >
                  <i data-feather="refresh-ccw" /> Refresh
                </button>
              </div>
            </div>
          </div>
          {/* ========== END MODIFIED HEADER ========== */}

          <div className="card-body">
            <div className="table-responsive">
              <table
                className="table table-bordered table-hover"
                width="100%"
                cellSpacing="0"
              >
                <thead className="table-light">
                  <tr>
                    <th style={{ width: 70 }}>ID</th>
                    <th>Title</th>
                    <th>Room</th>
                    <th style={{ minWidth: 160 }}>Start</th>
                    <th style={{ minWidth: 160 }}>End</th>
                    <th style={{ width: 230 }}>Status</th>
                    <th style={{ width: 90 }}>Attendees</th>
                    <th style={{ width: 120 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedMeetings && displayedMeetings.length ? (
                    displayedMeetings.map((m) => {
                      const currentStatus =
                        m.status?.status ||
                        (typeof m.status === "string" ? m.status : "pending");

                      // get formatted lines for start/end
                      const startLines = formatMeetingStart(m);
                      const endLines = formatMeetingEnd(m);

                      return (
                        <tr key={m.id}>
                          <td className="align-middle">{m.id}</td>
                          <td className="align-middle">
                            <div
                              style={{ fontWeight: 600 }}
                              className="meeting-title-clickable"
                              onClick={() => openMeetingDetails(m)}
                              title="View meeting details"
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  openMeetingDetails(m);
                                }
                              }}
                            >
                              {m.title}
                            </div>
                            <div
                              className="text-muted"
                              style={{ fontSize: 12 }}
                            >
                              {m.sub_wings?.name || "-"} • {m.wing?.name || "-"}
                            </div>
                          </td>
                          <td className="align-middle">
                            {m.room?.name || "-"}
                          </td>

                          {/* START: two-line styled */}
                          <td className="align-middle">
                            <div className="dt-compact">
                              <div className="dt-date">
                                {startLines.dateLine}
                              </div>
                              <div className="dt-time">
                                {startLines.timeLine}
                              </div>
                            </div>
                          </td>

                          {/* END: two-line styled */}
                          <td className="align-middle">
                            <div className="dt-compact">
                              <div className="dt-date">{endLines.dateLine}</div>
                              <div className="dt-time">{endLines.timeLine}</div>
                            </div>
                          </td>

                          <td className="align-middle">
                            <div
                              style={{
                                display: "flex",
                                gap: 8,
                                alignItems: "center",
                              }}
                            >
                              <StatusBadge
                                statusObj={m.status || currentStatus}
                              />
                              <div>
                                <select
                                  className="form-select form-select-sm"
                                  value={currentStatus}
                                  onChange={(e) =>
                                    handleStatusSelect(m, e.target.value)
                                  }
                                  style={{ minWidth: 140 }}
                                  aria-label={`Change status for meeting ${m.id}`}
                                >
                                  {STATUS_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          </td>
                          <td className="align-middle text-center">
                            {Array.isArray(m.attendees)
                              ? m.attendees.length
                              : 0}
                          </td>
                          <td className="align-middle text-center">
                            {renderActionsMenu(m)}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="8" className="text-center">
                        {listLoading
                          ? "Loading..."
                          : "No meetings found for selected month/room"}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- Rooms Tab (preserved) ---------------- */}
      {activeTab === "rooms" && (
        <div className="card shadow mb-4">
          <div className="card-header py-3 d-flex justify-content-between align-items-center">
            <h6 className="m-0 font-weight-bold text-primary">Rooms</h6>
            <button
              className="btn btn-sm btn-outline-secondary"
              onClick={handleFetchRooms}
              disabled={loadingRooms}
            >
              <i data-feather="refresh-ccw" />{" "}
              {loadingRooms ? "Loading..." : "Refresh"}
            </button>
          </div>

          <div className="card-body">
            <div className="table-responsive">
              <table
                className="table table-bordered table-hover"
                width="100%"
                cellSpacing="0"
              >
                <thead className="table-light">
                  <tr>
                    <th style={{ width: 70 }}>ID</th>
                    <th>Name</th>
                    <th style={{ width: 110 }}>Capacity</th>
                    <th>Sitting</th>
                    <th style={{ width: 140 }}>Presentation</th>
                    <th style={{ width: 120 }}>Image</th>
                    <th style={{ width: 160 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {roomRows && roomRows.length ? (
                    roomRows.map((room) => (
                      <tr key={room.id}>
                        <td>{room.id}</td>
                        <td>{room.name}</td>
                        <td>{room.capacity || "-"}</td>
                        <td>{room.sitting || "-"}</td>
                        <td>
                          <span
                            className={`badge ${room.presentation === "yes" || room.presentation === 1 || room.presentation === "1" ? "bg-success" : "bg-secondary"}`}
                          >
                            {formatPresentation(room.presentation)}
                          </span>
                        </td>
                        <td>
                          {room.room_img ? (
                            <img
                              src={room.room_img}
                              alt={room.name}
                              style={{
                                width: 50,
                                height: 50,
                                objectFit: "cover",
                                borderRadius: 4,
                              }}
                            />
                          ) : (
                            <span className="text-muted">No image</span>
                          )}
                        </td>
                        <td>
                          <div className="btn-group" role="group">
                            <button
                              className="btn btn-sm btn-primary"
                              onClick={() => openEditRoom(room)}
                            >
                              <i data-feather="edit" /> Edit
                            </button>
                            <button
                              className="btn btn-sm btn-danger"
                              onClick={() => {
                                setSelectedRoom(room);
                                setShowDeleteRoomConfirm(true);
                              }}
                            >
                              <i data-feather="trash-2" /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="7" className="text-center">
                        {loadingRooms ? "Loading rooms..." : "No rooms found"}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ----------------- Meeting Create/Edit Modal (preserved) ----------------- */}
      {showMeetingCreateModal && (
        <MeetingCreateModal
          initialSlot={
            meetingModalMode === "edit" && selectedMeeting
              ? {
                  meetingId: selectedMeeting.id,
                  existingEvent: selectedMeeting,
                  start: selectedMeeting.start_time,
                  end: selectedMeeting.end_time,
                  room_id: selectedMeeting.room_id,
                  wing_id: selectedMeeting.wing_id,
                  subwing_id: selectedMeeting.subwing_id,
                }
              : null
          }
          rooms={roomList}
          wings={wings}
          subwings={subwings}
          users={users}
          currentUser={currentUser}
          onClose={() => {
            setShowMeetingCreateModal(false);
            setSelectedMeeting(null);
          }}
          onCreated={() => {
            fetchMeetings({ limit: 1000, offset: 0 }).then((r) =>
              setMeetingRows(normalizeArray(r)),
            );
            setShowMeetingCreateModal(false);
          }}
          onUpdated={() => {
            fetchMeetings({ limit: 1000, offset: 0 }).then((r) =>
              setMeetingRows(normalizeArray(r)),
            );
            setShowMeetingCreateModal(false);
          }}
          createMeeting={handleCreateMeeting}
          updateMeeting={handleUpdateMeeting}
          clientSideOverlapCheck={clientSideOverlapCheck}
        />
      )}

      {/* Meeting details modal */}
      {showMeetingDetailsModal && selectedMeeting && (
        <MeetingDetailsModal
          meeting={selectedMeeting}
          onClose={() => {
            setShowMeetingDetailsModal(false);
            setSelectedMeeting(null);
          }}
        />
      )}

      {/* Delete Meeting Confirmation modal (preserved) */}
      {showDeleteMeetingConfirm && selectedMeeting && (
        <div
          className="modal-backdrop fade show"
          style={{ zIndex: 1040 }}
        ></div>
      )}
      {showDeleteMeetingConfirm && selectedMeeting && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          role="dialog"
          style={{
            zIndex: 1050,
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            className="modal-dialog modal-sm modal-dialog-centered"
            role="document"
          >
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Delete Meeting</h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowDeleteMeetingConfirm(false)}
                ></button>
              </div>
              <div className="modal-body">
                Are you sure you want to delete meeting #{selectedMeeting.id} —{" "}
                <strong>{selectedMeeting.title}</strong>?
              </div>
              <div className="modal-footer">
                <button
                  className="btn btn-secondary"
                  onClick={() => setShowDeleteMeetingConfirm(false)}
                >
                  Cancel
                </button>
                <button
                  className="btn btn-danger"
                  onClick={handleDeleteMeeting}
                  disabled={deleting}
                >
                  {deleting ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ----------------- Create / Edit Room modals (preserved) ----------------- */}
      {showCreateRoomModal && (
        <div
          className="modal-backdrop fade show"
          style={{ zIndex: 1040 }}
        ></div>
      )}
      {showCreateRoomModal && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          role="dialog"
          style={{
            zIndex: 1050,
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div className="modal-dialog modal-dialog-centered" role="document">
            <form onSubmit={handleCreateRoom}>
              <div className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title">Create Room</h5>
                  <button
                    type="button"
                    className="close btn"
                    onClick={() => setShowCreateRoomModal(false)}
                  >
                    <span aria-hidden="true">&times;</span>
                  </button>
                </div>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label">Room Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={roomForm.name}
                      onChange={(e) => onRoomFormChange("name", e.target.value)}
                      required
                      placeholder="Enter room name"
                    />
                  </div>

                  <div className="row">
                    <div className="col-md-6 mb-3">
                      <label className="form-label">Capacity</label>
                      <input
                        type="number"
                        className="form-control"
                        value={roomForm.capacity}
                        onChange={(e) =>
                          onRoomFormChange("capacity", e.target.value)
                        }
                        placeholder="Number of people"
                        min="1"
                      />
                    </div>
                    <div className="col-md-6 mb-3">
                      <label className="form-label">
                        Presentation Facility
                      </label>
                      <select
                        className="form-select"
                        value={roomForm.presentation}
                        onChange={(e) =>
                          onRoomFormChange("presentation", e.target.value)
                        }
                      >
                        <option value="no">No</option>
                        <option value="yes">Yes</option>
                      </select>
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label">Sitting Arrangement</label>
                    <input
                      type="text"
                      className="form-control"
                      value={roomForm.sitting}
                      onChange={(e) =>
                        onRoomFormChange("sitting", e.target.value)
                      }
                      placeholder="e.g., Theater, Classroom, Boardroom"
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label">Room Image (Optional)</label>
                    <input
                      type="file"
                      className="form-control"
                      accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                      onChange={handleRoomImageChange}
                    />
                    <small className="text-muted">
                      Max file size: 2MB. Allowed: JPG, PNG
                    </small>
                    {roomImage && (
                      <div className="mt-1">
                        <small className="text-success">
                          Selected: {roomImage.name} (
                          {formatFileSize(roomImage.size)})
                        </small>
                      </div>
                    )}
                    {roomImagePreview && (
                      <div className="mt-2">
                        <img
                          src={roomImagePreview}
                          alt="Preview"
                          style={{
                            maxWidth: 200,
                            maxHeight: 150,
                            borderRadius: 4,
                          }}
                        />
                        <button
                          type="button"
                          className="btn btn-sm btn-danger ms-2"
                          onClick={removeRoomImage}
                        >
                          <i data-feather="trash-2" /> Remove Image
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setShowCreateRoomModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={creatingRoom}
                  >
                    {creatingRoom ? "Creating..." : "Create Room"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEditRoomModal && selectedRoom && (
        <div
          className="modal-backdrop fade show"
          style={{ zIndex: 1040 }}
        ></div>
      )}
      {showEditRoomModal && selectedRoom && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          role="dialog"
          style={{
            zIndex: 1050,
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div className="modal-dialog modal-dialog-centered" role="document">
            <form onSubmit={handleUpdateRoom}>
              <div className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title">Edit Room #{selectedRoom?.id}</h5>
                  <button
                    type="button"
                    className="close btn"
                    onClick={() => setShowEditRoomModal(false)}
                  >
                    <span aria-hidden="true">&times;</span>
                  </button>
                </div>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label">Room Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={roomForm.name}
                      onChange={(e) => onRoomFormChange("name", e.target.value)}
                      required
                      placeholder="Enter room name"
                    />
                  </div>

                  <div className="row">
                    <div className="col-md-6 mb-3">
                      <label className="form-label">Capacity</label>
                      <input
                        type="number"
                        className="form-control"
                        value={roomForm.capacity}
                        onChange={(e) =>
                          onRoomFormChange("capacity", e.target.value)
                        }
                        placeholder="Number of people"
                        min="1"
                      />
                    </div>
                    <div className="col-md-6 mb-3">
                      <label className="form-label">
                        Presentation Facility
                      </label>
                      <select
                        className="form-select"
                        value={roomForm.presentation}
                        onChange={(e) =>
                          onRoomFormChange("presentation", e.target.value)
                        }
                      >
                        <option value="no">No</option>
                        <option value="yes">Yes</option>
                      </select>
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label">Sitting Arrangement</label>
                    <input
                      type="text"
                      className="form-control"
                      value={roomForm.sitting}
                      onChange={(e) =>
                        onRoomFormChange("sitting", e.target.value)
                      }
                      placeholder="e.g., Theater, Classroom, Boardroom"
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label">Room Image</label>
                    <input
                      type="file"
                      className="form-control"
                      accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                      onChange={handleRoomImageChange}
                    />
                    <small className="text-muted">
                      Upload new to replace current image. Max: 2MB. Allowed:
                      JPG, PNG
                    </small>

                    {roomImage && (
                      <div className="mt-1">
                        <small className="text-warning">
                          New image selected: {roomImage.name} (
                          {formatFileSize(roomImage.size)})
                        </small>
                      </div>
                    )}

                    {(roomImagePreview || selectedRoom?.room_img) && (
                      <div className="mt-2">
                        <div className="mb-1">
                          <small
                            className={roomImage ? "text-warning" : "text-info"}
                          >
                            {roomImage
                              ? "New preview (will replace current):"
                              : "Current image:"}
                          </small>
                        </div>
                        <img
                          src={roomImagePreview || selectedRoom.room_img}
                          alt="Preview"
                          style={{
                            maxWidth: 200,
                            maxHeight: 150,
                            borderRadius: 4,
                          }}
                        />
                        <button
                          type="button"
                          className="btn btn-sm btn-danger ms-2"
                          onClick={removeRoomImage}
                        >
                          <i data-feather="trash-2" />{" "}
                          {roomImage ? "Remove New Image" : "Remove Image"}
                        </button>
                      </div>
                    )}

                    {roomRemoveImage && (
                      <div className="mt-2">
                        <small className="text-warning">
                          Image will be removed when you save the room.
                        </small>
                      </div>
                    )}
                  </div>
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setShowEditRoomModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={updatingRoom}
                  >
                    {updatingRoom ? "Updating..." : "Update Room"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Room Confirmation */}
      {showDeleteRoomConfirm && selectedRoom && (
        <div
          className="modal-backdrop fade show"
          style={{ zIndex: 1040 }}
        ></div>
      )}
      {showDeleteRoomConfirm && selectedRoom && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          role="dialog"
          style={{
            zIndex: 1050,
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            className="modal-dialog modal-sm modal-dialog-centered"
            role="document"
          >
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Delete Room</h5>
              </div>
              <div className="modal-body">
                Are you sure you want to delete room #{selectedRoom.id} —{" "}
                <strong>{selectedRoom.name}</strong>?
                {selectedRoom.room_img && (
                  <div className="alert alert-warning mt-2">
                    <small>
                      <i data-feather="alert-triangle" /> This will also delete
                      the room image.
                    </small>
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button
                  className="btn btn-secondary"
                  onClick={() => setShowDeleteRoomConfirm(false)}
                >
                  Cancel
                </button>
                <button
                  className="btn btn-danger"
                  onClick={handleDeleteRoom}
                  disabled={deletingRoom}
                >
                  {deletingRoom ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ----------------- Status Confirmation Modal ----------------- */}
      {statusModalOpen && pendingStatusChange && (
        <div
          className="modal-backdrop fade show"
          style={{ zIndex: 1040 }}
        ></div>
      )}
      {statusModalOpen && pendingStatusChange && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          role="dialog"
          style={{
            zIndex: 1050,
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div className="modal-dialog modal-dialog-centered" role="document">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">
                  Confirm status change — #{pendingStatusChange.meeting.id}{" "}
                  {pendingStatusChange.meeting.title
                    ? `: ${pendingStatusChange.meeting.title}`
                    : ""}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={closeStatusModal}
                ></button>
              </div>
              <div className="modal-body">
                <p>
                  You're about to change status to{" "}
                  <strong>{pendingStatusChange.newStatus}</strong>. This will
                  notify the organizer (depending on backend) and update the
                  meeting state.
                </p>

                {pendingStatusChange.newStatus === "declined" && (
                  <div className="mb-3">
                    <label className="form-label">Reason for decline *</label>
                    <textarea
                      className="form-control"
                      rows={3}
                      value={statusReason}
                      onChange={(e) => setStatusReason(e.target.value)}
                      placeholder="Describe why the meeting was declined (visible to organizer)"
                    ></textarea>
                  </div>
                )}

                <div className="small text-muted">
                  Current status:
                  <div className="mt-1">
                    <StatusBadge
                      statusObj={
                        pendingStatusChange.meeting.status ||
                        pendingStatusChange.meeting.status?.status
                      }
                    />
                  </div>
                </div>

                {/* ADDED: Email notification info */}
                <div className="alert alert-info mt-3">
                  <small>
                    <i data-feather="mail" className="me-2"></i>
                    An email notification will be sent to the meeting organizer
                    when you change the status to "Approved" or "Declined".
                  </small>
                </div>
              </div>
              <div className="modal-footer">
                <button
                  className="btn btn-secondary"
                  onClick={closeStatusModal}
                >
                  Cancel
                </button>
                <button
                  className="btn btn-primary"
                  onClick={confirmStatusChange}
                  disabled={statusSubmitting}
                >
                  {statusSubmitting
                    ? "Saving..."
                    : `Confirm: ${pendingStatusChange.newStatus}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
