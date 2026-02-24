// src/hooks/useMeetings.js
import { useCallback, useState } from "react";
import API from "../api/axios";

/**
 * useMeetings hook
 *
 * - fetchMeetings(params)
 * - fetchMeeting(id)
 * - fetchRooms()
 * - createMeeting(data)
 * - updateMeeting(id, data)
 * - deleteMeeting(id)
 * - addAttendee(meetingId, attendantId)
 * - removeAttendee(meetingId, userId)
 * - createStatus(meetingId, { status, decline_reason })
 * - fetchStatusHistory(meetingId)
 *
 * Now includes room management operations:
 * - createRoom(data, imageFile)
 * - updateRoom(id, data, imageFile)
 * - deleteRoom(id)
 *
 * Notes:
 * - Client-side overlap check is performed before create/update (best-effort).
 *   Server enforces overlap too (returns 409) — hook surfaces that error.
 * - start_time and end_time may be Date objects or strings. Dates are converted
 *   to "YYYY-MM-DD HH:mm:ss" in the browser's local timezone before sending.
 * - Room operations use FormData for image uploads and use the controller's
 *   expected field name `room_img`.
 */

function pad(n) {
  return n < 10 ? `0${n}` : `${n}`;
}

function formatToServerDateTime(dOrStr) {
  // if already a string, assume it's already in acceptable form
  if (!dOrStr) return dOrStr;
  if (typeof dOrStr === "string") return dOrStr;
  if (!(dOrStr instanceof Date)) {
    // try to coerce
    const t = new Date(dOrStr);
    if (!isNaN(t)) dOrStr = t;
    else return String(dOrStr);
  }
  const y = dOrStr.getFullYear();
  const m = pad(dOrStr.getMonth() + 1);
  const day = pad(dOrStr.getDate());
  const hh = pad(dOrStr.getHours());
  const mm = pad(dOrStr.getMinutes());
  const ss = pad(dOrStr.getSeconds());
  return `${y}-${m}-${day} ${hh}:${mm}:${ss}`;
}

function parseServerDateTimeToLocal(dateStr) {
  // Accepts "YYYY-MM-DD HH:mm:ss" or ISO. Returns Date (local)
  if (!dateStr) return null;
  // If contains 'T' or timezone, try Date constructor
  if (dateStr.indexOf("T") !== -1 || dateStr.indexOf("Z") !== -1) {
    const d = new Date(dateStr);
    return isNaN(d) ? null : d;
  }
  // parse "YYYY-MM-DD HH:mm:ss"
  const parts = dateStr.trim().split(" ");
  if (parts.length < 1) return null;
  const datePart = parts[0].split("-");
  const timePart = (parts[1] || "00:00:00").split(":");
  const y = parseInt(datePart[0], 10);
  const m = parseInt(datePart[1] || "1", 10) - 1;
  const day = parseInt(datePart[2] || "1", 10);
  const hh = parseInt(timePart[0] || "0", 10);
  const mm = parseInt(timePart[1] || "0", 10);
  const ss = parseInt(timePart[2] || "0", 10);
  return new Date(y, m, day, hh, mm, ss);
}

function rangesOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

