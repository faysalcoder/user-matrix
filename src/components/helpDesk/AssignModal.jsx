// src/components/helpDesk/AssignModal.jsx
import React, { useEffect, useState, useMemo } from "react";

export default function AssignModal({
  show,
  onClose,
  ticket,
  members = [],
  allUsers = [],
  loadingMembersList = false,
  loadingOp = false,
  onAssign,
}) {
  const [usersMap, setUsersMap] = useState({});
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [filteredMembers, setFilteredMembers] = useState([]);
  const [isStatusChange, setIsStatusChange] = useState(false);
  const [activeTab, setActiveTab] = useState("helpdesk");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedWing, setSelectedWing] = useState("");
  const [selectedSubwing, setSelectedSubwing] = useState("");
  const [showOtherUsers, setShowOtherUsers] = useState(false);

  /**
   * Initialize selectedMembers when modal opens.
   */
  useEffect(() => {
    if (!show) return;

    let currentAssigned = [];

    if (
      Array.isArray(ticket?.assigned_to_users) &&
      ticket.assigned_to_users.length
    ) {
      currentAssigned = ticket.assigned_to_users
        .map((u) => {
          const id = u?.id ?? u?.user_id ?? u?.userId ?? null;
          return id !== null && id !== undefined ? Number(id) : null;
        })
        .filter((id) => Number.isFinite(id));
    } else if (ticket?.assigned_to) {
      const id = Number(ticket.assigned_to);
      if (Number.isFinite(id) && id > 0) currentAssigned = [id];
    } else {
      currentAssigned = [];
    }

    currentAssigned = Array.from(new Set(currentAssigned));
    setSelectedMembers(currentAssigned);
    setSelectedCategory("");
    setSelectedWing("");
    setSelectedSubwing("");
    setSearchQuery("");

    const shouldChangeStatus = ticket?.status === "open";
    setIsStatusChange(shouldChangeStatus);
  }, [show, ticket]);

  /**
   * Build users map from members data
   */
  useEffect(() => {
    if (!Array.isArray(members)) {
      setUsersMap({});
      return;
    }

    const map = {};
    members.forEach((member) => {
      if (!member) return;

      const userObj = member.user ?? member;
      const uid = userObj?.id ?? userObj?.user_id ?? member?.id ?? null;
      if (!uid) return;

      map[Number(uid)] = {
        id: Number(uid),
        name:
          userObj?.name ??
          userObj?.full_name ??
          userObj?.display_name ??
          "Unknown User",
        email: userObj?.email ?? "",
        role: userObj?.role ?? member?.role ?? "",
        designation: userObj?.designation ?? member?.designation ?? "",
        category: member?.category ?? userObj?.category ?? "",
        memberId: member?.id ?? null,
        type: "helpdesk",
        raw: member,
      };
    });

    // Add all users to the map as well
    if (Array.isArray(allUsers)) {
      allUsers.forEach((user) => {
        if (!user?.id) return;
        const uid = Number(user.id);
        if (!map[uid]) {
          map[uid] = {
            id: uid,
            name: user.name || user.full_name || "Unknown User",
            email: user.email || "",
            role: user.role || "",
            designation: user.designation || "",
            wing: user.wing || "",
            subwing: user.subwing || "",
            category: user.category || "",
            type: "other",
            raw: user,
          };
        }
      });
    }

    setUsersMap(map);
  }, [members, allUsers]);

  /**
   * Reconcile selectedMembers with available members
   */
  useEffect(() => {
    if (!show) return;

    if (!Array.isArray(selectedMembers) || selectedMembers.length === 0) return;

    const availableIds = Object.keys(usersMap).map((k) => Number(k));
    if (availableIds.length === 0) return;

    const reconciled = selectedMembers.filter((id) =>
      availableIds.includes(Number(id)),
    );

    const areSame =
      reconciled.length === selectedMembers.length &&
      reconciled.every(
        (id, idx) => Number(id) === Number(selectedMembers[idx]),
      );

    if (!areSame) {
      setSelectedMembers(reconciled);
    }
  }, [usersMap, show, selectedMembers]);

  // Get unique categories for helpdesk members
  const categories = useMemo(() => {
    if (!Array.isArray(members)) return [];

    const uniqueCategories = new Set();
    members.forEach((member) => {
      const cat =
        member?.category ?? (member?.user && member.user.category) ?? null;
      if (cat) uniqueCategories.add(cat);
    });

    return Array.from(uniqueCategories).sort();
  }, [members]);

  // Get unique wings from all users
  const wings = useMemo(() => {
    if (!Array.isArray(allUsers)) return [];

    const uniqueWings = new Set();
    allUsers.forEach((user) => {
      if (user?.wing) uniqueWings.add(user.wing);
    });

    return Array.from(uniqueWings).sort();
  }, [allUsers]);

  // Get unique subwings based on selected wing
  const subwings = useMemo(() => {
    if (!Array.isArray(allUsers) || !selectedWing) return [];

    const uniqueSubwings = new Set();
    allUsers.forEach((user) => {
      if (user?.wing === selectedWing && user?.subwing) {
        uniqueSubwings.add(user.subwing);
      }
    });

    return Array.from(uniqueSubwings).sort();
  }, [allUsers, selectedWing]);

  // Filter members by selected category (for helpdesk tab)
  useEffect(() => {
    if (!Array.isArray(members)) {
      setFilteredMembers([]);
      return;
    }

    let filtered = members.filter(
      (member) => member && (member.user || member.id),
    );

    if (selectedCategory) {
      filtered = filtered.filter((member) => {
        const cat =
          member?.category ?? (member?.user && member.user.category) ?? "";
        return cat === selectedCategory;
      });
    }

    setFilteredMembers(filtered);
  }, [members, selectedCategory]);

  // Filter other users by search, wing, and subwing
  const filteredOtherUsers = useMemo(() => {
    if (!Array.isArray(allUsers) || !showOtherUsers) return [];

    return allUsers.filter((user) => {
      // Exclude users who are already helpdesk members
      const isHelpdeskMember = members.some(
        (member) =>
          member.user?.id === user.id ||
          member.id === user.id ||
          member.user_id === user.id,
      );
      if (isHelpdeskMember) return false;

      // Apply search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const nameMatch = user.name?.toLowerCase().includes(query) || false;
        const emailMatch = user.email?.toLowerCase().includes(query) || false;
        const designationMatch =
          user.designation?.toLowerCase().includes(query) || false;
        if (!nameMatch && !emailMatch && !designationMatch) return false;
      }

      // Apply wing filter
      if (selectedWing && user.wing !== selectedWing) return false;

      // Apply subwing filter
      if (selectedSubwing && user.subwing !== selectedSubwing) return false;

      return true;
    });
  }, [
    allUsers,
    members,
    showOtherUsers,
    searchQuery,
    selectedWing,
    selectedSubwing,
  ]);

  // Group filtered members by category for display
  const membersByCategory = useMemo(() => {
    if (!Array.isArray(filteredMembers) || filteredMembers.length === 0)
      return {};

    const grouped = {};
    filteredMembers.forEach((member) => {
      if (!member) return;
      const userObj = member.user ?? member;
      const id = userObj?.id ?? userObj?.user_id ?? member?.id ?? null;
      if (!id) return;

      const category = member?.category ?? userObj?.category ?? "Uncategorized";
      if (!grouped[category]) grouped[category] = [];

      grouped[category].push({
        id: Number(id),
        name: userObj?.name ?? userObj?.full_name ?? "Unknown User",
        email: userObj?.email ?? "",
        role: userObj?.role ?? "",
        designation: userObj?.designation ?? member?.designation ?? "",
        category,
        memberId: member.id ?? null,
        type: "helpdesk",
      });
    });

    const sorted = {};
    Object.keys(grouped)
      .sort()
      .forEach((key) => {
        sorted[key] = grouped[key].sort((a, b) => a.name.localeCompare(b.name));
      });

    return sorted;
  }, [filteredMembers]);

  const handleAssign = () => {
    if (onAssign)
      onAssign(Array.from(new Set(selectedMembers.map((n) => Number(n)))));
  };

  const handleClose = () => {
    let currentAssigned = [];
    if (
      Array.isArray(ticket?.assigned_to_users) &&
      ticket.assigned_to_users.length
    ) {
      currentAssigned = ticket.assigned_to_users
        .map((u) => Number(u?.id ?? u?.user_id ?? null))
        .filter((id) => Number.isFinite(id));
    } else if (ticket?.assigned_to) {
      const id = Number(ticket.assigned_to);
      if (Number.isFinite(id)) currentAssigned = [id];
    }
    setSelectedMembers(Array.from(new Set(currentAssigned)));
    setSelectedCategory("");
    setSelectedWing("");
    setSelectedSubwing("");
    setSearchQuery("");
    setShowOtherUsers(false);
    setActiveTab("helpdesk");
    onClose();
  };

  const handleMemberSelection = (e) => {
    const options = e.target.options;
    const selected = [];
    for (let i = 0; i < options.length; i++) {
      if (options[i].selected) {
        const val = options[i].value;
        const n = Number(val);
        if (Number.isFinite(n)) selected.push(n);
      }
    }
    setSelectedMembers(selected);
  };

  const toggleSelectAll = () => {
    if (activeTab === "helpdesk") {
      const allMemberIds = filteredMembers
        .filter((member) => member && (member.user || member.id))
        .map((member) => {
          const u = member.user ?? member;
          return Number(u?.id ?? u?.user_id ?? member?.id ?? 0);
        })
        .filter((id) => Number.isFinite(id) && id > 0);

      const allSelected =
        allMemberIds.length > 0 &&
        allMemberIds.length === selectedMembers.length &&
        allMemberIds.every((id) => selectedMembers.includes(id));

      if (allSelected) {
        setSelectedMembers([]);
      } else {
        setSelectedMembers(Array.from(new Set(allMemberIds)));
      }
    } else {
      const allUserIds = filteredOtherUsers
        .map((user) => Number(user.id))
        .filter((id) => Number.isFinite(id) && id > 0);

      const allSelected =
        allUserIds.length > 0 &&
        allUserIds.length === selectedMembers.length &&
        allUserIds.every((id) => selectedMembers.includes(id));

      if (allSelected) {
        setSelectedMembers([]);
      } else {
        setSelectedMembers(Array.from(new Set(allUserIds)));
      }
    }
  };

  const toggleUserSelection = (userId) => {
    setSelectedMembers((prev) => {
      const id = Number(userId);
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return Array.from(newSet);
    });
  };

  if (!show) return null;

  const isAssigning = selectedMembers.length > 0;

  return (
    <>
      {/* Modal Backdrop */}
      <div
        className={`modal-backdrop fade ${show ? "show" : ""}`}
        style={{ display: show ? "block" : "none" }}
        onClick={handleClose}
      ></div>

      {/* Modal */}
      <div
        className={`modal fade ${show ? "show" : ""}`}
        tabIndex="-1"
        style={{ display: show ? "block" : "none" }}
        aria-modal="true"
        role="dialog"
      >
        <div className="modal-dialog modal-dialog-centered modal-lg">
          <div className="modal-content">
            <div className="modal-header bg-light">
              <h5 className="modal-title fw-bold">
                {isAssigning
                  ? `Assign Ticket #${ticket?.id} to User(s)`
                  : `Unassign Ticket #${ticket?.id}`}
              </h5>
              <button
                type="button"
                className="btn-close"
                onClick={handleClose}
                aria-label="Close"
                disabled={loadingOp}
              ></button>
            </div>

            <div className="modal-body">
              {isAssigning && isStatusChange && (
                <div className="alert alert-info mb-3" role="alert">
                  <small>
                    <strong>Note:</strong> This ticket is currently{" "}
                    <span className="fw-bold">Open</span>. When you assign a
                    user, the status will automatically change to{" "}
                    <span className="fw-bold">In Progress</span>.
                  </small>
                </div>
              )}

              {/* Tabs */}
              <ul className="nav nav-tabs mb-3 border-bottom-0">
                <li className="nav-item">
                  <button
                    className={`nav-link ${activeTab === "helpdesk" ? "active" : ""}`}
                    onClick={() => setActiveTab("helpdesk")}
                    disabled={loadingOp}
                  >
                    Helpdesk Members
                  </button>
                </li>
                <li className="nav-item">
                  <button
                    className={`nav-link ${activeTab === "other" ? "active" : ""}`}
                    onClick={() => {
                      setActiveTab("other");
                      setShowOtherUsers(true);
                    }}
                    disabled={loadingOp}
                  >
                    Other Users
                  </button>
                </li>
              </ul>

              {/* Helpdesk Members Tab */}
              {activeTab === "helpdesk" && (
                <div className="row">
                  <div className="col-md-6 mb-3">
                    <label className="form-label fw-bold">
                      Filter by Category
                    </label>
                    <select
                      className="form-select"
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      disabled={loadingOp || loadingMembersList}
                    >
                      <option value="">All Categories</option>
                      {categories.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                    {categories.length > 0 && (
                      <small className="text-muted">
                        Showing members from{" "}
                        {selectedCategory || "all categories"}
                      </small>
                    )}
                  </div>

                  <div className="col-md-6 mb-3">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <label className="form-label fw-bold mb-0">
                        Select Helpdesk Member(s)
                      </label>
                      {filteredMembers.length > 0 && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          onClick={toggleSelectAll}
                          disabled={loadingOp || loadingMembersList}
                        >
                          {isAssigning &&
                          filteredMembers.length === selectedMembers.length
                            ? "Deselect All"
                            : "Select All"}
                        </button>
                      )}
                    </div>
                    <select
                      className="form-select"
                      multiple
                      size="10"
                      value={selectedMembers}
                      onChange={handleMemberSelection}
                      disabled={loadingOp || loadingMembersList}
                      style={{ minHeight: "200px" }}
                    >
                      {loadingMembersList ? (
                        <option value="" disabled>
                          Loading helpdesk members...
                        </option>
                      ) : Object.keys(membersByCategory).length === 0 ? (
                        <option value="" disabled>
                          No helpdesk members available
                        </option>
                      ) : (
                        Object.entries(membersByCategory).map(
                          ([category, categoryMembers]) => (
                            <optgroup
                              key={category}
                              label={`${category} (${categoryMembers.length})`}
                            >
                              {categoryMembers.map((user) => (
                                <option key={user.id} value={user.id}>
                                  {user.name}
                                  {user.designation
                                    ? ` - ${user.designation}`
                                    : ""}
                                  {user.email ? ` (${user.email})` : ""}
                                </option>
                              ))}
                            </optgroup>
                          ),
                        )
                      )}
                    </select>
                    <div className="mt-2">
                      <small className="text-muted">
                        Hold <kbd>Ctrl</kbd> or <kbd>Cmd</kbd> to select
                        multiple members, or <kbd>Shift</kbd> to select a range
                      </small>
                    </div>
                  </div>
                </div>
              )}

              {/* Other Users Tab */}
              {activeTab === "other" && (
                <div className="row">
                  <div className="col-md-12 mb-3">
                    <div className="row g-3">
                      <div className="col-md-6">
                        <label className="form-label fw-bold">Search</label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="Search by name, email, or designation"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          disabled={loadingOp}
                        />
                      </div>
                      <div className="col-md-3">
                        <label className="form-label fw-bold">Wing</label>
                        <select
                          className="form-select"
                          value={selectedWing}
                          onChange={(e) => {
                            setSelectedWing(e.target.value);
                            setSelectedSubwing("");
                          }}
                          disabled={loadingOp}
                        >
                          <option value="">All Wings</option>
                          {wings.map((wing) => (
                            <option key={wing} value={wing}>
                              {wing}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-md-3">
                        <label className="form-label fw-bold">Subwing</label>
                        <select
                          className="form-select"
                          value={selectedSubwing}
                          onChange={(e) => setSelectedSubwing(e.target.value)}
                          disabled={loadingOp || !selectedWing}
                        >
                          <option value="">All Subwings</option>
                          {subwings.map((subwing) => (
                            <option key={subwing} value={subwing}>
                              {subwing}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="col-md-12 mb-3">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <label className="form-label fw-bold mb-0">
                        Select User(s) ({filteredOtherUsers.length} available)
                      </label>
                      {filteredOtherUsers.length > 0 && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          onClick={toggleSelectAll}
                          disabled={loadingOp}
                        >
                          {isAssigning &&
                          filteredOtherUsers.length === selectedMembers.length
                            ? "Deselect All"
                            : "Select All"}
                        </button>
                      )}
                    </div>

                    {filteredOtherUsers.length === 0 ? (
                      <div className="alert alert-info">
                        <small>
                          No users found matching your criteria. Try adjusting
                          your filters.
                        </small>
                      </div>
                    ) : (
                      <div
                        style={{
                          maxHeight: "300px",
                          overflowY: "auto",
                          border: "1px solid #dee2e6",
                          borderRadius: "0.375rem",
                          padding: "10px",
                        }}
                      >
                        <table className="table table-sm table-hover mb-0">
                          <thead>
                            <tr>
                              <th style={{ width: "50px" }}>
                                <input
                                  type="checkbox"
                                  checked={
                                    filteredOtherUsers.length > 0 &&
                                    filteredOtherUsers.every((user) =>
                                      selectedMembers.includes(Number(user.id)),
                                    )
                                  }
                                  onChange={toggleSelectAll}
                                  disabled={loadingOp}
                                />
                              </th>
                              <th>Name</th>
                              <th>Employee ID</th>
                              <th>Designation</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredOtherUsers.map((user) => (
                              <tr
                                key={user.id}
                                style={{ cursor: "pointer" }}
                                onClick={() => toggleUserSelection(user.id)}
                              >
                                <td>
                                  <input
                                    type="checkbox"
                                    checked={selectedMembers.includes(
                                      Number(user.id),
                                    )}
                                    onChange={() =>
                                      toggleUserSelection(user.id)
                                    }
                                    onClick={(e) => e.stopPropagation()}
                                    disabled={loadingOp}
                                  />
                                </td>
                                <td>{user.name || "N/A"}</td>
                                <td>{user.employee_id || "N/A"}</td>
                                <td>{user.designation || "N/A"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {(loadingOp || loadingMembersList) && (
                <div className="mt-2">
                  <div
                    className="spinner-border spinner-border-sm"
                    role="status"
                  >
                    <span className="visually-hidden">Loading...</span>
                  </div>
                  <small className="text-muted ms-2">
                    {loadingMembersList
                      ? "Loading users..."
                      : isAssigning
                        ? "Assigning..."
                        : "Unassigning..."}
                  </small>
                </div>
              )}

              {!loadingMembersList &&
                activeTab === "helpdesk" &&
                Array.isArray(members) &&
                members.length === 0 && (
                  <div className="alert alert-warning mt-2 mb-0" role="alert">
                    <small>
                      <strong>No helpdesk members found.</strong> Please add
                      members to the helpdesk first from the Helpdesk Members
                      page.
                    </small>
                  </div>
                )}

              {isAssigning ? (
                <div className="card mt-3 border-primary">
                  <div className="card-header bg-primary text-white py-2 d-flex justify-content-between align-items-center">
                    <h6 className="mb-0">
                      Selected Users ({selectedMembers.length})
                    </h6>
                    <button
                      type="button"
                      className="btn btn-sm btn-light"
                      onClick={() => setSelectedMembers([])}
                      title="Unassign all users"
                      disabled={loadingOp}
                    >
                      Unassign All
                    </button>
                  </div>
                  <div className="card-body py-2">
                    <div className="row">
                      {selectedMembers.map((memberId) => {
                        const user = usersMap[memberId];
                        if (!user) return null;

                        return (
                          <div
                            key={memberId}
                            className="col-12 mb-2 pb-2 border-bottom"
                          >
                            <div className="row small align-items-center">
                              <div className="col-10">
                                <div className="fw-bold">
                                  {user.name ?? "N/A"}
                                </div>
                                <div className="text-muted">
                                  {user.designation && (
                                    <span className="me-2">
                                      {user.designation}
                                    </span>
                                  )}
                                  {user.category && (
                                    <span className="badge bg-secondary me-2">
                                      {user.category}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="col-2 text-end">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger"
                                  onClick={() => {
                                    setSelectedMembers((prev) =>
                                      prev.filter((id) => id !== memberId),
                                    );
                                  }}
                                  title="Remove assignment"
                                  disabled={loadingOp}
                                >
                                  &times;
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="alert alert-info mt-3" role="alert">
                  <small>
                    <strong>Unassigned:</strong> Ticket will be set as
                    unassigned (no users assigned).
                    {isStatusChange && " Status will remain as Open."}
                  </small>
                </div>
              )}

              {activeTab === "helpdesk" &&
                Object.keys(membersByCategory).length > 0 && (
                  <div className="mt-3">
                    <small className="text-muted">
                      <strong>Available Helpdesk Members:</strong>{" "}
                      {Object.values(membersByCategory).flat().length} members
                      across {Object.keys(membersByCategory).length} categories
                    </small>
                  </div>
                )}
            </div>

            <div className="modal-footer border-top-0">
              <button
                className="btn btn-secondary"
                onClick={handleClose}
                disabled={loadingOp}
              >
                Cancel
              </button>
              <button
                className={`btn ${isAssigning ? "btn-primary" : "btn-warning"}`}
                onClick={handleAssign}
                disabled={loadingOp || loadingMembersList}
              >
                {loadingOp ? (
                  <>
                    <span
                      className="spinner-border spinner-border-sm me-2"
                      role="status"
                    ></span>
                    {isAssigning ? "Assigning..." : "Unassigning..."}
                  </>
                ) : (
                  <>
                    {isAssigning
                      ? isStatusChange
                        ? `Assign ${selectedMembers.length} User(s) & Change Status`
                        : `Assign ${selectedMembers.length} User(s)`
                      : "Set as Unassigned"}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
