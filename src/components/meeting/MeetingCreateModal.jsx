// src/components/meeting/MeetingCreateModal.jsx
import React, { useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import ReactDOM from "react-dom";
import feather from "feather-icons";

// Feather Icon Component (same as in details modal)
function Feather({ name, size = 14, className = "" }) {
  const svg = feather.icons[name]
    ? feather.icons[name].toSvg({ width: size, height: size, class: className })
    : "";
  return <span aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />;
}

// Helper functions
function pad(n) {
  return n < 10 ? `0${n}` : `${n}`;
}

function format12Hour(h24m) {
  const [hhStr, mmStr] = (h24m || "00:00").split(":");
  let hh = parseInt(hhStr, 10);
  const mm = parseInt(mmStr, 10);
  const ampm = hh >= 12 ? "PM" : "AM";
  hh = hh % 12;
  if (hh === 0) hh = 12;
  return `${hh}:${pad(mm)} ${ampm}`;
}

function makeTimeOptions(stepMinutes = 30) {
  const out = [];
  for (let h = 0; h < 24; h++) {
    for (let m = 0; m < 60; m += stepMinutes) {
      const hh = pad(h);
      const mm = pad(m);
      out.push({ value: `${hh}:${mm}`, label: format12Hour(`${hh}:${mm}`) });
    }
  }
  return out;
}

function dateToInputYYYYMMDD(d) {
  if (!d) return "";
  const dt = d instanceof Date ? d : new Date(d);
  if (isNaN(dt)) return "";
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

function dateFromParts(dateStr, time24) {
  if (!dateStr || !time24) return null;
  const [y, M, D] = dateStr.split("-").map((s) => parseInt(s, 10));
  const [hh, mm] = time24.split(":").map((s) => parseInt(s, 10));
  return new Date(y, M - 1, D, hh, mm, 0, 0);
}

// New helpers for overlap display
function asDate(d) {
  if (!d) return null;
  if (d instanceof Date) return d;
  const parsed = new Date(d);
  return isNaN(parsed) ? null : parsed;
}
function formatTimeRange(startVal, endVal) {
  const s = asDate(startVal);
  const e = asDate(endVal);
  if (!s || !e) return "";
  const startTimeStr = format12Hour(
    `${pad(s.getHours())}:${pad(s.getMinutes())}`,
  );
  const endTimeStr = format12Hour(
    `${pad(e.getHours())}:${pad(e.getMinutes())}`,
  );
  return `${startTimeStr} — ${endTimeStr}`;
}
function roomLabelForOverlap(o) {
  if (!o) return "Room • —";
  const name =
    o.room_name ??
    o.room?.name ??
    o.roomName ??
    o.room_id ??
    o.roomId ??
    o.room ??
    null;
  return name ? `Room • ${name}` : "Room • —";
}

// round current time up to next full hour (used when user selects today's date)
function nextFullHourNow() {
  const now = new Date();
  // Always choose next hour (so 11:00 -> 12:00, 11:30 -> 12:00, 2:10 -> 3:00)
  let h = now.getHours() + 1;
  if (h > 23) h = 23;
  return { hour: h, minute: 0 };
}

// format hour/min into "HH:MM"
function hhmm(h, m) {
  return `${pad(h)}:${pad(m)}`;
}

export default function MeetingCreateModal({
  initialSlot = null,
  rooms = [],
  wings = [],
  subwings = [],
  users = [],
  currentUser = null,
  onClose,
  onCreated,
  onUpdated,
  createMeeting,
  updateMeeting,
  clientSideOverlapCheck,
}) {
  const isEdit = Boolean(
    initialSlot && (initialSlot.meetingId || initialSlot.existingEvent),
  );

  const timeOptions = useMemo(() => makeTimeOptions(30), []);

  // Pre-fill fields
  const initialDateStr =
    initialSlot && initialSlot.start
      ? dateToInputYYYYMMDD(new Date(initialSlot.start))
      : dateToInputYYYYMMDD(new Date());

  // For create modal default times are 09:00 - 10:00 (edit preserves existing times)
  const initStartTime = isEdit
    ? initialSlot && initialSlot.start
      ? (() => {
          const d = new Date(initialSlot.start);
          return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
        })()
      : "09:00"
    : "09:00";

  const initEndTime = isEdit
    ? initialSlot && initialSlot.end
      ? (() => {
          const d = new Date(initialSlot.end);
          return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
        })()
      : (() => {
          const [hh, mm] = initStartTime.split(":").map((s) => parseInt(s, 10));
          let newH = hh + 1;
          if (newH >= 24) newH = 23;
          return `${pad(newH)}:${mm === undefined ? "00" : pad(mm)}`;
        })()
    : "10:00";

  const fromExisting =
    initialSlot && initialSlot.existingEvent ? initialSlot.existingEvent : null;

  // State declarations
  const [title, setTitle] = useState(fromExisting?.title || "");
  // description removed per request (no DB field)
  const [selectedWing, setSelectedWing] = useState(
    fromExisting?.wing_id || initialSlot?.wing_id || "",
  );
  const [selectedSubwing, setSelectedSubwing] = useState(
    fromExisting?.subwing_id || initialSlot?.subwing_id || "",
  );
  const [selectedRoom, setSelectedRoom] = useState(
    fromExisting?.room_id ||
      initialSlot?.room_id ||
      (rooms[0] && rooms[0].id) ||
      "",
  );
  const [dateStr, setDateStr] = useState(
    fromExisting?.start_time
      ? dateToInputYYYYMMDD(new Date(fromExisting.start_time))
      : initialDateStr,
  );
  const [startTime, setStartTime] = useState(
    fromExisting?.start_time
      ? (() => {
          const d = new Date(fromExisting.start_time);
          return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
        })()
      : initStartTime,
  );
  const [endTime, setEndTime] = useState(
    fromExisting?.end_time
      ? (() => {
          const d = new Date(fromExisting.end_time);
          return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
        })()
      : initEndTime,
  );
  const [addAttendeesToggle, setAddAttendeesToggle] = useState(
    Array.isArray(fromExisting?.attendees) && fromExisting.attendees.length > 0,
  );
  const [selectedAttendees, setSelectedAttendees] = useState(() => {
    if (Array.isArray(fromExisting?.attendees))
      return fromExisting.attendees.map((a) => String(a.attendant_id));
    return [];
  });

  // Filter states
  const [attFilterWing, setAttFilterWing] = useState("");
  const [attFilterSubwing, setAttFilterSubwing] = useState("");

  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState(null);
  const [overlapWarning, setOverlapWarning] = useState(null);

  // Filtered subwings for main form
  const filteredSubwings = useMemo(() => {
    if (!selectedWing) return subwings || [];
    return (subwings || []).filter(
      (s) =>
        String(s.wing_id) === String(selectedWing) ||
        s.wing_id === selectedWing,
    );
  }, [selectedWing, subwings]);

  // Filtered subwings for attendees
  const attFilteredSubwings = useMemo(() => {
    if (!attFilterWing) return subwings || [];
    return (subwings || []).filter(
      (s) =>
        String(s.wing_id) === String(attFilterWing) ||
        s.wing_id === attFilterWing,
    );
  }, [attFilterWing, subwings]);

  // Auto-adjust end time when start changes (keep the 1 hour difference behaviour)
  useEffect(() => {
    try {
      const start = dateFromParts(dateStr, startTime);
      const end = dateFromParts(dateStr, endTime);
      if (!start) return;
      // Only auto adjust when end is missing or not after start (so user changes start)
      if (!end || end <= start) {
        const newEnd = new Date(start.getTime() + 60 * 60 * 1000);
        setEndTime(`${pad(newEnd.getHours())}:${pad(newEnd.getMinutes())}`);
      }
    } catch {
      // ignore
    }
  }, [startTime, dateStr]);

  // New behavior: when user selects today's date (and not editing), set start time to next full hour (examples: 11:30 -> 12:00, 2:10 -> 3:00)
  useEffect(() => {
    try {
      if (isEdit) return; // don't override when editing
      if (!dateStr) return;
      const todayStr = dateToInputYYYYMMDD(new Date());
      if (dateStr === todayStr) {
        // compute next full hour
        const { hour, minute } = nextFullHourNow();
        const newStart = hhmm(hour, minute);
        // compute end: one hour later, cap at 23
        let endHour = hour + 1;
        let endMinute = minute;
        if (endHour > 23) {
          endHour = 23;
          endMinute = 30; // fallback for last-slot end
        }
        const newEnd = hhmm(endHour, endMinute);
        // Only update if current startTime differs (to avoid overwriting user edits repeatedly)
        if (startTime !== newStart) {
          setStartTime(newStart);
          setEndTime(newEnd);
        }
      }
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateStr]); // deliberately only depend on dateStr to trigger when user selects today

  // Overlap check (client-side). If any overlap exists (approved or not), we show a notification and block creation.
  useEffect(() => {
    let mounted = true;
    setOverlapWarning(null);
    setLocalError(null);

    const run = async () => {
      if (!clientSideOverlapCheck) return;
      if (!selectedRoom || !dateStr || !startTime || !endTime) return;
      const startDate = dateFromParts(dateStr, startTime);
      const endDate = dateFromParts(dateStr, endTime);
      if (!startDate || !endDate) return;
      if (endDate <= startDate) return;
      try {
        const overlap = await clientSideOverlapCheck({
          room_id: selectedRoom,
          start_time: startDate,
          end_time: endDate,
          ignoreMeetingId: initialSlot?.meetingId || null,
        });
        if (!mounted) return;
        if (overlap) setOverlapWarning(overlap);
        else setOverlapWarning(null);
      } catch (e) {
        // ignore
      }
    };
    run();
    return () => {
      mounted = false;
    };
  }, [
    selectedRoom,
    dateStr,
    startTime,
    endTime,
    clientSideOverlapCheck,
    initialSlot,
  ]);

  // Filter users for attendees
  const filteredUsersForAttendees = useMemo(() => {
    if (!Array.isArray(users)) return [];

    return users.filter((u) => {
      const userWingId =
        u.wing_id ??
        u.wingId ??
        u.wing?.id ??
        u.wing?.wing_id ??
        u.department_id ??
        null;
      const userSubwingId =
        u.subw_id ??
        u.sub_wing_id ??
        u.subWingId ??
        u.subWing_id ??
        u.subwing?.id ??
        u.subwing?.subwing_id ??
        null;

      if (attFilterWing) {
        if (userWingId == null) return false;
        if (String(userWingId) !== String(attFilterWing)) return false;
      }

      if (attFilterSubwing) {
        if (userSubwingId == null) return false;
        if (String(userSubwingId) !== String(attFilterSubwing)) return false;
      }

      return true;
    });
  }, [users, attFilterWing, attFilterSubwing]);

  // Select all functionality
  const filteredVisibleIds = useMemo(
    () => filteredUsersForAttendees.map((u) => String(u.id)),
    [filteredUsersForAttendees],
  );

  const allVisibleSelected = useMemo(() => {
    if (filteredVisibleIds.length === 0) return false;
    return filteredVisibleIds.every((id) =>
      selectedAttendees.includes(String(id)),
    );
  }, [filteredVisibleIds, selectedAttendees]);

  const toggleAttendee = (uid) => {
    setSelectedAttendees((prev) => {
      const s = new Set(prev.map(String));
      if (s.has(String(uid))) {
        s.delete(String(uid));
      } else {
        s.add(String(uid));
      }
      return Array.from(s);
    });
  };

  const handleSelectAllVisible = (checked) => {
    setSelectedAttendees((prev) => {
      const s = new Set(prev.map(String));
      if (checked) {
        filteredVisibleIds.forEach((id) => s.add(String(id)));
      } else {
        filteredVisibleIds.forEach((id) => s.delete(String(id)));
      }
      return Array.from(s);
    });
  };

  // actual submit logic
  const submitNow = async (payload) => {
    setSaving(true);
    setLocalError(null);
    try {
      if (isEdit) {
        const meetingId =
          initialSlot.meetingId ||
          (initialSlot.existingEvent && initialSlot.existingEvent.id);
        if (!meetingId) throw new Error("Missing meeting id for edit");
        if (typeof updateMeeting === "function") {
          const response = await updateMeeting(meetingId, payload);
          if (typeof onUpdated === "function") onUpdated(response);
        } else {
          throw new Error("updateMeeting function not provided");
        }
      } else {
        if (typeof createMeeting === "function") {
          const response = await createMeeting(payload);
          if (typeof onCreated === "function") onCreated(response);
        } else {
          throw new Error("createMeeting function not provided");
        }
      }
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        String(err) ||
        "Save failed";
      setLocalError(msg);
    } finally {
      setSaving(false);
    }
  };

  // submit handler — block on any overlap (approved or not)
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError(null);

    // Validation
    if (!title) {
      setLocalError("Please enter meeting title / agenda.");
      return;
    }
    if (!selectedRoom) {
      setLocalError("Please select a room.");
      return;
    }
    if (!dateStr) {
      setLocalError("Please select a date.");
      return;
    }
    if (!startTime || !endTime) {
      setLocalError("Please select start and end times.");
      return;
    }

    const start = dateFromParts(dateStr, startTime);
    const end = dateFromParts(dateStr, endTime);
    if (!start || !end) {
      setLocalError("Invalid date/time selection.");
      return;
    }
    if (end <= start) {
      setLocalError("End time must be after start time.");
      return;
    }

    // New checks: prevent creation for past times and prevent creation on Friday (holiday).
    // These checks apply only when creating (not when editing).
    if (!isEdit) {
      const now = new Date();
      if (start.getTime() < now.getTime()) {
        setLocalError("Cannot create a meeting in the past.");
        return;
      }
      // In JS: getDay() -> 0 = Sunday, 5 = Friday
      if (start.getDay() === 5) {
        setLocalError("Meetings cannot be created on Friday (holiday).");
        return;
      }
    }

    // Block creation if any overlap exists (approved or not)
    if (overlapWarning) {
      setLocalError(
        "Another meeting exists for this room and time. Please select another room or time.",
      );
      return;
    }

    const payload = {
      title,
      // description removed intentionally (no DB field)
      room_id: selectedRoom,
      wing_id: selectedWing || null,
      subw_id: selectedSubwing || null,
      start_time: start,
      end_time: end,
      attendees: addAttendeesToggle
        ? selectedAttendees.map((id) => Number(id))
        : [],
    };

    // normal path (no overlap)
    await submitNow(payload);
  };

  // Additional client-side indicators: compute whether creation is invalid (for disabling submit & showing small warnings).
  const startForValidation = dateFromParts(dateStr, startTime);
  const isStartInPast =
    !isEdit && startForValidation && startForValidation.getTime() < Date.now();
  const isStartFriday =
    !isEdit && startForValidation && startForValidation.getDay() === 5;

  // Effect for body overflow and escape key
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return ReactDOM.createPortal(
    <>
      <style>{`
        .create-modal-backdrop {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background-color: rgba(0, 0, 0, 0.4);
          z-index: 1040;
        }
        
        .create-modal-container {
          position: fixed;
          top: 20px;
          left: 0;
          width: 100%;
          height: 100%;
          z-index: 1050;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 10px;
        }
        
        .create-modal {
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
        
        .create-modal-header {
          padding: 12px 16px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          position: relative;
        }
        
        .create-modal-title {
          font-size: 16px;
          font-weight: 600;
          margin: 0 0 6px 0;
          color: white;
          line-height: 1.2;
        }
        
        .create-modal-close {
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
        
        .create-modal-body {
          flex: 1;
          overflow-y: auto;
          padding: 16px;
        }
        
        .create-form-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
        }
        
        .form-section {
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
        
        .form-group {
          margin-bottom: 12px;
        }
        
        .form-label {
          font-size: 11px;
          color: #718096;
          margin-bottom: 4px;
          display: flex;
          align-items: center;
          gap: 4px;
          font-weight: 500;
        }
        
        .form-control {
          width: 100%;
          padding: 8px 12px;
          font-size: 13px;
          line-height: 1.5;
          color: #2d3748;
          background-color: white;
          background-clip: padding-box;
          border: 1px solid #e2e8f0;
          border-radius: 4px;
          transition: border-color 0.15s ease-in-out, box-shadow 0.15s ease-in-out;
        }
        
        .form-control:focus {
          border-color: #667eea;
          outline: 0;
          box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
        }
        
        .form-select {
          width: 100%;
          padding: 8px 12px;
          font-size: 13px;
          line-height: 1.5;
          color: #2d3748;
          background-color: white;
          background-clip: padding-box;
          border: 1px solid #e2e8f0;
          border-radius: 4px;
          transition: border-color 0.15s ease-in-out, box-shadow 0.15s ease-in-out;
        }
        
        .form-select:focus {
          border-color: #667eea;
          outline: 0;
          box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
        }
        
        .time-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }
        
        .time-group {
          display: flex;
          flex-direction: column;
        }
        
        .form-text {
          font-size: 10px;
          color: #718096;
          margin-top: 2px;
        }
        
        .attendees-section {
          max-height: 200px;
          overflow-y: auto;
          border: 1px solid #e2e8f0;
          border-radius: 4px;
          padding: 8px;
          margin-top: 8px;
          background: white;
        }
        
        .attendee-filter-grid {
          display: grid;
          grid-template-columns: 1fr 1fr auto;
          gap: 8px;
          margin-bottom: 8px;
          align-items: end;
        }
        
        .attendee-item {
          display: flex;
          align-items: center;
          padding: 6px 8px;
          border-bottom: 1px solid #f1f5f9;
        }
        
        .attendee-item:last-child {
          border-bottom: none;
        }
        
        .form-check {
          margin: 0;
          display: flex;
          align-items: center;
        }
        
        .form-check-input {
          margin-right: 8px;
          margin-top: 0;
        }
        
        .attendee-label {
          font-size: 12px;
          color: #2d3748;
          display: flex;
          flex-direction: column;
        }
        
        .attendee-email {
          font-size: 10px;
          color: #718096;
        }
        
        .checkbox-group {
          display: flex;
          align-items: center;
          margin-bottom: 8px;
        }
        
        .checkbox-label {
          font-size: 12px;
          color: #2d3748;
          margin-left: 6px;
          cursor: pointer;
        }
        
        .textarea-control {
          width: 100%;
          padding: 8px 12px;
          font-size: 13px;
          line-height: 1.5;
          color: #2d3748;
          background-color: white;
          border: 1px solid #e2e8f0;
          border-radius: 4px;
          resize: vertical;
          min-height: 80px;
        }
        
        .textarea-control:focus {
          border-color: #667eea;
          outline: 0;
          box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
        }
        
        .alert {
          padding: 8px 12px;
          border-radius: 4px;
          margin-bottom: 12px;
          font-size: 12px;
        }
        
        .alert-danger {
          background-color: #fed7d7;
          border: 1px solid #fc8181;
          color: #c53030;
        }
        
        .alert-warning {
          background-color: #fff8db;
          border: 1px solid #f6ad55;
          color: #7a3e00;
        }
        
        .action-buttons {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
          margin-top: 16px;
        }
        
        .action-button {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          padding: 10px;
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
        
        .action-button.primary:hover {
          opacity: 0.9;
        }
        
        .action-button.secondary {
          background: #edf2f7;
          color: #4a5568;
          border: 1px solid #cbd5e0;
        }
        
        .action-button.secondary:hover {
          background: #e2e8f0;
        }
        
        .action-button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
        
        .select-all-checkbox {
          font-size: 11px;
          color: #4a5568;
          margin-bottom: 4px;
        }
        
        .organizer-info {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 8px;
          background: white;
          border-radius: 4px;
          border: 1px solid #e2e8f0;
          margin-bottom: 12px;
        }
        
        .organizer-avatar {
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
        }
        
        .organizer-details {
          flex: 1;
        }
        
        .organizer-name {
          font-size: 13px;
          font-weight: 600;
          color: #2d3748;
        }
        
        .organizer-label {
          font-size: 10px;
          color: #718096;
        }

        .overlap-info {
          background: #fff7ed;
          border: 1px solid #f6ad55;
          padding: 10px;
          border-radius: 6px;
          margin-top: 12px;
          color: #7a3e00;
          font-size: 13px;
        }

        /* Small distinct style for existing/conflicting meeting(s) shown below the buttons */
        .existing-meetings-small-container {
          margin-top: 10px;
          display: flex;
          gap: 8px;
          align-items: center;
          flex-wrap: wrap;
        }

        .existing-meeting-small {
          display: flex;
          gap: 8px;
          align-items: center;
          padding: 6px 8px;
          border-radius: 6px;
          background: #f1f5ff;
          border: 1px solid rgba(76,81,191,0.12);
          box-shadow: 0 1px 6px rgba(76,81,191,0.03);
          font-size: 12px;
        }

        .existing-meeting-small .badge {
          min-width: 28px;
          height: 28px;
          border-radius: 6px;
          background: linear-gradient(135deg, #6b46c1 0%, #b794f4 100%);
          color: white;
          font-weight: 700;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 11px;
          flex-shrink: 0;
        }

        .existing-meeting-small .meta {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .existing-meeting-small .time {
          font-weight: 600;
          color: #2d3748;
        }

        .existing-meeting-small .room {
          color: #4c51bf;
          font-size: 11px;
        }

        @media (max-width: 768px) {
          .create-modal {
            max-height: 90vh;
          }
          
          .create-form-grid {
            grid-template-columns: 1fr;
          }
          
          .time-grid {
            grid-template-columns: 1fr;
          }
          
          .attendee-filter-grid {
            grid-template-columns: 1fr;
          }
          
          .action-buttons {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* Backdrop */}
      <div className="create-modal-backdrop" onClick={onClose} />

      {/* Modal Container */}
      <div className="create-modal-container">
        <div className="create-modal">
          {/* Header */}
          <div className="create-modal-header">
            <button
              className="create-modal-close"
              onClick={onClose}
              aria-label="Close"
            >
              <Feather name="x" size={16} />
            </button>

            <h2 className="create-modal-title">
              {isEdit ? `Edit Meeting` : "Create New Meeting"}
            </h2>
          </div>

          {/* Body */}
          <form onSubmit={handleSubmit} className="create-modal-body">
            {/* Organizer Info */}
            {currentUser && (
              <div className="organizer-info">
                <div className="organizer-avatar">
                  {currentUser.name
                    ? currentUser.name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")
                        .toUpperCase()
                    : "U"}
                </div>
                <div className="organizer-details">
                  <div className="organizer-label">Organizer</div>
                  <div className="organizer-name">
                    {currentUser.name || currentUser.email}
                  </div>
                </div>
              </div>
            )}

            {/* Error Messages */}
            {localError && (
              <div className="alert alert-danger">
                <Feather name="alert-circle" size={12} />
                {" " + localError}
              </div>
            )}

            {/* Specific warnings for past / Friday (creation only) */}
            {!isEdit && isStartInPast && (
              <div className="alert alert-warning">
                Cannot create a meeting in the past.
              </div>
            )}
            {!isEdit && isStartFriday && (
              <div className="alert alert-warning">
                Meetings cannot be created on Friday (holiday).
              </div>
            )}

            {/* Overlap notification: general warning (unchanged behaviour) */}
            {overlapWarning && (
              <div className="overlap-info" role="status" aria-live="polite">
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Feather name="alert-triangle" size={14} />{" "}
                  <strong>Scheduling conflict:</strong>
                </div>

                <div style={{ marginTop: 8 }}>
                  There is another meeting scheduled for this room and time.
                  Please select a different room or change the time.
                </div>
              </div>
            )}

            <div className="create-form-grid">
              {/* Left Column */}
              <div>
                {/* Title Section */}
                <div className="form-section">
                  <h3 className="section-title">
                    <Feather name="edit-2" size={12} />
                    Meeting Details
                  </h3>

                  <div className="form-group">
                    <label className="form-label">
                      <Feather name="type" size={12} />
                      Title / Agenda
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Enter meeting title or agenda"
                      required
                    />
                  </div>

                  {/* NOTE: description removed per request (no DB field) */}
                </div>

                {/* Location Section */}
                <div className="form-section">
                  <h3 className="section-title">
                    <Feather name="map-pin" size={12} />
                    Location
                  </h3>

                  <div className="form-group">
                    <label className="form-label">
                      <Feather name="layers" size={12} />
                      Wing
                    </label>
                    <select
                      className="form-select"
                      value={selectedWing || ""}
                      onChange={(e) => {
                        setSelectedWing(e.target.value);
                        setSelectedSubwing("");
                      }}
                    >
                      <option value="">-- none --</option>
                      {(wings || []).map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">
                      <Feather name="layers" size={12} />
                      Subwing
                    </label>
                    <select
                      className="form-select"
                      value={selectedSubwing || ""}
                      onChange={(e) => setSelectedSubwing(e.target.value)}
                      disabled={!selectedWing}
                    >
                      <option value="">-- none --</option>
                      {filteredSubwings.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">
                      <Feather name="home" size={12} />
                      Room
                    </label>
                    <select
                      className="form-select"
                      value={selectedRoom || ""}
                      onChange={(e) => setSelectedRoom(e.target.value)}
                      required
                    >
                      <option value="">-- select room --</option>
                      {(rooms || []).map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} {r.capacity ? ` (${r.capacity} seats)` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Right Column */}
              <div>
                {/* Time Section */}
                <div className="form-section">
                  <h3 className="section-title">
                    <Feather name="clock" size={12} />
                    Date & Time
                  </h3>

                  <div className="form-group">
                    <label className="form-label">
                      <Feather name="calendar" size={12} />
                      Date
                    </label>
                    <input
                      type="date"
                      className="form-control"
                      value={dateStr}
                      onChange={(e) => setDateStr(e.target.value)}
                      required
                    />
                    <div className="form-text">Format: YYYY-MM-DD</div>
                  </div>

                  <div className="time-grid">
                    <div className="time-group">
                      <label className="form-label">
                        <Feather name="play-circle" size={12} />
                        Start Time
                      </label>
                      <select
                        className="form-select"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        required
                      >
                        {timeOptions.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="time-group">
                      <label className="form-label">
                        <Feather name="stop-circle" size={12} />
                        End Time
                      </label>
                      <select
                        className="form-select"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        required
                      >
                        {timeOptions.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Attendees Section */}
                <div className="form-section">
                  <h3 className="section-title">
                    <Feather name="users" size={12} />
                    Attendees
                  </h3>

                  <div className="checkbox-group">
                    <input
                      id="toggleAttendees"
                      className="form-check-input"
                      type="checkbox"
                      checked={addAttendeesToggle}
                      onChange={(e) => setAddAttendeesToggle(e.target.checked)}
                    />
                    <label htmlFor="toggleAttendees" className="checkbox-label">
                      Add attendees
                    </label>
                  </div>

                  {addAttendeesToggle && (
                    <>
                      {/* Attendee Filters */}
                      <div className="attendee-filter-grid">
                        <div className="form-group">
                          <label className="form-label">Wing</label>
                          <select
                            className="form-select"
                            value={attFilterWing}
                            onChange={(e) => {
                              setAttFilterWing(e.target.value);
                              setAttFilterSubwing("");
                            }}
                          >
                            <option value="">-- all wings --</option>
                            {(wings || []).map((w) => (
                              <option key={w.id} value={w.id}>
                                {w.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="form-group">
                          <label className="form-label">Subwing</label>
                          <select
                            className="form-select"
                            value={attFilterSubwing}
                            onChange={(e) =>
                              setAttFilterSubwing(e.target.value)
                            }
                            disabled={!attFilterWing}
                          >
                            <option value="">-- all subwings --</option>
                            {attFilteredSubwings.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="form-group">
                          <label className="form-label">&nbsp;</label>
                          <div className="select-all-checkbox">
                            <input
                              id="selectAllVisible"
                              className="form-check-input"
                              type="checkbox"
                              checked={allVisibleSelected}
                              onChange={(e) =>
                                handleSelectAllVisible(e.target.checked)
                              }
                            />
                            <label htmlFor="selectAllVisible">All</label>
                          </div>
                        </div>
                      </div>

                      {/* Attendees List */}
                      <div className="attendees-section">
                        {Array.isArray(filteredUsersForAttendees) &&
                        filteredUsersForAttendees.length ? (
                          filteredUsersForAttendees.map((u) => (
                            <div className="attendee-item" key={u.id}>
                              <div className="form-check">
                                <input
                                  id={`attendee-${u.id}`}
                                  className="form-check-input"
                                  type="checkbox"
                                  checked={selectedAttendees.includes(
                                    String(u.id),
                                  )}
                                  onChange={() => toggleAttendee(u.id)}
                                />
                                <label
                                  htmlFor={`attendee-${u.id}`}
                                  className="attendee-label"
                                >
                                  <strong>{u.name || `#${u.id}`}</strong>
                                  <span className="attendee-email">
                                    {u.email || "—"}
                                  </span>
                                </label>
                              </div>
                            </div>
                          ))
                        ) : (
                          <div
                            className="text-muted"
                            style={{
                              fontSize: "12px",
                              textAlign: "center",
                              padding: "16px",
                            }}
                          >
                            No users available
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="action-buttons">
                  <button
                    type="button"
                    className="action-button secondary"
                    onClick={onClose}
                    disabled={saving}
                  >
                    <Feather name="x" size={14} />
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="action-button primary"
                    disabled={
                      saving ||
                      Boolean(overlapWarning) ||
                      (!isEdit && (isStartInPast || isStartFriday))
                    }
                  >
                    {saving ? (
                      <>
                        <Feather name="loader" size={14} />
                        {isEdit ? "Saving..." : "Creating..."}
                      </>
                    ) : (
                      <>
                        <Feather name={isEdit ? "save" : "plus"} size={14} />
                        {isEdit ? "Save Changes" : "Create Meeting"}
                      </>
                    )}
                  </button>
                </div>

                {/* Small existing meeting(s) shown below the Cancel/Create buttons (distinct small style).
                    This block is intentionally placed here so it appears below the action buttons.
                    Shows only time slot & room (small). */}
                {overlapWarning && (
                  <div
                    className="existing-meetings-small-container"
                    aria-hidden={false}
                  >
                    {Array.isArray(overlapWarning) ? (
                      overlapWarning.map((o, idx) => (
                        <div className="existing-meeting-small" key={idx}>
                          <div className="badge">
                            {(
                              (
                                o.room_name ??
                                o.room?.name ??
                                o.room_id ??
                                o.room ??
                                `R${o.id ?? idx}`
                              )
                                .toString()
                                .slice(0, 2) || "R"
                            ).toUpperCase()}
                          </div>
                          <div className="meta">
                            <div className="time">
                              {formatTimeRange(
                                o.start_time ?? o.start,
                                o.end_time ?? o.end,
                              )}
                            </div>
                            <div className="room">{roomLabelForOverlap(o)}</div>
                          </div>
                        </div>
                      ))
                    ) : typeof overlapWarning === "object" ? (
                      <div className="existing-meeting-small">
                        <div className="badge">
                          {(
                            (
                              overlapWarning.room_name ??
                              overlapWarning.room?.name ??
                              overlapWarning.room_id ??
                              overlapWarning.room ??
                              `R${overlapWarning.id ?? "?"}`
                            )
                              .toString()
                              .slice(0, 2) || "R"
                          ).toUpperCase()}
                        </div>
                        <div className="meta">
                          <div className="time">
                            {formatTimeRange(
                              overlapWarning.start_time ?? overlapWarning.start,
                              overlapWarning.end_time ?? overlapWarning.end,
                            )}
                          </div>
                          <div className="room">
                            {roomLabelForOverlap(overlapWarning)}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="existing-meeting-small">
                        <div className="badge">R</div>
                        <div className="meta">
                          <div className="time">{String(overlapWarning)}</div>
                          <div className="room">Room • —</div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </form>
        </div>
      </div>
    </>,
    document.body,
  );
}

MeetingCreateModal.propTypes = {
  initialSlot: PropTypes.object,
  rooms: PropTypes.array,
  wings: PropTypes.array,
  subwings: PropTypes.array,
  users: PropTypes.array,
  currentUser: PropTypes.object,
  onClose: PropTypes.func,
  onCreated: PropTypes.func,
  onUpdated: PropTypes.func,
  createMeeting: PropTypes.func,
  updateMeeting: PropTypes.func,
  clientSideOverlapCheck: PropTypes.func,
};
