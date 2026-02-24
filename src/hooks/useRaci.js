// src/hooks/useRaci.js
import { useCallback, useState, useRef, useEffect } from "react";
import API from "../api/axios";

/**
 * useRaci hook with automatic overdue detection (real-time)
 *
 * - Precise scheduling for nearest deadline + fallback polling.
 * - Silent auto-update to "Overdue" when deadline passes (skips certain statuses).
 * - When updateItem is called with only a status change, and the task's deadline has passed,
 *   disallow changing the status to "In Progress" or "Not started" and return an error.
 */

export default function useRaci() {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // data
  const [items, setItems] = useState([]);
  const [item, setItem] = useState(null);

  // state flags
  const [loading, setLoading] = useState(false); // generic loader
  const [saving, setSaving] = useState(false); // create/update/delete
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const clearStatus = useCallback(() => {
    if (!mounted.current) return;
    setError(null);
    setSuccess(null);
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
    if (d.data && typeof d.data === "object" && !Array.isArray(d.data))
      return d.data;
    if (d.item && typeof d.item === "object") return d.item;
    if (typeof d === "object" && !Array.isArray(d)) return d;
    return null;
  };

  // --- Auto-overdue helpers ---
  // track ids we've auto-updated during this hook lifetime
  const autoUpdatedRef = useRef(new Set());

  // statuses that should prevent auto-overdue (lowercased)
  const SKIP_STATUS_SET = new Set([
    "on hold",
    "on hold (pending)",
    "complete",
    "completed",
    "archive",
    "archived",
  ]);

  const isSkipStatus = (s) => {
    if (s === undefined || s === null) return false;
    return SKIP_STATUS_SET.has(String(s).trim().toLowerCase());
  };

  // statuses not allowed to be set after deadline has passed
  const FORBIDDEN_AFTER_DEADLINE = new Set([
    "in progress",
    "in-progress",
    "not started",
    "not-started",
    "notstarted",
  ]);

  // Try common deadline keys (adjust if your API uses different names)
  const deadlineKeys = [
    "deadline",
    "due_date",
    "due_at",
    "due",
    "end_date",
    "ends_at",
    "end",
    "deadline_at",
    "dueDate",
  ];

  const parsePossibleDate = (val) => {
    if (val === undefined || val === null || val === "") return null;
    // If numeric (timestamp)
    if (typeof val === "number" && !isNaN(val)) {
      const d = new Date(val);
      if (!isNaN(d)) return d;
    }
    // string -> try Date parse
    const s = String(val).trim();
    if (!s) return null;
    // handle plain integer strings (timestamps)
    if (/^\d{10,}$/.test(s)) {
      const n = Number(s);
      const d = new Date(n);
      if (!isNaN(d)) return d;
    }
    const d = new Date(s);
    if (!isNaN(d)) return d;
    return null;
  };

  const getDeadlineFromItem = (it) => {
    if (!it || typeof it !== "object") return null;
    for (const k of deadlineKeys) {
      const val = it[k];
      if (val !== undefined && val !== null && val !== "") {
        const d = parsePossibleDate(val);
        if (d) return d;
      }
    }
    return null;
  };

  // Ensure a single item becomes Overdue if applicable.
  // This function calls the API directly (silent auto-update) and updates local state.
  const ensureOverdueForItem = useCallback(async (it) => {
    try {
      if (!it || it.id === undefined || it.id === null) return;
      const idStr = String(it.id);

      // already auto-updated in this hook lifetime
      if (autoUpdatedRef.current.has(idStr)) return;

      // if status is already Overdue, mark as processed and skip
      if (
        String(it.status ?? "")
          .trim()
          .toLowerCase() === "overdue"
      ) {
        autoUpdatedRef.current.add(idStr);
        return;
      }

      // if status is one of skip statuses (including complete/archive), do nothing
      if (isSkipStatus(it.status)) return;

      const deadlineDate = getDeadlineFromItem(it);
      if (!deadlineDate) return;

      const now = new Date();
      if (now > deadlineDate) {
        // mark as processed to avoid duplicate attempts
        autoUpdatedRef.current.add(idStr);

        // perform silent API update to set status -> "Overdue"
        try {
          const res = await API.put(
            `/api/v1/raci/${encodeURIComponent(it.id)}`,
            { status: "Overdue" }
          );
          const updated = _extractObject(res);

          if (mounted.current) {
            // update items list
            setItems((prev) =>
              Array.isArray(prev)
                ? prev.map((p) =>
                    String(p?.id) === String(updated?.id) ? updated : p
                  )
                : prev
            );
            // update single item view if it matches
            setItem((prevItem) =>
              prevItem && String(prevItem?.id) === String(updated?.id)
                ? updated
                : prevItem
            );
          }
        } catch (err) {
          // if auto-update fails, allow future attempts by removing from processed set
          console.error(
            "[useRaci] auto-overdue update failed for id",
            it.id,
            err
          );
          autoUpdatedRef.current.delete(idStr);
        }
      }
    } catch (err) {
      console.error("[useRaci] ensureOverdueForItem error:", err);
    }
  }, []);

  const checkAndAutoOverdueForList = useCallback(
    async (list = []) => {
      if (!Array.isArray(list) || list.length === 0) return;
      // Only attempt items that potentially need processing (not skip, not already processed)
      const candidates = list.filter((it) => {
        if (!it || it.id === undefined || it.id === null) return false;
        const idStr = String(it.id);
        if (autoUpdatedRef.current.has(idStr)) return false;
        if (
          String(it.status ?? "")
            .trim()
            .toLowerCase() === "overdue"
        )
          return false;
        if (isSkipStatus(it.status)) return false;
        const dd = getDeadlineFromItem(it);
        return dd && dd <= new Date();
      });

      if (candidates.length === 0) return;

      await Promise.allSettled(
        candidates.map((it) => {
          try {
            return ensureOverdueForItem(it);
          } catch (e) {
            console.error("[useRaci] check list item error:", e);
            return Promise.resolve();
          }
        })
      );
    },
    [ensureOverdueForItem]
  );

  // --- Scheduling helpers (precise timing + fallback poll) ---
  const timeoutRef = useRef(null);
  const intervalRef = useRef(null);

  const clearDeadlineTimeout = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const scheduleNextDeadlineCheck = useCallback(
    (list = []) => {
      clearDeadlineTimeout();
      if (!Array.isArray(list) || list.length === 0) return;

      const now = new Date();
      let minMs = Infinity;
      for (const it of list) {
        if (!it) continue;
        if (isSkipStatus(it.status)) continue;
        const dd = getDeadlineFromItem(it);
        if (!dd) continue;
        const ms = dd.getTime() - now.getTime();
        // only future deadlines considered
        if (ms > 0 && ms < minMs) minMs = ms;
      }

      if (!isFinite(minMs)) return;

      // schedule to run just after the deadline passes (+ 1s)
      const delay = Math.max(0, minMs + 1000);
      timeoutRef.current = setTimeout(() => {
        // re-check the whole list (some items may have been added/updated)
        checkAndAutoOverdueForList(list).catch((e) =>
          console.error("[useRaci] scheduled auto-overdue failed:", e)
        );
        // schedule again (the check above will not automatically re-schedule,
        // so compute next after a short delay to allow items to be set by callers)
        try {
          if (mounted.current) {
            setTimeout(() => {
              scheduleNextDeadlineCheck(items);
            }, 500);
          }
        } catch (err) {
          console.error("[useRaci] scheduling next deadline failed:", err);
        }
      }, delay);
    },
    [checkAndAutoOverdueForList, items]
  );

  // setup periodic fallback poll every 60s
  useEffect(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    intervalRef.current = setInterval(() => {
      checkAndAutoOverdueForList(items).catch((e) =>
        console.error("[useRaci] periodic auto-overdue failed:", e)
      );
    }, 60000); // 60s
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [checkAndAutoOverdueForList, items]);

  // whenever items list changes, run checks immediately and schedule next deadline
  useEffect(() => {
    // immediate check for already-expired items
    checkAndAutoOverdueForList(items).catch((e) =>
      console.error("[useRaci] immediate auto-overdue failed:", e)
    );

    // schedule next deadline-check timeout
    scheduleNextDeadlineCheck(items);

    return () => {
      // clear timeout when effect re-runs/unmounts
      clearDeadlineTimeout();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]); // intentionally depend on items only

  // --- CRUD actions ---
  const fetchList = useCallback(
    async (params = {}) => {
      setLoading(true);
      setError(null);
      try {
        const res = await API.get("/api/v1/raci", { params });
        const arr = _extractArray(res);
        if (mounted.current) {
          setItems(arr);
          setLoading(false);
        }
        // run auto-overdue checks (fire-and-forget) - immediate
        checkAndAutoOverdueForList(arr).catch((e) =>
          console.error("[useRaci] auto-overdue check failed:", e)
        );
        // schedule based on the new list
        scheduleNextDeadlineCheck(arr);
        return arr;
      } catch (err) {
        if (mounted.current) {
          setError(err?.response?.data?.message || err?.message || String(err));
          setLoading(false);
        }
        throw err;
      }
    },
    [checkAndAutoOverdueForList, scheduleNextDeadlineCheck]
  );

  const fetchItem = useCallback(
    async (id) => {
      if (id === undefined || id === null) {
        const e = new Error("Missing id");
        setError(e.message);
        throw e;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await API.get(`/api/v1/raci/${encodeURIComponent(id)}`);
        const obj = _extractObject(res);
        if (mounted.current) {
          setItem(obj);
          setLoading(false);
        }
        // check single item for overdue and auto-update if needed
        ensureOverdueForItem(obj).catch((e) =>
          console.error("[useRaci] auto-overdue single-item check failed:", e)
        );
        return obj;
      } catch (err) {
        if (mounted.current) {
          setError(err?.response?.data?.message || err?.message || String(err));
          setLoading(false);
        }
        throw err;
      }
    },
    [ensureOverdueForItem]
  );

  const createItem = useCallback(
    async (payload = {}) => {
      setSaving(true);
      setError(null);
      setSuccess(null);
      try {
        const res = await API.post("/api/v1/raci", payload);
        const created = _extractObject(res);
        if (mounted.current) {
          setItems((prev) =>
            Array.isArray(prev) ? [created, ...prev] : [created]
          );
          setSuccess("Created");
          setSaving(false);
        }
        // newly created item might already be overdue; check it (fire-and-forget)
        ensureOverdueForItem(created).catch((e) =>
          console.error("[useRaci] auto-overdue check after create failed:", e)
        );
        return created;
      } catch (err) {
        if (mounted.current) {
          setError(err?.response?.data?.message || err?.message || String(err));
          setSaving(false);
        }
        throw err;
      }
    },
    [ensureOverdueForItem]
  );

  /**
   * updateItem - enhanced behavior:
   * - If the caller is attempting to change only the status (payload contains status),
   *   we first fetch the current item (from local state or remote) to check its deadline.
   * - If deadline has passed and the requested status is in FORBIDDEN_AFTER_DEADLINE,
   *   reject the update, set error state and throw an Error.
   * - NEW: if the deadline has passed, also set the task status to "Overdue" via the API
   *   before rejecting, and update local state accordingly. The thrown Error will include
   *   the updated item as `error.updated` so callers can inspect the updated object.
   */
  const updateItem = useCallback(
    async (id, payload = {}) => {
      if (id === undefined || id === null) {
        const e = new Error("Missing id");
        setError(e.message);
        throw e;
      }
      setSaving(true);
      setError(null);
      setSuccess(null);

      try {
        // If payload includes status (explicitly) — check special constraint.
        if (
          payload &&
          Object.prototype.hasOwnProperty.call(payload, "status") &&
          payload.status !== undefined &&
          payload.status !== null
        ) {
          const newStatusStr = String(payload.status).trim().toLowerCase();

          // only perform the extra check if requested status is one of the forbidden ones
          if (FORBIDDEN_AFTER_DEADLINE.has(newStatusStr)) {
            // ALWAYS fetch authoritative current item from API to avoid race with auto-overdue
            let current = null;
            try {
              const res = await API.get(
                `/api/v1/raci/${encodeURIComponent(id)}`
              );
              current = _extractObject(res);
            } catch (e) {
              // couldn't fetch current item: block because we cannot verify deadline — safer to reject.
              const msg =
                "Unable to verify task deadline; status change cancelled.";
              if (mounted.current) {
                setError(msg);
                setSaving(false);
              }
              throw new Error(msg);
            }

            // If we have the current item, check deadline
            if (current) {
              const deadlineDate = getDeadlineFromItem(current);
              if (deadlineDate) {
                const now = new Date();
                if (now > deadlineDate) {
                  // Attempt to set status -> "Overdue" via API before rejecting
                  const idStr = String(id);
                  try {
                    // mark processed to avoid duplicate attempts by other flows
                    autoUpdatedRef.current.add(idStr);

                    const res = await API.put(
                      `/api/v1/raci/${encodeURIComponent(id)}`,
                      { status: "Overdue" }
                    );
                    const updated = _extractObject(res);

                    if (mounted.current) {
                      // update items list immediately so UI reflects the Overdue state
                      setItems((prev) =>
                        Array.isArray(prev)
                          ? prev.map((p) =>
                              String(p?.id) === String(updated?.id)
                                ? updated
                                : p
                            )
                          : prev
                      );
                      // update single item view if it matches
                      setItem((prevItem) =>
                        prevItem && String(prevItem?.id) === String(updated?.id)
                          ? updated
                          : prevItem
                      );
                    }

                    // include localized deadline timestamp (Asia/Dhaka) for clarity
                    const localized = deadlineDate.toLocaleString("en-US", {
                      timeZone: "Asia/Dhaka",
                      year: "numeric",
                      month: "short",
                      day: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    });
                    const msg = `Deadline has already passed, Task was auto-set to "Overdue".`;

                    // set hook-level error and stop saving
                    if (mounted.current) {
                      setError(msg);
                      setSaving(false);
                    }

                    // Throw an error but attach the updated object so caller can use it immediately
                    const thrown = new Error(msg);
                    // attach the updated item for caller inspection
                    try {
                      // non-enumerable attach to keep typical error string tidy
                      Object.defineProperty(thrown, "updated", {
                        value: updated,
                        enumerable: false,
                        configurable: true,
                        writable: false,
                      });
                    } catch (dErr) {
                      // fallback
                      thrown.updated = updated;
                    }
                    throw thrown;
                  } catch (apiErr) {
                    // If auto-update failed, ensure we report properly but still reject the status change
                    console.error(
                      "[useRaci] failed to auto-set Overdue during updateItem:",
                      apiErr
                    );
                    const localized = deadlineDate.toLocaleString("en-US", {
                      timeZone: "Asia/Dhaka",
                      year: "numeric",
                      month: "short",
                      day: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    });
                    const msg = `Deadline has already passed. Status change to "Overdue"`;
                    if (mounted.current) {
                      setError(msg);
                      setSaving(false);
                    }
                    throw new Error(msg);
                  }
                }
              }
            }
          }
        }

        // If checks passed (or payload didn't include status), perform the update
        const res = await API.put(
          `/api/v1/raci/${encodeURIComponent(id)}`,
          payload
        );
        const updated = _extractObject(res);
        if (mounted.current) {
          setItems((prev) =>
            Array.isArray(prev)
              ? prev.map((p) =>
                  String(p?.id) === String(updated?.id) ? updated : p
                )
              : prev
          );
          setItem(updated);
          setSuccess("Updated");
          setSaving(false);
        }
        // After a manual update, run a check to see if we need to auto-mark overdue
        ensureOverdueForItem(updated).catch((e) =>
          console.error("[useRaci] auto-overdue check after update failed:", e)
        );
        return updated;
      } catch (err) {
        if (mounted.current) {
          setError(err?.response?.data?.message || err?.message || String(err));
          setSaving(false);
        }
        throw err;
      }
    },
    [ensureOverdueForItem, items, item]
  );

  const deleteItem = useCallback(async (id) => {
    if (id === undefined || id === null) {
      const e = new Error("Missing id");
      setError(e.message);
      throw e;
    }
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await API.delete(`/api/v1/raci/${encodeURIComponent(id)}`);
      if (mounted.current) {
        setItems((prev) =>
          Array.isArray(prev)
            ? prev.filter((p) => String(p?.id) !== String(id))
            : prev
        );
        setSuccess("Deleted");
        setSaving(false);
      }
      return true;
    } catch (err) {
      if (mounted.current) {
        setError(err?.response?.data?.message || err?.message || String(err));
        setSaving(false);
      }
      throw err;
    }
  }, []);

  /* Role helpers (simple wrappers) */
  const fetchRoles = useCallback(async (raciId) => {
    if (raciId === undefined || raciId === null) {
      const e = new Error("Missing raciId");
      setError(e.message);
      throw e;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await API.get(
        `/api/v1/raci/${encodeURIComponent(raciId)}/roles`
      );
      const arr = _extractArray(res);
      if (mounted.current) setLoading(false);
      return arr;
    } catch (err) {
      if (mounted.current) {
        setError(err?.response?.data?.message || err?.message || String(err));
        setLoading(false);
      }
      throw err;
    }
  }, []);

  const addRole = useCallback(async (payload = {}) => {
    setSaving(true);
    setError(null);
    try {
      const res = await API.post("/api/v1/raci/roles", payload);
      const created = _extractObject(res);
      if (mounted.current) {
        setSaving(false);
      }
      return created;
    } catch (err) {
      if (mounted.current) {
        setError(err?.response?.data?.message || err?.message || String(err));
        setSaving(false);
      }
      throw err;
    }
  }, []);

  const removeRole = useCallback(async (roleId) => {
    if (roleId === undefined || roleId === null) {
      const e = new Error("Missing roleId");
      setError(e.message);
      throw e;
    }
    setSaving(true);
    setError(null);
    try {
      await API.delete(`/api/v1/raci/roles/${encodeURIComponent(roleId)}`);
      if (mounted.current) setSaving(false);
      return true;
    } catch (err) {
      if (mounted.current) {
        setError(err?.response?.data?.message || err?.message || String(err));
        setSaving(false);
      }
      throw err;
    }
  }, []);

  // cleanup on unmount
  useEffect(() => {
    return () => {
      clearDeadlineTimeout();
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    // data
    items,
    item,
    setItems,
    setItem,

    // state
    loading,
    saving,
    error,
    success,
    clearStatus,

    // actions
    fetchList,
    fetchItem,
    createItem,
    updateItem,
    deleteItem,

    // roles
    fetchRoles,
    addRole,
    removeRole,
  };
}
