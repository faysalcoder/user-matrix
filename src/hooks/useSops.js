// src/hooks/useSops.js
import { useState, useCallback } from "react";
import api from "../api/axios";

/**
 * useSops hook
 *
 * - Manages sops, sop_files, wings, subwings
 * - Supports FormData updates by POST with _method=PUT (PHP-friendly)
 * - Does NOT set Content-Type for FormData (browser sets boundary)
 */
export default function useSops() {
  // sops list
  const [sops, setSops] = useState([]);
  const [total, setTotal] = useState(0);
  const [loadingList, setLoadingList] = useState(false);
  const [errorList, setErrorList] = useState(null);

  // single sop operations
  const [loadingOp, setLoadingOp] = useState(false);
  const [errorOp, setErrorOp] = useState(null);

  // wings & subwings
  const [wings, setWings] = useState([]);
  const [wingsTotal, setWingsTotal] = useState(0);
  const [subwings, setSubwings] = useState({});
  const [loadingWings, setLoadingWings] = useState(false);
  const [errorWings, setErrorWings] = useState(null);

  // base url helper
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

  const extractFileInfo = (item) => {
    // normalize file/url fields to doc_name/doc_url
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
    ];

    let docName = null;
    let docUrl = null;

    // nested doc object
    if (item.doc && typeof item.doc === "object") {
      docName = item.doc.name || item.doc.filename || docName;
      docUrl = item.doc.url || item.doc.path || docUrl;
    }

    // scan keys
    for (const k of nameKeys) {
      if (!docName && item[k]) docName = item[k];
    }
    for (const k of urlKeys) {
      if (!docUrl && item[k]) docUrl = item[k];
    }

    // fallback: attachment object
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

  const attachFileUrls = (item) => {
    // attaches doc_name/doc_url to SOP or SopFile item
    if (!item || typeof item !== "object") return item;
    const { doc_name, doc_url } = extractFileInfo(item);
    const out = { ...item };
    if (doc_name && !out.doc_name) out.doc_name = doc_name;
    if (doc_url && !out.doc_url) out.doc_url = doc_url;

    // fallback to file_url or file fields
    if (!out.doc_url) {
      const fallbackKeys = ["file_url", "fileUrl", "file", "path", "url"];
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

    // If item has files array, attach file urls to every child
    if (Array.isArray(out.files)) {
      out.files = out.files.map((f) => attachFileUrls(f));
    }

    if (out.latest_file) {
      out.latest_file = attachFileUrls(out.latest_file);
    }

    return out;
  };

  const normalizeList = (res) => {
    const payload = res?.data ?? res;
    if (!payload) return { items: [], total: 0 };
    // payload.data array
    if (payload && Array.isArray(payload.data)) {
      return {
        items: payload.data,
        total:
          typeof payload.total === "number"
            ? payload.total
            : payload.data.length,
      };
    }
    // direct array
    if (Array.isArray(payload)) {
      return { items: payload, total: payload.length };
    }
    // nested payload.data.data (some APIs)
    if (payload && payload.data && Array.isArray(payload.data.data)) {
      return {
        items: payload.data.data,
        total:
          typeof payload.data.total === "number"
            ? payload.data.total
            : payload.data.data.length,
      };
    }
    // single object but list implied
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
  // Sops
  // -------------------------
  const fetchSops = useCallback(async (params = {}) => {
    setLoadingList(true);
    setErrorList(null);
    try {
      const res = await api.get("/api/v1/sops", { params });
      const norm = normalizeList(res);
      const items = (norm.items || []).map((it) => attachFileUrls(it));
      setSops(items);
      setTotal(norm.total);
      setLoadingList(false);
      return items;
    } catch (err) {
      setErrorList(err);
      setLoadingList(false);
      throw err;
    }
  }, []);

  const getSop = useCallback(async (id) => {
    setLoadingOp(true);
    setErrorOp(null);
    try {
      const res = await api.get(`/api/v1/sops/${id}`);
      const raw = res?.data ?? res;
      const sop = Array.isArray(raw) ? raw[0] || null : raw;
      const normalized = attachFileUrls(sop);
      setLoadingOp(false);
      return normalized;
    } catch (err) {
      setErrorOp(err);
      setLoadingOp(false);
      throw err;
    }
  }, []);

  /**
   * Create SOP
   * payload can be:
   *  - FormData (for file upload)
   *  - plain object { title, wing_id, subw_id, visibility, version?, file_url? }
   */
  const createSop = useCallback(async (payload) => {
    setLoadingOp(true);
    setErrorOp(null);
    try {
      const isForm = payload instanceof FormData;
      const config = isForm ? {} : {};
      const res = await api.post("/api/v1/sops", payload, config);
      const created = normalizeSingle(res) || (res?.data ?? res);
      const withUrls = attachFileUrls(created);
      if (withUrls && withUrls.id) {
        setSops((prev) => {
          const filtered = prev.filter((s) => s.id !== withUrls.id);
          return [withUrls, ...filtered];
        });
        setTotal((prev) => (typeof prev === "number" ? prev + 1 : 1));
      }
      setLoadingOp(false);
      return withUrls;
    } catch (err) {
      setErrorOp(err);
      setLoadingOp(false);
      throw err;
    }
  }, []);

  /**
   * Update SOP
   * payload can be FormData (with file) or plain object
   * For FormData we POST with ?_method=PUT and append _method=PUT in the body (so PHP receives $_POST and $_FILES)
   */
  const updateSop = useCallback(async (id, payload) => {
    setLoadingOp(true);
    setErrorOp(null);
    try {
      const isForm = payload instanceof FormData;

      if (isForm) {
        // ensure method override
        if (typeof payload.append === "function")
          payload.append("_method", "PUT");
        const res = await api.post(`/api/v1/sops/${id}?_method=PUT`, payload);
        const updated = normalizeSingle(res) || (res?.data ?? res);
        const withUrls = attachFileUrls(updated);
        if (withUrls && withUrls.id) {
          setSops((prev) =>
            prev.map((s) => (s.id === withUrls.id ? { ...s, ...withUrls } : s)),
          );
        }
        setLoadingOp(false);
        return withUrls;
      } else {
        const res = await api.put(`/api/v1/sops/${id}`, payload);
        const updated = normalizeSingle(res) || (res?.data ?? res);
        const withUrls = attachFileUrls(updated);
        if (withUrls && withUrls.id) {
          setSops((prev) =>
            prev.map((s) => (s.id === withUrls.id ? { ...s, ...withUrls } : s)),
          );
        }
        setLoadingOp(false);
        return withUrls;
      }
    } catch (err) {
      setErrorOp(err);
      setLoadingOp(false);
      throw err;
    }
  }, []);

  const deleteSop = useCallback(async (id) => {
    setLoadingOp(true);
    setErrorOp(null);
    try {
      const res = await api.delete(`/api/v1/sops/${id}`);
      setSops((prev) => prev.filter((s) => s.id !== id));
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

  // -------------------------
  // Sop files operations
  // -------------------------
  const fetchSopFiles = useCallback(async (sopId, params = {}) => {
    setLoadingOp(true);
    setErrorOp(null);
    try {
      const res = await api.get(`/api/v1/sops/${sopId}/files`, { params });
      const payload = res?.data ?? res;
      // controller returns sop meta + files in files() - we want returned sop object
      const norm =
        payload && payload.files
          ? payload.files
          : Array.isArray(payload)
            ? payload
            : [];
      const files = norm.map((f) => attachFileUrls(f));
      setLoadingOp(false);
      return files;
    } catch (err) {
      setErrorOp(err);
      setLoadingOp(false);
      throw err;
    }
  }, []);

  const getLatestFile = useCallback(async (sopId) => {
    setLoadingOp(true);
    setErrorOp(null);
    try {
      const res = await api.get(`/api/v1/sops/${sopId}/latest-file`);
      const payload = res?.data ?? res;
      // controller returns sop object with latest_file property
      const latest =
        payload && payload.latest_file
          ? attachFileUrls(payload.latest_file)
          : attachFileUrls(payload);
      setLoadingOp(false);
      return latest;
    } catch (err) {
      setErrorOp(err);
      setLoadingOp(false);
      throw err;
    }
  }, []);

  /**
   * Upload a new file for an existing SOP (this will create a new sop_file and bump version on server)
   * - file: File object or FormData (if extra fields provided)
   * - extra: optional object { title, version } (if you want custom version; server will bump if not provided)
   */
  const uploadFileToSop = useCallback(async (sopId, fileOrForm, extra = {}) => {
    setLoadingOp(true);
    setErrorOp(null);
    try {
      let form;
      if (fileOrForm instanceof FormData) {
        form = fileOrForm;
        // append method override for PHP PUT handling (controller accepts POST + _method=PUT)
        if (typeof form.append === "function") form.append("_method", "PUT");
      } else {
        form = new FormData();
        if (fileOrForm instanceof File || (fileOrForm && fileOrForm.name)) {
          form.append("file", fileOrForm);
        } else {
          throw new Error("fileOrForm must be File or FormData");
        }
        if (extra && typeof extra === "object") {
          Object.keys(extra).forEach((k) => {
            if (extra[k] !== undefined && extra[k] !== null)
              form.append(k, extra[k]);
          });
        }
        form.append("_method", "PUT");
      }

      // Use POST with ?_method=PUT to ensure PHP gets files in $_FILES and body in $_POST
      const res = await api.post(`/api/v1/sops/${sopId}?_method=PUT`, form);
      const updated = normalizeSingle(res) || (res?.data ?? res);
      const withUrls = attachFileUrls(updated);
      if (withUrls && withUrls.id) {
        setSops((prev) =>
          prev.map((s) => (s.id === withUrls.id ? { ...s, ...withUrls } : s)),
        );
      }
      setLoadingOp(false);
      return withUrls;
    } catch (err) {
      setErrorOp(err);
      setLoadingOp(false);
      throw err;
    }
  }, []);

  // -------------------------
  // Wings & Subwings
  // -------------------------
  const fetchWings = useCallback(async (params = {}) => {
    setLoadingWings(true);
    setErrorWings(null);
    try {
      const res = await api.get("/api/v1/wings", { params });
      const norm = normalizeList(res);
      setWings(norm.items || []);
      setWingsTotal(norm.total || norm.items.length || 0);
      setLoadingWings(false);
      return norm.items || [];
    } catch (err) {
      setErrorWings(err);
      setLoadingWings(false);
      throw err;
    }
  }, []);

  const fetchSubwings = useCallback(async (wingId, params = {}) => {
    // caching by wingId in subwings map
    if (!wingId) return [];
    try {
      const res = await api.get(`/api/v1/wings/${wingId}/subwings`, { params });
      const norm = normalizeList(res);
      setSubwings((prev) => ({ ...prev, [wingId]: norm.items || [] }));
      return norm.items || [];
    } catch (err) {
      throw err;
    }
  }, []);

  // -------------------------
  // Utility: sync files version on server
  // -------------------------
  const syncFilesVersion = useCallback(async (sopId) => {
    if (!sopId) throw new Error("sopId required");
    try {
      const res = await api.post(`/api/v1/sops/${sopId}/sync-files-version`);
      return res.data ?? res;
    } catch (err) {
      throw err;
    }
  }, []);

  // -------------------------
  // Public API (returned)
  // -------------------------
  return {
    // sops list
    sops,
    total,
    loadingList,
    errorList,
    fetchSops,
    setSops,
    setTotal,

    // single operations
    loadingOp,
    errorOp,
    getSop,
    createSop,
    updateSop,
    deleteSop,

    // files
    fetchSopFiles,
    getLatestFile,
    uploadFileToSop,

    // wings & subwings
    wings,
    wingsTotal,
    fetchWings,
    subwings,
    fetchSubwings,
    loadingWings,
    errorWings,

    // misc
    syncFilesVersion,
  };
}
