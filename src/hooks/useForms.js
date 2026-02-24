import { useCallback, useState } from "react";
import API from "../api/axios";

/**
 * useForms
 *
 * - listForms()           -> GET /api/v1/forms
 * - getForm(id)           -> GET /api/v1/forms/{id}
 * - createForm(payload,file?, opts?) -> POST /api/v1/forms
 * - updateForm(id,payload,file?, opts?) -> PUT /api/v1/forms/{id} or POST + _method=PUT (for file)
 * - deleteForm(id)        -> DELETE /api/v1/forms/{id}
 * - bulkDelete(ids)       -> convenience wrapper calling delete for each id
 * - myForms()             -> GET /api/v1/forms/my
 * - searchForms(q)        -> GET /api/v1/forms/search?q=...
 *
 * This hook mirrors the structure & behavior of your existing useNotice hook,
 * and ensures returned `form_file` and all version `file_url` values are converted
 * into full URLs using API.defaults.baseURL when needed. It also extracts file names.
 */
export default function useForms() {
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

  const baseURL = (API && API.defaults && API.defaults.baseURL) || "";

  const ensureFullUrl = (val) => {
    if (!val) return null;
    if (typeof val !== "string") return null;
    if (val.startsWith("http://") || val.startsWith("https://")) return val;
    const b = baseURL?.replace(/\/+$/, "") || "";
    const path = String(val).replace(/^\/+/, "");
    if (!b) return `/${path}`;
    return `${b}/${path}`;
  };

  const extractFilenameFromUrl = (url) => {
    if (!url || typeof url !== "string") return null;
    try {
      return String(url).split("/").pop().split(/\#|\?/)[0] || null;
    } catch {
      return null;
    }
  };

  const attachDocUrlsToForm = (form) => {
    if (!form || typeof form !== "object") return form;
    const out = { ...form };

    // Normalize primary form file
    const formFileRaw =
      out.form_file ?? out.file ?? out.path ?? out.url ?? out.download ?? null;
    out.form_file = formFileRaw ? ensureFullUrl(formFileRaw) : null;

    if (!out.form_file && out.form && typeof out.form === "object") {
      // nested object possible
      out.form_file = ensureFullUrl(
        out.form.url || out.form.path || out.form.file,
      );
      out.doc_name = out.doc_name || out.form.name || out.form.filename || null;
    }

    // keep doc_name if provided, else infer from url
    out.doc_name = out.doc_name || extractFilenameFromUrl(out.form_file);

    // Normalize versions array if present
    if (Array.isArray(out.versions)) {
      out.versions = out.versions.map((v) => {
        if (!v || typeof v !== "object") return v;
        const copy = { ...v };
        const urlRaw =
          copy.file_url ?? copy.fileUrl ?? copy.path ?? copy.url ?? null;
        copy.file_url = urlRaw ? ensureFullUrl(urlRaw) : null;
        copy.file_name =
          copy.file_name ||
          copy.filename ||
          extractFilenameFromUrl(copy.file_url);
        return copy;
      });
    }

    return out;
  };

  const processResponseData = (raw) => {
    if (!raw && raw !== 0) return raw;

    // Envelope with data array (common)
    if (raw && typeof raw === "object" && Array.isArray(raw.data)) {
      const mapped = raw.data.map((it) => attachDocUrlsToForm(it));
      return { ...raw, data: mapped };
    }

    // raw is array of forms
    if (Array.isArray(raw)) {
      return raw.map((it) => attachDocUrlsToForm(it));
    }

    // single object
    if (raw && typeof raw === "object") {
      return attachDocUrlsToForm(raw);
    }

    return raw;
  };

  // helpers
  function buildFormData(payload = {}, file = null) {
    const fd = new FormData();
    Object.entries(payload).forEach(([k, v]) => {
      if (v === undefined || v === null) return;
      if (typeof v === "object") {
        // send objects as JSON strings (matches many backend expectations)
        fd.append(k, JSON.stringify(v));
      } else {
        fd.append(k, String(v));
      }
    });
    if (file) {
      // support 'file' or 'form_file' naming — backend accepts 'file' or 'form_file'
      fd.append("file", file);
      fd.append("form_file", file);
    }
    return fd;
  }

  // LIST
  async function listForms() {
    setListLoading(true);
    setError(null);
    try {
      const res = await API.get("/api/v1/forms");
      const data = res.data ?? res;
      const payload = data?.data ?? data;
      const processed = processResponseData(payload);
      setListLoading(false);
      return processed;
    } catch (err) {
      setListLoading(false);
      handleError(err, "Failed to load forms");
      throw err;
    }
  }

  // MY
  async function myForms() {
    setListLoading(true);
    setError(null);
    try {
      const res = await API.get("/api/v1/forms/my");
      const data = res.data ?? res;
      const payload = data?.data ?? data;
      const processed = processResponseData(payload);
      setListLoading(false);
      return processed;
    } catch (err) {
      setListLoading(false);
      handleError(err, "Failed to load your forms");
      throw err;
    }
  }

  // SEARCH
  async function searchForms(q = "") {
    if (!q || q.trim() === "") {
      throw new Error("Search query required");
    }
    setListLoading(true);
    setError(null);
    try {
      const res = await API.get("/api/v1/forms/search", {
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

  // GET single
  async function getForm(id) {
    if (!id) throw new Error("Missing form id");
    setLoading(true);
    setError(null);
    try {
      const res = await API.get(`/api/v1/forms/${encodeURIComponent(id)}`);
      const data = res.data ?? res;
      const payload = data?.data ?? data;
      const processed = processResponseData(payload);
      setLoading(false);
      return processed;
    } catch (err) {
      setLoading(false);
      handleError(err, "Failed to fetch form");
      throw err;
    }
  }

  // CREATE
  async function createForm(payload = {}, file = null, opts = {}) {
    setLoading(true);
    setError(null);
    setSuccess(null);
    setUploadProgress(0);
    try {
      let res;
      if (file) {
        const fd = buildFormData(payload, file);
        res = await API.post("/api/v1/forms", fd, {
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
        // send as JSON (backend accepts JSON create when file_url is provided)
        res = await API.post("/api/v1/forms", payload, {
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

  // UPDATE
  async function updateForm(id, payload = {}, file = null, opts = {}) {
    if (!id) throw new Error("Missing form id");
    setLoading(true);
    setError(null);
    setSuccess(null);
    setUploadProgress(0);
    try {
      const url = `/api/v1/forms/${encodeURIComponent(id)}`;
      let res;
      if (file) {
        const fd = buildFormData(payload, file);
        // backend often expects _method=PUT when using form-data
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

  // DELETE
  async function deleteForm(id) {
    if (!id) throw new Error("Missing form id");
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await API.delete(`/api/v1/forms/${encodeURIComponent(id)}`);
      const data = res.data ?? res;
      setLoading(false);
      setSuccess(data?.message || "Deleted");
      return data?.data ?? data;
    } catch (err) {
      setLoading(false);
      handleError(err, "Delete failed");
      throw err;
    }
  }

  // BULK DELETE
  async function bulkDelete(ids = []) {
    if (!Array.isArray(ids) || ids.length === 0)
      throw new Error("No ids provided");
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await Promise.all(ids.map((id) => deleteForm(id)));
      setLoading(false);
      setSuccess(`${ids.length} forms deleted`);
      return true;
    } catch (err) {
      setLoading(false);
      handleError(err, "Bulk delete failed");
      throw err;
    }
  }

  return {
    // operations
    listForms,
    myForms,
    searchForms,
    getForm,
    createForm,
    updateForm,
    deleteForm,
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
