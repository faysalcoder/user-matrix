// src/hooks/useHelpdesk.js
import { useState, useCallback } from "react";
import api from "../api/axios";

/**
 * useHelpdesk hook
 *
 * - Handles tickets and members operations
 * - Supports FormData updates by sending POST with _method=PUT (so PHP receives $_POST and $_FILES)
 * - Does NOT set Content-Type manually for FormData (browser will set boundary)
 */

export default function useHelpdesk() {
  // tickets state
  const [tickets, setTickets] = useState([]);
  const [total, setTotal] = useState(0);
  const [loadingList, setLoadingList] = useState(false);
  const [errorList, setErrorList] = useState(null);
  const [loadingOp, setLoadingOp] = useState(false);
  const [errorOp, setErrorOp] = useState(null);

  // members states
  const [members, setMembers] = useState([]);
  const [membersTotal, setMembersTotal] = useState(0);
  const [loadingMembersList, setLoadingMembersList] = useState(false);
  const [errorMembersList, setErrorMembersList] = useState(null);
  const [loadingMembersOp, setLoadingMembersOp] = useState(false);
  const [errorMembersOp, setErrorMembersOp] = useState(null);

  const baseURL = (api && api.defaults && api.defaults.baseURL) || "";

  // --------------------
  // Helpers
  // --------------------
  const ensureFullUrl = (val) => {
    if (!val) return null;
    if (
      typeof val === "string" &&
      (val.startsWith("http://") || val.startsWith("https://"))
    ) {
      return val;
    }
    if (typeof val === "string") {
      const b = baseURL?.replace(/\/+$/, "") || "";
      const path = val.replace(/^\/+/, "");
      if (!b) return `/${path}`;
      return `${b}/${path}`;
    }
    return null;
  };

  const extractDocInfo = (item) => {
    if (!item || typeof item !== "object")
      return { doc_name: null, doc_url: null };

    const nameKeys = [
      "doc_name",
      "docName",
      "doc",
      "file_name",
      "filename",
      "attachment_name",
      "name",
    ];
    const urlKeys = [
      "doc_url",
      "docUrl",
      "doc_link",
      "docLink",
      "file_url",
      "fileUrl",
      "attachment_url",
      "url",
      "path",
      "file",
    ];

    let docName = null;
    let docUrl = null;

    if (item.doc && typeof item.doc === "object") {
      docName = item.doc.name || item.doc.filename || docName;
      docUrl = item.doc.url || item.doc.path || docUrl;
    }

    for (const k of nameKeys) {
      if (!docName && item[k]) docName = item[k];
    }
    for (const k of urlKeys) {
      if (!docUrl && item[k]) docUrl = item[k];
    }

    if (!docUrl && item.attachment && typeof item.attachment === "object") {
      docUrl = item.attachment.url || item.attachment.path || docUrl;
      docName = docName || item.attachment.name || item.attachment.filename;
    }

    if (
      !docUrl &&
      docName &&
      (docName.startsWith("http://") ||
        docName.startsWith("https://") ||
        docName.includes("/"))
    ) {
      docUrl = docName;
    }

    docUrl = ensureFullUrl(docUrl);

    if (!docName && docUrl) {
      try {
        const parsed = String(docUrl).split("/").pop().split(/\#|\?/)[0];
        docName = parsed || null;
      } catch (e) {}
    }

    return { doc_name: docName || null, doc_url: docUrl || null };
  };

  const attachDocUrls = (item) => {
    if (!item || typeof item !== "object") return item;
    const { doc_name, doc_url } = extractDocInfo(item);
    const out = { ...item };
    if (doc_name && !out.doc_name) out.doc_name = doc_name;
    if (doc_url && !out.doc_url) out.doc_url = doc_url;
    if (!out.doc_url) {
      const fallbackKeys = ["doc", "file", "path", "url"];
      for (const k of fallbackKeys) {
        if (
          out[k] &&
          typeof out[k] === "string" &&
          (out[k].startsWith("http") || out[k].startsWith("/"))
        ) {
          out.doc_url = ensureFullUrl(out[k]);
          break;
        }
      }
    }
    return out;
  };

  const normalizeList = (res) => {
    const payload = res?.data ?? res;
    if (payload && Array.isArray(payload.data)) {
      return {
        items: payload.data,
        total:
          typeof payload.total === "number"
            ? payload.total
            : payload.data.length,
      };
    }
    if (Array.isArray(payload)) {
      return { items: payload, total: payload.length };
    }
    if (payload && payload.data && Array.isArray(payload.data.data)) {
      return {
        items: payload.data.data,
        total:
          typeof payload.data.total === "number"
            ? payload.data.total
            : payload.data.data.length,
      };
    }
    return { items: [], total: 0 };
  };

  const normalizeSingle = (res) => {
    const payload = res?.data ?? res;
    if (!payload) return null;
    if (payload.id) return payload;
    if (payload.data && payload.data.id) return payload.data;
    if (payload.data && payload.data.data && payload.data.data.id)
      return payload.data.data;
    return null;
  };

  // -------------------------
  // Tickets
  // -------------------------
  const fetchTickets = useCallback(async (params = {}) => {
    setLoadingList(true);
    setErrorList(null);
    try {
      const finalParams = { ...params, show_trashed: 1 };
      const res = await api.get("/api/v1/helpdesk/tickets", {
        params: finalParams,
      });
      const norm = normalizeList(res);
      const items = (norm.items || []).map((it) => attachDocUrls(it));
      setTickets(items);
      setTotal(norm.total);
      setLoadingList(false);
      return items;
    } catch (err) {
      setErrorList(err);
      setLoadingList(false);
      throw err;
    }
  }, []);

  const getTicket = useCallback(async (id) => {
    setLoadingOp(true);
    setErrorOp(null);
    try {
      const res = await api.get(`/api/v1/helpdesk/tickets/${id}`);
      const raw = res?.data ?? res;
      const normalized = attachDocUrls(Array.isArray(raw) ? raw[0] || {} : raw);
      setLoadingOp(false);
      return normalized;
    } catch (err) {
      setErrorOp(err);
      setLoadingOp(false);
      throw err;
    }
  }, []);

  const createTicket = useCallback(async (payload) => {
    setLoadingOp(true);
    setErrorOp(null);
    try {
      const isForm = payload instanceof FormData;
      // If JSON payload, normalize location_id to be integer or null
      if (!isForm && payload && typeof payload === "object") {
        if (Object.prototype.hasOwnProperty.call(payload, "location_id")) {
          const v = payload.location_id;
          if (v === "" || v === null || v === undefined) {
            payload.location_id = null;
          } else {
            const n = Number(v);
            payload.location_id = !isNaN(n) && n > 0 ? n : null;
          }
        }
      } else if (isForm) {
        // If FormData, attempt to normalize location_id entry (best-effort)
        if (typeof payload.get === "function" && payload.has("location_id")) {
          const v = payload.get("location_id");
          if (
            v === "" ||
            v === null ||
            v === undefined ||
            String(v).trim() === ""
          ) {
            // keep as empty string — server normalizes '' -> null
            payload.set("location_id", "");
          } else {
            const n = Number(v);
            if (!isNaN(n) && n > 0) payload.set("location_id", String(n));
            else payload.set("location_id", "");
          }
        }
      }

      const config = isForm ? {} : {};
      const res = await api.post("/api/v1/helpdesk/tickets", payload, config);
      const created = normalizeSingle(res) || (res?.data ?? res);
      const createdWithDocs = attachDocUrls(created);
      if (createdWithDocs && createdWithDocs.id) {
        setTickets((prev) => {
          const filtered = prev.filter((t) => t.id !== createdWithDocs.id);
          return [createdWithDocs, ...filtered];
        });
        setTotal((prev) => (typeof prev === "number" ? prev + 1 : 1));
      }
      setLoadingOp(false);
      return createdWithDocs;
    } catch (err) {
      setErrorOp(err);
      setLoadingOp(false);
      throw err;
    }
  }, []);

  const updateTicket = useCallback(async (id, payload) => {
    setLoadingOp(true);
    setErrorOp(null);
    try {
      const isForm = payload instanceof FormData;

      if (isForm) {
        // Attempt to normalize location_id inside FormData (best-effort)
        if (typeof payload.get === "function" && payload.has("location_id")) {
          const v = payload.get("location_id");
          if (
            v === "" ||
            v === null ||
            v === undefined ||
            String(v).trim() === ""
          ) {
            payload.set("location_id", "");
          } else {
            const n = Number(v);
            if (!isNaN(n) && n > 0) payload.set("location_id", String(n));
            else payload.set("location_id", "");
          }
        }

        // Append method override so PHP receives the POST body and files
        payload.append("_method", "PUT");

        // Send POST but include query param too to maximize compatibility with different routers
        // e.g. POST /api/v1/helpdesk/tickets/20?_method=PUT
        const res = await api.post(
          `/api/v1/helpdesk/tickets/${id}?_method=PUT`,
          payload,
        );
        const updated = normalizeSingle(res) || (res?.data ?? res);
        const updatedWithDocs = attachDocUrls(updated);
        if (updatedWithDocs && updatedWithDocs.id) {
          setTickets((prev) =>
            prev.map((t) =>
              t.id === updatedWithDocs.id ? { ...t, ...updatedWithDocs } : t,
            ),
          );
        }
        setLoadingOp(false);
        return updatedWithDocs;
      } else {
        // If JSON payload, normalize location_id to be integer or null
        if (
          payload &&
          typeof payload === "object" &&
          Object.prototype.hasOwnProperty.call(payload, "location_id")
        ) {
          const v = payload.location_id;
          if (v === "" || v === null || v === undefined) {
            payload.location_id = null;
          } else {
            const n = Number(v);
            payload.location_id = !isNaN(n) && n > 0 ? n : null;
          }
        }

        const res = await api.put(`/api/v1/helpdesk/tickets/${id}`, payload);
        const updated = normalizeSingle(res) || (res?.data ?? res);
        const updatedWithDocs = attachDocUrls(updated);
        if (updatedWithDocs && updatedWithDocs.id) {
          setTickets((prev) =>
            prev.map((t) =>
              t.id === updatedWithDocs.id ? { ...t, ...updatedWithDocs } : t,
            ),
          );
        }
        setLoadingOp(false);
        return updatedWithDocs;
      }
    } catch (err) {
      setErrorOp(err);
      setLoadingOp(false);
      throw err;
    }
  }, []);

  const deleteTicket = useCallback(async (id) => {
    setLoadingOp(true);
    setErrorOp(null);
    try {
      const res = await api.delete(`/api/v1/helpdesk/tickets/${id}`);
      setTickets((prev) => prev.filter((t) => t.id !== id));
      setTotal((prev) =>
        typeof prev === "number" && prev > 0 ? prev - 1 : prev,
      );
      setLoadingOp(false);
      return res.data ?? res;
    } catch (err) {
      setErrorOp(err);
      setLoadingOp(false);
      throw err;
    }
  }, []);

  const moveToTrash = useCallback(async (id) => {
    setLoadingOp(true);
    setErrorOp(null);
    try {
      const res = await api.post(`/api/v1/helpdesk/tickets/${id}/trash`);
      setTickets((prev) => prev.filter((t) => t.id !== id));
      setTotal((prev) =>
        typeof prev === "number" && prev > 0 ? prev - 1 : prev,
      );
      setLoadingOp(false);
      return res.data ?? res;
    } catch (err) {
      setErrorOp(err);
      setLoadingOp(false);
      throw err;
    }
  }, []);

  const getUsers = useCallback(async () => {
    setLoadingOp(true);
    setErrorOp(null);
    try {
      const res = await api.get("/api/v1/helpdesk/users");
      setLoadingOp(false);
      return res.data ?? res;
    } catch (err) {
      setErrorOp(err);
      setLoadingOp(false);
      throw err;
    }
  }, []);

  // assignTicket, changeStatus, changePriority
  const assignTicket = useCallback(
    async (id, userIds) => {
      // Handle unassignment properly
      if (userIds === null || userIds === undefined || userIds === "") {
        // Send null to unassign all users
        return updateTicket(id, { assigned_to: null });
      }

      let assigned_to = null;
      if (Array.isArray(userIds)) {
        // Filter out invalid values (null, undefined, 0, etc.)
        assigned_to = userIds
          .map((v) => Number(v))
          .filter((v) => !isNaN(v) && v > 0);
        // If array is empty after filtering, send null to unassign
        if (assigned_to.length === 0) {
          assigned_to = null;
        }
      } else {
        const n = Number(userIds);
        assigned_to = !isNaN(n) && n > 0 ? [n] : null;
      }
      return updateTicket(id, { assigned_to });
    },
    [updateTicket],
  );

  const changeStatus = useCallback(
    async (id, status, remarks = null) => {
      const payload = { status };
      if (remarks !== null && remarks.trim() !== "") {
        payload.remarks = remarks;
      }
      return updateTicket(id, payload);
    },
    [updateTicket],
  );

  const changePriority = useCallback(
    async (id, priority) => {
      return updateTicket(id, { priority });
    },
    [updateTicket],
  );

  // -------------------------
  // New: remarks operation - FIXED VERSION
  // -------------------------
  const addRemarks = useCallback(async (id, remarks) => {
    setLoadingOp(true);
    setErrorOp(null);
    try {
      // Send remarks to the API
      const payload = { remarks };
      const res = await api.put(`/api/v1/helpdesk/tickets/${id}`, payload);
      const updated = normalizeSingle(res) || (res?.data ?? res);
      const updatedWithDocs = attachDocUrls(updated);

      // Update local state
      if (updatedWithDocs && updatedWithDocs.id) {
        setTickets((prev) =>
          prev.map((t) =>
            t.id === updatedWithDocs.id ? { ...t, ...updatedWithDocs } : t,
          ),
        );
      }

      setLoadingOp(false);
      return updatedWithDocs;
    } catch (err) {
      setErrorOp(err);
      setLoadingOp(false);
      throw err;
    }
  }, []);

  // -------------------------
  // Members
  // -------------------------
  const fetchMembers = useCallback(async (params = {}) => {
    setLoadingMembersList(true);
    setErrorMembersList(null);
    try {
      const finalParams = { ...params };
      const res = await api.get("/api/v1/helpdesk/members", {
        params: finalParams,
      });
      const norm = normalizeList(res);
      const items = norm.items || [];
      setMembers(items);
      setMembersTotal(norm.total);
      setLoadingMembersList(false);
      return items;
    } catch (err) {
      setErrorMembersList(err);
      setLoadingMembersList(false);
      throw err;
    }
  }, []);

  const getMember = useCallback(async (id) => {
    setLoadingMembersOp(true);
    setErrorMembersOp(null);
    try {
      const res = await api.get(`/api/v1/helpdesk/members/${id}`);
      const normalized = normalizeSingle(res) || (res?.data ?? res);
      setLoadingMembersOp(false);
      return normalized;
    } catch (err) {
      setErrorMembersOp(err);
      setLoadingMembersOp(false);
      throw err;
    }
  }, []);

  const createMember = useCallback(async (payload) => {
    setLoadingMembersOp(true);
    setErrorMembersOp(null);
    try {
      const isForm = payload instanceof FormData;
      const config = isForm ? {} : {};
      const res = await api.post("/api/v1/helpdesk/members", payload, config);
      const created = normalizeSingle(res) || (res?.data ?? res);
      if (created && created.id) {
        setMembers((prev) => {
          const filtered = prev.filter((m) => m.id !== created.id);
          return [created, ...filtered];
        });
        setMembersTotal((prev) => (typeof prev === "number" ? prev + 1 : 1));
      }
      setLoadingMembersOp(false);
      return created;
    } catch (err) {
      setErrorMembersOp(err);
      setLoadingMembersOp(false);
      throw err;
    }
  }, []);

  const updateMember = useCallback(async (id, payload) => {
    setLoadingMembersOp(true);
    setErrorMembersOp(null);
    try {
      const isForm = payload instanceof FormData;
      if (isForm) {
        payload.append("_method", "PUT");
        const res = await api.post(
          `/api/v1/helpdesk/members/${id}?_method=PUT`,
          payload,
        );
        const updated = normalizeSingle(res) || (res?.data ?? res);
        if (updated && updated.id) {
          setMembers((prev) =>
            prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m)),
          );
        }
        setLoadingMembersOp(false);
        return updated;
      } else {
        const res = await api.put(`/api/v1/helpdesk/members/${id}`, payload);
        const updated = normalizeSingle(res) || (res?.data ?? res);
        if (updated && updated.id) {
          setMembers((prev) =>
            prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m)),
          );
        }
        setLoadingMembersOp(false);
        return updated;
      }
    } catch (err) {
      setErrorMembersOp(err);
      setLoadingMembersOp(false);
      throw err;
    }
  }, []);

  const deleteMember = useCallback(async (id) => {
    setLoadingMembersOp(true);
    setErrorMembersOp(null);
    try {
      const res = await api.delete(`/api/v1/helpdesk/members/${id}`);
      setMembers((prev) => prev.filter((m) => m.id !== id));
      setMembersTotal((prev) =>
        typeof prev === "number" && prev > 0 ? prev - 1 : prev,
      );
      setLoadingMembersOp(false);
      return res.data ?? res;
    } catch (err) {
      setErrorMembersOp(err);
      setLoadingMembersOp(false);
      throw err;
    }
  }, []);

  return {
    // tickets
    tickets,
    total,
    loadingList,
    errorList,
    loadingOp,
    errorOp,
    fetchTickets,
    getTicket,
    createTicket,
    updateTicket,
    deleteTicket,
    moveToTrash,
    getUsers,
    assignTicket,
    changeStatus,
    changePriority,
    addRemarks,
    setTickets,
    setTotal,

    // members
    members,
    membersTotal,
    loadingMembersList,
    errorMembersList,
    loadingMembersOp,
    errorMembersOp,
    fetchMembers,
    getMember,
    createMember,
    updateMember,
    deleteMember,
    setMembers,
    setMembersTotal,
  };
}
