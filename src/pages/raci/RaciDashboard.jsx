// src/pages/RaciDashboard.jsx (updated version)
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import feather from "feather-icons";
import useRaci from "../../hooks/useRaci";
import useWing from "../../hooks/useWing";
import useSubwing from "../../hooks/useSubwing";
import useUser from "../../hooks/useUser";
import useAuth from "../../hooks/useAuth";

import TaskRow from "../../components/raci/TaskRow";
import TaskModal from "../../components/raci/TaskModal";
import RolePickerModal from "../../components/raci/RolePickerModal";
import ArchiveModal from "../../components/raci/ArchiveModal";
import RaciCharts from "../../components/raci/RaciCharts";
// NEW IMPORT
import ViewTaskModal from "../../components/raci/ViewTaskModal";
import "../../styles/raci.css";

/* ---------- helpers ---------- */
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

function normalizeRoleEntry(r) {
  if (!r) return null;
  const id = r.id ?? r._id ?? r.role_id ?? r.task_id ?? r.taskId ?? null;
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

  // Enhanced wing_id extraction - look for wing data in multiple locations
  let wing_id =
    u.wing_id ?? u.wingId ?? u.wing?.id ?? u.wing?._id ?? u.wing ?? null;

  // Enhanced wing_name extraction - look for wing name in multiple locations
  let wing_name =
    u.wing_name ??
    u.wingName ??
    u.wing?.name ??
    u.wing?.wing_name ??
    (typeof u.wing === "string" ? u.wing : null) ??
    null;

  return {
    __raw: u,
    id: id != null ? String(id) : null,
    name,
    profile_img,
    wing_id: wing_id != null ? String(wing_id) : null,
    wing_name: wing_name != null ? String(wing_name) : null,
  };
}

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

/* ---------- date helpers for top management ---------- */
function getDateRangeForFilter(period) {
  const now = new Date();
  const start = new Date();
  const end = new Date();

  switch (period) {
    case "last3months":
      start.setMonth(now.getMonth() - 3);
      break;
    case "last6months":
      start.setMonth(now.getMonth() - 6);
      break;
    case "currentMonth":
      start.setDate(1);
      break;
    case "currentYear":
      start.setMonth(0, 1);
      end.setMonth(11, 31);
      break;
    default:
      return { from: "", to: "" };
  }

  return {
    from: start.toISOString().split("T")[0],
    to: end.toISOString().split("T")[0],
  };
}

/* ---------- wing icon mapping ---------- */
const WING_ICONS = {
  brand: "🔄",
  sales: "💰",
  marketing: "📢",
  operations: "⚙️",
  hr: "👥",
  finance: "💰",
  it: "💻",
  default: "🏢",
};

function getWingIcon(wing, wings = []) {
  if (!wing) return WING_ICONS.default;

  // If wing is an object with icon property, use it
  if (typeof wing === "object" && wing.icon) {
    return wing.icon;
  }

  // If we have wings array, try to find the wing by name or ID
  if (wings.length > 0) {
    const wingName = typeof wing === "string" ? wing : wing.name;
    const wingId = typeof wing === "string" ? wing : wing.id;

    const foundWing = wings.find(
      (w) =>
        String(w.name).toLowerCase() === String(wingName).toLowerCase() ||
        String(w.id) === String(wingId),
    );

    if (foundWing && foundWing.icon) {
      return foundWing.icon;
    }
  }

  // Fallback to emoji mapping
  const name = String(wing).toLowerCase();
  if (name.includes("brand")) return WING_ICONS.brand;
  if (name.includes("sale")) return WING_ICONS.sales;
  if (name.includes("market")) return WING_ICONS.marketing;
  if (name.includes("operation")) return WING_ICONS.operations;
  if (name.includes("hr") || name.includes("human")) return WING_ICONS.hr;
  if (name.includes("finance")) return WING_ICONS.finance;
  if (name.includes("it") || name.includes("tech")) return WING_ICONS.it;
  return WING_ICONS.default;
}

