// src/hooks/useUser.js
import { useCallback, useState } from "react";
import API from "../api/axios";

/**
 * useUser hook
 *
 * - fetchUsers(params)
 * - fetchUser(id)
 * - fetchMe()
 * - updateUser(id, { data, file, opts })  // use POST + ?_method=PUT for multipart
 * - changePassword(payload)
 *
 * Important: PHP does not populate $_FILES for PUT multipart requests.
 * Therefore we ALWAYS send FormData uploads using POST + method-override (query by default),
 * and only use PUT for plain JSON updates (no file).
 */
export default function useUser() {
  // data
  const [users, setUsers] = useState([]);
  const [user, setUser] = useState(null);

  // list state
  const [listLoading, setListLoading] = useState(false);

  // single user state
  const [loading, setLoading] = useState(false);

  // update state
  const [updating, setUpdating] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // password change state
  const [changingPassword, setChangingPassword] = useState(false);

  // general status
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const clearStatus = useCallback(() => {
    setError(null);
    setSuccess(null);
    setUploadProgress(0);
    setLoading(false);
    setListLoading(false);
    setUpdating(false);
    setChangingPassword(false);
  }, []);

  // ---------- fetch list ----------
  const fetchUsers = useCallback(async (params = { limit: 100, offset: 0 }) => {
    setListLoading(true);
    setError(null);
    try {
      const res = await API.get("/api/v1/users", { params });
      const payload = res?.data ?? res;
      const arr =
        (payload &&
          payload.data &&
          Array.isArray(payload.data) &&
          payload.data) ||
        (payload &&
          payload.users &&
          Array.isArray(payload.users) &&
          payload.users) ||
        (Array.isArray(payload) && payload) ||
        (payload && Array.isArray(payload.data) ? payload.data : []) ||
        [];
      setUsers(arr);
      setListLoading(false);
      return payload;
    } catch (err) {
      setListLoading(false);
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Failed to fetch users";
      setError(msg);
      throw err;
    }
  }, []);

  // ---------- NEW: fetch only active users ----------
  const fetchActiveUsers = useCallback(
    async (params = { limit: 100, offset: 0 }) => {
      setListLoading(true);
      setError(null);
      try {
        // Always add status=active to the params
        const fetchParams = {
          ...params,
          status: "active",
        };

        const res = await API.get("/api/v1/users", { params: fetchParams });
        const payload = res?.data ?? res;
        const arr =
          (payload &&
            payload.data &&
            Array.isArray(payload.data) &&
            payload.data) ||
          (payload &&
            payload.users &&
            Array.isArray(payload.users) &&
            payload.users) ||
          (Array.isArray(payload) && payload) ||
          (payload && Array.isArray(payload.data) ? payload.data : []) ||
          [];
        setUsers(arr);
        setListLoading(false);
        return payload;
      } catch (err) {
        setListLoading(false);
        const msg =
          err?.response?.data?.message ||
          err?.response?.data?.error ||
          err?.message ||
          "Failed to fetch active users";
        setError(msg);
        throw err;
      }
    },
    []
  );

  // ---------- fetch single user by id ----------
  const fetchUser = useCallback(async (id) => {
    if (!id) {
      const err = new Error("Missing user id");
      setError(err.message);
      throw err;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await API.get(`/api/v1/users/${encodeURIComponent(id)}`);
      const payload = res?.data ?? res;
      const u =
        (payload && payload.data && payload.data.id && payload.data) ||
        (payload && payload.user && payload.user.id && payload.user) ||
        (payload && payload.id && payload) ||
        null;
      setUser(u);
      setLoading(false);
      return payload;
    } catch (err) {
      setLoading(false);
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Failed to fetch user";
      setError(msg);
      throw err;
    }
  }, []);

  // ---------- fetch currently authenticated user (/api/v1/auth/me) ----------
  const fetchMe = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await API.get("/api/v1/auth/me");
      const payload = res?.data ?? res;
      const u =
        (payload && payload.data && payload.data.id && payload.data) ||
        (payload && payload.user && payload.user.id && payload.user) ||
        (payload && payload.id && payload) ||
        null;
      setUser(u);
      setLoading(false);
      return payload;
    } catch (err) {
      setLoading(false);
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Failed to fetch authenticated user";
      setError(msg);
      throw err;
    }
  }, []);

  /**
   * updateUser(id, dataOrPayload = {}, fileArg = null, optsArg = {})
   *
   * Supports:
   *  - updateUser(id, { data, file, opts })
   *  - updateUser(id, dataObject, file, opts)
   *
   * opts:
   *  - methodOverride: "query" | "header"  (default: "query")
   *  - onUploadProgress: fn
   *  - debug: boolean
   *
   * IMPORTANT: For multipart uploads we send POST + ?_method=PUT (query) by default,
   * because PHP populates $_FILES only for POST requests.
   */
  const updateUser = useCallback(
    async (id, dataOrPayload = {}, fileArg = null, optsArg = {}) => {
      if (!id) {
        const err = new Error("Missing user id for update");
        setError(err.message);
        throw err;
      }

      // normalize args
      let data = {};
      let file = null;
      let opts = {};
      if (
        dataOrPayload &&
        typeof dataOrPayload === "object" &&
        (dataOrPayload.hasOwnProperty("data") ||
          dataOrPayload.hasOwnProperty("file") ||
          dataOrPayload.hasOwnProperty("opts"))
      ) {
        data = dataOrPayload.data ?? {};
        file = dataOrPayload.file ?? null;
        opts = dataOrPayload.opts ?? {};
      } else {
        data = dataOrPayload ?? {};
        file = fileArg ?? null;
        opts = optsArg ?? {};
      }

      opts.methodOverride = opts.methodOverride || "query";

      setUpdating(true);
      setError(null);
      setSuccess(null);
      setUploadProgress(0);

      const baseUrl = `/api/v1/users/${encodeURIComponent(id)}`;

      if (opts.debug) {
        // eslint-disable-next-line no-console
        console.debug("[useUser] updateUser start:", { id, data, file, opts });
      }

      try {
        let res;

        // If there's a file — always use multipart via POST + method-override (do NOT attempt PUT multipart)
        if (file) {
          // build FormData
          const fd = new FormData();
          Object.entries(data || {}).forEach(([k, v]) => {
            if (v === undefined || v === null) return;
            if (typeof v === "object") {
              try {
                fd.append(k, JSON.stringify(v));
              } catch {
                fd.append(k, String(v));
              }
            } else {
              fd.append(k, String(v));
            }
          });
          // attach file field name the controller expects
          fd.append("profile_img", file);

          const configBase = {
            onUploadProgress: (ev) => {
              const loaded = ev.loaded || 0;
              const total = ev.total || 0;
              const pct = total ? Math.round((loaded / total) * 100) : 0;
              setUploadProgress(pct);
              if (typeof opts.onUploadProgress === "function") {
                opts.onUploadProgress({ loaded, total, percent: pct });
              }
            },
            headers: {}, // don't set Content-Type for FormData - let browser set boundary
          };

          // Primary: POST with query override ?_method=PUT
          try {
            const postUrl = `${baseUrl}?_method=PUT`;
            if (opts.debug) {
              // eslint-disable-next-line no-console
              console.debug(
                "[useUser] trying POST with query override:",
                postUrl
              );
            }
            res = await API.post(postUrl, fd, configBase);
          } catch (errPostQuery) {
            if (opts.debug) {
              // eslint-disable-next-line no-console
              console.debug(
                "[useUser] POST ?_method failed:",
                errPostQuery?.response?.status,
                errPostQuery?.response?.data || errPostQuery.message
              );
            }
            // If configured to try header override, attempt that
            if (opts.methodOverride === "header" || opts.tryHeaderFallback) {
              try {
                const cfgHeader = {
                  ...configBase,
                  headers: { "X-HTTP-Method-Override": "PUT" },
                };
                if (opts.debug) {
                  // eslint-disable-next-line no-console
                  console.debug(
                    "[useUser] trying POST with X-HTTP-Method-Override header:",
                    baseUrl
                  );
                }
                res = await API.post(baseUrl, fd, cfgHeader);
              } catch (errPostHeader) {
                if (opts.debug) {
                  // eslint-disable-next-line no-console
                  console.debug(
                    "[useUser] POST header override failed:",
                    errPostHeader?.response?.status,
                    errPostHeader?.response?.data || errPostHeader.message
                  );
                }
                // rethrow the last error so caller sees it
                throw errPostHeader;
              }
            } else {
              // rethrow original error
              throw errPostQuery;
            }
          }
        } else {
          // No file — use JSON PUT (normal path)
          res = await API.put(baseUrl, data, {
            headers: { "Content-Type": "application/json" },
          });
        }

        const payload = res?.data ?? res;
        setSuccess((payload && payload.message) || "User updated");

        const returnedUser =
          (payload && payload.user) || (payload && payload.data) || payload;
        if (returnedUser && returnedUser.id) {
          setUser(returnedUser);
        }

        setUpdating(false);
        setTimeout(() => setUploadProgress(0), 300);
        return payload;
      } catch (err) {
        setUpdating(false);
        const msg =
          err?.response?.data?.message ||
          err?.response?.data?.error ||
          err?.message ||
          "Update failed";
        setError(msg);
        throw err;
      }
    },
    []
  );

  // ---------- change password ----------
  const changePassword = useCallback(async (payload) => {
    setError(null);
    setSuccess(null);
    setChangingPassword(true);
    try {
      const res = await API.post("/api/v1/auth/change-password", payload, {
        headers: { "Content-Type": "application/json" },
      });
      const r = res?.data ?? res;
      setSuccess(r?.message || "Password changed");
      setChangingPassword(false);
      return r;
    } catch (err) {
      setChangingPassword(false);
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Change password failed";
      setError(msg);
      throw err;
    }
  }, []);

  return {
    // data
    users,
    user,
    setUsers,
    setUser,

    // loaders
    fetchUsers,
    fetchActiveUsers, // NEW: Add this to return
    listLoading,

    fetchUser,
    fetchMe,
    loading,

    // update actions
    updateUser,
    updating,
    uploadProgress,

    // password
    changePassword,
    changingPassword,

    // status
    error,
    success,
    clearStatus,
  };
}