export default function useMeetings() {
  // data
  const [meetings, setMeetings] = useState([]);
  const [meeting, setMeeting] = useState(null);
  const [rooms, setRooms] = useState([]);

  // list state
  const [listLoading, setListLoading] = useState(false);

  // single
  const [loading, setLoading] = useState(false);

  // create/update/delete meetings
  const [creating, setCreating] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // room operations
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [updatingRoom, setUpdatingRoom] = useState(false);
  const [deletingRoom, setDeletingRoom] = useState(false);

  // attendees / status
  const [attendeeChanging, setAttendeeChanging] = useState(false);
  const [statusChanging, setStatusChanging] = useState(false);

  // general status
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const clearStatus = useCallback(() => {
    setError(null);
    setSuccess(null);
    setCreating(false);
    setUpdating(false);
    setDeleting(false);
    setCreatingRoom(false);
    setUpdatingRoom(false);
    setDeletingRoom(false);
    setAttendeeChanging(false);
    setStatusChanging(false);
    setLoading(false);
    setListLoading(false);
  }, []);

  // ---------- fetch list ----------
  const fetchMeetings = useCallback(
    async (params = { limit: 100, offset: 0 }) => {
      setListLoading(true);
      setError(null);
      try {
        const res = await API.get("/api/v1/meetings", { params });
        const payload = res?.data ?? res;
        // normalize payload.data or payload
        const arr =
          (payload &&
            payload.data &&
            Array.isArray(payload.data) &&
            payload.data) ||
          (Array.isArray(payload) && payload) ||
          (payload && Array.isArray(payload.data) ? payload.data : []) ||
          [];
        setMeetings(arr);
        setListLoading(false);
        return payload;
      } catch (err) {
        setListLoading(false);
        const msg =
          err?.response?.data?.message ||
          err?.response?.data?.error ||
          err?.message ||
          "Failed to fetch meetings";
        setError(msg);
        throw err;
      }
    },
    [],
  );

  // ---------- fetch single ----------
  const fetchMeeting = useCallback(async (id) => {
    if (!id) {
      const err = new Error("Missing meeting id");
      setError(err.message);
      throw err;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await API.get(`/api/v1/meetings/${encodeURIComponent(id)}`);
      const payload = res?.data ?? res;
      const m =
        (payload && payload.data && payload.data.id && payload.data) ||
        (payload && payload.id && payload) ||
        (payload && payload.meeting && payload.meeting.id && payload.meeting) ||
        null;
      setMeeting(m);
      setLoading(false);
      return payload;
    } catch (err) {
      setLoading(false);
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Failed to fetch meeting";
      setError(msg);
      throw err;
    }
  }, []);

  // ---------- rooms ----------
  const fetchRooms = useCallback(async () => {
    setError(null);
    try {
      const res = await API.get("/api/v1/rooms");
      const payload = res?.data ?? res;
      const arr =
        (payload &&
          payload.data &&
          Array.isArray(payload.data) &&
          payload.data) ||
        (Array.isArray(payload) && payload) ||
        (payload && Array.isArray(payload.data) ? payload.data : []) ||
        [];
      setRooms(arr);
      return payload;
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Failed to fetch rooms";
      setError(msg);
      throw err;
    }
  }, []);

  // ---------- create room ----------
  const createRoom = useCallback(
    async (roomData, imageFile = null) => {
      setCreatingRoom(true);
      setError(null);
      setSuccess(null);

      try {
        const formData = new FormData();

        // Add room data fields - match the model's fillable fields
        formData.append("name", roomData.name || "");
        if (roomData.capacity !== undefined && roomData.capacity !== "")
          formData.append("capacity", roomData.capacity);
        if (roomData.sitting !== undefined && roomData.sitting !== "")
          formData.append("sitting", roomData.sitting);
        if (roomData.presentation !== undefined && roomData.presentation !== "")
          formData.append("presentation", roomData.presentation);

        // Add image file if provided - use 'room_img' to match controller & DB
        if (imageFile) {
          formData.append("room_img", imageFile);
        }

        // Do NOT manually set Content-Type for FormData; let browser set boundary
        const res = await API.post("/api/v1/rooms", formData);

        const payload = res?.data ?? res;
        setSuccess(payload.message || "Room created successfully");

        // Refresh rooms list
        await fetchRooms();

        setCreatingRoom(false);
        return payload;
      } catch (err) {
        setCreatingRoom(false);
        const msg =
          err?.response?.data?.message ||
          err?.response?.data?.error ||
          err?.message ||
          "Failed to create room";
        setError(msg);
        throw err;
      }
    },
    [fetchRooms],
  );

  // ---------- update room ----------
  const updateRoom = useCallback(
    async (id, roomData, imageFile = null) => {
      if (!id) {
        const err = new Error("Missing room id for update");
        setError(err.message);
        throw err;
      }

      setUpdatingRoom(true);
      setError(null);
      setSuccess(null);

      try {
        const formData = new FormData();

        // Add room data fields
        // Only append fields that are provided (so empty values won't overwrite unintentionally)
        if (roomData.name !== undefined)
          formData.append("name", roomData.name || "");
        if (roomData.capacity !== undefined)
          formData.append("capacity", roomData.capacity);
        if (roomData.sitting !== undefined)
          formData.append("sitting", roomData.sitting);
        if (roomData.presentation !== undefined)
          formData.append("presentation", roomData.presentation);

        // Add image file if provided - use 'room_img'
        if (imageFile) {
          formData.append("room_img", imageFile);
        } else {
          // If caller explicitly wants to remove existing image, they can set roomData.room_img === null
          // In that case send a string 'null' so PHP treats it as an explicit remove (controller checks for 'null' too)
          if (
            Object.prototype.hasOwnProperty.call(roomData, "room_img") &&
            roomData.room_img === null
          ) {
            formData.append("room_img", "null");
          }
        }

        // IMPORTANT: For PHP to receive $_POST and $_FILES for an update with files,
        // send POST with method override rather than an actual PUT with multipart.
        formData.append("_method", "PUT");

        // Do NOT manually set Content-Type for FormData; let browser set boundary
        // Use POST so PHP can see $_POST and $_FILES (controller expects that for form uploads)
        const res = await API.post(
          `/api/v1/rooms/${encodeURIComponent(id)}`,
          formData,
        );

        const payload = res?.data ?? res;
        setSuccess(payload.message || "Room updated successfully");

        // Refresh rooms list
        await fetchRooms();

        setUpdatingRoom(false);
        return payload;
      } catch (err) {
        setUpdatingRoom(false);
        const msg =
          err?.response?.data?.message ||
          err?.response?.data?.error ||
          err?.message ||
          "Failed to update room";
        setError(msg);
        throw err;
      }
    },
    [fetchRooms],
  );

  // ---------- delete room ----------
  const deleteRoom = useCallback(
    async (id) => {
      if (!id) {
        const err = new Error("Missing room id for delete");
        setError(err.message);
        throw err;
      }

      setDeletingRoom(true);
      setError(null);
      setSuccess(null);

      try {
        const res = await API.delete(`/api/v1/rooms/${encodeURIComponent(id)}`);
        const payload = res?.data ?? res;
        setSuccess(payload.message || "Room deleted successfully");

        // Refresh rooms list
        await fetchRooms();

        setDeletingRoom(false);
        return payload;
      } catch (err) {
        setDeletingRoom(false);
        const msg =
          err?.response?.data?.message ||
          err?.response?.data?.error ||
          err?.message ||
          "Failed to delete room";
        setError(msg);
        throw err;
      }
    },
    [fetchRooms],
  );

  // ---------- helper: fetch meetings for room (client-side overlap check) ----------
  const fetchMeetingsForRoom = useCallback(async (roomId) => {
    if (!roomId) return [];
    try {
      // fetch all meetings and filter by room - backend supports room_id filter
      const res = await API.get("/api/v1/meetings", {
        params: { room_id: roomId, limit: 1000, offset: 0 },
      });
      const payload = res?.data ?? res;
      const arr =
        (payload &&
          payload.data &&
          Array.isArray(payload.data) &&
          payload.data) ||
        (Array.isArray(payload) && payload) ||
        (payload && Array.isArray(payload.data) ? payload.data : []) ||
        [];
      return arr;
    } catch (err) {
      // on error, return empty so server is still authoritative
      return [];
    }
  }, []);

  const clientSideOverlapCheck = useCallback(
    async ({ room_id, start_time, end_time, ignoreMeetingId = null }) => {
      if (!room_id || !start_time || !end_time) return false;
      const existing = await fetchMeetingsForRoom(room_id);
      const sStart =
        start_time instanceof Date
          ? start_time.getTime()
          : parseServerDateTimeToLocal(start_time)?.getTime();
      const sEnd =
        end_time instanceof Date
          ? end_time.getTime()
          : parseServerDateTimeToLocal(end_time)?.getTime();

      if (!sStart || !sEnd) return false;

      for (const m of existing) {
        if (ignoreMeetingId && Number(m.id) === Number(ignoreMeetingId))
          continue;
        const mStart = parseServerDateTimeToLocal(m.start_time);
        const mEnd = parseServerDateTimeToLocal(m.end_time);
        if (!mStart || !mEnd) continue;
        if (rangesOverlap(sStart, sEnd, mStart.getTime(), mEnd.getTime())) {
          return m; // return overlapping meeting row (truthy)
        }
      }
      return false;
    },
    [fetchMeetingsForRoom],
  );

  // ---------- create meeting ----------
  const createMeeting = useCallback(
    async (data = {}, opts = {}) => {
      // opts: { preflight: true|false } - whether to do client overlap check
      setCreating(true);
      setError(null);
      setSuccess(null);

      // normalize times to strings in server format
      const payload = { ...data };
      if (payload.start_time)
        payload.start_time = formatToServerDateTime(payload.start_time);
      if (payload.end_time)
        payload.end_time = formatToServerDateTime(payload.end_time);

      try {
        // client-side preflight overlap check (best-effort)
        if (
          opts.preflight !== false &&
          payload.room_id &&
          payload.start_time &&
          payload.end_time
        ) {
          const overlap = await clientSideOverlapCheck({
            room_id: payload.room_id,
            start_time: payload.start_time,
            end_time: payload.end_time,
          });
          if (overlap) {
            const msg =
              "Room is already booked for that time range (client check)";
            setError(msg);
            setCreating(false);
            const err = new Error(msg);
            err.code = "OVERLAP_CLIENT";
            err.overlap = overlap;
            throw err;
          }
        }

        const res = await API.post("/api/v1/meetings", payload, {
          headers: { "Content-Type": "application/json" },
        });
        const returned = res?.data ?? res;
        setSuccess((returned && returned.message) || "Meeting created");

        // Extract and return the created meeting data for email notifications
        const createdMeeting =
          (returned && returned.data) ||
          (returned && returned.meeting) ||
          returned;
        setCreating(false);
        return createdMeeting; // Return the meeting object, not the full response
      } catch (err) {
        setCreating(false);
        // If server returned 409 (conflict) surface the message and payload
        if (err?.response?.status === 409) {
          const msg =
            err?.response?.data?.message ||
            err?.response?.data?.error ||
            "Room is already booked for that time range";
          setError(msg);
          // include server overlap payload if exists
          const wrapper = new Error(msg);
          wrapper.code = "OVERLAP_SERVER";
          wrapper.payload = err?.response?.data || null;
          throw wrapper;
        }
        const msg =
          err?.response?.data?.message ||
          err?.response?.data?.error ||
          err?.message ||
          "Create meeting failed";
        setError(msg);
        throw err;
      }
    },
    [clientSideOverlapCheck],
  );

  // ---------- update meeting ----------
  const updateMeeting = useCallback(
    async (id, data = {}, opts = {}) => {
      if (!id) {
        const err = new Error("Missing meeting id for update");
        setError(err.message);
        throw err;
      }
      setUpdating(true);
      setError(null);
      setSuccess(null);

      const payload = { ...data };
      if (payload.start_time)
        payload.start_time = formatToServerDateTime(payload.start_time);
      if (payload.end_time)
        payload.end_time = formatToServerDateTime(payload.end_time);

      try {
        // preflight client overlap check (ignore self)
        if (
          opts.preflight !== false &&
          payload.room_id &&
          payload.start_time &&
          payload.end_time
        ) {
          const overlap = await clientSideOverlapCheck({
            room_id: payload.room_id,
            start_time: payload.start_time,
            end_time: payload.end_time,
            ignoreMeetingId: id,
          });
          if (overlap) {
            const msg = "Room booking conflict (client check)";
            setError(msg);
            setUpdating(false);
            const err = new Error(msg);
            err.code = "OVERLAP_CLIENT";
            err.overlap = overlap;
            throw err;
          }
        }

        const res = await API.put(
          `/api/v1/meetings/${encodeURIComponent(id)}`,
          payload,
          {
            headers: { "Content-Type": "application/json" },
          },
        );
        const returned = res?.data ?? res;
        setSuccess((returned && returned.message) || "Meeting updated");

        // Extract and return the updated meeting data
        const updatedMeeting =
          (returned && returned.data) ||
          (returned && returned.meeting) ||
          returned;
        setUpdating(false);
        return updatedMeeting; // Return the meeting object, not the full response
      } catch (err) {
        setUpdating(false);
        if (err?.response?.status === 409) {
          const msg =
            err?.response?.data?.message ||
            err?.response?.data?.error ||
            "Room booking conflict";
          setError(msg);
          const wrapper = new Error(msg);
          wrapper.code = "OVERLAP_SERVER";
          wrapper.payload = err?.response?.data || null;
          throw wrapper;
        }
        const msg =
          err?.response?.data?.message ||
          err?.response?.data?.error ||
          err?.message ||
          "Update failed";
        setError(msg);
        throw err;
      }
    },
    [clientSideOverlapCheck],
  );

  // ---------- delete meeting ----------
  const deleteMeeting = useCallback(async (id) => {
    if (!id) {
      const err = new Error("Missing meeting id for delete");
      setError(err.message);
      throw err;
    }
    setDeleting(true);
    setError(null);
    try {
      const res = await API.delete(
        `/api/v1/meetings/${encodeURIComponent(id)}`,
      );
      setDeleting(false);
      setSuccess("Deleted");
      return res?.data ?? res;
    } catch (err) {
      setDeleting(false);
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Delete failed";
      setError(msg);
      throw err;
    }
  }, []);

  // ---------- attendees ----------
  const addAttendee = useCallback(async (meetingId, attendantId) => {
    if (!meetingId || !attendantId) {
      const err = new Error("meetingId and attendantId required");
      setError(err.message);
      throw err;
    }
    setAttendeeChanging(true);
    setError(null);
    try {
      const res = await API.post(
        `/api/v1/meetings/${encodeURIComponent(meetingId)}/attendees`,
        {
          attendant_id: attendantId,
        },
      );
      setAttendeeChanging(false);
      setSuccess((res?.data && res?.data.message) || "Attendee added");
      return res?.data ?? res;
    } catch (err) {
      setAttendeeChanging(false);
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Add attendee failed";
      setError(msg);
      throw err;
    }
  }, []);

  const removeAttendee = useCallback(async (meetingId, userId) => {
    if (!meetingId || !userId) {
      const err = new Error("meetingId and userId required");
      setError(err.message);
      throw err;
    }
    setAttendeeChanging(true);
    setError(null);
    try {
      const res = await API.delete(
        `/api/v1/meetings/${encodeURIComponent(meetingId)}/attendees/${encodeURIComponent(userId)}`,
      );
      setAttendeeChanging(false);
      setSuccess((res?.data && res?.data.message) || "Attendee removed");
      return res?.data ?? res;
    } catch (err) {
      setAttendeeChanging(false);
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Remove attendee failed";
      setError(msg);
      throw err;
    }
  }, []);

  // ---------- status ----------
  const createStatus = useCallback(async (meetingId, payload = {}) => {
    if (!meetingId || !payload.status) {
      const err = new Error("meetingId and status are required");
      setError(err.message);
      throw err;
    }
    setStatusChanging(true);
    setError(null);
    try {
      const res = await API.post(
        `/api/v1/meetings/${encodeURIComponent(meetingId)}/status`,
        payload,
        { headers: { "Content-Type": "application/json" } },
      );
      setStatusChanging(false);
      setSuccess((res?.data && res?.data.message) || "Status updated");
      return res?.data ?? res;
    } catch (err) {
      setStatusChanging(false);
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Update status failed";
      setError(msg);
      throw err;
    }
  }, []);

  const fetchStatusHistory = useCallback(async (meetingId) => {
    if (!meetingId) {
      const err = new Error("meetingId required");
      setError(err.message);
      throw err;
    }
    setError(null);
    try {
      const res = await API.get(
        `/api/v1/meetings/${encodeURIComponent(meetingId)}/status`,
      );
      const payload = res?.data ?? res;
      return payload;
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Failed to fetch status history";
      setError(msg);
      throw err;
    }
  }, []);

  return {
    // data
    meetings,
    meeting,
    rooms,

    // setters (rarely needed externally)
    setMeetings,
    setMeeting,
    setRooms,

    // loaders
    fetchMeetings,
    listLoading,

    fetchMeeting,
    loading,

    fetchRooms,

    // room operations
    createRoom,
    creatingRoom,

    updateRoom,
    updatingRoom,

    deleteRoom,
    deletingRoom,

    // meeting actions
    createMeeting,
    creating,

    updateMeeting,
    updating,

    deleteMeeting,
    deleting,

    // attendees
    addAttendee,
    removeAttendee,
    attendeeChanging,

    // status
    createStatus,
    fetchStatusHistory,
    statusChanging,

    // helpers & utils
    parseServerDateTimeToLocal,
    formatToServerDateTime,
    clientSideOverlapCheck,

    // status
    error,
    success,
    clearStatus,
  };
}
