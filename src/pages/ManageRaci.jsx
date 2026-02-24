// src/pages/ManageRaci.jsx
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import feather from "feather-icons";
import useRaci from "../hooks/useRaci";
import useWing from "../hooks/useWing";
import useSubwing from "../hooks/useSubwing";
import useUser from "../hooks/useUser";
import useAuth from "../hooks/useAuth";

import TaskRow from "../components/raci/TaskRow";
import TaskModal from "../components/raci/TaskModal";
import RolePickerModal from "../components/raci/RolePickerModal";
// NEW IMPORT
import ViewTaskModal from "../components/raci/ViewTaskModal";
import "../styles/raci.css";

/* ---------- small helpers ---------- */
function safeArray(x) {
  if (!x) return [];
  if (Array.isArray(x)) return x;
  if (Array.isArray(x.data)) return x.data;
  if (Array.isArray(x.rows)) return x.rows;
  if (Array.isArray(x.items)) return x.items;
  try {
    const found = Object.values(x).find((v) => Array.isArray(v));
    if (Array.isArray(found)) return found;
  } catch {}
  return [];
}

function normalizeUser(u) {
  if (!u || typeof u !== "object") return null;
  const id =
    u.id ?? u._id ?? u.userId ?? u.uid ?? u.employee_id ?? u.emp ?? null;
  const name =
    u.name ??
    u.fullName ??
    u.full_name ??
    u.username ??
    u.displayName ??
    u.firstName ??
    u.first_name ??
    (id != null ? String(id) : "");
  const profile_img =
    u.profile_img ??
    u.avatar ??
    u.picture ??
    u.photo ??
    u.image ??
    u.profileImage ??
    u.picture_url ??
    u.avatar_url ??
    "";
  return { __raw: u, id: id != null ? String(id) : null, name, profile_img };
}

/* strict role normalizer */
function normalizeRoleEntry(r) {
  if (!r) return null;
  const id = r.id ?? r._id ?? r.role_id ?? null;
  const raci_id = r.raci_id ?? r.raciId ?? r.task_id ?? r.taskId ?? null;
  const role =
    (r.role ?? r.r ?? r.letter ?? "").toString().toUpperCase().slice(0, 1) ||
    null;
  const user_id =
    r.user_id ?? r.userId ?? r.uid ?? r.user ?? r.employee_id ?? r.emp ?? null;
  if (!role || !user_id) return null;
  return {
    id: id != null ? String(id) : null,
    raci_id: raci_id != null ? String(raci_id) : null,
    role: role ? String(role) : null,
    user_id: user_id != null ? String(user_id) : null,
    raw: r,
  };
}

