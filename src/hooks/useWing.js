// src/hooks/useWing.js
import { useCallback, useEffect, useRef, useState } from "react";
import API from "../api/axios";

/**
 * Minimal useWing hook
 * - listWings(params) -> sets `wings`
 * - getWing(id) -> returns single wing
 * - createWing(payload, iconFile?) -> supports optional file via FormData
 * - updateWing(id, payload, iconFile?) -> supports optional file via FormData
 * - deleteWing(id)
 *
 * Simple states: loading, saving, error, success, uploadProgress
 */

export default function useWing() {
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const [wings, setWings] = useState([]);
  const [loading, setLoading] = useState(false); // for fetch/get
  const [saving, setSaving] = useState(false); // for create/update/delete
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);

  const clearStatus = useCallback(() => {
    if (!mountedRef.current) return;
    setError(null);
    setSuccess(null);
    setUploadProgress(0);
  }, []);

  const _extractArray = (res) => {
    const d = res?.data ?? res;
    if (Array.isArray(d)) return d;
    if (Array.isArray(d?.data)) return d.data;
    if (Array.isArray(d?.items)) return d.items;
    return [];
  };

  const _extractObject = (res) => {
    const d = res?.data ?? res;
    if (!d) return null;
    if (Array.isArray(d)) return d[0] ?? null;
    if (typeof d === "object") {
      if (d.data && typeof d.data === "object" && !Array.isArray(d.data))
        return d.data;
      return d;
    }
    return null;
  };

  const listWings = useCallback(async (params = {}) => {
    setLoading(true);
    setError(null);
    try {
      const res = await API.get("/api/v1/wings", { params });
      const arr = _extractArray(res);
      if (mountedRef.current) {
        setWings(arr);
        setLoading(false);
      }
      return arr;
    } catch (err) {
      if (mountedRef.current) {
        setError(err?.response?.data?.message || err?.message || String(err));
        setLoading(false);
      }
      throw err;
    }
  }, []);

  const getWing = useCallback(async (id) => {
    if (id === undefined || id === null) {
      const e = new Error("Missing id");
      setError(e.message);
      throw e;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await API.get(`/api/v1/wings/${encodeURIComponent(id)}`);
      const obj = _extractObject(res);
      if (mountedRef.current) setLoading(false);
      return obj;
    } catch (err) {
      if (mountedRef.current) {
        setError(err?.response?.data?.message || err?.message || String(err));
        setLoading(false);
      }
      throw err;
    }
  }, []);

  const createWing = useCallback(
    async (payload = {}, iconFile = null, opts = {}) => {
      setSaving(true);
      setError(null);
      setSuccess(null);
      setUploadProgress(0);
      try {
        let res;
        if (iconFile) {
          const fd = new FormData();
          Object.entries(payload || {}).forEach(([k, v]) => {
            if (v === undefined) return;
            fd.append(
              k,
              v === null
                ? ""
                : typeof v === "object"
                  ? JSON.stringify(v)
                  : String(v)
            );
          });
          fd.append("icon_file", iconFile);
          res = await API.post("/api/v1/wings", fd, {
            onUploadProgress: (ev) => {
              const pct = ev.total
                ? Math.round((ev.loaded / ev.total) * 100)
                : 0;
              setUploadProgress(pct);
              if (typeof opts.onUploadProgress === "function")
                opts.onUploadProgress(pct);
            },
          });
        } else {
          res = await API.post("/api/v1/wings", payload);
        }
        const created = _extractObject(res);
        if (mountedRef.current) {
          setWings((prev) =>
            Array.isArray(prev) ? [created, ...prev] : [created]
          );
          setSuccess(res?.data?.message || "Created");
          setSaving(false);
          setUploadProgress(0);
        }
        return created;
      } catch (err) {
        if (mountedRef.current) {
          setError(err?.response?.data?.message || err?.message || String(err));
          setSaving(false);
          setUploadProgress(0);
        }
        throw err;
      }
    },
    []
  );

  const updateWing = useCallback(
    async (id, payload = {}, iconFile = null, opts = {}) => {
      if (id === undefined || id === null) {
        const e = new Error("Missing id");
        setError(e.message);
        throw e;
      }
      setSaving(true);
      setError(null);
      setSuccess(null);
      setUploadProgress(0);
      try {
        let res;
        if (iconFile) {
          const fd = new FormData();

          // Append all payload fields properly
          Object.entries(payload || {}).forEach(([k, v]) => {
            if (v === undefined || v === null) return;
            // Convert objects/arrays to JSON strings
            if (typeof v === "object" && !(v instanceof File)) {
              fd.append(k, JSON.stringify(v));
            } else {
              fd.append(k, v);
            }
          });

          fd.append("icon_file", iconFile);

          // IMPORTANT: Use POST with _method=PUT or use PATCH
          // Option 1: Use POST with _method parameter (common for Laravel/PHP)
          fd.append("_method", "PUT");
          res = await API.post(`/api/v1/wings/${encodeURIComponent(id)}`, fd, {
            onUploadProgress: (ev) => {
              const pct = ev.total
                ? Math.round((ev.loaded / ev.total) * 100)
                : 0;
              setUploadProgress(pct);
              if (typeof opts.onUploadProgress === "function")
                opts.onUploadProgress(pct);
            },
          });

          // Option 2: Or use PATCH instead of PUT
          // res = await API.patch(`/api/v1/wings/${encodeURIComponent(id)}`, fd, {
          //   onUploadProgress: (ev) => {
          //     const pct = ev.total
          //       ? Math.round((ev.loaded / ev.total) * 100)
          //       : 0;
          //     setUploadProgress(pct);
          //     if (typeof opts.onUploadProgress === "function")
          //       opts.onUploadProgress(pct);
          //   },
          // });
        } else {
          // For non-file updates, use PUT normally
          res = await API.put(
            `/api/v1/wings/${encodeURIComponent(id)}`,
            payload
          );
        }
        const updated = _extractObject(res);
        if (mountedRef.current) {
          setWings((prev) =>
            Array.isArray(prev)
              ? prev.map((w) =>
                  String(w?.id) === String(updated?.id) ? updated : w
                )
              : prev
          );
          setSuccess(res?.data?.message || "Updated");
          setSaving(false);
          setUploadProgress(0);
        }
        return updated;
      } catch (err) {
        if (mountedRef.current) {
          setError(err?.response?.data?.message || err?.message || String(err));
          setSaving(false);
          setUploadProgress(0);
        }
        throw err;
      }
    },
    []
  );
  const deleteWing = useCallback(async (id) => {
    if (id === undefined || id === null) {
      const e = new Error("Missing id");
      setError(e.message);
      throw e;
    }
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await API.delete(`/api/v1/wings/${encodeURIComponent(id)}`);
      const payload = res?.data ?? res;
      if (mountedRef.current) {
        setWings((prev) =>
          Array.isArray(prev)
            ? prev.filter((w) => String(w?.id) !== String(id))
            : prev
        );
        setSuccess(payload?.message || "Deleted");
        setSaving(false);
      }
      return payload;
    } catch (err) {
      if (mountedRef.current) {
        setError(err?.response?.data?.message || err?.message || String(err));
        setSaving(false);
      }
      throw err;
    }
  }, []);

  const getWings = useCallback(() => wings, [wings]);

  return {
    // data
    wings,
    setWings,
    getWings,

    // state
    loading,
    saving,
    uploadProgress,
    error,
    success,
    clearStatus,

    // actions
    listWings,
    getWing,
    createWing,
    updateWing,
    deleteWing,
  };
}
