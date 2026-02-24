// src/hooks/useSubwing.js
import { useCallback, useEffect, useRef, useState } from "react";
import API from "../api/axios";

/**
 * Minimal useSubwing hook
 * - fetchSubwings(params) -> sets `subwings`
 * - listByWing(wingId, params) -> sets `subwings`
 * - getSubwing(id) -> returns single subwing
 * - createSubwing(payload), updateSubwing(id, payload), deleteSubwing(id)
 *
 * Simple states: listLoading, loading, error, success, subwings
 */

export default function useSubwing() {
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const [subwings, setSubwings] = useState([]);
  const [listLoading, setListLoading] = useState(false);
  const [loading, setLoading] = useState(false); // for single-item or actions
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const clearStatus = useCallback(() => {
    if (!mountedRef.current) return;
    setError(null);
    setSuccess(null);
  }, []);

  const _extractArray = (res) => {
    const d = res?.data ?? res;
    if (Array.isArray(d)) return d;
    if (Array.isArray(d?.data)) return d.data;
    if (Array.isArray(d?.subwings)) return d.subwings;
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

  const fetchSubwings = useCallback(async (params = {}) => {
    setListLoading(true);
    setError(null);
    try {
      const res = await API.get("/api/v1/subwings", { params });
      const arr = _extractArray(res);
      if (mountedRef.current) {
        setSubwings(arr);
        setListLoading(false);
      }
      return arr;
    } catch (err) {
      if (mountedRef.current) {
        setError(err?.response?.data?.message || err?.message || String(err));
        setListLoading(false);
      }
      throw err;
    }
  }, []);

  const listByWing = useCallback(async (wingId, params = {}) => {
    if (wingId === undefined || wingId === null) {
      const e = new Error("Missing wingId");
      setError(e.message);
      throw e;
    }
    setListLoading(true);
    setError(null);
    try {
      const res = await API.get(
        `/api/v1/wings/${encodeURIComponent(wingId)}/subwings`,
        { params }
      );
      const arr = _extractArray(res);
      if (mountedRef.current) {
        setSubwings(arr);
        setListLoading(false);
      }
      return arr;
    } catch (err) {
      if (mountedRef.current) {
        setError(err?.response?.data?.message || err?.message || String(err));
        setListLoading(false);
      }
      throw err;
    }
  }, []);

  const getSubwing = useCallback(async (id) => {
    if (id === undefined || id === null) {
      const e = new Error("Missing id");
      setError(e.message);
      throw e;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await API.get(`/api/v1/subwings/${encodeURIComponent(id)}`);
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

  const createSubwing = useCallback(async (payload = {}) => {
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await API.post("/api/v1/subwings", payload, {
        headers: { "Content-Type": "application/json" },
      });
      const created = _extractObject(res);
      if (mountedRef.current) {
        setSubwings((prev) =>
          Array.isArray(prev) ? [created, ...prev] : [created]
        );
        setSuccess("Created");
        setLoading(false);
      }
      return created;
    } catch (err) {
      if (mountedRef.current) {
        setError(err?.response?.data?.message || err?.message || String(err));
        setLoading(false);
      }
      throw err;
    }
  }, []);

  const updateSubwing = useCallback(async (id, payload = {}) => {
    if (id === undefined || id === null) {
      const e = new Error("Missing id");
      setError(e.message);
      throw e;
    }
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await API.put(
        `/api/v1/subwings/${encodeURIComponent(id)}`,
        payload,
        {
          headers: { "Content-Type": "application/json" },
        }
      );
      const updated = _extractObject(res);
      if (mountedRef.current) {
        setSubwings((prev) =>
          Array.isArray(prev)
            ? prev.map((s) =>
                String(s?.id) === String(updated?.id) ? updated : s
              )
            : prev
        );
        setSuccess("Updated");
        setLoading(false);
      }
      return updated;
    } catch (err) {
      if (mountedRef.current) {
        setError(err?.response?.data?.message || err?.message || String(err));
        setLoading(false);
      }
      throw err;
    }
  }, []);

  const deleteSubwing = useCallback(async (id) => {
    if (id === undefined || id === null) {
      const e = new Error("Missing id");
      setError(e.message);
      throw e;
    }
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await API.delete(
        `/api/v1/subwings/${encodeURIComponent(id)}`
      );
      const payload = res?.data ?? res;
      if (mountedRef.current) {
        setSubwings((prev) =>
          Array.isArray(prev)
            ? prev.filter((s) => String(s?.id) !== String(id))
            : prev
        );
        setSuccess(payload?.message || "Deleted");
        setLoading(false);
      }
      return payload;
    } catch (err) {
      if (mountedRef.current) {
        setError(err?.response?.data?.message || err?.message || String(err));
        setLoading(false);
      }
      throw err;
    }
  }, []);

  const getSubwings = useCallback(() => subwings, [subwings]);

  return {
    // data
    subwings,
    setSubwings,
    getSubwings,

    // list
    fetchSubwings,
    listByWing,
    listLoading,

    // single
    getSubwing,
    loading,

    // actions
    createSubwing,
    updateSubwing,
    deleteSubwing,

    // status
    error,
    success,
    clearStatus,
  };
}
