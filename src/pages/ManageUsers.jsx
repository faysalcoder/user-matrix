// src/pages/ManageUsers.jsx
import React, { useEffect, useMemo, useState, useRef } from "react";
import feather from "feather-icons";
import API from "../api/axios";

import useUser from "../hooks/useUser";
import useWing from "../hooks/useWing";
import useSubwing from "../hooks/useSubwing";
import useLocation from "../hooks/useLocation";
import useAuth from "../hooks/useAuth";

import UserFormModal from "../components/UserFormModal";
import ProfileViewModal from "../components/ProfileViewModal";

/* ---------- small helpers ---------- */
function LoadingSpinner({ size = 24 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 38 38"
      xmlns="http://www.w3.org/2000/svg"
      style={{ verticalAlign: "middle" }}
    >
      <g
        transform="translate(1 1)"
        strokeWidth="2"
        fill="none"
        fillRule="evenodd"
      >
        <circle strokeOpacity="0.25" stroke="#0d6efd" cx="18" cy="18" r="18" />
        <path d="M36 18c0-9.94-8.06-18-18-18" stroke="#0d6efd">
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="0 18 18"
            to="360 18 18"
            dur="1s"
            repeatCount="indefinite"
          />
        </path>
      </g>
    </svg>
  );
}

function StatusBadge({ status }) {
  if (!status) return <span className="badge bg-light text-dark">-</span>;
  const s = String(status).toLowerCase();
  if (s === "active") return <span className="badge bg-success">Active</span>;
  if (s === "deactive")
    return <span className="badge bg-secondary">Deactive</span>;
  if (s === "suspended" || s === "block" || s === "blocked")
    return <span className="badge bg-danger">Suspended</span>;
  return <span className="badge bg-light text-dark">{status}</span>;
}

/* tiny toast */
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

/* modal (small inline fallback already present) */
function Modal({ open, title, onClose, children, footer, size = "md" }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" style={{ zIndex: 12000 }}>
      <div
        className="modal d-block"
        role="dialog"
        tabIndex="-1"
        onClick={onClose}
        style={{ zIndex: 12001, overflowY: "auto" }}
      >
        <div
          className={`modal-dialog modal-${size}`}
          role="document"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">{title}</h5>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={onClose}
              />
            </div>
            <div className="modal-body">{children}</div>
            {footer && <div className="modal-footer">{footer}</div>}
          </div>
        </div>
      </div>
      <style>{`.modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.45); display:flex; align-items:center; justify-content:center; } .img-preview{width:110px;height:110px;object-fit:cover;border-radius:8px;border:1px solid #e9ecef}`}</style>
    </div>
  );
}

/**
 * Helper: read File as data URL (returns Promise<string>)
 */
function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => {
      reader.abort();
      reject(new Error("Failed to read file"));
    };
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

