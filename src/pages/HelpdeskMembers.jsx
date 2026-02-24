// src/pages/HelpdeskMembers.jsx
import React, {
  useEffect,
  useMemo,
  useState,
  useCallback,
  useRef,
} from "react";
import feather from "feather-icons";
import useHelpdesk from "../hooks/useHelpdesk";
import useUser from "../hooks/useUser";
import useWing from "../hooks/useWing";
import useSubwing from "../hooks/useSubwing";
import API from "../api/axios";

/* Spinner */
function Spinner({ size = 36 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 38 38"
      xmlns="http://www.w3.org/2000/svg"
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

/* Skeleton row for table while loading */
function SkeletonRow({ cols = 7 }) {
  return (
    <tr>
      <td colSpan={cols} style={{ padding: 20 }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <div
            style={{
              width: 48,
              height: 48,
              background: "#e9ecef",
              borderRadius: 8,
            }}
          />
          <div style={{ flex: 1 }}>
            <div
              style={{
                width: "50%",
                height: 12,
                background: "#e9ecef",
                marginBottom: 8,
              }}
            />
            <div style={{ width: "30%", height: 10, background: "#f1f3f5" }} />
          </div>
          <div
            style={{
              width: 120,
              height: 12,
              background: "#e9ecef",
              marginLeft: "auto",
            }}
          />
        </div>
      </td>
    </tr>
  );
}

/* Modal helper */
function Modal({ open, title, onClose, footer, children }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" style={{ zIndex: 1400 }}>
      <div
        className="modal d-block"
        role="dialog"
        onClick={onClose}
        style={{ zIndex: 1401 }}
      >
        <div
          className="modal-dialog modal-lg"
          role="document"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">{title}</h5>
              <button type="button" className="btn-close" onClick={onClose} />
            </div>
            <div className="modal-body">{children}</div>
            {footer && <div className="modal-footer">{footer}</div>}
          </div>
        </div>
      </div>
      <style>{`.modal-backdrop{position:fixed;inset:0;background:rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center}`}</style>
    </div>
  );
}

export default function HelpdeskMembers() {
  // helpdesk members API & states
  const {
    members,
    membersTotal,
    loadingMembersList,
    loadingMembersOp,
    fetchMembers,
    createMember,
    updateMember,
    deleteMember,
    setMembers,
  } = useHelpdesk();

  // user hook
  const {
    users,
    fetchUsers,
    fetchUser,
    listLoading: listUsersLoading,
  } = useUser();

  // wing/subwing hooks
  const { wings, listWings, getWing } = useWing();
  const { subwings, fetchSubwings, getSubwing } = useSubwing();

  // local maps for quick lookup
  const [usersMap, setUsersMap] = useState({});
  const [wingMap, setWingMap] = useState({});
  const [subwingMap, setSubwingMap] = useState({});

  // loading / UI
  const [loadingInit, setLoadingInit] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toasts, setToasts] = useState([]);

  // search / selection / modal
  const [search, setSearch] = useState("");
  const [selectedMembers, setSelectedMembers] = useState(new Set());
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    user_id: "",
    category: "",
    customCategory: "",
  });
  const [filters, setFilters] = useState({
    wing: "",
    subwing: "",
  });

  const baseURL = (API && API.defaults && API.defaults.baseURL) || "";

  // Refs to track loaded IDs and prevent infinite loops
  const loadedUsersRef = useRef(new Set());
  const loadedWingsRef = useRef(new Set());
  const loadedSubwingsRef = useRef(new Set());
  const initialLoadDoneRef = useRef(false);
  const membersSetRef = useRef(new Set()); // To prevent duplicate members

  const pushToast = useCallback((t) => {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    setToasts((s) => [{ id, ...t }, ...s]);
    setTimeout(() => setToasts((s) => s.filter((x) => x.id !== id)), 6000);
    return id;
  }, []);

  // combined initial load - run only once
  useEffect(() => {
    if (initialLoadDoneRef.current) return;

    (async () => {
      setLoadingInit(true);
      try {
        await Promise.allSettled([
          fetchUsers
            ? fetchUsers({ limit: 1000, offset: 0 })
            : Promise.resolve(),
          fetchMembers ? fetchMembers({ limit: 1000 }) : Promise.resolve(),
          listWings ? listWings({ limit: 1000 }) : Promise.resolve(),
          fetchSubwings ? fetchSubwings({ limit: 1000 }) : Promise.resolve(),
        ]);
        initialLoadDoneRef.current = true;
      } catch (e) {
        console.error("Initial load error:", e);
      } finally {
        setLoadingInit(false);
      }
    })();
  }, [fetchUsers, fetchMembers, listWings, fetchSubwings]);

  // Build unique members list to prevent duplicates
  const uniqueMembers = useMemo(() => {
    if (!Array.isArray(members)) return [];

    const unique = [];
    const seen = new Set();

    for (const member of members) {
      if (member && member.id && !seen.has(member.id)) {
        seen.add(member.id);
        unique.push(member);
      }
    }

    // Update ref for consistency
    membersSetRef.current = seen;

    return unique;
  }, [members]);

  // build usersMap whenever users change - stable dependencies
  useEffect(() => {
    const map = {};
    (users || []).forEach((u) => {
      if (u && u.id) {
        map[u.id] = u;
        loadedUsersRef.current.add(u.id);
      }
    });
    setUsersMap((prev) => ({ ...prev, ...map }));
  }, [users]);

  // merge embedded user objects from members - stable
  useEffect(() => {
    if (!Array.isArray(uniqueMembers)) return;

    const embedded = {};
    let hasNewUsers = false;

    uniqueMembers.forEach((m) => {
      if (m && m.user && m.user.id && !loadedUsersRef.current.has(m.user.id)) {
        embedded[m.user.id] = m.user;
        loadedUsersRef.current.add(m.user.id);
        hasNewUsers = true;
      }
    });

    if (hasNewUsers && Object.keys(embedded).length) {
      setUsersMap((prev) => ({ ...prev, ...embedded }));
    }
  }, [uniqueMembers]);

  // build wingMap whenever wings change - stable
  useEffect(() => {
    const map = {};
    (wings || []).forEach((w) => {
      if (w && w.id) {
        map[w.id] = w;
        loadedWingsRef.current.add(w.id);
      }
    });
    setWingMap((prev) => ({ ...prev, ...map }));
  }, [wings]);

  // build subwingMap whenever subwings change - stable
  useEffect(() => {
    const map = {};
    (subwings || []).forEach((s) => {
      if (s && s.id) {
        map[s.id] = s;
        loadedSubwingsRef.current.add(s.id);
      }
    });
    setSubwingMap((prev) => ({ ...prev, ...map }));
  }, [subwings]);

  // If members include wing_name/subwing_name fallback, merge them - stable
  useEffect(() => {
    if (!Array.isArray(uniqueMembers)) return;

    const w = {};
    const s = {};
    let hasNewWings = false;
    let hasNewSubwings = false;

    for (const m of uniqueMembers) {
      if (!m) continue;
      if (m.wing_id && m.wing_name && !loadedWingsRef.current.has(m.wing_id)) {
        w[m.wing_id] = { id: m.wing_id, name: m.wing_name };
        loadedWingsRef.current.add(m.wing_id);
        hasNewWings = true;
      }
      if (
        m.subw_id &&
        m.subwing_name &&
        !loadedSubwingsRef.current.has(m.subw_id)
      ) {
        s[m.subw_id] = { id: m.subw_id, name: m.subwing_name };
        loadedSubwingsRef.current.add(m.subw_id);
        hasNewSubwings = true;
      }
    }

    if (hasNewWings && Object.keys(w).length) {
      setWingMap((prev) => ({ ...prev, ...w }));
    }
    if (hasNewSubwings && Object.keys(s).length) {
      setSubwingMap((prev) => ({ ...prev, ...s }));
    }
  }, [uniqueMembers]);

  // Load missing subwings for users - fixed with proper dependency management
  useEffect(() => {
    if (!getSubwing) return;

    const loadMissingSubwings = async () => {
      const missingSubwingIds = new Set();
      const currentSubwingMap = subwingMap;

      // Find all subw_ids from users that are not in subwingMap
      Object.values(usersMap).forEach((user) => {
        if (
          user?.subw_id &&
          !currentSubwingMap[user.subw_id] &&
          !loadedSubwingsRef.current.has(user.subw_id)
        ) {
          missingSubwingIds.add(user.subw_id);
        }
      });

      // Load each missing subwing
      for (const subwingId of missingSubwingIds) {
        if (loadedSubwingsRef.current.has(subwingId)) continue;

        try {
          loadedSubwingsRef.current.add(subwingId);
          const subwing = await getSubwing(subwingId);
          if (subwing && subwing.id) {
            setSubwingMap((prev) => ({ ...prev, [subwing.id]: subwing }));
          }
        } catch (err) {
          console.error(`Failed to load subwing ${subwingId}:`, err);
          loadedSubwingsRef.current.delete(subwingId); // Remove on error to retry later
        }
      }
    };

    if (Object.keys(usersMap).length > 0) {
      loadMissingSubwings();
    }
  }, [usersMap, getSubwing]); // Removed subwingMap from dependencies

  // refresh feather icons after each render - stable
  useEffect(() => {
    if (feather && typeof feather.replace === "function") feather.replace();
  });

  // best-effort: ensure a single user is loaded - useCallback to prevent recreation
  const ensureUserLoaded = useCallback(
    async (userId) => {
      if (!userId || loadedUsersRef.current.has(userId))
        return usersMap[userId] || null;

      if (!fetchUser) return null;
      try {
        loadedUsersRef.current.add(userId);
        const res = await fetchUser(userId);
        const payload = res?.data ?? res;
        const u =
          (payload && payload.data && payload.data.id && payload.data) ||
          (payload && payload.user && payload.user.id && payload.user) ||
          (payload && payload.id && payload) ||
          null;
        if (u && u.id) {
          setUsersMap((m) => ({ ...m, [u.id]: u }));
          return u;
        }
      } catch (err) {
        console.error(`Failed to load user ${userId}:`, err);
        loadedUsersRef.current.delete(userId); // Remove on error to retry later
      }
      return null;
    },
    [fetchUser, usersMap]
  );

  const ensureWingLoaded = useCallback(
    async (wingId) => {
      if (!wingId || loadedWingsRef.current.has(wingId))
        return wingMap[wingId] || null;

      if (!getWing) return null;
      try {
        loadedWingsRef.current.add(wingId);
        const w = await getWing(wingId);
        if (w && w.id) setWingMap((prev) => ({ ...prev, [w.id]: w }));
        return w || null;
      } catch (err) {
        console.error(`Failed to load wing ${wingId}:`, err);
        loadedWingsRef.current.delete(wingId);
        return null;
      }
    },
    [getWing, wingMap]
  );

  const ensureSubwingLoaded = useCallback(
    async (subwingId) => {
      if (!subwingId || loadedSubwingsRef.current.has(subwingId))
        return subwingMap[subwingId] || null;

      if (!getSubwing) return null;
      try {
        loadedSubwingsRef.current.add(subwingId);
        const s = await getSubwing(subwingId);
        if (s && s.id) setSubwingMap((prev) => ({ ...prev, [s.id]: s }));
        return s || null;
      } catch (err) {
        console.error(`Failed to load subwing ${subwingId}:`, err);
        loadedSubwingsRef.current.delete(subwingId);
        return null;
      }
    },
    [getSubwing, subwingMap]
  );

  // helpers to extract display fields - useCallback for stability
  const getUserDisplayName = useCallback(
    (u) => u?.name || u?.full_name || u?.email || (u?.id ? `#${u.id}` : ""),
    []
  );

  const getDesignation = useCallback(
    (u) => u?.designation || u?.job_title || u?.title || u?.position || "",
    []
  );

  const getProfileImage = useCallback(
    (u) => {
      if (!u) return null;
      const keys = [
        "profile_img",
        "profile_image",
        "avatar",
        "photo",
        "image",
        "picture",
      ];
      for (const k of keys) {
        if (u[k]) {
          const v = String(u[k]);
          if (/^(https?:\/\/|data:|blob:)/.test(v)) return v;
          const base = baseURL?.replace(/\/$/, "") || "";
          return base
            ? `${base}/${v.replace(/^\//, "")}`
            : v.startsWith("/")
              ? v
              : `/${v}`;
        }
      }
      return null;
    },
    [baseURL]
  );

  // Get subwing name from user's subw_id - useCallback
  const getSubwingNameForUser = useCallback(
    (user) => {
      if (!user?.subw_id) return null;

      // First try to get from subwingMap using the user's subw_id
      if (subwingMap[user.subw_id]?.name) {
        return subwingMap[user.subw_id].name;
      }

      // Then try user's subwing_name as fallback
      if (user?.subwing_name) {
        return user.subwing_name;
      }

      return null;
    },
    [subwingMap]
  );

  // Get wing name from user's wing_id - useCallback
  const getWingNameForUser = useCallback(
    (user) => {
      if (!user?.wing_id) return null;

      if (wingMap[user.wing_id]?.name) {
        return wingMap[user.wing_id].name;
      }

      if (user?.wing_name) {
        return user.wing_name;
      }

      return null;
    },
    [wingMap]
  );

  // Get assigned user IDs (users who are already helpdesk members)
  const assignedUserIds = useMemo(() => {
    const assigned = new Set();
    if (Array.isArray(uniqueMembers)) {
      uniqueMembers.forEach((member) => {
        if (member && member.user_id) {
          assigned.add(String(member.user_id));
        }
      });
    }
    return assigned;
  }, [uniqueMembers]);

  // filtering members by search string - optimized
  const filtered = useMemo(() => {
    const q = String(search || "")
      .toLowerCase()
      .trim();
    if (!q) return uniqueMembers || [];
    return (uniqueMembers || []).filter((m) => {
      const u = usersMap[m.user_id] || m.user || null;
      const name = u ? getUserDisplayName(u) : `#${m.user_id}`;
      const designation = u ? getDesignation(u) : m.designation || "";
      const wingLabel = u ? getWingNameForUser(u) : "";
      const subwingLabel = u ? getSubwingNameForUser(u) : "";
      const combined =
        `${String(m.category || "")} ${name} ${designation} ${wingLabel} ${subwingLabel}`.toLowerCase();
      return combined.includes(q);
    });
  }, [
    uniqueMembers,
    usersMap,
    search,
    getUserDisplayName,
    getDesignation,
    getWingNameForUser,
    getSubwingNameForUser,
  ]);

  // Filter users by wing and subwing for the form, and exclude already assigned users (except when editing)
  const filteredUserOptions = useMemo(() => {
    const list = Array.isArray(users)
      ? users.slice()
      : Object.values(usersMap || []);
    const byId = {};
    for (const u of list) {
      if (u && u.id) byId[u.id] = u;
    }
    let arr = Object.values(byId);

    // Apply wing filter
    if (filters.wing) {
      arr = arr.filter((user) => String(user.wing_id) === String(filters.wing));
    }

    // Apply subwing filter
    if (filters.subwing) {
      arr = arr.filter(
        (user) => String(user.subw_id) === String(filters.subwing)
      );
    }

    // Filter out already assigned users, but include the current user when editing
    if (editing) {
      // When editing, show the current user and other non-assigned users
      arr = arr.filter(
        (user) =>
          String(user.id) === String(editing.user_id) ||
          !assignedUserIds.has(String(user.id))
      );
    } else {
      // When creating, only show non-assigned users
      arr = arr.filter((user) => !assignedUserIds.has(String(user.id)));
    }

    arr.sort((a, b) => {
      const na = (a?.name || a?.full_name || "").toLowerCase();
      const nb = (b?.name || b?.full_name || "").toLowerCase();
      return na < nb ? -1 : na > nb ? 1 : 0;
    });

    return arr.map((u) => {
      const wingName = getWingNameForUser(u) || "";
      const subwingName = getSubwingNameForUser(u) || "";
      const suffix = `${getDesignation(u) ? ` — ${getDesignation(u)}` : ""}${wingName ? ` — ${wingName}` : ""}${subwingName ? ` — ${subwingName}` : ""}`;
      const isCurrentUser = editing && String(u.id) === String(editing.user_id);
      const label = `${getUserDisplayName(u)}${suffix}${isCurrentUser ? " (Current)" : ""}`;
      return { id: u.id, label, user: u, isCurrentUser };
    });
  }, [
    users,
    usersMap,
    filters.wing,
    filters.subwing,
    getWingNameForUser,
    getSubwingNameForUser,
    getDesignation,
    getUserDisplayName,
    editing,
    assignedUserIds,
  ]);

  // Get available subwings based on selected wing
  const availableSubwings = useMemo(() => {
    if (!filters.wing) {
      return Object.values(subwingMap).filter((s) => s && s.id);
    }
    return Object.values(subwingMap).filter(
      (s) => s && s.id && String(s.wing_id) === String(filters.wing)
    );
  }, [filters.wing, subwingMap]);

  // modal open for create
  const openCreate = useCallback(() => {
    setEditing(null);
    setForm({ user_id: "", category: "", customCategory: "" });
    setFilters({ wing: "", subwing: "" });
    setModalOpen(true);
  }, []);

  const openEdit = useCallback(
    (m) => {
      setEditing(m);

      // Determine if category is predefined or custom
      const predefinedCategories = ["IT", "Support Staff"];
      const isCustomCategory =
        m.category && !predefinedCategories.includes(m.category);

      setForm({
        user_id: String(m.user_id || ""),
        category: isCustomCategory ? "other" : m.category || "",
        customCategory: isCustomCategory ? m.category : "",
      });

      // Set filters based on the user's wing and subwing
      const user = usersMap[m.user_id] || m.user || null;
      if (user) {
        setFilters({
          wing: user.wing_id ? String(user.wing_id) : "",
          subwing: user.subw_id ? String(user.subw_id) : "",
        });
      } else {
        setFilters({ wing: "", subwing: "" });
      }

      setModalOpen(true);
    },
    [usersMap]
  );

  // save create/update - useCallback
  const save = useCallback(async () => {
    const finalCategory =
      form.category === "other" ? form.customCategory.trim() : form.category;

    if (!form.user_id || !finalCategory) {
      pushToast({
        title: "Validation",
        message: "User and category are required",
        type: "error",
      });
      return;
    }

    if (form.category === "other" && !form.customCategory.trim()) {
      pushToast({
        title: "Validation",
        message: "Please enter a custom category",
        type: "error",
      });
      return;
    }

    setBusy(true);
    try {
      if (editing) {
        const updated = await updateMember(editing.id, {
          user_id: Number(form.user_id),
          category: finalCategory,
        });
        if (updated && updated.id) {
          ensureUserLoaded(updated.user_id).catch(() => {});
          setMembers((prev) =>
            prev.map((p) => (p.id === updated.id ? updated : p))
          );
          pushToast({
            title: "Saved",
            message: "Member updated successfully",
            type: "success",
          });
        }
      } else {
        const created = await createMember({
          user_id: Number(form.user_id),
          category: finalCategory,
        });
        if (created && created.id) {
          ensureUserLoaded(created.user_id).catch(() => {});
          // Use functional update to ensure we're working with the latest state
          setMembers((prev) => {
            const newMembers = [created, ...(prev || [])];
            // Remove any potential duplicates
            const unique = newMembers.filter(
              (member, index, self) =>
                index === self.findIndex((m) => m.id === member.id)
            );
            return unique;
          });
          pushToast({
            title: "Created",
            message: "Member added successfully",
            type: "success",
          });
        }
      }
      setModalOpen(false);
    } catch (err) {
      pushToast({
        title: "Error",
        message: String(
          err?.response?.data?.message || err?.message || "Operation failed"
        ),
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  }, [
    form,
    editing,
    updateMember,
    createMember,
    pushToast,
    setMembers,
    ensureUserLoaded,
  ]);

  const remove = useCallback(
    async (id) => {
      if (!window.confirm("Delete helpdesk member?")) return;
      setBusy(true);
      try {
        await deleteMember(id);
        setMembers((prev) => prev.filter((m) => m.id !== id));
        setSelectedMembers((s) => {
          const n = new Set(s);
          n.delete(id);
          return n;
        });
        pushToast({
          title: "Deleted",
          message: "Member removed successfully",
          type: "success",
        });
      } catch (err) {
        pushToast({
          title: "Delete failed",
          message: String(
            err?.response?.data?.message || err?.message || "Delete failed"
          ),
          type: "error",
        });
      } finally {
        setBusy(false);
      }
    },
    [deleteMember, pushToast, setMembers]
  );

  const toggleSelect = useCallback((id) => {
    setSelectedMembers((prev) => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return s;
    });
  }, []);

  const bulkDelete = useCallback(async () => {
    if (selectedMembers.size === 0) {
      pushToast({
        title: "No selection",
        message: "Select members to delete",
        type: "error",
      });
      return;
    }
    if (!window.confirm(`Delete ${selectedMembers.size} members?`)) return;
    setBusy(true);
    try {
      const ids = Array.from(selectedMembers);
      await Promise.all(ids.map((id) => deleteMember(id)));
      setMembers((prev) =>
        (prev || []).filter((m) => !selectedMembers.has(m.id))
      );
      setSelectedMembers(new Set());
      pushToast({
        title: "Deleted",
        message: `${ids.length} members removed successfully`,
        type: "success",
      });
    } catch (err) {
      pushToast({
        title: "Bulk delete failed",
        message: String(
          err?.response?.data?.message || err?.message || "Bulk delete failed"
        ),
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  }, [selectedMembers, deleteMember, pushToast, setMembers]);

  // Handle filter changes
  const handleWingFilterChange = useCallback((wingId) => {
    setFilters((prev) => ({
      wing: wingId,
      subwing: "", // Reset subwing when wing changes
    }));
  }, []);

  const handleSubwingFilterChange = useCallback((subwingId) => {
    setFilters((prev) => ({
      ...prev,
      subwing: subwingId,
    }));
  }, []);

  // if still in combined init loading, show full page loader
  if (loadingInit) {
    return (
      <main
        style={{ minHeight: "60vh", display: "grid", placeItems: "center" }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 12,
          }}
        >
          <Spinner size={56} />
          <div className="small text-muted">
            Loading members, users, wings and subwings...
          </div>
        </div>
      </main>
    );
  }

  return (
    <main>
      <header className="page-header page-header-compact page-header-light border-bottom bg-white mb-4">
        <div className="container-fluid px-4">
          <div className="page-header-content">
            <div className="row align-items-center justify-content-between pt-3">
              <div className="col-auto mb-3">
                <h1 className="page-header-title">
                  <div className="page-header-icon">
                    <i data-feather="users" />
                  </div>
                  Helpdesk Members
                </h1>
                <div className="small text-muted">
                  Manage helpdesk member assignments and categories.
                </div>
              </div>
              <div className="col-auto mb-3">
                <button
                  className="btn btn-sm btn-light text-primary me-2"
                  onClick={openCreate}
                  disabled={busy || loadingMembersOp}
                >
                  <i className="me-1" data-feather="plus" /> New Member
                </button>
                <button
                  className="btn btn-sm btn-outline-danger"
                  onClick={bulkDelete}
                  disabled={
                    selectedMembers.size === 0 || busy || loadingMembersOp
                  }
                >
                  <i className="me-1" data-feather="trash-2" /> Delete Selected
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="container-fluid px-4">
        <div className="card mb-4">
          <div className="card-header d-flex justify-content-between align-items-center">
            <strong>Members</strong>
            <div className="small text-muted">
              {typeof membersTotal === "number"
                ? membersTotal
                : Array.isArray(uniqueMembers)
                  ? uniqueMembers.length
                  : 0}{" "}
              items
            </div>
          </div>

          <div className="card-body">
            <div className="row mb-3">
              <div className="col-md-6">
                <input
                  className="form-control"
                  placeholder="Search by user, designation, wing, subwing or category..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="table-responsive">
              <table className="table table-hover">
                <thead className="table-light">
                  <tr>
                    <th style={{ width: 36 }}>
                      <input
                        type="checkbox"
                        checked={
                          selectedMembers.size > 0 &&
                          selectedMembers.size === (filtered || []).length &&
                          filtered.length > 0
                        }
                        onChange={(e) => {
                          if (e.target.checked)
                            setSelectedMembers(
                              new Set((filtered || []).map((m) => m.id))
                            );
                          else setSelectedMembers(new Set());
                        }}
                      />
                    </th>
                    <th>User</th>
                    <th>Designation</th>
                    <th>Wing</th>
                    <th>Subwing</th>
                    <th>Category</th>
                    <th style={{ width: 140 }}>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {(loadingMembersList ||
                    listUsersLoading ||
                    (!Array.isArray(uniqueMembers) && !uniqueMembers)) &&
                  (uniqueMembers || []).length === 0 ? (
                    <>
                      <SkeletonRow cols={7} />
                      <SkeletonRow cols={7} />
                      <SkeletonRow cols={7} />
                    </>
                  ) : (filtered || []).length === 0 ? (
                    <tr>
                      <td colSpan="7" className="text-center text-muted py-4">
                        No members found
                      </td>
                    </tr>
                  ) : (
                    (filtered || []).map((m) => {
                      const u = usersMap[m.user_id] || m.user || null;
                      const placeholder = "/placeholder.png";
                      const profile = (u && getProfileImage(u)) || placeholder;
                      const name = u ? getUserDisplayName(u) : `#${m.user_id}`;
                      const designation = u
                        ? getDesignation(u)
                        : m.designation || "";

                      // Get wing and subwing names from user data
                      const wingLabel = u ? getWingNameForUser(u) : null;
                      const subwingLabel = u ? getSubwingNameForUser(u) : null;

                      // Trigger background loading if needed - only if not already loaded
                      if (!u && !loadedUsersRef.current.has(m.user_id)) {
                        ensureUserLoaded(m.user_id).catch(() => {});
                      } else if (u) {
                        // If user is loaded but wing/subwing not loaded, load them
                        if (
                          u.wing_id &&
                          !loadedWingsRef.current.has(u.wing_id)
                        ) {
                          ensureWingLoaded(u.wing_id).catch(() => {});
                        }
                        if (
                          u.subw_id &&
                          !loadedSubwingsRef.current.has(u.subw_id)
                        ) {
                          ensureSubwingLoaded(u.subw_id).catch(() => {});
                        }
                      }

                      return (
                        <tr key={m.id}>
                          <td>
                            <input
                              type="checkbox"
                              checked={selectedMembers.has(m.id)}
                              onChange={() => toggleSelect(m.id)}
                            />
                          </td>
                          <td
                            style={{
                              display: "flex",
                              gap: 12,
                              alignItems: "center",
                            }}
                          >
                            <img
                              src={profile}
                              alt="avatar"
                              style={{
                                width: 48,
                                height: 48,
                                objectFit: "cover",
                                borderRadius: 8,
                              }}
                              onError={(e) => {
                                e.target.onerror = null;
                                e.target.src = "/placeholder.png";
                              }}
                            />
                            <div>
                              <div style={{ fontWeight: 600 }}>{name}</div>
                              <div className="small text-muted">
                                User ID: {m.user_id}
                              </div>
                            </div>
                          </td>
                          <td style={{ verticalAlign: "middle" }}>
                            {designation}
                          </td>
                          <td style={{ verticalAlign: "middle" }}>
                            {wingLabel || <span className="text-muted">—</span>}
                          </td>
                          <td style={{ verticalAlign: "middle" }}>
                            {subwingLabel || (
                              <span className="text-muted">—</span>
                            )}
                          </td>
                          <td style={{ verticalAlign: "middle" }}>
                            {m.category}
                          </td>
                          <td>
                            <div className="d-flex gap-1">
                              <button
                                className="btn btn-sm btn-light"
                                onClick={() => openEdit(m)}
                                title="Edit"
                                disabled={busy || loadingMembersOp}
                              >
                                <i data-feather="edit" />
                              </button>
                              <button
                                className="btn btn-sm btn-light text-danger"
                                onClick={() => remove(m.id)}
                                title="Delete"
                                disabled={busy || loadingMembersOp}
                              >
                                <i data-feather="trash-2" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Toasts */}
        <div style={{ position: "fixed", top: 16, right: 16, zIndex: 1600 }}>
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`toast show align-items-center text-bg-${t.type === "error" ? "danger" : t.type === "success" ? "success" : "secondary"} mb-2`}
              role="alert"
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
                  onClick={() =>
                    setToasts((s) => s.filter((x) => x.id !== t.id))
                  }
                />
              </div>
            </div>
          ))}
        </div>

        {/* Modal: create / edit */}
        <Modal
          open={modalOpen}
          title={editing ? `Edit Member (#${editing.id})` : "Create Member"}
          onClose={() => {
            if (busy || loadingMembersOp) return;
            setModalOpen(false);
          }}
          footer={
            <>
              <button
                className="btn btn-secondary"
                onClick={() => setModalOpen(false)}
                disabled={busy || loadingMembersOp}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={save}
                disabled={busy || loadingMembersOp}
              >
                {editing ? "Save changes" : "Create Member"}
              </button>
            </>
          }
        >
          <div className="row">
            <div className="col-md-6 mb-3">
              <label className="small mb-1">Filter by Wing</label>
              <select
                className="form-select"
                value={filters.wing}
                onChange={(e) => handleWingFilterChange(e.target.value)}
              >
                <option value="">All Wings</option>
                {Object.values(wingMap)
                  .filter((wing) => wing && wing.id)
                  .map((wing) => (
                    <option key={wing.id} value={wing.id}>
                      {wing.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="col-md-6 mb-3">
              <label className="small mb-1">Filter by Subwing</label>
              <select
                className="form-select"
                value={filters.subwing}
                onChange={(e) => handleSubwingFilterChange(e.target.value)}
                disabled={!filters.wing}
              >
                <option value="">All Subwings</option>
                {availableSubwings.map((subwing) => (
                  <option key={subwing.id} value={subwing.id}>
                    {subwing.name}
                  </option>
                ))}
              </select>
              {!filters.wing && (
                <div className="small text-muted mt-1">
                  Select a wing first to filter subwings
                </div>
              )}
            </div>
          </div>

          <div className="mb-3">
            <label className="small mb-1">User *</label>
            <select
              className="form-select"
              value={form.user_id}
              onChange={(e) =>
                setForm((s) => ({ ...s, user_id: e.target.value }))
              }
            >
              <option value="">Select user</option>
              {filteredUserOptions.length > 0 ? (
                filteredUserOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))
              ) : (
                <option value="">
                  {filters.wing || filters.subwing
                    ? "No users found with current filters"
                    : "No users available"}
                </option>
              )}
            </select>
            <div className="small text-muted mt-1">
              {editing
                ? "Already assigned users are hidden, but the current member is shown with '(Current)' label"
                : "Only users who are not already helpdesk members are shown"}
            </div>
          </div>

          <div className="mb-3">
            <label className="small mb-1">Category *</label>
            <select
              className="form-select"
              value={form.category}
              onChange={(e) =>
                setForm((s) => ({
                  ...s,
                  category: e.target.value,
                  customCategory:
                    e.target.value === "other" ? s.customCategory : "",
                }))
              }
            >
              <option value="">Select category</option>
              <option value="IT">IT</option>
              <option value="Support Staff">Support Staff</option>
              <option value="other">Other</option>
            </select>
          </div>

          {form.category === "other" && (
            <div className="mb-3">
              <label className="small mb-1">Custom Category *</label>
              <input
                className="form-control"
                value={form.customCategory}
                onChange={(e) =>
                  setForm((s) => ({ ...s, customCategory: e.target.value }))
                }
                placeholder="Enter custom category"
              />
              <div className="small text-muted mt-1">
                Enter a custom category name
              </div>
            </div>
          )}
        </Modal>
      </div>
    </main>
  );
}