/* ---------- RaciDashboard component ---------- */
export default function RaciDashboard() {
  const raciHook = useRaci();
  const wingHook = useWing();
  const subwingHook = useSubwing();
  const userHook = useUser();
  const { user: authUser } = useAuth() || {};

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const { toasts, push: pushToast, remove: removeToast } = useToasts();
  const [loadingAll, setLoadingAll] = useState(true);
  const [loadingRoles, setLoadingRoles] = useState(false);

  const [wings, setWings] = useState([]);
  const [subwings, setSubwings] = useState([]);
  const [users, setUsers] = useState([]); // All users (including inactive)
  const [activeUsers, setActiveUsers] = useState([]); // Only active users for modals
  const [usersMap, setUsersMap] = useState({});
  const [activeUsersMap, setActiveUsersMap] = useState({});
  const [tasks, setTasks] = useState([]);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  // NEW: State for View Task Modal
  const [viewTaskModalOpen, setViewTaskModalOpen] = useState(false);
  const [viewingTask, setViewingTask] = useState(null);

  const [rolePickerOpen, setRolePickerOpen] = useState(false);
  const [rolePickerTask, setRolePickerTask] = useState(null);
  const [rolePickerLetter, setRolePickerLetter] = useState("R");

  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [archivingTask, setArchivingTask] = useState(null);

  const [filterWing, setFilterWing] = useState("");
  const [filterSubwing, setFilterSubwing] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // Default active tab is "inprogress" for all users
  const [activeTab, setActiveTab] = useState("inprogress");

  // HOD Filter States - Default to show assigned work first
  const [onlyMyTasks, setOnlyMyTasks] = useState(true);
  const [showFullWingTasks, setShowFullWingTasks] = useState(false);
  const [showCrossWingTasks, setShowCrossWingTasks] = useState(false);

  // Top Management - View All Tasks state
  const [showAllTasks, setShowAllTasks] = useState(false);

  const [timePeriodFilter, setTimePeriodFilter] = useState("");

  const toast = useCallback(
    (msg, t = "info") => {
      if (t === "error") {
        console.error("[RACI-DASH] " + msg);
        pushToast({ title: "Error", message: String(msg), type: "error" });
      } else {
        pushToast({
          title: t === "success" ? "Success" : "Info",
          message: String(msg),
          type: t === "success" ? "success" : "secondary",
        });
      }
    },
    [pushToast],
  );

  /* ---------- permission helpers ---------- */
  const isHod = useMemo(() => {
    const u = authUser || {};
    const maybe =
      String(u.position || "").toLowerCase() === "hod" ||
      String(u.role_name || "").toLowerCase() === "hod" ||
      String(u.role || "") === "3" ||
      u.isHod === true ||
      u.is_hod === true;
    return !!maybe;
  }, [authUser]);

  const isTopManagement = useMemo(() => {
    const u = authUser || {};
    return (
      String(u.role || "") === "4" ||
      String(u.role_name || "").toLowerCase() === "top management"
    );
  }, [authUser]);

  // Helper to check if a user is Top Management
  const isUserTopManagement = useCallback((user) => {
    if (!user) return false;

    // Check role ID
    if (String(user.role || "") === "4") return true;

    // Check role name
    const roleName = String(user.role_name || "").toLowerCase();
    if (roleName.includes("top") && roleName.includes("management"))
      return true;

    // Check position
    const position = String(user.position || "").toLowerCase();
    if (position.includes("top") && position.includes("management"))
      return true;

    // Check wing name for Top Management
    const wingName = String(user.wing_name || "").toLowerCase();
    if (wingName.includes("top") && wingName.includes("management"))
      return true;

    // Check wing ID pattern (if applicable)
    const wingId = String(user.wing_id || "").toLowerCase();
    if (wingId.includes("top") || wingId.includes("management")) return true;

    return false;
  }, []);

  const isAssignedToUser = useCallback((task, userId) => {
    if (!task || !Array.isArray(task.roles)) return false;
    return task.roles.some((r) => String(r.user_id) === String(userId));
  }, []);

  const isAccountable = useCallback((task, userId) => {
    if (!task || !Array.isArray(task.roles)) return false;
    return task.roles.some(
      (r) => r.role === "A" && String(r.user_id) === String(userId),
    );
  }, []);

  const canReviewHold = useCallback(
    (task) => {
      if (!authUser || !task) return false;
      return (task.roles || []).some(
        (r) => r.role === "I" && String(r.user_id) === String(authUser.id),
      );
    },
    [authUser],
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

  // Load ALL users (including inactive) - for main system display
  const loadUsers = useCallback(async () => {
    if (userHook && typeof userHook.fetchUsers === "function") {
      try {
        const r = await userHook.fetchUsers();
        console.log("Fetched ALL users (including inactive):", r);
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

  // Load ONLY active users - for modals
  const loadActiveUsers = useCallback(async () => {
    if (userHook && typeof userHook.fetchActiveUsers === "function") {
      try {
        const r = await userHook.fetchActiveUsers();
        console.log("Fetched ACTIVE users for modals:", r);
        const arr = safeArray(r).map(normalizeUser).filter(Boolean);
        const map = {};
        arr.forEach((u) => {
          if (u.id) map[u.id] = u;
        });
        return Object.values(map);
      } catch (e) {
        console.warn("loadActiveUsers error", e?.message || e);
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

  const loadAll = useCallback(async () => {
    if (!mounted.current) return;
    setLoadingAll(true);
    try {
      // Load ALL data in parallel including both user types
      const [wingsArr, subwingsArr, allUsersArr, activeUsersArr, tasksRaw] =
        await Promise.all([
          loadWings(),
          loadSubwings(),
          loadUsers(), // All users (including inactive)
          loadActiveUsers(), // Only active users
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

      // Process ALL users (including inactive)
      const normalizedAllUsers = (allUsersArr || [])
        .map((u) => (u && u.id ? u : normalizeUser(u)))
        .filter(Boolean);
      const uniqAllUsersById = {};
      normalizedAllUsers.forEach((u) => {
        if (u.id) uniqAllUsersById[u.id] = u;
      });
      const finalAllUsers = Object.values(uniqAllUsersById);

      // Process ACTIVE users only
      const normalizedActiveUsers = (activeUsersArr || [])
        .map((u) => (u && u.id ? u : normalizeUser(u)))
        .filter(Boolean);
      const uniqActiveUsersById = {};
      normalizedActiveUsers.forEach((u) => {
        if (u.id) uniqActiveUsersById[u.id] = u;
      });
      const finalActiveUsers = Object.values(uniqActiveUsersById);

      // Preload images for ALL users (since task rows might show inactive users)
      const uniqueUrls = Array.from(
        new Set(
          finalAllUsers
            .map((u) => (u.profile_img || "").toString().trim())
            .filter(Boolean),
        ),
      );
      const preloadPromises = uniqueUrls.map((url) => preloadImage(url, 5000));
      const preloadResults = await Promise.all(preloadPromises);
      const okSet = new Set(
        preloadResults.filter((r) => r.ok && r.url).map((r) => r.url),
      );

      // Build usersMap for ALL users
      const allUsersMap = {};
      const usersWithFlags = finalAllUsers.map((u) => {
        const url = (u.profile_img || "").toString().trim();
        const imageReady = url ? okSet.has(url) : false;
        const avatar_profile_img = imageReady ? url : "";

        // Get user's wing object to get the icon and ensure wing_name is set
        const userWing = wingsArr.find(
          (w) =>
            String(w.id) === String(u.wing_id) ||
            String(w.name) === String(u.wing_name) ||
            String(w.name) === String(u.wing_id),
        );

        // Ensure wing_name is set from wings array if it's null in user data
        const wing_name = u.wing_name || (userWing ? userWing.name : null);

        const userObj = {
          id: u.id,
          name: u.name,
          profile_img: avatar_profile_img,
          imageReady,
          wing_id: u.wing_id,
          wing_name: wing_name,
          wing_icon: userWing
            ? userWing.icon
            : getWingIcon(wing_name, wingsArr),
          __raw: u.__raw ?? u,
        };
        if (userObj.id) allUsersMap[userObj.id] = userObj;
        return userObj;
      });

      // Build activeUsersMap for ACTIVE users only
      const activeUsersMapObj = {};
      const activeUsersWithFlags = finalActiveUsers.map((u) => {
        const url = (u.profile_img || "").toString().trim();
        const imageReady = url ? okSet.has(url) : false;
        const avatar_profile_img = imageReady ? url : "";

        // Get user's wing object to get the icon and ensure wing_name is set
        const userWing = wingsArr.find(
          (w) =>
            String(w.id) === String(u.wing_id) ||
            String(w.name) === String(u.wing_name) ||
            String(w.name) === String(u.wing_id),
        );

        // Ensure wing_name is set from wings array if it's null in user data
        const wing_name = u.wing_name || (userWing ? userWing.name : null);

        const userObj = {
          id: u.id,
          name: u.name,
          profile_img: avatar_profile_img,
          imageReady,
          wing_id: u.wing_id,
          wing_name: wing_name,
          wing_icon: userWing
            ? userWing.icon
            : getWingIcon(wing_name, wingsArr),
          __raw: u.__raw ?? u,
        };
        if (userObj.id) activeUsersMapObj[userObj.id] = userObj;
        return userObj;
      });

      if (mounted.current) {
        setWings(wingsArr || []);
        setSubwings(subwingsArr || []);
        setUsers(usersWithFlags || []); // All users (including inactive)
        setActiveUsers(activeUsersWithFlags || []); // Only active users
        setUsersMap(allUsersMap); // Map for all users
        setActiveUsersMap(activeUsersMapObj); // Map for active users only
        setTasks(finalTasks || []);
        feather.replace && feather.replace();
      }
    } catch (err) {
      console.error("RaciDashboard.loadAll error:", err);
      toast("Failed to load dashboard data", "error");
    } finally {
      if (mounted.current) setLoadingAll(false);
    }
  }, [
    loadWings,
    loadSubwings,
    loadUsers,
    loadActiveUsers,
    loadTasks,
    raciHook,
    toast,
  ]);

  useEffect(() => {
    loadAll();
  }, []);

  // Optimized effect for overdue updates - FIXED VERSION
  useEffect(() => {
    if (!raciHook.items || raciHook.items.length === 0) return;

    // Use a Set to track tasks that need updates
    const updatedTasksMap = new Map();
    let hasChanges = false;

    // Build a map of current tasks by ID for quick lookup
    const currentTaskMap = new Map();
    tasks.forEach((task) => {
      if (task && task.id) {
        currentTaskMap.set(String(task.id), task);
      }
    });

    raciHook.items.forEach((hookTask) => {
      if (!hookTask || !hookTask.id) return;

      const hookStatus = String(hookTask.status || "").toLowerCase();
      const currentTask = currentTaskMap.get(String(hookTask.id));

      if (!currentTask) return;

      const currentStatus = String(currentTask.status || "").toLowerCase();

      // If hook task is overdue but current task is not, update
      if (
        hookStatus.includes("overdue") &&
        !currentStatus.includes("overdue")
      ) {
        updatedTasksMap.set(String(hookTask.id), {
          ...currentTask,
          status: "Overdue",
        });
        hasChanges = true;
      }
      // If hook task is NOT overdue but current task is, update
      else if (
        !hookStatus.includes("overdue") &&
        currentStatus.includes("overdue")
      ) {
        updatedTasksMap.set(String(hookTask.id), {
          ...currentTask,
          status: hookTask.status || "In Progress",
        });
        hasChanges = true;
      }
    });

    if (hasChanges) {
      // Update tasks in a single batch
      setTasks((prevTasks) => {
        return prevTasks.map((task) => {
          const updated = updatedTasksMap.get(String(task.id));
          return updated || task;
        });
      });
    }
  }, [raciHook.items]); // Removed tasks dependency to avoid infinite loop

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

  /* ---------- HOD wing identification ---------- */
  const myWingIdentifier = useMemo(() => {
    if (!authUser) return null;
    return (
      authUser.wing_id ??
      authUser.wing ??
      authUser.wingId ??
      authUser.wing_name ??
      authUser.wingname ??
      null
    );
  }, [authUser]);

  const myWingName = useMemo(() => {
    if (!myWingIdentifier) return null;
    if (typeof myWingIdentifier === "string" && isNaN(myWingIdentifier)) {
      return myWingIdentifier;
    }
    // Find wing name by ID
    const wing = wings.find((w) => String(w.id) === String(myWingIdentifier));
    return wing ? wing.name : myWingIdentifier;
  }, [myWingIdentifier, wings]);

  const myWingIcon = useMemo(() => {
    if (!myWingIdentifier) return null;
    // Find wing object to get the icon
    const wing = wings.find(
      (w) =>
        String(w.id) === String(myWingIdentifier) ||
        String(w.name) === String(myWingName),
    );
    return wing ? wing.icon : getWingIcon(myWingName, wings);
  }, [myWingIdentifier, myWingName, wings]);

  /* ---------- task classification helpers ---------- */
  const isCrossWingTask = useCallback(
    (task) => {
      if (!task || !task.roles || !Array.isArray(task.roles)) return false;

      const wingIds = new Set();

      task.roles.forEach((role) => {
        const user = usersMap[role.user_id];
        if (user && user.wing_id) {
          // Check if user is Top Management - if yes, exclude from cross-wing calculation
          if (isUserTopManagement(user)) {
            return; // Skip Top Management users
          }
          wingIds.add(String(user.wing_id));
        }
      });

      return wingIds.size > 1;
    },
    [usersMap, isUserTopManagement],
  );

  const hasUsersFromMyWing = useCallback(
    (task) => {
      if (!myWingIdentifier || !task.roles) return false;

      return task.roles.some((role) => {
        const user = usersMap[role.user_id];
        return (
          user &&
          (String(user.wing_id) === String(myWingIdentifier) ||
            String(user.wing_name) === String(myWingIdentifier) ||
            String(user.wing_id) === String(myWingName) ||
            String(user.wing_name) === String(myWingName))
        );
      });
    },
    [myWingIdentifier, myWingName, usersMap],
  );

  const isTaskInMyWing = useCallback(
    (task) => {
      if (!myWingIdentifier) return false;
      const taskWingId = String(task.wing_id ?? "");
      const taskWingName = String(task.wing_name ?? "").toLowerCase();
      const myWingId = String(myWingIdentifier).toLowerCase();
      const myWingNameLower = String(myWingName ?? "").toLowerCase();

      return (
        taskWingId === myWingId ||
        taskWingName === myWingId ||
        taskWingName === myWingNameLower
      );
    },
    [myWingIdentifier, myWingName],
  );

  // Get involved wing icons for cross-wing tasks (excluding Top Management)
  const getInvolvedWingIcons = useCallback(
    (task) => {
      if (!task || !task.roles) return [];

      const wingIcons = new Set();
      task.roles.forEach((role) => {
        const user = usersMap[role.user_id];
        if (user && user.wing_icon && !isUserTopManagement(user)) {
          wingIcons.add(user.wing_icon);
        }
      });

      return Array.from(wingIcons);
    },
    [usersMap, isUserTopManagement],
  );

  /* ---------- derived tasks & filtering ---------- */
  const myAssignedAll = useMemo(() => {
    if (!authUser) return [];
    return (tasks || []).filter((t) => isAssignedToUser(t, authUser.id));
  }, [tasks, authUser, isAssignedToUser]);

  const myWingTasks = useMemo(() => {
    if (!myWingIdentifier) return [];
    return (tasks || []).filter((t) => isTaskInMyWing(t));
  }, [tasks, myWingIdentifier, isTaskInMyWing]);

  const crossWingTasksWithMyUsers = useMemo(() => {
    if (!myWingIdentifier) return [];
    return (tasks || []).filter(
      (t) => isCrossWingTask(t) && hasUsersFromMyWing(t) && !isTaskInMyWing(t),
    );
  }, [
    tasks,
    myWingIdentifier,
    isCrossWingTask,
    hasUsersFromMyWing,
    isTaskInMyWing,
  ]);

  // Tasks for charts - always show all status data
  const tasksForCharts = useMemo(() => {
    if (!authUser) return [];

    // For regular users: always show assigned work
    if (!isHod && !isTopManagement) {
      return myAssignedAll;
    }

    // For HOD: show based on current view selection
    if (isHod) {
      if (onlyMyTasks) {
        return myAssignedAll;
      } else {
        let result = [];
        if (showFullWingTasks) {
          result = [...result, ...myWingTasks];
        }
        if (showCrossWingTasks) {
          result = [...result, ...crossWingTasksWithMyUsers];
        }
        // Remove duplicates
        return result.filter(
          (task, index, self) =>
            index === self.findIndex((t) => t.id === task.id),
        );
      }
    }

    // For Top Management: show assigned work or all tasks
    if (isTopManagement) {
      return showAllTasks ? tasks : myAssignedAll;
    }

    return [];
  }, [
    authUser,
    isHod,
    isTopManagement,
    onlyMyTasks,
    showFullWingTasks,
    showCrossWingTasks,
    showAllTasks,
    tasks,
    myAssignedAll,
    myWingTasks,
    crossWingTasksWithMyUsers,
  ]);

  // Tasks for list view (with status filtering)
  const baseTasks = useMemo(() => {
    if (!authUser) return [];

    // Top Management - can see all tasks with filters, but default to only assigned tasks
    if (isTopManagement) {
      let filtered = tasks || [];

      // If showAllTasks is false, show only assigned tasks
      if (!showAllTasks) {
        filtered = myAssignedAll;
      }

      // Apply wing filter if a wing is selected
      if (filterWing) {
        filtered = filtered.filter(
          (t) =>
            String(t.wing_id).toLowerCase() ===
              String(filterWing).toLowerCase() ||
            String(t.wing_name).toLowerCase() ===
              String(filterWing).toLowerCase(),
        );
      }

      return filtered;
    }

    // HOD logic with three filter options
    if (isHod) {
      let result = [];

      if (onlyMyTasks) {
        // Show only tasks assigned to HOD
        result = myAssignedAll;
      } else {
        if (showFullWingTasks) {
          // Show all tasks in HOD's wing
          result = [...result, ...myWingTasks];
        }
        if (showCrossWingTasks) {
          // Show cross-wing tasks where HOD's wing users are involved
          result = [...result, ...crossWingTasksWithMyUsers];
        }

        // Remove duplicates
        result = result.filter(
          (task, index, self) =>
            index === self.findIndex((t) => t.id === task.id),
        );
      }

      return result;
    }

    // Regular user - only their assigned tasks
    return myAssignedAll;
  }, [
    authUser,
    isHod,
    isTopManagement,
    onlyMyTasks,
    showFullWingTasks,
    showCrossWingTasks,
    showAllTasks,
    tasks,
    myAssignedAll,
    myWingTasks,
    crossWingTasksWithMyUsers,
    filterWing,
  ]);

  // Filter out archived tasks for users who are not Accountable
  const filteredBaseTasks = useMemo(() => {
    return (baseTasks || []).filter((task) => {
      const isArchived = String(task.status || "")
        .toLowerCase()
        .includes("archived");

      // If task is archived, only show to Accountable users
      if (isArchived) {
        return isAccountable(task, authUser?.id);
      }

      // Show all non-archived tasks
      return true;
    });
  }, [baseTasks, authUser, isAccountable]);

  function matchesTab(task, tabKey) {
    const st = String(task.status || "").toLowerCase();
    if (tabKey === "notstarted")
      return st.includes("not started") || st === "not started";
    if (tabKey === "inprogress")
      return st.includes("progress") || st === "" || st === "in progress";
    if (tabKey === "all") return true;
    if (tabKey === "overdue") return st.includes("overdue");
    if (tabKey === "onhold_pending") return st.includes("on hold (pending)");
    if (tabKey === "onhold") {
      return st.includes("on hold") && !st.includes("pending");
    }
    if (tabKey === "completed") return st.includes("completed");
    if (tabKey === "archived") return st.includes("archived");
    return false;
  }

  // Apply time period filter for top management
  useEffect(() => {
    if (isTopManagement && timePeriodFilter) {
      const range = getDateRangeForFilter(timePeriodFilter);
      setDateFrom(range.from);
      setDateTo(range.to);
    }
  }, [isTopManagement, timePeriodFilter]);

  // Define filteredTasks for list view
  const filteredTasks = useMemo(() => {
    const fWing = filterWing ? String(filterWing).toLowerCase() : "";
    const fSub = filterSubwing ? String(filterSubwing).toLowerCase() : "";
    const from = dateFrom ? new Date(dateFrom) : null;
    const to = dateTo ? new Date(dateTo) : null;

    return (filteredBaseTasks || []).filter((t) => {
      if (fWing) {
        const wingName = String(t.wing_name ?? t.wing ?? "").toLowerCase();
        const wingId = String(t.wing_id ?? t.wing ?? "").toLowerCase();
        if (wingName !== fWing && wingId !== fWing) return false;
      }
      if (fSub) {
        const subName = String(t.subwing_name ?? t.subwing ?? "").toLowerCase();
        const subId = String(t.subwing_id ?? t.subwing ?? "").toLowerCase();
        if (subName !== fSub && subId !== fSub) return false;
      }
      if (from || to) {
        const candDates = [];
        if (t.start_date) candDates.push(new Date(t.start_date));
        if (t.deadline_date) candDates.push(new Date(t.deadline_date));
        if (candDates.length === 0) return false;
        const inRange = candDates.some((d) => {
          if (!(d instanceof Date) || isNaN(d)) return false;
          if (from && d < from) return false;
          if (to && d > to) return false;
          return true;
        });
        if (!inRange) return false;
      }
      if (!matchesTab(t, activeTab)) return false;
      return true;
    });
  }, [
    filteredBaseTasks,
    filterWing,
    filterSubwing,
    dateFrom,
    dateTo,
    activeTab,
  ]);

  /* ---------- counts include all tabs ---------- */
  const tabCounts = useMemo(() => {
    const fWing = filterWing ? String(filterWing).toLowerCase() : "";
    const fSub = filterSubwing ? String(filterSubwing).toLowerCase() : "";
    const from = dateFrom ? new Date(dateFrom) : null;
    const to = dateTo ? new Date(dateTo) : null;

    const filtered = (filteredBaseTasks || []).filter((t) => {
      if (fWing) {
        const wingName = String(t.wing_name ?? t.wing ?? "").toLowerCase();
        const wingId = String(t.wing_id ?? t.wing ?? "").toLowerCase();
        if (wingName !== fWing && wingId !== fWing) return false;
      }
      if (fSub) {
        const subName = String(t.subwing_name ?? t.subwing ?? "").toLowerCase();
        const subId = String(t.subwing_id ?? t.subwing ?? "").toLowerCase();
        if (subName !== fSub && subId !== fSub) return false;
      }
      if (from || to) {
        const candDates = [];
        if (t.start_date) candDates.push(new Date(t.start_date));
        if (t.deadline_date) candDates.push(new Date(t.deadline_date));
        if (candDates.length === 0) return false;
        const inRange = candDates.some((d) => {
          if (!(d instanceof Date) || isNaN(d)) return false;
          if (from && d < from) return false;
          if (to && d > to) return false;
          return true;
        });
        if (!inRange) return false;
      }
      return true;
    });

    const counts = {
      notstarted: 0,
      inprogress: 0,
      all: filtered.length,
      overdue: 0,
      onhold_pending: 0,
      onhold: 0,
      completed: 0,
      archived: 0,
    };
    filtered.forEach((t) => {
      const st = String(t.status || "").toLowerCase();
      if (st.includes("not started")) counts.notstarted++;
      if (st.includes("progress") || st === "" || st === "in progress")
        counts.inprogress++;
      if (st.includes("overdue")) counts.overdue++;
      if (st.includes("on hold (pending)")) counts.onhold_pending++;
      if (st.includes("on hold") && !st.includes("pending")) counts.onhold++;
      if (st.includes("completed")) counts.completed++;
      if (st.includes("archived")) counts.archived++;
    });
    return counts;
  }, [filteredBaseTasks, filterWing, filterSubwing, dateFrom, dateTo]);

  const groupByWingSub = useCallback((arr = []) => {
    const g = {};
    (arr || []).forEach((t) => {
      const wing = t.wing_name ?? t.wing ?? "Unassigned";
      const sub = t.subwing_name ?? t.subwing ?? "General";
      if (!g[wing]) g[wing] = {};
      if (!g[wing][sub]) g[wing][sub] = [];
      g[wing][sub].push(t);
    });
    Object.keys(g).forEach((w) =>
      Object.keys(g[w]).forEach((s) =>
        g[w][s].sort((a, b) =>
          (a.deadline_datetime || "").localeCompare(b.deadline_datetime || ""),
        ),
      ),
    );
    return g;
  }, []);

  const groupedFiltered = useMemo(
    () => groupByWingSub(filteredTasks),
    [filteredTasks, groupByWingSub],
  );

  /* ---------- archive functionality ---------- */
  const handleArchiveTask = useCallback(
    async (task, reason) => {
      if (!authUser) {
        toast("Sign in first", "error");
        return;
      }
      if (!isAccountable(task, authUser.id) && !isHod && !isTopManagement) {
        toast("Only Accountable (A) can archive this task", "error");
        return;
      }

      // Determine archive status based on current task status
      let archiveStatus = "in_progress";
      const currentStatus = String(task.status || "").toLowerCase();

      if (currentStatus.includes("completed")) {
        archiveStatus = "completed";
      } else if (currentStatus.includes("on hold")) {
        archiveStatus = "on_hold";
      } else if (currentStatus.includes("not started")) {
        archiveStatus = "in_progress"; // Treat not started as in progress for archive purposes
      } else if (currentStatus.includes("overdue")) {
        archiveStatus = "in_progress"; // Treat overdue as in progress for archive purposes
      }

      const updatedNotes =
        (task.notes || "") +
        (task.notes ? "\n\n" : "") +
        `Archived on ${new Date().toLocaleDateString()}: ${reason} [archive(${archiveStatus})]`;

      const payload = {
        status: "Archived",
        notes: updatedNotes,
      };

      try {
        if (raciHook && typeof raciHook.updateItem === "function") {
          await raciHook.updateItem(task.id, payload);
          upsertTaskLocally({ ...task, ...payload });
          toast("Task archived successfully", "success");
          closeArchiveModal(); // Close modal after successful archive
        } else {
          toast("Archive API not available", "error");
        }
      } catch (e) {
        toast("Archive failed: " + (e?.message || e), "error");
      }
    },
    [
      authUser,
      raciHook,
      upsertTaskLocally,
      toast,
      isAccountable,
      isHod,
      isTopManagement,
    ],
  );

  const openArchiveModal = useCallback((task) => {
    setArchivingTask(task);
    setArchiveModalOpen(true);
  }, []);

  const closeArchiveModal = useCallback(() => {
    setArchivingTask(null);
    setArchiveModalOpen(false);
  }, []);

  // Smart archive restoration with status detection and note clearing
  const handleRestoreFromArchive = useCallback(
    async (task) => {
      if (!authUser) {
        toast("Sign in first", "error");
        return;
      }
      if (!isAccountable(task, authUser.id)) {
        toast("Only Accountable (A) can restore this task", "error");
        return;
      }

      // CLEAR ALL NOTES when restoring from archive
      const cleanedNotes = "";

      // Auto-detect status based on current date and task dates
      const today = new Date();
      let newStatus = "In Progress";

      // Check if we have archive status information in the notes
      const archiveStatusMatch = task.notes?.match(
        /archive\s*\((in_progress|completed|on_hold)\)/i,
      );

      if (archiveStatusMatch) {
        // Use the archive status from notes
        const archiveStatus = archiveStatusMatch[1].toLowerCase();
        switch (archiveStatus) {
          case "in_progress":
            // For in_progress archive, check dates to determine actual status
            if (task.start_date) {
              const startDate = new Date(task.start_date + "T00:00:00");
              if (startDate > today) {
                newStatus = "Not Started";
              }
            }

            if (task.deadline_date) {
              const deadline = new Date(task.deadline_date + "T23:59:59");
              if (deadline < today) {
                newStatus = "Overdue";
              }
            }
            // If no date conditions met, it remains "In Progress"
            break;
          case "completed":
            newStatus = "Completed";
            break;
          case "on_hold":
            newStatus = "On Hold";
            break;
          default:
            newStatus = "In Progress";
        }
      } else {
        // Fallback to date-based logic if no archive status found
        if (task.start_date) {
          const startDate = new Date(task.start_date + "T00:00:00");
          if (startDate > today) {
            newStatus = "Not Started";
          }
        }

        if (task.deadline_date) {
          const deadline = new Date(task.deadline_date + "T23:59:59");
          if (deadline < today && newStatus !== "Completed") {
            newStatus = "Overdue";
          }
        }
      }

      const payload = {
        status: newStatus,
        notes: cleanedNotes, // This is now empty string
        // Clear any archive-related fields
        hold_reason:
          task.hold_reason && !task.hold_reason.includes("archive")
            ? task.hold_reason
            : "",
        prev_status: null,
      };

      try {
        if (raciHook && typeof raciHook.updateItem === "function") {
          await raciHook.updateItem(task.id, payload);
          upsertTaskLocally({ ...task, ...payload });
          toast(
            `Task restored from archive. Status set to: ${newStatus}`,
            "success",
          );
        } else {
          toast("Update API not available", "error");
        }
      } catch (e) {
        toast("Restore failed: " + (e?.message || e), "error");
      }
    },
    [authUser, raciHook, upsertTaskLocally, toast, isAccountable],
  );

  /* ---------- Optimized inline status change ---------- */
  const handleInlineStatusChange = useCallback(
    async (taskId, newStatus) => {
      const t = tasks.find((x) => String(x.id) === String(taskId));
      if (!t) return;
      if (!authUser) {
        toast("Sign in", "error");
        return;
      }
      if (!isAccountable(t, authUser.id)) {
        toast("Only Accountable (A) can change status", "error");
        return;
      }

      // Store original task for rollback
      const originalTask = { ...t };

      // If moving to On Hold -> prompt reason and set Pending
      if (String(newStatus).toLowerCase().includes("hold")) {
        const reason = window.prompt("Provide a reason for On Hold (notes):");
        if (reason === null) {
          return;
        }
        const pendingStatus = "On Hold (Pending)";
        const payload = {
          status: pendingStatus,
          notes:
            (t.notes || "") + (t.notes ? "\n" : "") + "Hold Reason: " + reason,
          hold_reason: reason,
          prev_status: t.status ?? "In Progress",
        };

        // Optimistic update
        upsertTaskLocally({ ...t, ...payload });
        try {
          if (raciHook && typeof raciHook.updateItem === "function") {
            await raciHook.updateItem(taskId, payload);
            toast(
              "Marked On Hold (Pending). Awaiting review by reviewer.",
              "success",
            );
          } else {
            toast("Update API not available", "error");
          }
        } catch (e) {
          // Rollback on error
          upsertTaskLocally(originalTask);
          toast("Failed to set On Hold: " + (e?.message || e), "error");
        }
        return;
      }

      // Normal status change
      // Clean notes and hold_reason if applicable
      let cleanedNotes = (t.notes || "")
        .replace(/Hold Reason:[\s\S]*/i, "")
        .trim();
      const payload = {
        status: newStatus,
        hold_reason: "",
        prev_status: null,
        notes: cleanedNotes,
      };

      // Optimistic update
      upsertTaskLocally({ ...t, ...payload });

      try {
        if (raciHook && typeof raciHook.updateItem === "function") {
          await raciHook.updateItem(taskId, payload);
          toast("Status updated", "success");
        } else {
          // Rollback if API not available
          upsertTaskLocally(originalTask);
          toast("Update API not available", "error");
        }
      } catch (e) {
        // Rollback on error
        upsertTaskLocally(originalTask);
        toast("Failed to change status: " + (e?.message || e), "error");
      }
    },
    [authUser, isAccountable, raciHook, tasks, upsertTaskLocally, toast],
  );

  /* ---------- review modal ---------- */
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewTask, setReviewTask] = useState(null);
  const openReviewModal = useCallback(
    (task) => {
      if (!canReviewHold(task)) {
        toast("You are not authorized to review this hold.", "error");
        return;
      }
      setReviewTask(task);
      setReviewModalOpen(true);
    },
    [canReviewHold, toast],
  );
  const closeReviewModal = useCallback(() => {
    setReviewTask(null);
    setReviewModalOpen(false);
  }, []);

  const reviewAcceptHold = useCallback(
    async (task) => {
      if (!authUser) {
        toast("Sign in", "error");
        return;
      }
      if (!canReviewHold(task)) {
        toast("Not authorized to accept hold", "error");
        return;
      }
      try {
        const payload = {
          status: "On Hold",
          hold_accepted_by: authUser.id,
          hold_accepted_at: new Date().toISOString(),
          prev_status: null,
        };
        upsertTaskLocally({ ...task, ...payload });
        if (raciHook && typeof raciHook.updateItem === "function") {
          await raciHook.updateItem(task.id, payload);
        }
        toast("On Hold accepted", "success");
        closeReviewModal();
      } catch (e) {
        toast("Accept failed: " + (e?.message || e), "error");
      }
    },
    [
      authUser,
      raciHook,
      upsertTaskLocally,
      toast,
      canReviewHold,
      closeReviewModal,
    ],
  );

  const reviewDenyHold = useCallback(
    async (task) => {
      if (!authUser) {
        toast("Sign in", "error");
        return;
      }
      if (!canReviewHold(task)) {
        toast("Not authorized to reject hold", "error");
        return;
      }
      try {
        const today = new Date();
        let newStatus = "In Progress";
        if (task.deadline_date) {
          const dl = new Date(task.deadline_date + "T23:59:59");
          if (dl < today) newStatus = "Overdue";
        }
        if (task.start_date) {
          const sd = new Date(task.start_date + "T00:00:00");
          if (sd > today) newStatus = "Not Started";
        }
        let cleanedNotes = (task.notes || "")
          .replace(/Hold Reason:[\s\S]*/i, "")
          .trim();
        const payload = {
          status: newStatus,
          hold_rejected_by: authUser.id,
          hold_rejected_at: new Date().toISOString(),
          hold_reason: "",
          prev_status: null,
          notes: cleanedNotes,
        };
        upsertTaskLocally({ ...task, ...payload });
        if (raciHook && typeof raciHook.updateItem === "function") {
          await raciHook.updateItem(task.id, payload);
        }
        toast("Hold rejected. Task returned to " + newStatus, "success");
        closeReviewModal();
      } catch (e) {
        toast("Reject failed: " + (e?.message || e), "error");
      }
    },
    [
      authUser,
      raciHook,
      upsertTaskLocally,
      toast,
      canReviewHold,
      closeReviewModal,
    ],
  );

  /* ---------- open/edit/save flows ---------- */
  const openNewTask = useCallback(() => {
    if (!authUser) {
      toast("Please sign in to create tasks", "error");
      return;
    }
    setEditingTask({
      id: null,
      title: "",
      wing_id: authUser.wing_id ?? authUser.wing ?? "",
      subwing_id: "",
      start_date: "",
      start_time: "",
      deadline_date: "",
      deadline_time: "",
      status: "In Progress",
      roles: [
        {
          id: `local_a_${authUser.id}`,
          raci_id: null,
          role: "A",
          user_id: String(authUser.id),
        },
      ],
      notes: "",
    });
    setTaskModalOpen(true);
  }, [authUser, toast]);

  const openEditTask = useCallback(
    (task) => {
      if (!authUser) {
        toast("Please sign in", "error");
        return;
      }

      // Prevent editing archived tasks
      if (
        String(task.status || "")
          .toLowerCase()
          .includes("archived")
      ) {
        toast("Cannot edit archived tasks", "error");
        return;
      }

      if (!isAccountable(task, authUser.id) && !isHod && !isTopManagement) {
        toast("Only Accountable (A) can edit this task", "error");
        return;
      }
      const s = extractDateTimeParts(
        task.start_datetime || task.start || task.start_date || "",
      );
      const dd = extractDateTimeParts(
        task.deadline_datetime || task.deadline || task.deadline_date || "",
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
    [authUser, isAccountable, isHod, isTopManagement, wings, subwings, toast],
  );

  const handleSaveTask = useCallback(
    async (payload) => {
      if (!authUser) {
        toast("Sign in first", "error");
        throw new Error("unauthorized");
      }

      // Prevent saving archived tasks
      if (
        String(payload.status || "")
          .toLowerCase()
          .includes("archived")
      ) {
        toast("Cannot modify archived tasks", "error");
        throw new Error("cannot modify archived task");
      }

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

      const finalRoles = dedupeRoles(
        (payload.roles || []).map((r) => ({
          id: r.id ?? null,
          user_id: r.user_id ?? r.uid ?? r.userId,
          role: String((r.role ?? r.letter ?? "").toUpperCase()).slice(0, 1),
        })),
      );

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
          const toSendNoRoles = { ...toSend };
          delete toSendNoRoles.roles;
          delete toSendNoRoles.responsible;
          delete toSendNoRoles.accountable;
          delete toSendNoRoles.consulted;
          delete toSendNoRoles.informed;

          if (raciHook && typeof raciHook.updateItem === "function") {
            saved = await raciHook.updateItem(payload.id, toSendNoRoles);
          } else {
            throw new Error("missing updateItem hook");
          }
        } else {
          if (raciHook && typeof raciHook.createItem === "function") {
            saved = await raciHook.createItem(toSend);
          } else {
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

        const taskId =
          norm && norm.id
            ? norm.id
            : payload.id
              ? payload.id
              : returned && returned.id
                ? returned.id
                : null;

        if (taskId && raciHook) {
          let serverRoles = [];
          if (typeof raciHook.fetchRoles === "function") {
            try {
              const rr = await raciHook.fetchRoles(taskId);
              serverRoles = dedupeRoles(
                safeArray(rr).map(normalizeRoleEntry).filter(Boolean),
              );
            } catch (e) {
              console.warn(
                "fetchRoles failed during save sync",
                e?.message || e,
              );
              serverRoles = [];
            }
          } else {
            serverRoles = [];
          }

          const serverSet = new Map();
          for (const r of serverRoles)
            serverSet.set(`${r.role}::${r.user_id}`, r);
          const payloadSet = new Map();
          for (const r of finalRoles)
            payloadSet.set(`${r.role}::${r.user_id}`, r);

          const toAdd = [];
          for (const [key, r] of payloadSet.entries())
            if (!serverSet.has(key)) toAdd.push(r);
          const toRemove = [];
          for (const [key, r] of serverSet.entries())
            if (!payloadSet.has(key)) toRemove.push(r);

          for (const a of toAdd) {
            try {
              if (typeof raciHook.addRole === "function") {
                await raciHook.addRole({
                  raci_id: taskId,
                  role: a.role,
                  user_id: a.user_id,
                });
              }
            } catch (e) {
              console.error("addRole error", e);
            }
          }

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
              needAtomicUpdate = true;
            }
          }

          if (needAtomicUpdate) {
            const finalServerShape = dedupeRoles(finalRoles);
            try {
              if (typeof raciHook.setRoles === "function") {
                await raciHook.setRoles(taskId, finalServerShape);
              } else if (typeof raciHook.updateRoles === "function") {
                await raciHook.updateRoles(taskId, finalServerShape);
              } else if (typeof raciHook.updateItem === "function") {
                const payloadRoles = {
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
                await raciHook.updateItem(taskId, payloadRoles);
              }
            } catch (e) {
              console.error("Atomic role update failed", e);
              toast("Failed to persist role removals", "error");
            }
          }

          try {
            if (typeof raciHook.fetchRoles === "function") {
              const rr2 = await raciHook.fetchRoles(taskId);
              const rolesRefreshed = dedupeRoles(
                safeArray(rr2).map(normalizeRoleEntry).filter(Boolean),
              );
              upsertTaskLocally({ id: taskId, roles: rolesRefreshed });
            } else {
              upsertTaskLocally({ id: taskId, roles: finalRoles });
            }
          } catch (e) {
            console.warn("fetchRoles refresh failed after sync", e);
            upsertTaskLocally({ id: taskId, roles: finalRoles });
          }
        }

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
              if (v !== null && v !== undefined && String(v) !== "")
                merged[k] = v;
            } else {
              merged[k] = v;
            }
          });
        } else {
          if ((!merged.wing_id || merged.wing_id === "") && toSend.wing_id)
            merged.wing_id = String(toSend.wing_id);
          if (
            (!merged.subwing_id || merged.subwing_id === "") &&
            (toSend.subw_id || toSend.subwing_id)
          )
            merged.subwing_id = String(toSend.subw_id ?? toSend.subwing_id);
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
    [authUser, raciHook, tasks, upsertTaskLocally, toast, wings, subwings],
  );

  /* ---------- role picker ---------- */
  const openRolePickerFromModal = useCallback(
    (letter, modalTaskLocal, updateModalRoles) => {
      setRolePickerLetter(letter);
      setRolePickerTask({ ...modalTaskLocal, updateModalRoles });
      setRolePickerOpen(true);
    },
    [],
  );

  const handleSaveRolesFromPicker = useCallback(
    async (selectedIds) => {
      const letter = rolePickerLetter;
      const task = rolePickerTask;
      if (!task) {
        setRolePickerOpen(false);
        return;
      }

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

      let serverRoles = [];
      if (raciHook && typeof raciHook.fetchRoles === "function") {
        try {
          const rr = await raciHook.fetchRoles(task.id);
          serverRoles = dedupeRoles(
            safeArray(rr).map(normalizeRoleEntry).filter(Boolean),
          );
        } catch (e) {
          console.warn("fetchRoles failed in role picker", e);
          serverRoles = dedupeRoles(
            (task.roles || []).map(normalizeRoleEntry).filter(Boolean),
          );
        }
      } else {
        serverRoles = dedupeRoles(
          (task.roles || []).map(normalizeRoleEntry).filter(Boolean),
        );
      }

      const existingServerUserIds = serverRoles
        .filter((r) => String((r.role || "").toUpperCase()) === letter)
        .map((r) => String(r.user_id));
      const toAddUserIds = selectedIds
        .map(String)
        .filter((id) => !existingServerUserIds.includes(id));
      const toRemoveRoleRows = serverRoles.filter(
        (r) =>
          String((r.role || "").toUpperCase()) === letter &&
          !selectedIds.map(String).includes(String(r.user_id)),
      );

      for (const uid of toAddUserIds) {
        try {
          if (raciHook && typeof raciHook.addRole === "function") {
            await raciHook.addRole({
              raci_id: task.id,
              role: letter,
              user_id: uid,
            });
          } else {
            toast("Cannot persist new role (no addRole API)", "error");
          }
        } catch (e) {
          toast("Failed to add role for user " + uid, "error");
        }
      }

      for (const rr of toRemoveRoleRows) {
        if (!rr.id) {
          toast("Cannot remove role (missing role id on server row)", "error");
          continue;
        }
        try {
          if (raciHook && typeof raciHook.removeRole === "function") {
            await raciHook.removeRole(rr.id);
          } else {
            toast("Cannot remove role (no removeRole API)", "error");
          }
        } catch (e) {
          toast("Failed to remove role for user " + rr.user_id, "error");
        }
      }

      try {
        if (raciHook && typeof raciHook.fetchRoles === "function") {
          const rr2 = await raciHook.fetchRoles(task.id);
          const roles = dedupeRoles(
            safeArray(rr2).map(normalizeRoleEntry).filter(Boolean),
          );
          upsertTaskLocally({ ...task, roles });
        } else {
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
          toast("Roles updated locally (no fetchRoles)", "info");
        }
      } catch (e) {
        console.warn("fetchRoles refresh failed after picker sync", e);
      }

      setRolePickerOpen(false);
      toast("Roles processed", "success");
    },
    [rolePickerLetter, rolePickerTask, raciHook, upsertTaskLocally, toast],
  );

  // Updated getWingIcon function that uses the wings data
  const getWingIconForDisplay = useCallback(
    (wingNameOrId) => {
      return getWingIcon(wingNameOrId, wings);
    },
    [wings],
  );

  /* ---------- UI ---------- */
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
          <div className="mt-2 small text-muted">Loading dashboard…</div>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Minimized Header Section */}
      <header className="page-header page-header-dark bg-gradient-primary-to-secondary pb-2 mb-3">
        <div className="container-fluid px-4">
          <div
            className="page-header-content pt-2"
            style={{ paddingBottom: "5px" }}
          >
            <div className="row align-items-center justify-content-between">
              <div className="col-auto">
                <h4 className="page-header-title mb-1">
                  <div className="page-header-icon">
                    <i data-feather="bar-chart"></i>
                  </div>
                  RACI Dashboard
                </h4>
                <div className="page-header-subtitle small">
                  Task management and analytics
                </div>
              </div>
              <div className="col-auto">
                <div className="d-flex gap-2">
                  <button
                    id="btn-new-task-dash"
                    className="btn btn-primary btn-sm"
                    onClick={openNewTask}
                  >
                    <i className="fas fa-plus me-1"></i>
                    New Task
                  </button>
                  <button
                    className="btn btn-outline-light btn-sm"
                    onClick={() => loadAll()}
                  >
                    <i className="fas fa-sync-alt me-1"></i>
                    Refresh
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="container-fluid px-4">
        {/* Charts Section - Using the new RaciCharts component */}
        <RaciCharts
          tasks={tasksForCharts}
          isHod={isHod}
          isTopManagement={isTopManagement}
          showAllTasks={showAllTasks}
        />

        {/* Filters Card */}
        <div className="card border-0 shadow-sm mb-4">
          <div className="card-body p-4">
            {/* Top Management View All Tasks Checkbox */}
            {isTopManagement && (
              <div className="row mb-3 pb-3 border-bottom">
                <div className="col-12">
                  <div className="form-check">
                    <input
                      id="view-all-tasks-checkbox"
                      className="form-check-input"
                      type="checkbox"
                      checked={showAllTasks}
                      onChange={(e) => setShowAllTasks(e.target.checked)}
                    />
                    <label
                      className="form-check-label fw-medium text-dark"
                      htmlFor="view-all-tasks-checkbox"
                    >
                      <i className="fas fa-eye me-2 text-primary"></i>
                      View all Tasks
                    </label>
                  </div>
                  <div className="small text-muted mt-1">
                    {showAllTasks
                      ? "Viewing all tasks across the organization"
                      : "Viewing only your assigned tasks"}
                  </div>
                </div>
              </div>
            )}

            <div className="row g-3 align-items-end">
              {/* Wing Filter */}
              <div className="col-xl-2 col-lg-3 col-md-4 col-sm-6">
                <label className="form-label fw-medium text-dark mb-2 small">
                  <i className="fas fa-building me-1 text-muted small"></i>
                  Wing
                </label>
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

              {/* Subwing Filter */}
              <div className="col-xl-2 col-lg-3 col-md-4 col-sm-6">
                <label className="form-label fw-medium text-dark mb-2 small">
                  <i className="fas fa-layer-group me-1 text-muted small"></i>
                  Subwing
                </label>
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

              {/* Date Range Filter */}
              <div className="col-xl-3 col-lg-4 col-md-6 col-sm-12">
                <label className="form-label fw-medium text-dark mb-2 small">
                  <i className="fas fa-calendar-alt me-1 text-muted small"></i>
                  Date Range
                </label>
                <div className="d-flex gap-2">
                  <div className="flex-fill">
                    <input
                      id="searchByDateFrom"
                      className="form-control form-control-sm"
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      placeholder="From"
                    />
                  </div>
                  <div className="flex-fill">
                    <input
                      id="searchByDateTo"
                      className="form-control form-control-sm"
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      placeholder="To"
                    />
                  </div>
                </div>
              </div>

              {/* Top Management Time Period Filter */}
              {isTopManagement && (
                <div className="col-xl-2 col-lg-3 col-md-4 col-sm-6">
                  <label className="form-label fw-medium text-dark mb-2 small">
                    <i className="fas fa-clock me-1 text-muted small"></i>
                    Time Period
                  </label>
                  <select
                    className="form-select form-select-sm"
                    value={timePeriodFilter}
                    onChange={(e) => setTimePeriodFilter(e.target.value)}
                  >
                    <option value="">All Time</option>
                    <option value="currentMonth">Current Month</option>
                    <option value="last3months">Last 3 Months</option>
                    <option value="last6months">Last 6 Months</option>
                    <option value="currentYear">Current Year</option>
                  </select>
                </div>
              )}

              {/* Action Buttons */}
              <div className="col-xl-3 col-lg-3 col-md-6 col-sm-12">
                <div className="d-flex gap-2 justify-content-end">
                  <button
                    id="manage-clear-filters"
                    className="btn btn-outline-danger btn-sm"
                    onClick={() => {
                      setFilterWing("");
                      setFilterSubwing("");
                      setDateFrom("");
                      setDateTo("");
                      setTimePeriodFilter("");
                      setOnlyMyTasks(true);
                      setShowFullWingTasks(false);
                      setShowCrossWingTasks(false);
                      setShowAllTasks(false);
                    }}
                  >
                    <i className="fas fa-times me-1"></i>
                    Clear All
                  </button>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => loadAll()}
                  >
                    <i className="fas fa-sync-alt me-1"></i>
                    Apply
                  </button>
                </div>
              </div>
            </div>

            {/* HOD Filter Section */}
            {isHod && (
              <div className="row mt-4 pt-3 border-top">
                <div className="col-12">
                  <label className="form-label fw-medium text-dark mb-3 small">
                    <i className="fas fa-user-shield me-1 text-primary"></i>
                    HOD View Options
                  </label>
                  <div className="d-flex flex-wrap gap-3">
                    <div className="form-check">
                      <input
                        id="only-my-tasks-checkbox"
                        className="form-check-input"
                        type="checkbox"
                        checked={onlyMyTasks}
                        onChange={(e) => {
                          setOnlyMyTasks(e.target.checked);
                          if (e.target.checked) {
                            setShowFullWingTasks(false);
                            setShowCrossWingTasks(false);
                          }
                        }}
                      />
                      <label
                        className="form-check-label small"
                        htmlFor="only-my-tasks-checkbox"
                      >
                        Only My Assigned Work
                      </label>
                    </div>
                    <div className="form-check">
                      <input
                        id="full-wing-tasks-checkbox"
                        className="form-check-input"
                        type="checkbox"
                        checked={showFullWingTasks}
                        onChange={(e) => {
                          setShowFullWingTasks(e.target.checked);
                          if (e.target.checked) {
                            setOnlyMyTasks(false);
                          }
                        }}
                      />
                      <label
                        className="form-check-label small"
                        htmlFor="full-wing-tasks-checkbox"
                      >
                        Full Wing Work
                      </label>
                    </div>
                    <div className="form-check">
                      <input
                        id="cross-wing-tasks-checkbox"
                        className="form-check-input"
                        type="checkbox"
                        checked={showCrossWingTasks}
                        onChange={(e) => {
                          setShowCrossWingTasks(e.target.checked);
                          if (e.target.checked) {
                            setOnlyMyTasks(false);
                          }
                        }}
                      />
                      <label
                        className="form-check-label small"
                        htmlFor="cross-wing-tasks-checkbox"
                      >
                        Cross-Wing Tasks
                      </label>
                    </div>
                  </div>
                  <div className="mt-2 small text-muted">
                    Charts update in real-time based on your view selection
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Status Tabs */}
        <div className="mb-3 d-flex gap-2 align-items-center flex-wrap">
          <button
            className={`btn btn-sm ${
              activeTab === "notstarted"
                ? "btn-primary"
                : "btn-outline-secondary"
            } d-flex align-items-center gap-1`}
            onClick={() => setActiveTab("notstarted")}
          >
            Not Started
            <span className="badge bg-light text-dark ms-1">
              {tabCounts.notstarted}
            </span>
          </button>

          <button
            className={`btn btn-sm ${
              activeTab === "inprogress"
                ? "btn-primary"
                : "btn-outline-secondary"
            } d-flex align-items-center gap-1`}
            onClick={() => setActiveTab("inprogress")}
          >
            In Progress
            <span className="badge bg-light text-dark ms-1">
              {tabCounts.inprogress}
            </span>
          </button>

          <button
            className={`btn btn-sm ${
              activeTab === "all" ? "btn-primary" : "btn-outline-secondary"
            } d-flex align-items-center gap-1`}
            onClick={() => setActiveTab("all")}
          >
            All
            <span className="badge bg-light text-dark ms-1">
              {tabCounts.all}
            </span>
          </button>

          <button
            className={`btn btn-sm ${
              activeTab === "overdue" ? "btn-primary" : "btn-outline-secondary"
            } d-flex align-items-center gap-1`}
            onClick={() => setActiveTab("overdue")}
          >
            Overdue
            <span className="badge bg-light text-dark ms-1">
              {tabCounts.overdue}
            </span>
          </button>

          <button
            className={`btn btn-sm ${
              activeTab === "onhold_pending"
                ? "btn-primary"
                : "btn-outline-secondary"
            } d-flex align-items-center gap-1`}
            onClick={() => setActiveTab("onhold_pending")}
          >
            On Hold (Pending)
            <span className="badge bg-light text-dark ms-1">
              {tabCounts.onhold_pending}
            </span>
          </button>

          <button
            className={`btn btn-sm ${
              activeTab === "onhold" ? "btn-primary" : "btn-outline-secondary"
            } d-flex align-items-center gap-1`}
            onClick={() => setActiveTab("onhold")}
          >
            On Hold
            <span className="badge bg-light text-dark ms-1">
              {tabCounts.onhold}
            </span>
          </button>

          <button
            className={`btn btn-sm ${
              activeTab === "completed"
                ? "btn-primary"
                : "btn-outline-secondary"
            } d-flex align-items-center gap-1`}
            onClick={() => setActiveTab("completed")}
          >
            Completed
            <span className="badge bg-light text-dark ms-1">
              {tabCounts.completed}
            </span>
          </button>

          <button
            className={`btn btn-sm ${
              activeTab === "archived" ? "btn-primary" : "btn-outline-secondary"
            } d-flex align-items-center gap-1`}
            onClick={() => setActiveTab("archived")}
          >
            Archived
            <span className="badge bg-light text-dark ms-1">
              {tabCounts.archived}
            </span>
          </button>
        </div>

        {/* Content grouped by wing/subwing */}
        {Object.keys(groupedFiltered).length === 0 ? (
          <div className="card p-4 mb-3 text-muted text-center">
            <i className="fas fa-inbox fa-2x mb-2 opacity-50"></i>
            <div>No tasks found for the selected filters.</div>
          </div>
        ) : (
          Object.entries(groupedFiltered).map(([wing, subs]) =>
            Object.entries(subs).map(([sub, rows]) => (
              <div key={`group_${wing}_${sub}`} className="card p-3 mb-3">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <div>
                    <div className="fw-semibold">
                      {wing} › {sub}
                    </div>
                    <div className="small text-muted">{rows.length} tasks</div>
                  </div>
                </div>

                <div className="matrix-table">
                  <div className="matrix-row matrix-head mb-2">
                    <div className="task-col">Task / Deliverable</div>
                    <div className="role-col">Responsible (R)</div>
                    <div className="role-col">Accountable (A)</div>
                    <div className="role-col">Consulted (C)</div>
                    <div className="role-col">Informed (I)</div>
                    <div className="status-col">Status</div>
                    <div className="startdate-col">Start Date</div>
                    <div className="deadline-col">Deadline</div>
                  </div>

                  {rows.map((task) => (
                    <TaskRow
                      key={task.id || Math.random()}
                      task={task}
                      allTasks={tasks}
                      users={users} // Pass all users for task rows
                      usersMap={usersMap} // Pass all users map for task rows
                      usersLoader={loadUsers}
                      roleUserIdsFor={(letter) =>
                        (task.roles || [])
                          .filter((r) => r.role === letter)
                          .map((r) => r.user_id)
                      }
                      onEdit={() => openEditTask(task)}
                      onArchive={() => openArchiveModal(task)}
                      onRestoreFromArchive={() =>
                        handleRestoreFromArchive(task)
                      }
                      onOpenRolePicker={(letter) => {
                        setRolePickerLetter(letter);
                        setRolePickerTask(task);
                        setRolePickerOpen(true);
                      }}
                      onInlineStatusChange={(newStatus) =>
                        handleInlineStatusChange(task.id, newStatus)
                      }
                      onAcceptHold={(t) => reviewAcceptHold(t)}
                      onRejectHold={(t) => reviewDenyHold(t)}
                      onReviewHold={(t) => openReviewModal(t)}
                      // NEW PROP PASSED HERE
                      onView={() => {
                        setViewingTask(task);
                        setViewTaskModalOpen(true);
                      }}
                      canReviewHold={canReviewHold}
                      authUser={authUser}
                      isCrossWingTask={isCrossWingTask(task)}
                      hasUsersFromMyWing={hasUsersFromMyWing(task)}
                      involvedWingIcons={getInvolvedWingIcons(task)}
                      myWingIdentifier={myWingIdentifier}
                      myWingName={myWingName}
                      myWingIcon={myWingIcon}
                      isHod={isHod}
                      isTopManagement={isTopManagement}
                      showCrossWingTasks={showCrossWingTasks}
                      wingIcons={WING_ICONS}
                      getWingIcon={getWingIconForDisplay}
                      wings={wings}
                    />
                  ))}
                </div>
              </div>
            )),
          )
        )}

        {/* Modals - Pass ACTIVE users only to modals */}
        <TaskModal
          visible={taskModalOpen}
          initial={editingTask}
          wings={wings}
          subwings={subwings}
          users={activeUsers} // Pass ONLY active users
          usersMap={activeUsersMap} // Pass ONLY active users map
          onClose={() => {
            setTaskModalOpen(false);
            setEditingTask(null);
          }}
          onSave={(data) => handleSaveTask(data)}
          onOpenRolePicker={(letter, modalTaskLocal, updateModalRoles) =>
            openRolePickerFromModal(letter, modalTaskLocal, updateModalRoles)
          }
          authUser={authUser}
          onAcceptHold={(t) => reviewAcceptHold(t)}
          onRejectHold={(t) => reviewDenyHold(t)}
        />

        <RolePickerModal
          visible={rolePickerOpen}
          role={rolePickerLetter}
          users={activeUsers} // Pass ONLY active users
          usersMap={activeUsersMap} // Pass ONLY active users map
          usersLoader={loadActiveUsers}
          initialSelectedIds={
            rolePickerTask && rolePickerTask.roles
              ? (rolePickerTask.roles || [])
                  .filter((r) => r.role === rolePickerLetter)
                  .map((r) => r.user_id)
              : []
          }
          onClose={() => setRolePickerOpen(false)}
          onSave={(sel) => handleSaveRolesFromPicker(sel)}
          authUser={authUser}
          // New props for filtering
          wings={wings}
          subwings={subwings}
          taskWingId={rolePickerTask?.wing_id || ""}
          taskSubwingId={rolePickerTask?.subwing_id || ""}
          isTopManagement={isTopManagement}
        />

        {/* Archive modal */}
        <ArchiveModal
          visible={archiveModalOpen}
          task={archivingTask}
          onClose={closeArchiveModal}
          onArchive={handleArchiveTask}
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

        {/* Review modal */}
        {reviewModalOpen && reviewTask && (
          <div
            className="modal show d-block"
            tabIndex="-1"
            role="dialog"
            style={{ background: "rgba(0,0,0,0.35)" }}
          >
            <div
              className="modal-dialog modal-dialog-centered modal-sm"
              role="document"
            >
              <div className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title">Review On Hold</h5>
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => closeReviewModal()}
                  />
                </div>
                <div className="modal-body">
                  <div className="fw-semibold mb-2">{reviewTask.title}</div>
                  <div className="small text-muted mb-2">
                    {reviewTask.hold_reason ? (
                      <>
                        <div>
                          <strong>Hold reason:</strong>
                        </div>
                        <div style={{ whiteSpace: "pre-wrap" }}>
                          {reviewTask.hold_reason}
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <strong>Notes:</strong>
                        </div>
                        <div style={{ whiteSpace: "pre-wrap" }}>
                          {reviewTask.notes || "No notes"}
                        </div>
                      </>
                    )}
                  </div>
                  <div className="small text-muted">
                    Requested by:{" "}
                    {(reviewTask.roles || [])
                      .filter((r) => r.role === "A")
                      .map((r) => usersMap[r.user_id]?.name || r.user_id)
                      .join(", ") || "—"}
                  </div>
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline-danger"
                    onClick={() => reviewDenyHold(reviewTask)}
                  >
                    Deny
                  </button>
                  <button
                    type="button"
                    className="btn btn-success"
                    onClick={() => reviewAcceptHold(reviewTask)}
                  >
                    Accept
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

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
      </div>
    </div>
  );
}