/* ---------- ManageUsers component ---------- */
export default function ManageUsers() {
  const { user: authUser } = useAuth() || {};
  // NOTE: simplified useUser exposes fetchUsers, fetchUser, updateUser
  const { fetchUsers, fetchUser, updateUser } = useUser();
  const { listWings } = useWing();
  // simplified useSubwing exposes fetchSubwings and listByWing in my suggested hook
  const { fetchSubwings, listByWing } = useSubwing();
  const { listLocations } = useLocation();

  const { toasts, push, remove } = useToasts();

  const [users, setUsers] = useState([]);
  const [allUsers, setAllUsers] = useState([]); // Store all users for client-side filtering
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const [wings, setWings] = useState([]);
  const [subwings, setSubwings] = useState([]);
  const [locations, setLocations] = useState([]);

  const [selected, setSelected] = useState(new Set());
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [wingFilter, setWingFilter] = useState("");
  const [subwingFilter, setSubwingFilter] = useState("");
  const [sortBy, setSortBy] = useState("id");
  const [sortDir, setSortDir] = useState("desc");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const fileInputRef = useRef(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [subwingOptionsForForm, setSubwingOptionsForForm] = useState([]);

  const [form, setForm] = useState({
    wing_id: "",
    subw_id: "",
    name: "",
    email: "",
    phone: "",
    employee_id: "",
    location_id: "",
    designation: "",
    profile_img_file: null,
    role: 2,
    password: "",
    status: "active",
  });

  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    deactive: 0,
    suspended: 0,
  });

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileUser, setProfileUser] = useState(null);

  const wingMap = useMemo(() => {
    const m = {};
    (wings || []).forEach((w) => (m[String(w.id)] = w));
    return m;
  }, [wings]);

  const subwingMap = useMemo(() => {
    const m = {};
    (subwings || []).forEach((s) => (m[String(s.id)] = s));
    return m;
  }, [subwings]);

  const locationMap = useMemo(() => {
    const m = {};
    (locations || []).forEach((l) => (m[String(l.id)] = l));
    return m;
  }, [locations]);

  const normalizeRole = (r) => {
    const n = Number(r);
    if (Number.isFinite(n) && [0, 1, 2, 3, 4].includes(n)) return n;
    return 2;
  };

  const normalizeStatus = (v) => {
    if (v === null || v === undefined) return "deactive";
    if (typeof v === "number") {
      if (v === 1) return "active";
      if (v === 0) return "deactive";
      if (v === 2) return "suspended";
    }
    const s = String(v).toLowerCase().trim();
    if (["active", "1", "true", "yes"].includes(s)) return "active";
    if (["deactive", "inactive", "0", "false", "no"].includes(s))
      return "deactive";
    if (["block", "blocked", "suspended", "2"].includes(s)) return "suspended";
    return "deactive";
  };

  const parseOptionalId = (v) => {
    if (v === "" || v === null || v === undefined) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  const computeStats = (list, overrideTotal = null) => {
    const s = {
      total: overrideTotal ?? list.length,
      active: 0,
      deactive: 0,
      suspended: 0,
    };
    for (const u of list) {
      const st = normalizeStatus(u.status);
      if (st === "active") s.active++;
      else if (st === "deactive") s.deactive++;
      else if (st === "suspended") s.suspended++;
    }
    setStats(s);
  };

  const extractStatsFromResponse = (res, rows) => {
    if (!res) return null;
    try {
      if (res.stats && typeof res.stats === "object") {
        const st = res.stats;
        return {
          total: st.total ?? st.count ?? rows.length,
          active: st.active ?? st.total_active ?? 0,
          deactive: st.deactive ?? st.total_deactive ?? 0,
          suspended: st.suspended ?? st.total_suspended ?? 0,
        };
      }
      if (res.meta && typeof res.meta === "object") {
        const m = res.meta;
        if (m.counts && typeof m.counts === "object") {
          return {
            total: m.total ?? rows.length,
            active: m.counts.active ?? 0,
            deactive: m.counts.deactive ?? 0,
            suspended: m.counts.suspended ?? 0,
          };
        }
      }
      if (
        typeof res.total_active !== "undefined" ||
        typeof res.total_deactive !== "undefined"
      ) {
        return {
          total: res.total ?? rows.length,
          active: res.total_active ?? 0,
          deactive: res.total_deactive ?? 0,
          suspended: res.total_suspended ?? 0,
        };
      }
      if (
        typeof res.active !== "undefined" ||
        typeof res.deactive !== "undefined"
      ) {
        return {
          total: res.total ?? rows.length,
          active: res.active ?? 0,
          deactive: res.deactive ?? 0,
          suspended: res.suspended ?? 0,
        };
      }
    } catch (err) {
      // ignore and fallback
    }
    return null;
  };

  const findWingName = (wid) => {
    if (wid == null) return null;
    const m = wingMap[String(wid)];
    if (m && (m.name || m.title)) return m.name || m.title;
    const found = wings.find((w) => String(w.id) === String(wid));
    return found ? (found.name ?? found.title ?? null) : null;
  };
  const findSubwingName = (sid) => {
    if (sid == null) return null;
    const m = subwingMap[String(sid)];
    if (m && (m.name || m.title)) return m.name || m.title;
    const found = subwings.find((s) => String(s.id) === String(sid));
    return found ? (found.name ?? found.title ?? null) : null;
  };
  const findLocationName = (lid) => {
    if (lid == null) return null;
    const m = locationMap[String(lid)];
    if (m && (m.country || m.name)) return m.country || m.name;
    const found = locations.find((l) => String(l.id) === String(lid));
    return found ? (found.country ?? found.name ?? null) : null;
  };

  const enrichUserWithNames = (u) => {
    if (!u) return u;
    const wingName =
      u.wing_name ??
      (u.wing && (u.wing.name || u.wing.title)
        ? u.wing.name || u.wing.title
        : null) ??
      findWingName(u.wing_id ?? (u.wing && u.wing.id));
    const subwName =
      u.subw_name ??
      (u.subwing && (u.subwing.name || u.subwing.title)
        ? u.subwing.name || u.subwing.title
        : null) ??
      (u.subw && (u.subw.name || u.subw.title)
        ? u.subw.name || u.subw.title
        : null) ??
      findSubwingName(
        u.subw_id ?? (u.subwing && u.subwing.id) ?? (u.subw && u.subw.id),
      );
    const locationName =
      u.location_name ??
      (u.location && (u.location.country || u.location.name)
        ? u.location.country || u.location.name
        : null) ??
      findLocationName(u.location_id ?? (u.location && u.location.id));

    return {
      ...u,
      wing_name: wingName,
      subw_name: subwName,
      location_name: locationName,
      role: normalizeRole(u.role ?? u.role_id ?? u.role),
      status: normalizeStatus(u.status),
    };
  };

  async function loadWings() {
    try {
      const res = await listWings({ limit: 1000 });
      const rows = Array.isArray(res) ? res : (res?.data ?? []);
      setWings(rows);
    } catch (err) {
      push({
        title: "Wings load failed",
        message: String(err?.message || err),
        type: "error",
      });
    }
  }

  async function loadSubwings() {
    try {
      // use simplified hook API name
      const res = await fetchSubwings({ limit: 1000 });
      const rows = Array.isArray(res) ? res : (res?.data ?? []);
      setSubwings(rows);
    } catch (err) {
      push({
        title: "Subwings load failed",
        message: String(err?.message || err),
        type: "error",
      });
    }
  }

  async function loadLocations() {
    try {
      const res = await listLocations({ limit: 1000 });
      const rows = Array.isArray(res) ? res : (res?.data ?? []);
      setLocations(rows);
    } catch (err) {
      push({
        title: "Locations load failed",
        message: String(err?.message || err),
        type: "error",
      });
    }
  }

  // Function to filter users based on search query
  const filterUsersByQuery = (usersList, searchQuery) => {
    if (!searchQuery.trim()) return usersList;

    const lowerQuery = searchQuery.toLowerCase().trim();
    return usersList.filter((user) => {
      // Check employee_id
      if (
        user.employee_id &&
        String(user.employee_id).toLowerCase().includes(lowerQuery)
      ) {
        return true;
      }
      // Check name
      if (user.name && user.name.toLowerCase().includes(lowerQuery)) {
        return true;
      }
      // Check email
      if (user.email && user.email.toLowerCase().includes(lowerQuery)) {
        return true;
      }
      return false;
    });
  };

  // Function to filter users based on all filters
  const applyAllFilters = (usersList) => {
    let filtered = [...usersList];

    // Apply search query filter
    if (query.trim()) {
      filtered = filterUsersByQuery(filtered, query);
    }

    // Apply role filter
    if (roleFilter) {
      filtered = filtered.filter(
        (user) => String(normalizeRole(user.role)) === roleFilter,
      );
    }

    // Apply status filter
    if (statusFilter) {
      filtered = filtered.filter(
        (user) => normalizeStatus(user.status) === statusFilter,
      );
    }

    // Apply wing filter
    if (wingFilter) {
      filtered = filtered.filter((user) => String(user.wing_id) === wingFilter);
    }

    // Apply subwing filter
    if (subwingFilter) {
      filtered = filtered.filter(
        (user) => String(user.subw_id) === subwingFilter,
      );
    }

    // Apply sorting
    filtered.sort((a, b) => {
      let aVal, bVal;

      switch (sortBy) {
        case "name":
          aVal = a.name || "";
          bVal = b.name || "";
          break;
        case "email":
          aVal = a.email || "";
          bVal = b.email || "";
          break;
        case "employee_id":
          aVal = a.employee_id || "";
          bVal = b.employee_id || "";
          break;
        case "role":
          aVal = normalizeRole(a.role);
          bVal = normalizeRole(b.role);
          break;
        case "status":
          aVal = normalizeStatus(a.status);
          bVal = normalizeStatus(b.status);
          break;
        default: // "id"
          aVal = a.id || 0;
          bVal = b.id || 0;
      }

      if (typeof aVal === "string" && typeof bVal === "string") {
        return sortDir === "asc"
          ? aVal.localeCompare(bVal)
          : bVal.localeCompare(aVal);
      }

      return sortDir === "asc" ? aVal - bVal : bVal - aVal;
    });

    return filtered;
  };

  async function loadUsers(params = {}) {
    setLoading(true);
    try {
      const p = {
        limit: 1000, // Load more users for client-side filtering
        q: query || undefined,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
        wing_id: wingFilter || undefined,
        subw_id: subwingFilter || undefined,
        sort_by: sortBy,
        dir: sortDir,
        ...params,
      };

      // use fetchUsers from simplified useUser
      const res = await fetchUsers(p);
      let rows = [];
      let total = 0;
      if (Array.isArray(res)) {
        rows = res;
        total = res.length;
      } else if (res?.data && Array.isArray(res.data)) {
        rows = res.data;
        total = res.total ?? res.data.length;
      } else if (res?.users && Array.isArray(res.users)) {
        rows = res.users;
        total = res.total ?? rows.length;
      } else {
        rows = res || [];
        total = rows.length;
      }

      const enriched = rows.map((u) => enrichUserWithNames(u));

      // Store all users for client-side filtering
      setAllUsers(enriched);

      // Apply all filters to get current view
      const filteredUsers = applyAllFilters(enriched);
      const startIndex = (page - 1) * limit;
      const endIndex = startIndex + limit;
      const paginatedUsers = filteredUsers.slice(startIndex, endIndex);

      setUsers(paginatedUsers);
      setTotalCount(filteredUsers.length);

      const parsed = extractStatsFromResponse(res, enriched);
      if (parsed) {
        setStats({
          total: parsed.total ?? enriched.length,
          active: parsed.active ?? 0,
          deactive: parsed.deactive ?? 0,
          suspended: parsed.suspended ?? 0,
        });
      } else {
        computeStats(enriched, Number.isFinite(total) ? total : null);
      }
    } catch (err) {
      push({
        title: "Users load failed",
        message: String(err?.message || err),
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  const initialLoadRef = useRef(false);

  useEffect(() => {
    (async () => {
      try {
        await Promise.all([loadWings(), loadSubwings(), loadLocations()]);
        await loadUsers();
      } finally {
        initialLoadRef.current = true;
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!users || users.length === 0) return;
    setUsers((prev) => prev.map((u) => enrichUserWithNames(u)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wings, subwings, locations]);

  // Update users when filters change
  useEffect(() => {
    if (!initialLoadRef.current) return;

    // Apply filters to allUsers
    const filteredUsers = applyAllFilters(allUsers);
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedUsers = filteredUsers.slice(startIndex, endIndex);

    setUsers(paginatedUsers);
    setTotalCount(filteredUsers.length);

    // Recompute stats for filtered users
    computeStats(filteredUsers, filteredUsers.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    page,
    limit,
    query,
    roleFilter,
    statusFilter,
    wingFilter,
    subwingFilter,
    sortBy,
    sortDir,
  ]);

  useEffect(() => {
    if (!modalOpen) return;
    if (!form.wing_id) {
      setSubwingOptionsForForm([]);
      return;
    }
    setSubwingOptionsForForm(
      subwings.filter((s) => String(s.wing_id) === String(form.wing_id)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.wing_id, modalOpen, subwings]);

  const toggleSelect = (id) =>
    setSelected((prev) => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return s;
    });
  const clearSelection = () => setSelected(new Set());

  const openCreate = () => {
    setEditingUser(null);
    setSubwingOptionsForForm([]);
    setModalOpen(true);
  };

  const openEdit = async (user) => {
    try {
      // using fetchUser from simplified hook
      const res = await fetchUser(user.id);
      const payload = res?.data ?? res;
      setEditingUser(payload);

      setSubwingOptionsForForm(
        payload.wing_id
          ? subwings.filter(
              (s) => String(s.wing_id) === String(payload.wing_id),
            )
          : [],
      );

      setModalOpen(true);
    } catch (err) {
      push({
        title: "Load user failed",
        message: String(err?.message || err),
        type: "error",
      });
    }
  };

  const openProfileView = (u) => {
    if (!u) return;
    // ensure we show enriched user
    const enriched = enrichUserWithNames(u);
    setProfileUser(enriched);
    setProfileModalOpen(true);
  };

  const closeProfileView = () => {
    setProfileModalOpen(false);
    setProfileUser(null);
  };

  useEffect(() => {
    if (feather && typeof feather.replace === "function") feather.replace();
  }, [users, toasts, wings, subwings, locations]);

  useEffect(() => {
    if (!form.profile_img_file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(form.profile_img_file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [form.profile_img_file]);

  const handleFileChange = (e) => {
    const f = e.target.files && e.target.files[0];
    setForm((s) => ({ ...s, profile_img_file: f || null }));
  };

  function validateForm() {
    const loc = parseOptionalId(form.location_id);
    if (loc && !locationMap[String(loc)]) {
      push({
        title: "Invalid",
        message: "Selected location not available",
        type: "error",
      });
      return false;
    }
    const w = parseOptionalId(form.wing_id);
    if (w && !wingMap[String(w)]) {
      push({
        title: "Invalid",
        message: "Selected wing not available",
        type: "error",
      });
      return false;
    }
    const s = parseOptionalId(form.subw_id);
    if (s && !subwingMap[String(s)]) {
      push({
        title: "Invalid",
        message: "Selected subwing not available",
        type: "error",
      });
      return false;
    }
    return true;
  }

  /* ------------------------------
     ORIGINAL createUser (kept for backwards compat)
     ------------------------------ */
  const createUser = async () => {
    if (!form.name || !form.email || !form.password) {
      push({
        title: "Validation",
        message: "Name, email and password are required",
        type: "error",
      });
      return;
    }
    if (!validateForm()) return;
    try {
      const body = {
        name: form.name,
        email: form.email,
        role: normalizeRole(form.role),
        phone: form.phone || null,
        employee_id: form.employee_id || null,
        designation: form.designation || null,
        wing_id: parseOptionalId(form.wing_id),
        subw_id: parseOptionalId(form.subw_id),
        location_id: parseOptionalId(form.location_id),
        status: normalizeStatus(form.status),
        password: form.password,
      };

      const res = await API.post("/api/v1/users", body, {
        headers: { "Content-Type": "application/json" },
      });
      const payload = res.data ?? res;
      push({
        title: "Created",
        message: payload.message || "User created",
        type: "success",
      });

      const newUser = payload.data || payload.user || payload;
      const newId = newUser?.id || payload.id || null;

      // --- NEW: if image selected, encode as base64 and send in JSON PUT ---
      if (form.profile_img_file && newId) {
        try {
          const file = form.profile_img_file;
          const maxBytes = 2 * 1024 * 1024;
          if (file.size > maxBytes) {
            throw new Error("Image too large (max 2MB)");
          }
          const dataUrl = await readFileAsDataURL(file);
          const imgPayload = {
            profile_img_base64: dataUrl,
            profile_img_name: file.name,
          };
          await updateUser(newId, imgPayload);
        } catch (err) {
          push({
            title: "Image upload failed",
            message: String(err?.message || err),
            type: "error",
          });
        }
      }

      setModalOpen(false);
      loadUsers();
    } catch (err) {
      const msg =
        err?.response?.data?.message || err?.message || "Create failed";
      if (
        String(msg).includes("1452") ||
        String(msg).toLowerCase().includes("foreign key")
      ) {
        push({
          title: "Create failed (foreign key)",
          message:
            "Selected wing/subwing/location invalid. Choose valid values or leave blank.",
          type: "error",
        });
      } else {
        push({ title: "Create failed", message: String(msg), type: "error" });
      }
    }
  };

  /* ------------------------------
     ORIGINAL saveEdit (kept)
     ------------------------------ */
  const saveEdit = async () => {
    if (!editingUser) return;
    if (!validateForm()) return;
    const id = editingUser.id;
    try {
      const payload = {
        name: form.name,
        email: form.email,
        phone: form.phone || null,
        employee_id: form.employee_id || null,
        location_id: parseOptionalId(form.location_id),
        designation: form.designation || null,
        wing_id: parseOptionalId(form.wing_id),
        subw_id: parseOptionalId(form.subw_id),
        role: normalizeRole(form.role),
        status: normalizeStatus(form.status),
      };
      if (form.password) payload.password = form.password;

      // If there's a file, encode as base64 and add to payload (server handles base64)
      if (form.profile_img_file) {
        try {
          const file = form.profile_img_file;
          const maxBytes = 2 * 1024 * 1024;
          if (file.size > maxBytes) {
            throw new Error("Image too large (max 2MB)");
          }
          const dataUrl = await readFileAsDataURL(file);
          payload.profile_img_base64 = dataUrl;
          payload.profile_img_name = file.name;
        } catch (err) {
          push({
            title: "Image read failed",
            message: String(err?.message || err),
            type: "error",
          });
          return;
        }
      }

      const res = await updateUser(id, payload);

      push({
        title: "Saved",
        message: res?.message || "User updated",
        type: "success",
      });

      const returned = res?.data || res?.user || res;
      if (returned && returned.id) {
        const enrichedReturned = enrichUserWithNames(returned);
        setUsers((prev) => {
          const next = prev.map((u) =>
            String(u.id) === String(enrichedReturned.id)
              ? { ...u, ...enrichedReturned }
              : u,
          );
          computeStats(next);
          return next;
        });
      }
      setModalOpen(false);
      loadUsers();
    } catch (err) {
      const msg =
        err?.response?.data?.message || err?.message || "Update failed";
      if (
        String(msg).includes("1452") ||
        String(msg).toLowerCase().includes("foreign key")
      ) {
        push({
          title: "Update failed (foreign key)",
          message:
            "Selected wing/subwing/location invalid for this user. Choose valid values or leave blank.",
          type: "error",
        });
      } else if (err?.response?.status === 422 && err?.response?.data?.errors) {
        const details = JSON.stringify(err.response.data.errors);
        push({ title: "Validation failed", message: details, type: "error" });
      } else {
        push({ title: "Update failed", message: String(msg), type: "error" });
      }
    }
  };

  /* ---------------------------------------------------------
     NEW ADAPTERS: modal -> page handlers
     --------------------------------------------------------- */

  const createUserFromForm = async (frm) => {
    if (!frm?.name || !frm?.email || !frm?.password) {
      push({
        title: "Validation",
        message: "Name, email and password are required",
        type: "error",
      });
      return;
    }

    const loc = parseOptionalId(frm.location_id);
    if (loc && !locationMap[String(loc)]) {
      push({
        title: "Invalid",
        message: "Selected location not available",
        type: "error",
      });
      return;
    }
    const w = parseOptionalId(frm.wing_id);
    if (w && !wingMap[String(w)]) {
      push({
        title: "Invalid",
        message: "Selected wing not available",
        type: "error",
      });
      return;
    }
    const s = parseOptionalId(frm.subw_id);
    if (s && !subwingMap[String(s)]) {
      push({
        title: "Invalid",
        message: "Selected subwing not available",
        type: "error",
      });
      return;
    }

    try {
      const body = {
        name: frm.name,
        email: frm.email,
        role: normalizeRole(frm.role),
        phone: frm.phone || null,
        employee_id: frm.employee_id || null,
        designation: frm.designation || null,
        wing_id: parseOptionalId(frm.wing_id),
        subw_id: parseOptionalId(frm.subw_id),
        location_id: parseOptionalId(frm.location_id),
        status: normalizeStatus(frm.status),
        password: frm.password,
      };

      const res = await API.post("/api/v1/users", body, {
        headers: { "Content-Type": "application/json" },
      });
      const payload = res.data ?? res;
      push({
        title: "Created",
        message: payload.message || "User created",
        type: "success",
      });

      const newUser = payload.data || payload.user || payload;
      const newId = newUser?.id || payload.id || null;

      // NEW: If image file provided, encode and PUT JSON to update
      if (frm.profile_img_file && newId) {
        try {
          const file = frm.profile_img_file;
          const maxBytes = 2 * 1024 * 1024;
          if (file.size > maxBytes) {
            throw new Error("Image too large (max 2MB)");
          }
          const dataUrl = await readFileAsDataURL(file);
          const imgPayload = {
            profile_img_base64: dataUrl,
            profile_img_name: file.name,
          };
          await updateUser(newId, imgPayload);
        } catch (err) {
          push({
            title: "Image upload failed",
            message: String(err?.message || err),
            type: "error",
          });
        }
      }

      setModalOpen(false);
      loadUsers();
    } catch (err) {
      const msg =
        err?.response?.data?.message || err?.message || "Create failed";
      if (
        String(msg).includes("1452") ||
        String(msg).toLowerCase().includes("foreign key")
      ) {
        push({
          title: "Create failed (foreign key)",
          message:
            "Selected wing/subwing/location invalid. Choose valid values or leave blank.",
          type: "error",
        });
      } else {
        push({ title: "Create failed", message: String(msg), type: "error" });
      }
    }
  };

  const saveEditFromForm = async (frm) => {
    const id = editingUser?.id ?? frm?.id;
    if (!id) {
      push({
        title: "Error",
        message: "No user selected to update",
        type: "error",
      });
      return;
    }

    const loc = parseOptionalId(frm.location_id);
    if (loc && !locationMap[String(loc)]) {
      push({
        title: "Invalid",
        message: "Selected location not available",
        type: "error",
      });
      return;
    }
    const w = parseOptionalId(frm.wing_id);
    if (w && !wingMap[String(w)]) {
      push({
        title: "Invalid",
        message: "Selected wing not available",
        type: "error",
      });
      return;
    }
    const s = parseOptionalId(frm.subw_id);
    if (s && !subwingMap[String(s)]) {
      push({
        title: "Invalid",
        message: "Selected subwing not available",
        type: "error",
      });
      return;
    }

    try {
      const payload = {
        name: frm.name,
        email: frm.email,
        phone: frm.phone || null,
        employee_id: frm.employee_id || null,
        location_id: parseOptionalId(frm.location_id),
        designation: frm.designation || null,
        wing_id: parseOptionalId(frm.wing_id),
        subw_id: parseOptionalId(frm.subw_id),
        role: normalizeRole(frm.role),
        status: normalizeStatus(frm.status),
      };
      if (frm.password) payload.password = frm.password;

      // If profile image file present, encode and include
      if (frm.profile_img_file) {
        try {
          const file = frm.profile_img_file;
          const maxBytes = 2 * 1024 * 1024;
          if (file.size > maxBytes) {
            throw new Error("Image too large (max 2MB)");
          }
          const dataUrl = await readFileAsDataURL(file);
          payload.profile_img_base64 = dataUrl;
          payload.profile_img_name = file.name;
        } catch (err) {
          push({
            title: "Image error",
            message: String(err?.message || err),
            type: "error",
          });
          return;
        }
      }

      const res = await updateUser(id, payload);

      push({
        title: "Saved",
        message: res?.message || "User updated",
        type: "success",
      });

      let returned = res?.data || res?.user || res;
      if (returned && returned.id) {
        returned = enrichUserWithNames(returned);
        setUsers((prev) => {
          const next = prev.map((u) =>
            String(u.id) === String(returned.id) ? { ...u, ...returned } : u,
          );
          computeStats(next);
          return next;
        });
      }

      setModalOpen(false);
      loadUsers();
    } catch (err) {
      const msg =
        err?.response?.data?.message || err?.message || "Update failed";
      if (
        String(msg).includes("1452") ||
        String(msg).toLowerCase().includes("foreign key")
      ) {
        push({
          title: "Update failed (foreign key)",
          message:
            "Selected wing/subwing/location invalid for this user. Choose valid values or leave blank.",
          type: "error",
        });
      } else if (err?.response?.status === 422 && err?.response?.data?.errors) {
        const details = JSON.stringify(err.response.data.errors);
        push({ title: "Validation failed", message: details, type: "error" });
      } else {
        push({ title: "Update failed", message: String(msg), type: "error" });
      }
    }
  };

  const deleteUser = async (id) => {
    if (!window.confirm("Delete this user? This action cannot be undone."))
      return;
    try {
      await API.delete(`/api/v1/users/${encodeURIComponent(id)}`);
      push({ title: "Deleted", message: "User removed", type: "success" });
      loadUsers();
      setSelected((s) => {
        const n = new Set(s);
        n.delete(id);
        return n;
      });
    } catch (err) {
      push({
        title: "Delete failed",
        message: String(err?.message || err),
        type: "error",
      });
    }
  };

  const bulkDelete = async () => {
    if (selected.size === 0) {
      push({
        title: "Nothing selected",
        message: "Select users to delete",
        type: "error",
      });
      return;
    }
    if (
      !window.confirm(
        `Delete ${selected.size} selected users? This cannot be undone.`,
      )
    )
      return;
    try {
      const ids = Array.from(selected);
      await Promise.all(
        ids.map((id) => API.delete(`/api/v1/users/${encodeURIComponent(id)}`)),
      );
      push({
        title: "Deleted",
        message: `${ids.length} users removed`,
        type: "success",
      });
      clearSelection();
      loadUsers();
    } catch (err) {
      push({
        title: "Bulk delete failed",
        message: String(err?.message || err),
        type: "error",
      });
    }
  };

  const changeUserRole = async (id, newRoleRaw) => {
    const newRole = normalizeRole(newRoleRaw);
    const target = users.find((u) => String(u.id) === String(id));
    if (target && target.role === 0 && authUser?.role !== 0) {
      push({
        title: "Forbidden",
        message: "Only Super Admin can change this user's role",
        type: "error",
      });
      await loadUsers();
      return;
    }
    if (String(id) === String(authUser?.id) && authUser?.role === 0) {
      push({
        title: "Forbidden",
        message: "Super Admin cannot change their own role here",
        type: "error",
      });
      await loadUsers();
      return;
    }

    // optimistic update
    setUsers((prev) => {
      const next = prev.map((u) =>
        String(u.id) === String(id) ? { ...u, role: newRole } : u,
      );
      computeStats(next);
      return next;
    });

    try {
      // updateUser signature: updateUser(id, data = {}, file = null, opts = {})
      const res = await updateUser(id, { role: newRole }, null, {
        uploadMode: "json",
      });
      push({ title: "Updated", message: "Role changed", type: "success" });

      const returned = res?.data || res?.user || res;
      if (returned && returned.id) {
        const enriched = enrichUserWithNames(returned);
        setUsers((prev) =>
          prev.map((u) =>
            String(u.id) === String(enriched.id) ? { ...u, ...enriched } : u,
          ),
        );
      } else {
        await loadUsers();
      }
    } catch (err) {
      push({ title: "Failed", message: "Role update failed", type: "error" });
      await loadUsers();
    }
  };

  /**
   * changeUserStatus
   *
   * - Only accepts explicit statuses: "active", "deactive", "suspended"
   * - Will NOT clear status to an empty/unknown value
   * - Performs optimistic update and reverts on failure
   */
  const changeUserStatus = async (id, newStatusRaw) => {
    const allowed = ["active", "deactive", "suspended"];
    const candidate = String(newStatusRaw || "")
      .toLowerCase()
      .trim();

    if (!allowed.includes(candidate)) {
      push({
        title: "Invalid status",
        message: `Status must be one of: ${allowed.join(", ")}`,
        type: "error",
      });
      return;
    }
    const newStatus = candidate;

    const target = users.find((u) => String(u.id) === String(id));
    if (target && target.role === 0 && authUser?.role !== 0) {
      push({
        title: "Forbidden",
        message: "Only Super Admin can change this user's status",
        type: "error",
      });
      await loadUsers();
      return;
    }

    // keep a snapshot to revert if needed
    let prevSnapshot = null;
    setUsers((prev) => {
      prevSnapshot = prev;
      const next = prev.map((u) =>
        String(u.id) === String(id) ? { ...u, status: newStatus } : u,
      );
      computeStats(next);
      return next;
    });

    try {
      // updateUser signature: updateUser(id, data = {}, file = null, opts = {})
      const res = await updateUser(id, { status: newStatus }, null, {
        uploadMode: "json",
      });
      push({ title: "Updated", message: "Status changed", type: "success" });

      let updated = res?.data || res?.user || (res && res.id ? res : null);
      if (updated && updated.id) {
        updated = enrichUserWithNames(updated);
        setUsers((prev) => {
          const next = prev.map((u) =>
            String(u.id) === String(updated.id) ? { ...u, ...updated } : u,
          );
          computeStats(next);
          return next;
        });
      } else {
        // ensure server-side truth is reflected
        await loadUsers();
      }
    } catch (err) {
      push({ title: "Failed", message: "Status update failed", type: "error" });
      // revert to previous snapshot if available
      if (prevSnapshot) {
        setUsers(prevSnapshot);
        computeStats(prevSnapshot);
      }
      await loadUsers();
    }
  };

  const pages = Math.max(1, Math.ceil((totalCount || users.length) / limit));

  const onSearchChange = (val) => {
    setPage(1);
    setQuery(val);
  };
  const onRoleFilter = (val) => {
    setPage(1);
    setRoleFilter(val);
  };
  const onStatusFilter = (val) => {
    setPage(1);
    setStatusFilter(val);
  };
  const onWingFilter = (val) => {
    setPage(1);
    setWingFilter(val);
    setSubwingFilter("");
  };
  const onSubwingFilter = (val) => {
    setPage(1);
    setSubwingFilter(val);
  };
  const onLimitChange = (val) => {
    setPage(1);
    setLimit(Number(val));
  };

  return (
    <main>
      {/* header, stats, filters, table (unchanged structure) */}
      <header className="page-header page-header-compact page-header-light border-bottom bg-white mb-4">
        <div className="container-fluid px-4">
          <div className="page-header-content">
            <div className="row align-items-center justify-content-between pt-3">
              <div className="col-auto mb-3">
                <h1 className="page-header-title">
                  <div className="page-header-icon">
                    <i data-feather="users" />
                  </div>
                  Users
                </h1>
                <div className="small text-muted">
                  Manage users, roles and status
                </div>
              </div>
              <div className="col-12 col-xl-auto mb-3">
                <button
                  className="btn btn-sm btn-light text-primary me-2"
                  onClick={() => openCreate()}
                >
                  <i className="me-1" data-feather="user-plus" /> Add
                </button>
                <button
                  className="btn btn-sm btn-light text-danger"
                  onClick={() => bulkDelete()}
                  disabled={selected.size === 0}
                >
                  <i className="me-1" data-feather="trash-2" /> Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="container-fluid px-4">
        {/* Stats */}
        <div className="row mb-3">
          <div className="col-md-3 mb-3">
            <div className="card h-100">
              <div className="card-body">
                <div className="text-muted small">Total users</div>
                <div className="h4">{stats.total}</div>
              </div>
            </div>
          </div>
          <div className="col-md-3 mb-3">
            <div className="card h-100">
              <div className="card-body">
                <div className="text-muted small">Active</div>
                <div className="h4">{stats.active}</div>
              </div>
            </div>
          </div>
          <div className="col-md-3 mb-3">
            <div className="card h-100">
              <div className="card-body">
                <div className="text-muted small">Deactive</div>
                <div className="h4">{stats.deactive}</div>
              </div>
            </div>
          </div>
          <div className="col-md-3 mb-3">
            <div className="card h-100">
              <div className="card-body">
                <div className="text-muted small">Suspended</div>
                <div className="h4">{stats.suspended}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="card mb-3">
          <div className="card-body py-2">
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <div style={{ minWidth: 220, flex: "1 1 220px" }}>
                <div className="input-group input-group-sm">
                  <span
                    className="input-group-text"
                    style={{ paddingRight: 8, paddingLeft: 8 }}
                  >
                    <i
                      data-feather="search"
                      style={{ width: 16, height: 16 }}
                    />
                  </span>
                  <input
                    className="form-control form-control-sm"
                    placeholder="Search employee ID, name or email..."
                    value={query}
                    onChange={(e) => onSearchChange(e.target.value)}
                  />
                  {query && (
                    <button
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => onSearchChange("")}
                      title="Clear search"
                      type="button"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>

              <div style={{ minWidth: 120 }}>
                <select
                  className="form-select form-select-sm"
                  value={roleFilter}
                  onChange={(e) => onRoleFilter(e.target.value)}
                  title="Role"
                >
                  <option value="">All roles</option>
                  <option value="0">Super</option>
                  <option value="1">Admin</option>
                  <option value="2">User</option>
                  <option value="3">HOD</option>
                  <option value="4">Top Management</option>
                </select>
              </div>

              <div style={{ minWidth: 140 }}>
                <select
                  className="form-select form-select-sm"
                  value={statusFilter}
                  onChange={(e) => onStatusFilter(e.target.value)}
                  title="Status"
                >
                  <option value="">All status</option>
                  <option value="active">Active</option>
                  <option value="deactive">Deactive</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>

              <div style={{ minWidth: 80 }}>
                <select
                  className="form-select form-select-sm"
                  value={limit}
                  onChange={(e) => onLimitChange(e.target.value)}
                  title="Rows"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <div className="ms-auto">
                <details className="small">
                  <summary style={{ cursor: "pointer" }} className="mb-0">
                    More filters
                  </summary>
                  <div className="mt-2 d-flex gap-2 flex-wrap">
                    <div style={{ minWidth: 160 }}>
                      <select
                        className="form-select form-select-sm"
                        value={wingFilter}
                        onChange={(e) => onWingFilter(e.target.value)}
                        title="Wing"
                      >
                        <option value="">All wings</option>
                        {wings.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div style={{ minWidth: 160 }}>
                      <select
                        className="form-select form-select-sm"
                        value={subwingFilter}
                        onChange={(e) => onSubwingFilter(e.target.value)}
                        title="Subwing"
                      >
                        <option value="">All subwings</option>
                        {(wingFilter
                          ? subwings.filter(
                              (s) => String(s.wing_id) === String(wingFilter),
                            )
                          : subwings
                        ).map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div style={{ minWidth: 160 }}>
                      <select
                        className="form-select form-select-sm"
                        value={form.location_id || ""}
                        onChange={(e) =>
                          setForm((s) => ({
                            ...s,
                            location_id: e.target.value || "",
                          }))
                        }
                        title="Location (in create/edit form only)"
                      >
                        <option value="">Location (form)</option>
                        {locations.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.country},{l.address ? ` — ${l.address}` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </details>
              </div>

              <div>
                <button
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => clearSelection()}
                >
                  Clear selection
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="card mb-4">
          <div className="card-body p-0">
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead className="table-light">
                  <tr>
                    <th style={{ width: 36 }}>
                      <input
                        type="checkbox"
                        checked={
                          selected.size === users.length && users.length > 0
                        }
                        onChange={(e) =>
                          e.target.checked
                            ? setSelected(new Set(users.map((u) => u.id)))
                            : setSelected(new Set())
                        }
                        title="Select visible"
                      />
                    </th>
                    <th>User</th>
                    <th>Email</th>
                    <th style={{ width: 140 }}>Role</th>
                    <th>Wing / Subwing</th>
                    <th>Employee ID</th>
                    <th>Status</th>
                    <th style={{ width: 140 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan="8" className="text-center py-4">
                        <LoadingSpinner /> Loading...
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="text-center py-4">
                        {query
                          ? "No users match your search"
                          : "No users found"}
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => {
                      const isTargetSuperAdmin = Number(u.role) === 0;
                      const viewerIsSuperAdmin = Number(authUser?.role) === 0;
                      const disableRoleChange =
                        isTargetSuperAdmin && !viewerIsSuperAdmin;
                      const disableStatusChange =
                        isTargetSuperAdmin && !viewerIsSuperAdmin;
                      const disableSelfRoleChange =
                        String(u.id) === String(authUser?.id) &&
                        viewerIsSuperAdmin;

                      const wingName =
                        u.wing_name ??
                        (u.wing && (u.wing.name || u.wing.title)
                          ? u.wing.name || u.wing.title
                          : findWingName(u.wing_id ?? (u.wing && u.wing.id)));
                      const subwName =
                        u.subw_name ??
                        (u.subwing && (u.subwing.name || u.subwing.title)
                          ? u.subwing.name || u.subwing.title
                          : u.subw && (u.subw.name || u.subw.title)
                            ? u.subw.name || u.subw.title
                            : findSubwingName(
                                u.subw_id ??
                                  (u.subwing && u.subwing.id) ??
                                  (u.subw && u.subw.id),
                              ));

                      const wingDisplay =
                        wingName != null
                          ? `${wingName} (${u.wing_id ?? "-"})`
                          : u.wing_id != null
                            ? String(u.wing_id)
                            : "-";
                      const subwDisplay =
                        subwName != null
                          ? `${subwName} (${u.subw_id ?? "-"})`
                          : u.subw_id != null
                            ? String(u.subw_id)
                            : "-";

                      const currentStatus = normalizeStatus(u.status);

                      // NEW: if user is HOD (role === 3) show "( Head of <wing name> )" and don't display subwing
                      let wingSubCell;

                      if (Number(u.role) === 4) {
                        // ROLE 4 → Top Management
                        wingSubCell = "Top Management";
                      } else if (Number(u.role) === 3) {
                        // ROLE 3 → Head of Wing
                        const displayWing =
                          wingName != null
                            ? wingName
                            : u.wing_id != null
                              ? String(u.wing_id)
                              : "(no wing)";
                        wingSubCell = `( Head of ${displayWing} )`;
                      } else {
                        // OTHER ROLES → Wing/Subwing display
                        wingSubCell = `${wingDisplay} / ${subwDisplay}`;
                      }

                      return (
                        <tr key={u.id}>
                          <td>
                            <input
                              type="checkbox"
                              checked={selected.has(u.id)}
                              onChange={() => toggleSelect(u.id)}
                            />
                          </td>
                          <td>
                            <div className="d-flex align-items-center">
                              <div className="avatar me-2">
                                <img
                                  className="avatar-img img-fluid rounded-circle"
                                  src={
                                    u.profile_img ||
                                    "/assets/img/illustrations/profiles/profile-1.png"
                                  }
                                  alt=""
                                  style={{
                                    width: 38,
                                    height: 38,
                                    objectFit: "cover",
                                    cursor: "pointer",
                                  }}
                                  onClick={() => openProfileView(u)}
                                />
                              </div>
                              <div>
                                <div
                                  style={{ fontWeight: 600, cursor: "pointer" }}
                                  onClick={() => openProfileView(u)}
                                >
                                  {u.name}
                                </div>
                                <div className="small text-muted">
                                  {u.designation || ""}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div className="small text-muted">{u.email}</div>
                          </td>
                          <td>
                            <select
                              className="form-select form-select-sm"
                              value={String(normalizeRole(u.role))}
                              onChange={(e) =>
                                changeUserRole(u.id, e.target.value)
                              }
                              disabled={
                                disableRoleChange || disableSelfRoleChange
                              }
                              title={
                                disableRoleChange
                                  ? "Only Super Admin can change this role"
                                  : disableSelfRoleChange
                                    ? "Super Admin cannot change their own role"
                                    : ""
                              }
                            >
                              <option value="0">Super</option>
                              <option value="1">Admin</option>
                              <option value="2">User</option>
                              <option value="3">HOD</option>
                              <option value="4">Top Management</option>
                            </select>
                          </td>
                          <td>
                            <div className="small">{wingSubCell}</div>
                          </td>
                          <td>{u.employee_id ?? "-"}</td>
                          <td>
                            <StatusBadge status={normalizeStatus(u.status)} />
                          </td>
                          <td>
                            <div className="d-flex gap-1">
                              <button
                                className="btn btn-sm btn-light"
                                title="Edit"
                                onClick={() => openEdit(u)}
                              >
                                <i data-feather="edit" />
                              </button>
                              <button
                                className="btn btn-sm btn-light"
                                title="Delete"
                                onClick={() => deleteUser(u.id)}
                              >
                                <i data-feather="trash-2" />
                              </button>
                              <div className="dropdown">
                                <button
                                  className="btn btn-sm btn-light dropdown-toggle"
                                  data-bs-toggle="dropdown"
                                >
                                  <i data-feather="more-vertical" />
                                </button>
                                <ul className="dropdown-menu dropdown-menu-end">
                                  {/* dynamic status actions based on current status */}
                                  {currentStatus === "active" && (
                                    <>
                                      <li>
                                        <button
                                          className="dropdown-item"
                                          onClick={() =>
                                            changeUserStatus(u.id, "deactive")
                                          }
                                          disabled={disableStatusChange}
                                          title={
                                            disableStatusChange
                                              ? "Only Super Admin can change this user's status"
                                              : "Set user to Deactive"
                                          }
                                        >
                                          Set Deactive
                                        </button>
                                      </li>
                                      <li>
                                        <button
                                          className="dropdown-item"
                                          onClick={() =>
                                            changeUserStatus(u.id, "suspended")
                                          }
                                          disabled={disableStatusChange}
                                        >
                                          Suspend User
                                        </button>
                                      </li>
                                    </>
                                  )}

                                  {currentStatus === "deactive" && (
                                    <>
                                      <li>
                                        <button
                                          className="dropdown-item"
                                          onClick={() =>
                                            changeUserStatus(u.id, "active")
                                          }
                                          disabled={disableStatusChange}
                                        >
                                          Set Active
                                        </button>
                                      </li>
                                      <li>
                                        <button
                                          className="dropdown-item"
                                          onClick={() =>
                                            changeUserStatus(u.id, "suspended")
                                          }
                                          disabled={disableStatusChange}
                                        >
                                          Suspend User
                                        </button>
                                      </li>
                                    </>
                                  )}

                                  {currentStatus === "suspended" && (
                                    <>
                                      <li>
                                        <button
                                          className="dropdown-item"
                                          onClick={() =>
                                            changeUserStatus(u.id, "active")
                                          }
                                          disabled={disableStatusChange}
                                        >
                                          Set Active
                                        </button>
                                      </li>
                                      <li>
                                        <button
                                          className="dropdown-item"
                                          onClick={() =>
                                            changeUserStatus(u.id, "deactive")
                                          }
                                          disabled={disableStatusChange}
                                        >
                                          Set Deactive
                                        </button>
                                      </li>
                                    </>
                                  )}

                                  <li>
                                    <hr className="dropdown-divider" />
                                  </li>
                                  <li>
                                    <button
                                      className="dropdown-item text-danger"
                                      onClick={() => deleteUser(u.id)}
                                    >
                                      Delete
                                    </button>
                                  </li>
                                </ul>
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="d-flex align-items-center justify-content-between p-3">
              <div className="small text-muted">
                Showing {(page - 1) * limit + 1} -{" "}
                {Math.min(page * limit, totalCount || users.length)} of{" "}
                {totalCount || users.length}
                {query && (
                  <span> (filtered from {allUsers.length} total users)</span>
                )}
              </div>
              <div>
                <nav>
                  <ul className="pagination pagination-sm mb-0">
                    <li className={`page-item ${page <= 1 ? "disabled" : ""}`}>
                      <button
                        className="page-link"
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        Prev
                      </button>
                    </li>
                    <li className="page-item disabled">
                      <span className="page-link">
                        Page {page} / {pages}
                      </span>
                    </li>
                    <li
                      className={`page-item ${page >= pages ? "disabled" : ""}`}
                    >
                      <button
                        className="page-link"
                        onClick={() => setPage((p) => Math.min(pages, p + 1))}
                      >
                        Next
                      </button>
                    </li>
                  </ul>
                </nav>
              </div>
            </div>
          </div>
        </div>

        {/* Toasts */}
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
                  onClick={() => remove(t.id)}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Create / Edit Modal: use the UserFormModal component */}
      <UserFormModal
        open={modalOpen}
        editingUser={editingUser}
        onClose={() => setModalOpen(false)}
        onCreate={(modalForm) => createUserFromForm(modalForm)}
        onSave={(modalForm) => saveEditFromForm(modalForm)}
        wings={wings}
        subwings={subwings}
        locations={locations}
        authUser={authUser}
        subwingOptionsForForm={subwingOptionsForForm}
      />

      {/* Profile view modal */}
      <ProfileViewModal
        open={profileModalOpen}
        user={profileUser}
        onClose={closeProfileView}
      />
    </main>
  );
}