/* dedupe roles array by role+user_id (keeps first occurrence id) */
function dedupeRoles(arr = []) {
  const out = [];
  const seen = new Set();
  for (const r of arr || []) {
    if (!r || !r.role || !r.user_id) continue;
    const key = `${r.role}::${r.user_id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: r.id ?? null,
      raci_id: r.raci_id ?? r.raciId ?? null,
      role: String(r.role).toUpperCase().slice(0, 1),
      user_id: String(r.user_id),
      raw: r.raw ?? r,
    });
  }
  return out;
}

/* ---------- date/time helpers (preserve literal server strings) ---------- */
function extractDateTimeParts(value) {
  if (!value && value !== 0) return { date: "", time: "" };
  const s = String(value).trim();
  if (!s) return { date: "", time: "" };

  const m1 = s.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
  if (m1) {
    return { date: m1[1], time: m1[2].slice(0, 5) };
  }

  const m2 = s.match(/^(\d{4}-\d{2}-\d{2})$/);
  if (m2) return { date: m2[1], time: "" };

  // fallback to Date parse only as last resort (may be timezone shifted)
  const d = new Date(s);
  if (!isNaN(d)) {
    const datePart =
      d.getFullYear().toString().padStart(4, "0") +
      "-" +
      String(d.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(d.getDate()).padStart(2, "0");
    const timePart =
      String(d.getHours()).padStart(2, "0") +
      ":" +
      String(d.getMinutes()).padStart(2, "0");
    return { date: datePart, time: timePart };
  }

  return { date: "", time: "" };
}

/* ---------- normalize task ---------- */
function normalizeTaskRaw(raw) {
  if (!raw) return null;
  const t = { ...raw };

  t.id =
    t.id ?? t._id ?? t.raci_id ?? t.raciId ?? t.task_id ?? t.taskId ?? null;
  if (t.id !== null && t.id !== undefined) t.id = String(t.id);

  const startSource =
    t.start_datetime ?? t.start ?? t.startDate ?? t.start_date ?? null;
  const deadlineSource =
    t.deadline_datetime ??
    t.deadline ??
    t.deadlineDate ??
    t.deadline_date ??
    null;

  const sParts = extractDateTimeParts(startSource);
  const dParts = extractDateTimeParts(deadlineSource);

  t.start_date = t.start_date ? String(t.start_date).slice(0, 10) : sParts.date;
  t.start_time = t.start_time ? String(t.start_time).slice(0, 5) : sParts.time;

  t.deadline_date = t.deadline_date
    ? String(t.deadline_date).slice(0, 10)
    : dParts.date;
  t.deadline_time = t.deadline_time
    ? String(t.deadline_time).slice(0, 5)
    : dParts.time;

  let roles = [];
  if (Array.isArray(t.roles) && t.roles.length) {
    roles = t.roles.map(normalizeRoleEntry).filter(Boolean);
  } else if (Array.isArray(t.assignments) && t.assignments.length) {
    roles = t.assignments.map(normalizeRoleEntry).filter(Boolean);
  } else {
    const convert = [];
    (t.responsible || []).forEach((uid) =>
      convert.push({ id: `r_${uid}`, raci_id: t.id, role: "R", user_id: uid }),
    );
    (t.accountable || []).forEach((uid) =>
      convert.push({ id: `a_${uid}`, raci_id: t.id, role: "A", user_id: uid }),
    );
    (t.consulted || []).forEach((uid) =>
      convert.push({ id: `c_${uid}`, raci_id: t.id, role: "C", user_id: uid }),
    );
    (t.informed || []).forEach((uid) =>
      convert.push({ id: `i_${uid}`, raci_id: t.id, role: "I", user_id: uid }),
    );
    if (convert.length) roles = convert.map(normalizeRoleEntry).filter(Boolean);
  }
  t.roles = dedupeRoles(roles);

  t.wing_id =
    t.wing_id ??
    t.wingId ??
    (typeof t.wing === "object" ? (t.wing.id ?? t.wing._id) : t.wing) ??
    null;
  t.wing_name =
    t.wing_name ??
    t.wingName ??
    (typeof t.wing === "object"
      ? t.wing.name
      : typeof t.wing === "string"
        ? t.wing
        : null) ??
    null;

  t.subwing_id =
    t.subwing_id ??
    t.subwingId ??
    (typeof t.subwing === "object"
      ? (t.subwing.id ?? t.subwing._id)
      : t.subwing) ??
    t.subw_id ??
    null;
  t.subwing_name =
    t.subwing_name ??
    t.subwingName ??
    (typeof t.subwing === "object"
      ? t.subwing.name
      : typeof t.subwing === "string"
        ? t.subwing
        : null) ??
    null;

  if (t.wing_id !== null && t.wing_id !== undefined)
    t.wing_id = String(t.wing_id);
  if (t.subwing_id !== null && t.subwing_id !== undefined)
    t.subwing_id = String(t.subwing_id);

  return t;
}

/* ---------- toasts ---------- */
function useToasts() {
  const [toasts, setToasts] = useState([]);
  const push = (t) => {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const msg = { id, ...t };
    setToasts((s) => [msg, ...s]);
    setTimeout(() => setToasts((s) => s.filter((x) => x.id !== id)), 6000);
    return id;
  };
  const remove = (id) => setToasts((s) => s.filter((x) => x.id !== id));
  return { toasts, push, remove };
}

/* image preloader */
function preloadImage(url, timeoutMs = 5000) {
  return new Promise((resolve) => {
    if (!url) return resolve({ url, ok: false });
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      resolve({ url, ok: false });
    }, timeoutMs);

    const img = new Image();
    img.onload = () => {
      if (!timedOut) {
        clearTimeout(timer);
        if (img.decode) {
          img
            .decode()
            .then(() => resolve({ url, ok: true }))
            .catch(() => resolve({ url, ok: true }));
        } else {
          resolve({ url, ok: true });
        }
      }
    };
    img.onerror = () => {
      if (!timedOut) {
        clearTimeout(timer);
        resolve({ url, ok: false });
      }
    };
    try {
      img.src = url;
    } catch (e) {
      if (!timedOut) {
        clearTimeout(timer);
        resolve({ url, ok: false });
      }
    }
  });
}

/* color helper */
function colorFromString(s = "") {
  let h = 0;
  for (let i = 0; i < (s || "").length; i++)
    h = s.charCodeAt(i) + ((h << 5) - h);
  const c = (h & 0x00ffffff).toString(16).toUpperCase();
  return "#" + ("00000".substring(0, 6 - c.length) + c);
}

/* ---------- ManageRaci component ---------- */
export default function ManageRaci() {
  const raciHook = useRaci();
  const wingHook = useWing();
  const subwingHook = useSubwing();
  const userHook = useUser();
  const { user: authUser } = useAuth() || {};

  const { toasts, push: pushToast, remove: removeToast } = useToasts();

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // state
  const [loadingAll, setLoadingAll] = useState(true);
  const [loadingRoles, setLoadingRoles] = useState(false);
  const [errorAll, setErrorAll] = useState(null);

  const [wings, setWings] = useState([]);
  const [subwings, setSubwings] = useState([]);
  const [users, setUsers] = useState([]);
  const [usersMap, setUsersMap] = useState({});
  const [tasks, setTasks] = useState([]);

  const [filterWing, setFilterWing] = useState("");
  const [filterSubwing, setFilterSubwing] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  const [rolePickerOpen, setRolePickerOpen] = useState(false);
  const [rolePickerTask, setRolePickerTask] = useState(null);
  const [rolePickerLetter, setRolePickerLetter] = useState("R");

  // NEW: State for View Task Modal
  const [viewTaskModalOpen, setViewTaskModalOpen] = useState(false);
  const [viewingTask, setViewingTask] = useState(null);

  const isAdminLike = useMemo(() => {
    const r = authUser?.role;
    return r === 0 || r === 1;
  }, [authUser]);

  const toast = useCallback(
    (msg, t = "info") => {
      if (t === "error") {
        console.error("[RACI] " + msg);
        pushToast({ title: "Error", message: String(msg), type: "error" });
      } else {
        console.log("[RACI] " + msg);
        pushToast({
          title: t === "success" ? "Success" : "Info",
          message: String(msg),
          type: t === "success" ? "success" : "secondary",
        });
      }
    },
    [pushToast],
  );

  /* ---------- loaders ---------- */
  const loadWings = useCallback(async () => {
    if (wingHook && typeof wingHook.listWings === "function") {
      try {
        const r = await wingHook.listWings();
        return safeArray(r);
      } catch (e) {
        console.warn("loadWings error", e?.message || e);
        return [];
      }
    }
    return [];
  }, [wingHook]);

  const loadSubwings = useCallback(async () => {
    if (subwingHook && typeof subwingHook.fetchSubwings === "function") {
      try {
        const r = await subwingHook.fetchSubwings();
        return safeArray(r);
      } catch (e) {
        console.warn("loadSubwings error", e?.message || e);
        return [];
      }
    }
    return [];
  }, [subwingHook]);

  const loadUsers = useCallback(async () => {
    if (userHook && typeof userHook.fetchUsers === "function") {
      try {
        const r = await userHook.fetchUsers();
        const arr = safeArray(r).map(normalizeUser).filter(Boolean);
        const map = {};
        arr.forEach((u) => {
          if (u.id) map[u.id] = u;
        });
        return Object.values(map);
      } catch (e) {
        console.warn("loadUsers error", e?.message || e);
        return [];
      }
    }
    return [];
  }, [userHook]);

  const loadTasks = useCallback(async () => {
    if (raciHook && typeof raciHook.fetchList === "function") {
      try {
        const r = await raciHook.fetchList();
        return safeArray(r);
      } catch (e) {
        console.warn("loadTasks error", e?.message || e);
        return [];
      }
    }
    return [];
  }, [raciHook]);

  /* ---------- loadAll ---------- */
  const loadAll = useCallback(async () => {
    if (!mounted.current) return;
    setLoadingAll(true);
    setErrorAll(null);

    try {
      const [wingsArr, subwingsArr, usersArr, tasksRaw] = await Promise.all([
        loadWings(),
        loadSubwings(),
        loadUsers(),
        loadTasks(),
      ]);

      const normalizedTasks = (safeArray(tasksRaw) || [])
        .map(normalizeTaskRaw)
        .filter(Boolean);

      const wingMap = {};
      (wingsArr || []).forEach(
        (x) => (wingMap[String(x.id ?? x._id ?? x.name ?? x)] = x),
      );
      const subwingMap = {};
      (subwingsArr || []).forEach(
        (x) => (subwingMap[String(x.id ?? x._id ?? x.name ?? x)] = x),
      );

      const tasksWithNames = normalizedTasks.map((t) => {
        const copy = { ...t };
        copy.wing_name =
          copy.wing_name ??
          (copy.wing_id ? (wingMap[String(copy.wing_id)]?.name ?? null) : null);
        copy.subwing_name =
          copy.subwing_name ??
          (copy.subwing_id
            ? (subwingMap[String(copy.subwing_id)]?.name ?? null)
            : null);
        return copy;
      });

      let finalTasks = tasksWithNames;
      if (raciHook && typeof raciHook.fetchRoles === "function") {
        if (mounted.current) setLoadingRoles(true);
        try {
          const promises = tasksWithNames.map(async (t) => {
            if (!t.id) return t;
            try {
              const rr = await raciHook.fetchRoles(t.id);
              const arr = safeArray(rr).map(normalizeRoleEntry).filter(Boolean);
              return { ...t, roles: dedupeRoles(arr) };
            } catch (e) {
              console.warn(
                `fetchRoles failed for task ${t.id}`,
                e?.message || e,
              );
              return t;
            }
          });
          const results = await Promise.all(promises);
          finalTasks = results;
        } finally {
          if (mounted.current) setLoadingRoles(false);
        }
      }

      const normalizedUsers = (usersArr || [])
        .map((u) => (u && u.id ? u : normalizeUser(u)))
        .filter(Boolean);
      const uniqUsersById = {};
      normalizedUsers.forEach((u) => {
        if (u.id) uniqUsersById[u.id] = u;
      });
      const finalUsers = Object.values(uniqUsersById);

      const uniqueUrls = Array.from(
        new Set(
          finalUsers
            .map((u) => (u.profile_img || "").toString().trim())
            .filter(Boolean),
        ),
      );
      const preloadPromises = uniqueUrls.map((url) => preloadImage(url, 5000));
      const preloadResults = await Promise.all(preloadPromises);
      const okSet = new Set(
        preloadResults.filter((r) => r.ok && r.url).map((r) => r.url),
      );

      const map = {};
      const usersWithFlags = finalUsers.map((u) => {
        const url = (u.profile_img || "").toString().trim();
        const imageReady = url ? okSet.has(url) : false;
        const avatar_profile_img = imageReady ? url : "";
        const userObj = {
          id: u.id,
          name: u.name,
          profile_img: avatar_profile_img,
          imageReady,
          __raw: u.__raw ?? u,
        };
        if (userObj.id) map[userObj.id] = userObj;
        return userObj;
      });

      if (mounted.current) {
        setWings(wingsArr || []);
        setSubwings(subwingsArr || []);
        setUsers(usersWithFlags || []);
        setUsersMap(map);
        setTasks(finalTasks || []);
      }
    } catch (err) {
      console.error("ManageRaci.loadAll error:", err?.message || err);
      if (mounted.current) setErrorAll(err?.message || String(err));
    } finally {
      if (mounted.current) setLoadingAll(false);
    }
  }, [loadWings, loadSubwings, loadUsers, loadTasks, raciHook]);

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (feather && typeof feather.replace === "function") feather.replace();
  }, [wings, subwings, users, tasks, toasts]);

  /* ---------- local helpers ---------- */
  const upsertTaskLocally = useCallback((task) => {
    setTasks((prev) => {
      const id = task.id != null ? String(task.id) : null;
      if (!id) return [task, ...(prev || [])];
      const idx = (prev || []).findIndex((p) => String(p.id) === id);
      if (idx >= 0) {
        const copy = prev.slice();
        copy[idx] = { ...copy[idx], ...task };
        return copy;
      }
      return [task, ...(prev || [])];
    });
  }, []);

  const removeTaskLocally = useCallback((id) => {
    setTasks((prev) => (prev || []).filter((t) => String(t.id) !== String(id)));
  }, []);

  function requireAdminToast() {
    const msg = authUser
      ? "Only Admin or Super Admin can perform this action"
      : "Sign in as Admin or Super Admin to perform this action";
    toast(msg, "error");
    return false;
  }

  /* ---------- inline status change (unchanged) ---------- */
  const handleInlineStatusChange = useCallback(
    async (taskId, newStatus) => {
      if (!isAdminLike) {
        requireAdminToast();
        return;
      }
      const t = tasks.find((x) => String(x.id) === String(taskId));
      if (!t) return;
      const prev = t.status;
      upsertTaskLocally({ ...t, status: newStatus });

      try {
        if (raciHook && typeof raciHook.updateItem === "function") {
          const updated = await raciHook.updateItem(taskId, {
            status: newStatus,
          });
          const pick = (v) => {
            if (!v) return v;
            if (Array.isArray(v) && v.length) return v[0];
            if (v.data && Array.isArray(v.data) && v.data.length)
              return v.data[0];
            if (v.data && typeof v.data === "object") return v.data;
            return v;
          };
          const returned = pick(updated) ?? updated;
          const norm =
            returned && typeof returned === "object"
              ? normalizeTaskRaw(returned)
              : null;
          const merged = { ...t };
          if (norm && typeof norm === "object") {
            Object.keys(norm).forEach((k) => {
              const v = norm[k];
              if (
                k === "wing_id" ||
                k === "subwing_id" ||
                k === "wing_name" ||
                k === "subwing_name"
              ) {
                if (v !== null && v !== undefined && String(v) !== "") {
                  merged[k] = v;
                }
              } else {
                merged[k] = v;
              }
            });
          }
          merged.status = newStatus;
          upsertTaskLocally(merged);
          toast("Status updated", "success");
        } else {
          upsertTaskLocally({ ...t, status: prev });
          toast(
            "Update API not available (missing raciHook.updateItem)",
            "error",
          );
        }
      } catch (e) {
        upsertTaskLocally({ ...t, status: prev });
        toast("Failed to change status: " + (e?.message || e), "error");
      }
    },
    [isAdminLike, tasks, raciHook, upsertTaskLocally, toast],
  );

  /* ---------- open/edit ---------- */
  const openNewTask = useCallback(() => {
    if (!isAdminLike) {
      requireAdminToast();
      return;
    }
    setEditingTask({
      id: null,
      title: "",
      wing_id: "",
      subwing_id: "",
      start_date: "",
      start_time: "",
      deadline_date: "",
      deadline_time: "",
      status: "In Progress",
      roles: [],
    });
    setTaskModalOpen(true);
  }, [isAdminLike]);

  const openEditTask = useCallback(
    (task) => {
      if (!isAdminLike) {
        requireAdminToast();
        return;
      }
      const s = extractDateTimeParts(
        task.start_datetime || task.start || task.start_date || "",
      );
      const dd = extractDateTimeParts(
        task.deadline_datetime || task.deadline || "",
      );
      let wing_id = task.wing_id ?? "";
      let subwing_id = task.subwing_id ?? "";
      if (!wing_id && task.wing_name) {
        const f = wings.find(
          (w) =>
            (w.name || "").toString() === (task.wing_name || "").toString(),
        );
        if (f) wing_id = f.id;
      }
      if (!subwing_id && task.subwing_name) {
        const f = subwings.find(
          (s) =>
            (s.name || "").toString() === (task.subwing_name || "").toString(),
        );
        if (f) subwing_id = f.id;
      }

      const normalizedRoles = dedupeRoles(
        (task.roles || []).map(normalizeRoleEntry).filter(Boolean),
      );

      setEditingTask({
        ...task,
        start_date: s.date,
        start_time: s.time,
        deadline_date: dd.date,
        deadline_time: dd.time,
        roles: normalizedRoles,
        wing_id:
          wing_id !== undefined && wing_id !== null ? String(wing_id) : "",
        subwing_id:
          subwing_id !== undefined && subwing_id !== null
            ? String(subwing_id)
            : "",
      });
      setTaskModalOpen(true);
    },
    [wings, subwings, isAdminLike],
  );

  // NEW: Function to open view task modal
  const openViewTask = useCallback((task) => {
    setViewingTask(task);
    setViewTaskModalOpen(true);
  }, []);

  /* ---------- handleSaveTask (STRICT timezone + role sync) ---------- */
  const handleSaveTask = useCallback(
    async (payload) => {
      if (!isAdminLike) {
        requireAdminToast();
        throw new Error("unauthorized");
      }

      // produce naive datetime string "YYYY-MM-DDTHH:mm:00" (no timezone suffix)
      function combine(date, time) {
        if (!date && !time) return null;
        const d = date || "";
        const t = time || "00:00";
        return `${d}T${t}:00`;
      }

      const toSend = { ...payload };
      toSend.start_datetime = combine(payload.start_date, payload.start_time);
      toSend.deadline_datetime = combine(
        payload.deadline_date,
        payload.deadline_time,
      );

      const roleObjs = (payload.roles || []).map((r) => ({
        id: r.id ?? null,
        user_id: r.user_id ?? r.uid ?? r.userId,
        role: String((r.role ?? r.letter ?? "").toUpperCase()).slice(0, 1),
      }));
      const finalRoles = dedupeRoles(roleObjs);
      // We WILL NOT send roles array inside the main update call for updates (to avoid accidental server-side timezone or role handling).
      // We'll manage roles with addRole/removeRole/fallback atomic update after base update.
      toSend.roles = finalRoles;
      toSend.responsible = finalRoles
        .filter((x) => x.role === "R")
        .map((x) => x.user_id);
      toSend.accountable = finalRoles
        .filter((x) => x.role === "A")
        .map((x) => x.user_id);
      toSend.consulted = finalRoles
        .filter((x) => x.role === "C")
        .map((x) => x.user_id);
      toSend.informed = finalRoles
        .filter((x) => x.role === "I")
        .map((x) => x.user_id);

      if (payload.wing_id) toSend.wing_id = payload.wing_id;
      if (payload.subwing_id)
        toSend.subw_id = payload.subwing_id ?? payload.subwing_id;

      const findWingName = (idOrName) => {
        if (!idOrName) return null;
        const byId = wings.find((w) => String(w.id) === String(idOrName));
        if (byId) return byId.name;
        const byName = wings.find((w) => String(w.name) === String(idOrName));
        if (byName) return byName.name;
        return typeof idOrName === "string" ? idOrName : null;
      };
      const findSubwingName = (idOrName) => {
        if (!idOrName) return null;
        const byId = subwings.find((s) => String(s.id) === String(idOrName));
        if (byId) return byId.name;
        const byName = subwings.find(
          (s) => String(s.name) === String(idOrName),
        );
        if (byName) return byName.name;
        return typeof idOrName === "string" ? idOrName : null;
      };

      try {
        let saved;
        if (payload.id) {
          // For update: send base fields (without roles) to avoid race / partial shapes
          const toSendNoRoles = { ...toSend };
          delete toSendNoRoles.roles;
          delete toSendNoRoles.responsible;
          delete toSendNoRoles.accountable;
          delete toSendNoRoles.consulted;
          delete toSendNoRoles.informed;

          if (raciHook && typeof raciHook.updateItem === "function") {
            saved = await raciHook.updateItem(payload.id, toSendNoRoles);
          } else {
            toast(
              "Update API not available (missing raciHook.updateItem)",
              "error",
            );
            throw new Error("missing updateItem hook");
          }
        } else {
          // For create: include roles on create (server may create role rows)
          if (raciHook && typeof raciHook.createItem === "function") {
            saved = await raciHook.createItem(toSend);
          } else {
            toast(
              "Create API not available (missing raciHook.createItem)",
              "error",
            );
            throw new Error("missing createItem hook");
          }
        }

        const pick = (v) => {
          if (!v) return v;
          if (Array.isArray(v) && v.length) return v[0];
          if (v.data && Array.isArray(v.data) && v.data.length)
            return v.data[0];
          if (v.data && typeof v.data === "object") return v.data;
          return v;
        };
        const returned = pick(saved) ?? saved;
        const norm =
          returned && typeof returned === "object"
            ? normalizeTaskRaw(returned)
            : null;

        // If we have an id (create or update), now ensure roles are synced precisely (add/remove)
        const taskId =
          norm && norm.id
            ? norm.id
            : payload.id
              ? payload.id
              : returned && returned.id
                ? returned.id
                : null;

        // If task id exists, perform role synchronization:
        if (taskId && raciHook) {
          // 1) fetch current server roles
          let serverRoles = [];
          if (typeof raciHook.fetchRoles === "function") {
            try {
              const rr = await raciHook.fetchRoles(taskId);
              serverRoles = safeArray(rr)
                .map(normalizeRoleEntry)
                .filter(Boolean);
              serverRoles = dedupeRoles(serverRoles);
            } catch (e) {
              console.warn(
                "fetchRoles failed during save sync",
                e?.message || e,
              );
              serverRoles = [];
            }
          } else {
            // no fetchRoles -> assume serverRoles unknown; fallback to atomic replace with payload roles
            serverRoles = [];
          }

          // Build maps for diff
          const serverSet = new Map(); // key -> roleObj (includes id if present)
          for (const r of serverRoles) {
            const key = `${r.role}::${r.user_id}`;
            serverSet.set(key, r);
          }
          const payloadSet = new Map();
          for (const r of finalRoles) {
            const key = `${r.role}::${r.user_id}`;
            payloadSet.set(key, r);
          }

          // toAdd: in payload but not in server
          const toAdd = [];
          for (const [key, r] of payloadSet.entries()) {
            if (!serverSet.has(key)) toAdd.push(r);
          }
          // toRemove: in server but not in payload
          const toRemove = [];
          for (const [key, r] of serverSet.entries()) {
            if (!payloadSet.has(key)) toRemove.push(r);
          }

          // 2) perform adds via addRole where possible
          for (const a of toAdd) {
            try {
              if (typeof raciHook.addRole === "function") {
                await raciHook.addRole({
                  raci_id: taskId,
                  role: a.role,
                  user_id: a.user_id,
                });
              } else {
                console.warn(
                  "addRole not available; will fallback to atomic update later",
                );
              }
            } catch (e) {
              console.error("addRole error", e);
            }
          }

          // 3) perform removals:
          // prefer removeRole(roleId) if available; if a server role has NO id (local-only), mark atomic fallback.
          let needAtomicUpdate = false;
          for (const r of toRemove) {
            if (r.id) {
              try {
                if (typeof raciHook.removeRole === "function") {
                  await raciHook.removeRole(r.id);
                } else {
                  needAtomicUpdate = true;
                }
              } catch (e) {
                console.error("removeRole error", e);
                needAtomicUpdate = true;
              }
            } else {
              // role row had no server id — we cannot call removeRole by id
              needAtomicUpdate = true;
            }
          }

          // 4) If any removal couldn't be done by id -> send atomic roles replace (fallback)
          if (needAtomicUpdate) {
            // Build remaining roles on server after removals (serverRoles - toRemove) then replace with payload roles
            const remaining = serverRoles.filter(
              (r) =>
                !toRemove.some(
                  (x) => x.role === r.role && x.user_id === r.user_id,
                ),
            );
            const finalServerShape = dedupeRoles(finalRoles); // desired final roles
            // attempt specialized methods first
            try {
              if (typeof raciHook.setRoles === "function") {
                await raciHook.setRoles(taskId, finalServerShape);
              } else if (typeof raciHook.updateRoles === "function") {
                await raciHook.updateRoles(taskId, finalServerShape);
              } else if (typeof raciHook.updateItem === "function") {
                const payload = {
                  roles: finalServerShape,
                  responsible: finalServerShape
                    .filter((x) => x.role === "R")
                    .map((x) => x.user_id),
                  accountable: finalServerShape
                    .filter((x) => x.role === "A")
                    .map((x) => x.user_id),
                  consulted: finalServerShape
                    .filter((x) => x.role === "C")
                    .map((x) => x.user_id),
                  informed: finalServerShape
                    .filter((x) => x.role === "I")
                    .map((x) => x.user_id),
                };
                await raciHook.updateItem(taskId, payload);
              } else {
                console.warn("No atomic role update method available.");
              }
            } catch (e) {
              console.error("Atomic role update failed", e);
              toast(
                "Failed to persist role removals: " + (e?.message || e),
                "error",
              );
            }
          }

          // 5) Refresh roles from server (if available) and update local task
          try {
            if (typeof raciHook.fetchRoles === "function") {
              const rr2 = await raciHook.fetchRoles(taskId);
              const rolesRefreshed = dedupeRoles(
                safeArray(rr2).map(normalizeRoleEntry).filter(Boolean),
              );
              upsertTaskLocally({ id: taskId, roles: rolesRefreshed });
            } else {
              // fallback local merge
              upsertTaskLocally({ id: taskId, roles: finalRoles });
            }
          } catch (e) {
            console.warn("fetchRoles refresh failed after sync", e);
            upsertTaskLocally({ id: taskId, roles: finalRoles });
          }
        } // end role sync

        // now merge server-returned data into UI
        const existing = payload.id
          ? tasks.find((x) => String(x.id) === String(payload.id))
          : null;
        const base = existing
          ? { ...existing }
          : { ...(normalizeTaskRaw(toSend) || {}) };
        const merged = { ...base };

        if (norm && typeof norm === "object") {
          Object.keys(norm).forEach((k) => {
            const v = norm[k];
            if (
              k === "wing_id" ||
              k === "subwing_id" ||
              k === "wing_name" ||
              k === "subwing_name"
            ) {
              if (v !== null && v !== undefined && String(v) !== "") {
                merged[k] = v;
              }
            } else {
              merged[k] = v;
            }
          });
        } else {
          if ((!merged.wing_id || merged.wing_id === "") && toSend.wing_id) {
            merged.wing_id = String(toSend.wing_id);
          }
          if (
            (!merged.subwing_id || merged.subwing_id === "") &&
            (toSend.subw_id || toSend.subwing_id)
          ) {
            merged.subwing_id = String(toSend.subw_id ?? toSend.subwing_id);
          }
        }

        if ((!merged.wing_name || merged.wing_name === "") && merged.wing_id) {
          const wn = findWingName(merged.wing_id);
          if (wn) merged.wing_name = wn;
        }
        if (
          (!merged.subwing_name || merged.subwing_name === "") &&
          merged.subwing_id
        ) {
          const sn = findSubwingName(merged.subwing_id);
          if (sn) merged.subwing_name = sn;
        }

        merged.status =
          norm && norm.status != null
            ? norm.status
            : (toSend.status ?? merged.status ?? "In Progress");

        if (
          !(norm && Array.isArray(norm.roles) && norm.roles.length) &&
          payload.roles
        ) {
          merged.roles = payload.roles;
        } else if (norm && Array.isArray(norm.roles)) {
          merged.roles = dedupeRoles(norm.roles);
        } else {
          merged.roles = dedupeRoles(merged.roles || []);
        }

        if (!merged.id && norm && norm.id) merged.id = norm.id;

        // ensure freshest roles if we can fetch
        if (
          merged.id &&
          raciHook &&
          typeof raciHook.fetchRoles === "function"
        ) {
          try {
            const rr3 = await raciHook.fetchRoles(merged.id);
            merged.roles = dedupeRoles(
              safeArray(rr3).map(normalizeRoleEntry).filter(Boolean),
            );
          } catch (e) {
            // ignore
          }
        }

        upsertTaskLocally(merged);
        setTaskModalOpen(false);
        toast("Task saved", "success");
        return merged;
      } catch (e) {
        toast("Save failed: " + (e?.message || e), "error");
        throw e;
      }
    },
    [isAdminLike, raciHook, upsertTaskLocally, toast, tasks, wings, subwings],
  );

  const handleDeleteTask = useCallback(
    async (task) => {
      if (!isAdminLike) {
        requireAdminToast();
        return;
      }
      if (!task?.id) return;
      if (!window.confirm("Delete task?")) return;
      try {
        if (raciHook && typeof raciHook.deleteItem === "function") {
          await raciHook.deleteItem(task.id);
          removeTaskLocally(task.id);
          toast("Task deleted", "success");
        } else {
          toast(
            "Delete API not available (missing raciHook.deleteItem)",
            "error",
          );
        }
      } catch (e) {
        toast("Delete failed: " + (e?.message || e), "error");
      }
    },
    [isAdminLike, raciHook, removeTaskLocally, toast],
  );

  /* ---------- role picker ---------- */
  const openRolePickerFromModal = useCallback(
    (letter, modalTaskLocal, updateModalRoles) => {
      if (!isAdminLike) {
        requireAdminToast();
        return;
      }
      setRolePickerLetter(letter);
      setRolePickerTask({ ...modalTaskLocal, updateModalRoles });
      setRolePickerOpen(true);
    },
    [isAdminLike],
  );

  const handleSaveRolesFromPicker = useCallback(
    async (selectedIds) => {
      if (!isAdminLike) {
        requireAdminToast();
        setRolePickerOpen(false);
        return;
      }

      const letter = rolePickerLetter;
      const task = rolePickerTask;
      if (!task) {
        setRolePickerOpen(false);
        return;
      }

      // If we're editing in the TaskModal (not saved to server yet),
      // the TaskModal will pass updateModalRoles and we only update modal state.
      if (task.updateModalRoles) {
        const prevRoles = task.roles || [];
        const kept = prevRoles.filter(
          (r) => String((r.role || "").toUpperCase()) !== letter,
        );
        const newOnes = selectedIds.map((uid) => ({
          id: `local_${uid}_${letter}`,
          raci_id: task.id || null,
          role: letter,
          user_id: uid,
        }));
        try {
          task.updateModalRoles([...kept, ...newOnes]);
        } catch (e) {
          console.warn("updateModalRoles failed", e);
        }
        setRolePickerOpen(false);
        return;
      }

      if (!task.id) {
        toast("Task must be saved before assigning roles", "error");
        setRolePickerOpen(false);
        return;
      }

      // ---- CRITICAL FIX: fetch server roles first so we get real role IDs ----
      let serverRoles = [];
      if (raciHook && typeof raciHook.fetchRoles === "function") {
        try {
          const rr = await raciHook.fetchRoles(task.id);
          serverRoles = dedupeRoles(
            safeArray(rr).map(normalizeRoleEntry).filter(Boolean),
          );
        } catch (e) {
          console.warn("fetchRoles failed in role picker", e);
          // fallback to local roles if fetch fails
          serverRoles = dedupeRoles(
            (task.roles || []).map(normalizeRoleEntry).filter(Boolean),
          );
        }
      } else {
        serverRoles = dedupeRoles(
          (task.roles || []).map(normalizeRoleEntry).filter(Boolean),
        );
      }

      // compute existing user ids (server truth) for this letter
      const existingServerUserIds = serverRoles
        .filter((r) => String((r.role || "").toUpperCase()) === letter)
        .map((r) => String(r.user_id));

      // toAdd: selectedIds not present on server
      const toAddUserIds = selectedIds
        .map(String)
        .filter((id) => !existingServerUserIds.includes(id));

      // toRemove: server role rows for this letter whose user_id is not selected anymore
      const toRemoveRoleRows = serverRoles.filter(
        (r) =>
          String((r.role || "").toUpperCase()) === letter &&
          !selectedIds.map(String).includes(String(r.user_id)),
      );

      // Perform adds
      for (const uid of toAddUserIds) {
        try {
          if (raciHook && typeof raciHook.addRole === "function") {
            await raciHook.addRole({
              raci_id: task.id,
              role: letter,
              user_id: uid,
            });
          } else {
            console.warn("addRole not available; cannot persist new role");
            toast("Cannot persist new role (no addRole API)", "error");
          }
        } catch (e) {
          console.error("addRole error", e);
          toast("Failed to add role for user " + uid, "error");
        }
      }

      // Perform removals by server role id
      for (const rr of toRemoveRoleRows) {
        if (!rr.id) {
          console.warn("Server role row missing id, cannot remove:", rr);
          toast("Cannot remove role (missing role id on server row)", "error");
          continue;
        }
        try {
          if (raciHook && typeof raciHook.removeRole === "function") {
            await raciHook.removeRole(rr.id);
          } else {
            console.warn("removeRole not available; cannot persist removal");
            toast("Cannot remove role (no removeRole API)", "error");
          }
        } catch (e) {
          console.error("removeRole error", e);
          toast("Failed to remove role for user " + rr.user_id, "error");
        }
      }

      // Refresh roles from server and update local task
      try {
        if (raciHook && typeof raciHook.fetchRoles === "function") {
          const rr2 = await raciHook.fetchRoles(task.id);
          const roles = dedupeRoles(
            safeArray(rr2).map(normalizeRoleEntry).filter(Boolean),
          );
          upsertTaskLocally({ ...task, roles });
        } else {
          // fallback: rebuild locally using serverRoles (minus removed) + newly added (best-effort)
          const kept = serverRoles.filter(
            (r) => !toRemoveRoleRows.some((x) => x.id === r.id),
          );
          const added = toAddUserIds.map((uid) => ({
            id: `local_${uid}_${letter}`,
            raci_id: task.id,
            role: letter,
            user_id: uid,
          }));
          upsertTaskLocally({
            ...task,
            roles: dedupeRoles([...kept, ...added]),
          });
          toast("Roles updated locally (no fetchRoles available)", "info");
        }
      } catch (e) {
        console.warn("fetchRoles refresh failed after picker sync", e);
      }

      setRolePickerOpen(false);
      toast("Roles processed", "success");
    },
    [
      rolePickerLetter,
      rolePickerTask,
      raciHook,
      upsertTaskLocally,
      toast,
      isAdminLike,
    ],
  );

  /* ---------- ui helpers ---------- */
  const roleUserIdsFor = useCallback((task, letter) => {
    const ids = (task.roles || [])
      .filter((r) => String((r.role || "").toUpperCase()) === String(letter))
      .map((r) => String(r.user_id));
    return Array.from(new Set(ids.filter(Boolean)));
  }, []);

  const grouped = useMemo(() => {
    const g = {};
    (tasks || []).forEach((t) => {
      const wingName = t.wing_name ?? t.wing ?? "Unassigned";
      const subName = t.subwing_name ?? t.subwing ?? "General";
      if (!g[wingName]) g[wingName] = {};
      if (!g[wingName][subName]) g[wingName][subName] = [];
      g[wingName][subName].push(t);
    });
    Object.keys(g).forEach((w) =>
      Object.keys(g[w]).forEach((s) =>
        g[w][s].sort((a, b) =>
          (a.deadline_datetime || "").localeCompare(b.deadline_datetime || ""),
        ),
      ),
    );
    return g;
  }, [tasks]);

  function isDeadlineInRange(deadline, from, to) {
    if (!from && !to) return true;
    if (!deadline) return false;
    const parts = extractDateTimeParts(deadline);
    if (!parts.date) return false;
    const d = new Date(parts.date + "T00:00:00");
    if (from) {
      const f = new Date(from + "T00:00:00");
      if (d < f) return false;
    }
    if (to) {
      const t = new Date(to + "T23:59:59");
      if (d > t) return false;
    }
    return true;
  }

  /* ---------- render ---------- */
  if (loadingAll) {
    return (
      <div
        style={{
          padding: 36,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: 240,
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div className="spinner-border" style={{ width: 48, height: 48 }} />
          <div className="mt-2 small text-muted">
            Loading tasks, roles and profile images…
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h5 className="mb-0">Create / Manage tasks</h5>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {loadingRoles && (
            <div style={{ width: 18, height: 18 }}>
              <div className="spinner-border spinner-border-sm" />
            </div>
          )}
          <button
            id="btn-new-task"
            className="btn btn-primary btn-sm"
            onClick={openNewTask}
          >
            + New Task
          </button>
        </div>
      </div>

      <div className="card p-3 mb-3">
        <div className="row g-2 align-items-center">
          <div className="col-md-3">
            <label className="form-label small mb-1">Wing</label>
            <select
              id="manage-filter-wing"
              className="form-select form-select-sm"
              value={filterWing}
              onChange={(e) => {
                setFilterWing(e.target.value);
                setFilterSubwing("");
              }}
            >
              <option value="">All wings</option>
              {wings.map((w, idx) => (
                <option
                  key={`${String(w.id ?? w._id ?? w.name)}_${idx}`}
                  value={w.name || w.id}
                >
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-3">
            <label className="form-label small mb-1">Subwing</label>
            <select
              id="manage-filter-subwing"
              className="form-select form-select-sm"
              value={filterSubwing}
              onChange={(e) => setFilterSubwing(e.target.value)}
            >
              <option value="">All subwings</option>
              {subwings
                .filter((s) => {
                  if (!filterWing) return true;
                  const wingName = wings.find(
                    (w) => String(w.id) === String(s.wing_id),
                  )?.name;
                  return (
                    String(s.wing_id) === String(filterWing) ||
                    String(wingName) === String(filterWing) ||
                    String(s.name) === String(filterSubwing)
                  );
                })
                .map((s, idx) => (
                  <option
                    key={`${String(s.id ?? s._id ?? s.name)}_${idx}`}
                    value={s.name || s.id}
                  >
                    {s.name}
                  </option>
                ))}
            </select>
          </div>

          <div className="col-md-3">
            <label className="form-label small mb-1">
              Select dates for filter
            </label>
            <div id="manage-filter-date" className="d-flex gap-2">
              <input
                id="searchByDateFrom"
                className="form-control form-control-sm"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
              <input
                id="searchByDateTo"
                className="form-control form-control-sm"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </div>
          </div>

          <div className="col-md-3 text-end">
            <label className="form-label small mb-1 invisible">actions</label>
            <button
              id="manage-clear-filters"
              className="btn btn-sm btn-outline-secondary"
              onClick={() => {
                setFilterWing("");
                setFilterSubwing("");
                setDateFrom("");
                setDateTo("");
              }}
            >
              Clear
            </button>
          </div>
        </div>
      </div>

      <div id="manageArea">
        {Object.keys(grouped).length === 0 && !loadingAll && (
          <div className="card p-4 text-center text-muted">
            No tasks. Add via New Task.
          </div>
        )}

        {Object.entries(grouped).map(([wing, subs], wingIdx) =>
          Object.entries(subs).map(([sub, rows], subIdx) => {
            if (filterWing && wing !== filterWing) return null;
            if (filterSubwing && sub !== filterSubwing) return null;

            const filteredRows = rows.filter((t) =>
              isDeadlineInRange(
                t.deadline_datetime || t.deadline || "",
                dateFrom,
                dateTo,
              ),
            );
            if (filteredRows.length === 0) return null;

            const accentColor = colorFromString(sub || wing);

            return (
              <div key={`${wing}__${sub}__${wingIdx}__${subIdx}`}>
                <div className="project-phase d-flex align-items-center mb-3">
                  <div
                    className="phase-accent"
                    style={{ background: accentColor, width: 8, height: 40 }}
                  />
                  <div className="ms-3">
                    <div className="fw-semibold phase-name">
                      {wing} › {sub}
                    </div>
                    <div className="small text-muted">
                      {filteredRows.length} tasks
                    </div>
                  </div>
                </div>

                <div className="matrix-table card p-3 mb-4">
                  <div className="matrix-row matrix-head mb-2">
                    <div className="task-col">Task / Deliverable</div>
                    <div className="role-col">Responsible (R)</div>
                    <div className="role-col">Accountable (A)</div>
                    <div className="role-col">Consulted (C)</div>
                    <div className="role-col">Informed (I)</div>
                    <div className="status-col">Status</div>
                    <div className="startdate-col">Start Date</div>
                    <div className="deadline-col">Deadline</div>
                    <div className="actions-col">Actions</div>
                  </div>

                  {filteredRows.map((task, taskIdx) => {
                    const key = task.id
                      ? `task_${task.id}`
                      : `task_${wing}_${sub}_${taskIdx}`;
                    return (
                      <TaskRow
                        key={key}
                        task={task}
                        allTasks={tasks}
                        users={users}
                        usersMap={usersMap}
                        usersLoader={loadUsers}
                        roleUserIdsFor={(letter) =>
                          roleUserIdsFor(task, letter)
                        }
                        onEdit={() => openEditTask(task)}
                        onDelete={() => handleDeleteTask(task)}
                        // NEW: Add onView prop
                        onView={() => openViewTask(task)}
                        onOpenRolePicker={(letter) => {
                          setRolePickerLetter(letter);
                          setRolePickerTask(task);
                          setRolePickerOpen(true);
                        }}
                        onInlineStatusChange={handleInlineStatusChange}
                        authUser={authUser}
                      />
                    );
                  })}
                </div>
              </div>
            );
          }),
        )}
      </div>

      <TaskModal
        visible={taskModalOpen}
        initial={editingTask}
        wings={wings}
        subwings={subwings}
        users={users}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        onSave={(data) => handleSaveTask(data)}
        onOpenRolePicker={(letter, modalTaskLocal, updateModalRoles) =>
          openRolePickerFromModal(letter, modalTaskLocal, updateModalRoles)
        }
        authUser={authUser}
      />

      <RolePickerModal
        visible={rolePickerOpen}
        role={rolePickerLetter}
        users={users}
        usersLoader={loadUsers}
        initialSelectedIds={roleUserIdsFor(
          rolePickerTask || {},
          rolePickerLetter,
        )}
        onClose={() => setRolePickerOpen(false)}
        onSave={(sel) => handleSaveRolesFromPicker(sel)}
        authUser={authUser}
      />

      {/* NEW View Task Modal */}
      <ViewTaskModal
        visible={viewTaskModalOpen}
        task={viewingTask}
        usersMap={usersMap}
        wings={wings}
        subwings={subwings}
        onClose={() => {
          setViewTaskModalOpen(false);
          setViewingTask(null);
        }}
      />

      {/* toasts */}
      <div style={{ position: "fixed", top: 16, right: 16, zIndex: 15000 }}>
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast show align-items-center text-bg-${
              t.type === "error"
                ? "danger"
                : t.type === "success"
                  ? "success"
                  : "secondary"
            } mb-2`}
            role="alert"
            aria-live="assertive"
            aria-atomic="true"
            style={{ minWidth: 260 }}
          >
            <div className="d-flex">
              <div className="toast-body" style={{ paddingRight: 8 }}>
                <strong style={{ display: "block" }}>{t.title}</strong>
                <div style={{ whiteSpace: "pre-wrap" }}>{t.message}</div>
              </div>
              <button
                type="button"
                className="btn-close btn-close-white me-2 m-auto"
                aria-label="Close"
                onClick={() => removeToast(t.id)}
              />
            </div>
          </div>
        ))}
      </div>

      {errorAll && (
        <div
          style={{ position: "fixed", left: 18, bottom: 18, zIndex: 9999 }}
          className="text-danger small"
        >
          Error loading data — check console.
        </div>
      )}
    </div>
  );
}
