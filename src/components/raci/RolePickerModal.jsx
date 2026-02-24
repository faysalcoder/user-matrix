// src/components/RolePickerModal.jsx
import React, { useEffect, useState } from "react";
import Avatar from "./Avatar";

export default function RolePickerModal({
  visible,
  role = "R",
  users = [],
  usersLoader,
  initialSelectedIds = [],
  onClose,
  onSave,
  // optional props
  wings = [],
  subwings = [],
  taskWingId = "",
  taskSubwingId = "",
  isTopManagement = false,
}) {
  // --- hooks (always declared before any early return) ---
  const [list, setList] = useState(users || []);
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState(
    (initialSelectedIds || []).map(String),
  );
  const [loadingUsers, setLoadingUsers] = useState(false);

  // wing/subwing filters
  const [wingFilter, setWingFilter] = useState(taskWingId || "");
  const [subwingFilter, setSubwingFilter] = useState(taskSubwingId || "");

  // Sync initialSelectedIds prop -> selected state
  useEffect(() => {
    setSelected((initialSelectedIds || []).map(String));
  }, [initialSelectedIds]);

  // initialize wing/subwing whenever task props change or modal opens
  useEffect(() => {
    setWingFilter(taskWingId || "");
    setSubwingFilter(taskSubwingId || "");
  }, [taskWingId, taskSubwingId, visible]);

  // --- NEW: clear search & wing/subwing filters when modal is closed ---
  useEffect(() => {
    if (!visible) {
      setFilter("");
      setWingFilter("");
      setSubwingFilter("");
    }
  }, [visible]);

  // load users (either from prop or via usersLoader)
  useEffect(() => {
    if (visible && (!users || users.length === 0)) {
      (async () => {
        setLoadingUsers(true);
        try {
          const res = await usersLoader();
          setList(res || []);
        } catch {
          setList([]);
        } finally {
          setLoadingUsers(false);
        }
      })();
    } else {
      setList(users || []);
    }
  }, [visible, users, usersLoader]);

  // Ensure subwing belongs to wing
  useEffect(() => {
    if (!wingFilter) return;
    if (!subwingFilter) return;
    const s = subwings.find((x) => String(x.id) === String(subwingFilter));
    if (!s) {
      setSubwingFilter("");
      return;
    }
    if (String(s.wing_id) !== String(wingFilter)) {
      setSubwingFilter("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wingFilter, subwingFilter, subwings]);

  // Early return only after hooks declared
  if (!visible) return null;

  // --- helpers & handlers ---
  function toggle(id) {
    setSelected((prev) =>
      prev.includes(String(id))
        ? prev.filter((x) => x !== String(id))
        : [...prev, String(id)],
    );
  }
  function save() {
    onSave && onSave(selected);
  }

  // Read wing/subwing from u.__raw first, then fallback to common names
  function _getUserWingId(u) {
    return (
      (u && u.__raw && (u.__raw.wing_id ?? u.__raw.wingId ?? u.__raw.wing)) ??
      u?.wing_id ??
      u?.wingId ??
      u?.wing ??
      ""
    );
  }
  function _getUserSubwingId(u) {
    return (
      (u &&
        u.__raw &&
        (u.__raw.subw_id ??
          u.__raw.subwing_id ??
          u.__raw.subwingId ??
          u.__raw.subwId ??
          u.__raw.subw)) ??
      u?.subw_id ??
      u?.subwing_id ??
      u?.subwingId ??
      u?.subwId ??
      u?.subw ??
      ""
    );
  }

  // Build canonical user id string (supporting various shapes)
  function _getUserId(u) {
    return String(
      u?.id ?? u?._id ?? u?.userId ?? u?.uid ?? u?.employee_id ?? u?.emp ?? "",
    );
  }

  // Determine whether currently selected wing is Top Management (exact match, case-insensitive)
  const isTopManagementSelected = (() => {
    if (!wingFilter) return false;
    try {
      const wingObj = (wings || []).find(
        (w) => String(w.id) === String(wingFilter),
      );
      if (!wingObj) return false;
      const name = (wingObj.name || "").toString().trim().toLowerCase();
      return name === "top management";
    } catch {
      return false;
    }
  })();

  // Sort users alphabetically (case-insensitive) before filtering
  const sortedList = (list || []).slice().sort((a, b) => {
    const aName = (a?.name || a?.fullName || a?.displayName || "")
      .toString()
      .toLowerCase();
    const bName = (b?.name || b?.fullName || b?.displayName || "")
      .toString()
      .toLowerCase();
    if (aName < bName) return -1;
    if (aName > bName) return 1;
    return 0;
  });

  // Filter users by search, wing and subwing
  const filtered = (sortedList || []).filter((u) => {
    // search check
    if (filter) {
      const q = filter.trim().toLowerCase();
      const name = (u.name || u.fullName || u.displayName || "").toString();
      const emp = (
        u.emp ||
        u.employee_id ||
        u.employeeId ||
        u.emp_id ||
        ""
      ).toString();
      const matchesSearch =
        name.toLowerCase().includes(q) || emp.toLowerCase().includes(q);
      if (!matchesSearch) return false;
    }

    // If Top Management is selected, ignore wing/subwing filtering (show all users)
    if (isTopManagementSelected) {
      return true;
    }

    // wing filter check
    if (wingFilter) {
      const uw = _getUserWingId(u);
      if (String(uw) !== String(wingFilter)) return false;
    }

    // subwing filter check (checking u.__raw.subw_id via helper)
    if (subwingFilter) {
      const us = _getUserSubwingId(u);
      if (String(us) !== String(subwingFilter)) return false;
    }

    return true;
  });

  // Subwing options that belong to the currently selected wing
  const subwingsForSelectedWing = (subwings || []).filter((s) =>
    wingFilter ? String(s.wing_id) === String(wingFilter) : true,
  );

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      style={{ background: "rgba(0,0,0,0.35)", zIndex: 5000 }}
    >
      <div className="modal-dialog modal-lg modal-dialog-centered">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title">Select users for {role}</h5>
            <button
              type="button"
              className="btn-close"
              onClick={() => onClose && onClose()}
            />
          </div>

          <div className="modal-body">
            <div className="d-flex gap-2 mb-3 align-items-center">
              <input
                className="form-control"
                placeholder="Search by name "
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
              <button
                className="btn btn-outline-secondary"
                onClick={() => setSelected([])}
              >
                Clear
              </button>
            </div>

            {/* Wing / Subwing filters — kept minimal so design doesn't change */}
            <div className="d-flex gap-2 mb-3">
              <select
                className="form-select"
                value={wingFilter || ""}
                onChange={(e) => {
                  setWingFilter(e.target.value || "");
                  // reset subwing when wing changed
                  setSubwingFilter("");
                }}
              >
                <option value="">All Wings</option>
                {(wings || []).map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>

              <select
                className="form-select"
                value={subwingFilter || ""}
                onChange={(e) => setSubwingFilter(e.target.value || "")}
              >
                <option value="">All Subwings</option>
                {subwingsForSelectedWing.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ maxHeight: 360, overflowY: "auto" }}>
              {loadingUsers ? (
                <div className="text-center p-3">
                  <div className="spinner-border" />
                </div>
              ) : (
                <div className="list-group">
                  {(filtered || []).map((u) => {
                    const id = _getUserId(u);
                    const checked = selected.includes(String(id));
                    return (
                      <label
                        key={id}
                        className="list-group-item d-flex align-items-center justify-content-between"
                        style={{ cursor: "pointer" }}
                      >
                        <div className="d-flex align-items-center gap-3">
                          <Avatar user={u} size={36} />
                          <div>
                            <div className="fw-semibold">{u.name}</div>
                            <div className="small text-muted">
                              {u.emp || u.employee_id || ""}
                            </div>
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggle(id)}
                        />
                      </label>
                    );
                  })}
                </div>
              )}
              {(filtered || []).length === 0 && !loadingUsers && (
                <div className="text-muted p-3 small">No users match</div>
              )}
            </div>
          </div>

          <div className="modal-footer">
            <button
              className="btn btn-outline-secondary"
              onClick={() => onClose && onClose()}
            >
              Cancel
            </button>
            <button className="btn btn-primary" onClick={save}>
              Save ({selected.length})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
