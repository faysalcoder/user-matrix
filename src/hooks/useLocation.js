// src/hooks/useLocation.js
import { useCallback, useState } from "react";
import API from "../api/axios";

/**
 * Client options: value = DB enum, label = friendly UI text
 */
export const TYPE_OPTIONS = [
  { value: "office", label: "Head Office" },
  { value: "showroom", label: "Showroom" },
  { value: "franchise", label: "Franchise" },
  { value: "other", label: "Other" },
];

export const STATUS_OPTIONS = [
  { value: "active", label: "Open" }, // DB: active
  { value: "close", label: "Closed" }, // DB: close
  { value: "permanentlyclose", label: "Permanently Closed" }, // DB: permanentlyclose
];

export default function useLocation() {
  const [loading, setLoading] = useState(false); // single op
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState(null);

  const clearStatus = useCallback(() => {
    setError(null);
    setSuccess(null);
  }, []);

  async function listLocations(params = {}) {
    setListLoading(true);
    setListError(null);
    try {
      const res = await API.get("/api/v1/locations", { params });
      const payload = Array.isArray(res.data)
        ? res.data
        : (res.data?.data ?? res.data ?? res);
      setListLoading(false);
      return payload;
    } catch (err) {
      setListLoading(false);
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Failed to load locations";
      setListError(msg);
      throw err;
    }
  }

  async function getLocation(id) {
    if (!id) throw new Error("Missing location id");
    setLoading(true);
    setError(null);
    try {
      const res = await API.get(`/api/v1/locations/${encodeURIComponent(id)}`);
      const payload = res.data ?? res;
      setLoading(false);
      return payload;
    } catch (err) {
      setLoading(false);
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Failed to load location";
      setError(msg);
      throw err;
    }
  }

  async function createLocation(payload) {
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      // ensure we send DB enum strings
      const body = {
        country: payload.country,
        address: payload.address ?? null,
        type: payload.type ?? null, // expect 'office' / 'showroom' / ...
        status: payload.status ?? null, // expect 'active' / 'close' / ...
      };
      const res = await API.post("/api/v1/locations", body, {
        headers: { "Content-Type": "application/json" },
      });
      const r = res.data ?? res;
      setLoading(false);
      setSuccess(r.message || "Location created");
      return r;
    } catch (err) {
      setLoading(false);
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Create location failed";
      setError(msg);
      throw err;
    }
  }

  async function updateLocation(id, payload) {
    if (!id) throw new Error("Missing location id");
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      // server will merge; send partial or full payload with DB values
      const res = await API.put(
        `/api/v1/locations/${encodeURIComponent(id)}`,
        payload,
        {
          headers: { "Content-Type": "application/json" },
        }
      );
      const r = res.data ?? res;
      setLoading(false);
      setSuccess(r.message || "Location updated");
      return r;
    } catch (err) {
      setLoading(false);
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Update location failed";
      setError(msg);
      throw err;
    }
  }

  // PATCH-only status change (sends DB enum value)
  async function updateStatus(id, status) {
    if (!id) throw new Error("Missing location id");
    if (typeof status === "undefined" || status === null)
      throw new Error("Missing status");
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await API.patch(
        `/api/v1/locations/${encodeURIComponent(id)}/status`,
        { status },
        { headers: { "Content-Type": "application/json" } }
      );
      const r = res.data ?? res;
      setLoading(false);
      setSuccess(r.message || "Status updated");
      return r;
    } catch (err) {
      setLoading(false);
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Update status failed";
      setError(msg);
      throw err;
    }
  }

  async function deleteLocation(id) {
    if (!id) throw new Error("Missing location id");
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await API.delete(
        `/api/v1/locations/${encodeURIComponent(id)}`
      );
      const r = res.data ?? res;
      setLoading(false);
      setSuccess(r?.message || "Location deleted");
      return r;
    } catch (err) {
      setLoading(false);
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Delete location failed";
      setError(msg);
      throw err;
    }
  }

  return {
    TYPE_OPTIONS,
    STATUS_OPTIONS,

    // list
    listLocations,
    listLoading,
    listError,

    // single
    loading,
    error,
    success,
    clearStatus,
    getLocation,

    // crud
    createLocation,
    updateLocation,
    updateStatus, // <--- use this for status-only changes
    deleteLocation,
  };
}
