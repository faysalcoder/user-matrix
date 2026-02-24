// src/hooks/useNotice.js
import { useCallback, useState } from "react";
import API from "../api/axios";

/**
 * useNotice
 *
 * - listNotices()           -> GET /api/v1/notices  (returns ALL active notices)
 * - getNotice(id)           -> GET /api/v1/notices/{id}
 * - createNotice(payload,file?, opts?) -> POST /api/v1/notices
 * - updateNotice(id,payload,file?, opts?) -> PUT /api/v1/notices/{id} or POST + _method=PUT (for file)
 * - deleteNotice(id)        -> DELETE /api/v1/notices/{id}
 * - bulkDelete(ids)         -> convenience wrapper calling delete for each id
 * - myNotices()             -> GET /api/v1/notices/my
 * - searchNotices(q)        -> GET /api/v1/notices/search?q=...
 *
 * NOTE: This version keeps all original behavior but ensures any file/path/url fields
 * returned by the API are converted to full URLs using API.defaults.baseURL when needed.
 */
export default function useNotice() {
  const [loading, setLoading] = useState(false);
  const [listLoading, setListLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);

  const clearStatus = useCallback(() => {
    setError(null);
    setSuccess(null);
    setUploadProgress(0);
  }, []);

  function handleError(err, fallback = "Request failed") {
    const msg =
      err?.response?.data?.message ||
      err?.response?.data?.error ||
      err?.message ||
      fallback;
    setError(msg);
    return msg;
  }

  // base url (to convert relative paths to absolute)
  const baseURL = (API && API.defaults && API.defaults.baseURL) || "";

  // ---- Helpers to extract and attach doc/file URLs ----
  const ensureFullUrl = (val) => {
    if (!val) return null;
    if (typeof val !== "string") return null;
    if (val.startsWith("http://") || val.startsWith("https://")) return val;
    const b = baseURL?.replace(/\/+$/, "") || "";
    const path = val.replace(/^\/+/, "");
    if (!b) return `/${path}`;
    return `${b}/${path}`;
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
      "title",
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
      "download",
    ];

    let docName = null;
    let docUrl = null;

    // handle nested doc object
    if (item.doc && typeof item.doc === "object") {
      docName = item.doc.name || item.doc.filename || docName;
      docUrl = item.doc.url || item.doc.path || docUrl;
    }

    if (item.file && typeof item.file === "object") {
      docName = docName || item.file.name || item.file.filename;
      docUrl = docUrl || item.file.url || item.file.path;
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
      const fallbackKeys = ["doc", "file", "path", "url", "download"];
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

  const processResponseData = (raw) => {
    // raw could be array, object with .data (array), or single object
    if (!raw && raw !== 0) return raw;

    // If it's an object that contains data array (common envelope)
    if (raw && typeof raw === "object" && Array.isArray(raw.data)) {
      const mapped = raw.data.map((it) => attachDocUrls(it));
      return { ...raw, data: mapped };
    }

    // If it's an array
    if (Array.isArray(raw)) {
      return raw.map((it) => attachDocUrls(it));
    }

    // If it's a single object (notice)
    if (raw && typeof raw === "object") {
      return attachDocUrls(raw);
    }

    // otherwise return as-is
    return raw;
  };

  // --- List all notices (no params, no _ts) ---
  async function listNotices() {
    setListLoading(true);
    setError(null);
    try {
      const res = await API.get("/api/v1/notices");
      const data = res.data ?? res;
      const payload = data?.data ?? data;
      const processed = processResponseData(payload);
      setListLoading(false);
      return processed;
    } catch (err) {
      setListLoading(false);
      handleError(err, "Failed to load notices");
      throw err;
    }
  }

  async function myNotices() {
    setListLoading(true);
    setError(null);
    try {
      const res = await API.get("/api/v1/notices/my");
      const data = res.data ?? res;
      const payload = data?.data ?? data;
      const processed = processResponseData(payload);
      setListLoading(false);
      return processed;
    } catch (err) {
      setListLoading(false);
      handleError(err, "Failed to load your notices");
      throw err;
    }
  }

  async function searchNotices(q = "") {
    if (!q || q.trim() === "") {
      throw new Error("Search query required");
    }
    setListLoading(true);
    setError(null);
    try {
      const res = await API.get("/api/v1/notices/search", {
        params: { q: q.trim() },
      });
      const data = res.data ?? res;
      const payload = data?.data ?? data;
      const processed = processResponseData(payload);
      setListLoading(false);
      return processed;
    } catch (err) {
      setListLoading(false);
      handleError(err, "Search failed");
      throw err;
    }
  }

  // get single
  async function getNotice(id) {
    if (!id) throw new Error("Missing notice id");
    setLoading(true);
    setError(null);
    try {
      const res = await API.get(`/api/v1/notices/${encodeURIComponent(id)}`);
      const data = res.data ?? res;
      const payload = data?.data ?? data;
      const processed = processResponseData(payload);
      setLoading(false);
      return processed;
    } catch (err) {
      setLoading(false);
      handleError(err, "Failed to fetch notice");
      throw err;
    }
  }

  // helpers
  function buildFormData(payload = {}, file = null) {
    const fd = new FormData();
    Object.entries(payload).forEach(([k, v]) => {
      if (v === undefined || v === null) return;
      if (typeof v === "object") fd.append(k, JSON.stringify(v));
      else fd.append(k, String(v));
    });
    if (file) fd.append("file", file);
    return fd;
  }

  // create
  async function createNotice(payload = {}, file = null, opts = {}) {
    setLoading(true);
    setError(null);
    setSuccess(null);
    setUploadProgress(0);
    try {
      let res;
      if (file) {
        const fd = buildFormData(payload, file);
        res = await API.post("/api/v1/notices", fd, {
          onUploadProgress: (ev) => {
            if (ev.total) {
              const pct = Math.round((ev.loaded * 100) / ev.total);
              setUploadProgress(pct);
              if (typeof opts.onUploadProgress === "function")
                opts.onUploadProgress(ev);
            }
          },
        });
      } else {
        res = await API.post("/api/v1/notices", payload, {
          headers: { "Content-Type": "application/json" },
        });
      }
      const data = res.data ?? res;
      const payloadResp = data?.data ?? data;
      const processed = processResponseData(payloadResp);
      setLoading(false);
      setUploadProgress(0);
      setSuccess(data?.message || "Created");
      return processed;
    } catch (err) {
      setLoading(false);
      setUploadProgress(0);
      handleError(err, "Create failed");
      throw err;
    }
  }

  // update
  async function updateNotice(id, payload = {}, file = null, opts = {}) {
    if (!id) throw new Error("Missing notice id");
    setLoading(true);
    setError(null);
    setSuccess(null);
    setUploadProgress(0);
    try {
      const url = `/api/v1/notices/${encodeURIComponent(id)}`;
      let res;
      if (file) {
        const fd = buildFormData(payload, file);
        fd.append("_method", "PUT");
        res = await API.post(url, fd, {
          onUploadProgress: (ev) => {
            if (ev.total) {
              const pct = Math.round((ev.loaded * 100) / ev.total);
              setUploadProgress(pct);
              if (typeof opts.onUploadProgress === "function")
                opts.onUploadProgress(ev);
            }
          },
        });
      } else {
        res = await API.put(url, payload, {
          headers: { "Content-Type": "application/json" },
        });
      }
      const data = res.data ?? res;
      const payloadResp = data?.data ?? data;
      const processed = processResponseData(payloadResp);
      setLoading(false);
      setUploadProgress(0);
      setSuccess(data?.message || "Updated");
      return processed;
    } catch (err) {
      setLoading(false);
      setUploadProgress(0);
      handleError(err, "Update failed");
      throw err;
    }
  }

  // delete
  async function deleteNotice(id) {
    if (!id) throw new Error("Missing notice id");
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await API.delete(`/api/v1/notices/${encodeURIComponent(id)}`);
      const data = res.data ?? res;
      setLoading(false);
      setSuccess(data?.message || "Deleted");
      // the delete response likely doesn't contain the deleted object; return response as-is
      return data?.data ?? data;
    } catch (err) {
      setLoading(false);
      handleError(err, "Delete failed");
      throw err;
    }
  }

  // bulk delete wrapper
  async function bulkDelete(ids = []) {
    if (!Array.isArray(ids) || ids.length === 0)
      throw new Error("No ids provided");
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await Promise.all(ids.map((id) => deleteNotice(id)));
      setLoading(false);
      setSuccess(`${ids.length} notices deleted`);
      return true;
    } catch (err) {
      setLoading(false);
      handleError(err, "Bulk delete failed");
      throw err;
    }
  }

  return {
    listNotices,
    myNotices,
    searchNotices,
    getNotice,
    createNotice,
    updateNotice,
    deleteNotice,
    bulkDelete,

    // state
    loading,
    listLoading,
    error,
    success,
    uploadProgress,
    clearStatus,
  };
}
