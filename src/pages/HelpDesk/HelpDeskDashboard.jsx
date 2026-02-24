// src/pages/HelpDesk/HelpDeskDashboard.jsx
import React, {
  useEffect,
  useState,
  useCallback,
  useRef,
  useMemo,
} from "react";
import useHelpdesk from "../../hooks/useHelpdesk";
import useUser from "../../hooks/useUser";
import CreateTicketModal from "../../components/helpDesk/CreateTicketModal";
import TicketDetailsModal from "../../components/helpDesk/TicketDetailsModal";
import AssignModal from "../../components/helpDesk/AssignModal";
import MediaViewer from "../../components/MediaViewer";
import { useToast } from "../../contexts/ToastContext";
import HelpdeskOverview from "../../components/helpDesk/HelpdeskOverview";
import ReportExporterModal from "../../components/ReportExporterModal";

// Add RemarksModal component
const RemarksModal = ({ show, ticket, onClose, onSubmit, loading }) => {
  const [remarks, setRemarks] = useState("");

  useEffect(() => {
    if (ticket) {
      setRemarks(ticket.remarks || "");
    }
  }, [ticket]);

  const handleSubmit = () => {
    if (remarks.trim()) {
      onSubmit(remarks.trim());
    }
  };

  if (!show) return null;

  return (
    <div
      className="modal fade show"
      style={{ display: "block", backgroundColor: "rgba(0,0,0,0.5)" }}
      tabIndex="-1"
    >
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title">Add Remarks</h5>
            <button
              type="button"
              className="btn-close"
              onClick={onClose}
              disabled={loading}
            ></button>
          </div>
          <div className="modal-body">
            <div className="mb-3">
              <label htmlFor="remarks" className="form-label">
                Remarks *
              </label>
              <textarea
                id="remarks"
                className="form-control"
                rows="5"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Enter remarks for this status change..."
                disabled={loading}
              />
              <div className="form-text">
                Add remarks to explain why the status is being changed.
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSubmit}
              disabled={!remarks.trim() || loading}
            >
              {loading ? (
                <>
                  <span
                    className="spinner-border spinner-border-sm me-2"
                    role="status"
                    aria-hidden="true"
                  ></span>
                  Saving...
                </>
              ) : (
                "Save Remarks"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default function HelpDeskDashboard() {
  const {
    fetchTickets,
    tickets,
    total,
    loadingList,
    loadingOp,
    updateTicket,
    moveToTrash,
    deleteTicket,
    setTickets,
    setTotal,
    members,
    fetchMembers,
    loadingMembersList,
    changeStatus,
    addRemarks,
  } = useHelpdesk();

  const { fetchUsers, users: allUsers, listLoading: loadingUsers } = useUser();
  const { showToast } = useToast();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");

  const [showArchived, setShowArchived] = useState(false);
  const [showTrashed, setShowTrashed] = useState(false);
  const [showUnassigned, setShowUnassigned] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const [monthValue, setMonthValue] = useState("");
  const [startDateInput, setStartDateInput] = useState("");
  const [endDateInput, setEndDateInput] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(12);

  const [createOpen, setCreateOpen] = useState(false);
  const [detailsModal, setDetailsModal] = useState({
    show: false,
    ticket: null,
  });
  const [assignModal, setAssignModal] = useState({ show: false, ticket: null });
  const [remarksModal, setRemarksModal] = useState({
    show: false,
    ticket: null,
    newStatus: "",
  });

  // Add state for report modal
  const [reportModal, setReportModal] = useState({
    show: false,
    data: [],
    columns: [],
    systemName: "",
    filters: {},
  });

  // State for mobile filters toggle
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const [selected, setSelected] = useState(new Set());
  const [openMenuId, setOpenMenuId] = useState(null);

  const [viewer, setViewer] = useState({
    open: false,
    src: null,
    type: null,
    title: "",
  });

  const wrapperRef = useRef(null);
  const actionMenuRef = useRef(null);

  // initialize default month -> current month
  useEffect(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const month = `${y}-${m}`;
    setMonthValue(month);

    const first = new Date(y, now.getMonth(), 1);
    const last = new Date(y, now.getMonth() + 1, 0);
    setStartDateInput(formatDateISO(first));
    setEndDateInput(formatDateISO(last));
  }, []);

  // Load members and users when component mounts
  useEffect(() => {
    const loadAllData = async () => {
      try {
        await Promise.all([
          fetchTickets({ limit: 5000 }),
          fetchMembers({ limit: 1000 }),
          fetchUsers({ limit: 1000 }),
        ]);
      } catch (error) {
        console.error("Failed to load data:", error);
        showToast({
          type: "error",
          title: "Load Failed",
          message: "Failed to load data",
        });
      }
    };
    loadAllData();
  }, [fetchTickets, fetchMembers, fetchUsers, showToast]);

  const loadAll = useCallback(async () => {
    try {
      await fetchTickets({ limit: 5000 });
      setCurrentPage(1);
    } catch (e) {
      console.error(e);
      showToast({
        type: "error",
        title: "Load failed",
        message: e?.message || "Unable to fetch tickets",
      });
    }
  }, [fetchTickets, showToast]);

  useEffect(() => {
    function onDocClick(e) {
      if (!wrapperRef.current) return;

      if (openMenuId !== null && actionMenuRef.current) {
        if (!actionMenuRef.current.contains(e.target)) {
          setOpenMenuId(null);
        }
      }

      if (!wrapperRef.current.contains(e.target)) setOpenMenuId(null);
    }
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, [openMenuId]);

  const enrichedMembers = useMemo(() => {
    if (
      !members ||
      !Array.isArray(members) ||
      !allUsers ||
      !Array.isArray(allUsers)
    ) {
      return [];
    }

    return members
      .map((member) => {
        const user = allUsers.find(
          (u) => u.id === member.user_id || u.id === member.user?.id,
        );
        return {
          ...member,
          user: user || member.user || null,
        };
      })
      .filter((member) => member.user);
  }, [members, allUsers]);

  const isTrashedFlag = (t) => {
    if (!t) return false;
    return !!(t.trashed_at || t.deleted_at);
  };

  const isArchivedFlag = (t) => {
    if (!t) return false;
    return t.status === "archived";
  };

  const isUnassignedFlag = (t) => {
    if (!t) return true;
    const assignedUsers = Array.isArray(t.assigned_to_users)
      ? t.assigned_to_users
      : [];
    const hasAssignedName =
      t.assigned_to_name &&
      t.assigned_to_name.trim() !== "" &&
      t.assigned_to_name !== "Unassigned";
    return assignedUsers.length === 0 && !hasAssignedName;
  };

  function formatDateISO(d) {
    if (!d) return "";
    const yy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yy}-${mm}-${dd}`;
  }

  function parseToDateStartOfDay(iso) {
    if (!iso) return null;
    const d = new Date(iso);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function parseToDateEndOfDay(iso) {
    if (!iso) return null;
    const d = new Date(iso);
    d.setHours(23, 59, 59, 999);
    return d;
  }

  const prevMonth = () => {
    if (!monthValue) return;
    const [y, m] = monthValue.split("-").map(Number);
    const d = new Date(y, m - 1 - 1, 1);
    const newMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    setMonthValue(newMonth);

    const first = new Date(d.getFullYear(), d.getMonth(), 1);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    setStartDateInput(formatDateISO(first));
    setEndDateInput(formatDateISO(last));
    setSelected(new Set());
    setCurrentPage(1);
  };

  const nextMonth = () => {
    if (!monthValue) return;
    const [y, m] = monthValue.split("-").map(Number);
    const d = new Date(y, m - 1 + 1, 1);
    const newMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    setMonthValue(newMonth);

    const first = new Date(d.getFullYear(), d.getMonth(), 1);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    setStartDateInput(formatDateISO(first));
    setEndDateInput(formatDateISO(last));
    setSelected(new Set());
    setCurrentPage(1);
  };

  const onMonthChange = (val) => {
    if (!val) return;
    setMonthValue(val);
    const [y, m] = val.split("-").map(Number);
    const first = new Date(y, m - 1, 1);
    const last = new Date(y, m, 0);
    setStartDateInput(formatDateISO(first));
    setEndDateInput(formatDateISO(last));
    setSelected(new Set());
    setCurrentPage(1);
  };

  const getExtensionFromString = (s = "") => {
    if (!s) return "";
    const idx = s.lastIndexOf(".");
    if (idx === -1) return "";
    return (s.slice(idx + 1).split(/\#|\?/)[0] || "").toLowerCase();
  };
  const isImage = (ext) =>
    ["png", "jpg", "jpeg", "gif", "webp", "bmp"].includes(ext);
  const isVideo = (ext) => ["mp4", "webm", "ogg"].includes(ext);
  const isPdf = (ext) => ext === "pdf";
  const isDoc = (ext) =>
    ["doc", "docx", "ppt", "pptx", "xls", "xlsx"].includes(ext);

  const priorityClass = (p) => {
    switch ((p || "").toLowerCase()) {
      case "urgent":
        return "hd-badge-priority urgent";
      case "high":
        return "hd-badge-priority danger";
      case "medium":
        return "hd-badge-priority warning";
      default:
        return "hd-badge-priority secondary";
    }
  };
  const statusClass = (s) => {
    switch ((s || "").toLowerCase()) {
      case "open":
        return "hd-badge-status primary";
      case "in_progress":
      case "in progress":
        return "hd-badge-status info";
      case "on_hold":
      case "on hold":
        return "hd-badge-status warning";
      case "resolved":
      case "solved":
        return "hd-badge-status success";
      case "archived":
        return "hd-badge-status secondary";
      case "trash":
        return "hd-badge-status danger";
      default:
        return "hd-badge-status secondary";
    }
  };

  const applyLocalUpdate = (id, patch) => {
    setTickets((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    );
  };

  // Updated handleStatus function to show remarks modal for specific statuses
  const handleStatus = async (id, s) => {
    // For resolved and on_hold, show remarks modal
    if (s === "resolved" || s === "on_hold") {
      const ticket = tickets.find((t) => t.id === id);
      setRemarksModal({
        show: true,
        ticket: ticket,
        newStatus: s,
      });
      setOpenMenuId(null);
      return;
    }

    // For other statuses, update directly without remarks
    try {
      applyLocalUpdate(id, { status: s });
      await changeStatus(id, s);
      showToast({
        type: "success",
        title: "Status Updated",
        message: `Status set to ${s.replace("_", " ")}`,
      });
    } catch (e) {
      console.error(e);
      showToast({
        type: "error",
        title: "Failed",
        message: e?.message || "Failed to set status",
      });
      loadAll();
    }
  };

  // Handle remarks submission
  const handleRemarksSubmit = async (remarks) => {
    if (!remarksModal.ticket || !remarksModal.newStatus) return;

    const { ticket, newStatus } = remarksModal;
    try {
      // First update status with remarks
      await changeStatus(ticket.id, newStatus, remarks);

      showToast({
        type: "success",
        title: "Status Updated",
        message: `Status set to ${newStatus.replace("_", " ")} with remarks`,
      });

      setRemarksModal({ show: false, ticket: null, newStatus: "" });
    } catch (e) {
      console.error(e);
      showToast({
        type: "error",
        title: "Failed",
        message: e?.message || "Failed to update status with remarks",
      });
      loadAll();
    }
  };

  const handlePriority = async (id, p) => {
    try {
      applyLocalUpdate(id, { priority: p });
      await updateTicket(id, { priority: p });
      showToast({
        type: "success",
        title: "Priority",
        message: `Priority set to ${p}`,
      });
    } catch (e) {
      console.error(e);
      showToast({
        type: "error",
        title: "Failed",
        message: e?.message || "Failed to set priority",
      });
      loadAll();
    }
  };

  const handleArchive = async (id) => {
    if (!window.confirm("Move ticket to archive?")) return;
    try {
      applyLocalUpdate(id, { status: "archived" });
      await updateTicket(id, { status: "archived" });
      showToast({
        type: "success",
        title: "Archived",
        message: `Ticket TKT-${id} archived`,
      });
    } catch (e) {
      console.error(e);
      showToast({
        type: "error",
        title: "Failed",
        message: e?.message || "Failed to archive",
      });
      loadAll();
    }
  };

  const handleUnarchive = async (id) => {
    if (!window.confirm("Restore ticket from archive?")) return;
    try {
      applyLocalUpdate(id, { status: "open" });
      await updateTicket(id, { status: "open" });
      showToast({
        type: "success",
        title: "Unarchived",
        message: `Ticket TKT-${id} restored from archive`,
      });
    } catch (e) {
      console.error(e);
      showToast({
        type: "error",
        title: "Failed",
        message: e?.message || "Failed to unarchive",
      });
      loadAll();
    }
  };

  const handleTrash = async (id) => {
    if (!window.confirm("Move ticket to trash?")) return;
    try {
      setTickets((prev) => prev.filter((t) => t.id !== id));
      setTotal((prev) => Math.max(0, (prev || 0) - 1));
      await moveToTrash(id);
      showToast({
        type: "success",
        title: "Trashed",
        message: `Ticket TKT-${id} moved to trash`,
      });
    } catch (e) {
      console.error(e);
      showToast({
        type: "error",
        title: "Failed",
        message: e?.message || "Failed to trash",
      });
      loadAll();
    }
  };

  const handleRestore = async (id) => {
    if (!window.confirm("Restore ticket from trash?")) return;
    try {
      applyLocalUpdate(id, {
        status: "open",
        trashed_at: null,
      });
      await updateTicket(id, {
        status: "open",
        trashed_at: null,
      });
      showToast({
        type: "success",
        title: "Restored",
        message: `Ticket TKT-${id} restored from trash`,
      });
    } catch (e) {
      console.error(e);
      showToast({
        type: "error",
        title: "Failed",
        message: e?.message || "Failed to restore",
      });
      loadAll();
    }
  };

  const handleDelete = async (id) => {
    if (
      !window.confirm(
        "Permanently delete this ticket? This action cannot be undone.",
      )
    )
      return;
    try {
      setTickets((prev) => prev.filter((t) => t.id !== id));
      setTotal((prev) => Math.max(0, (prev || 0) - 1));
      await deleteTicket(id);
      showToast({
        type: "success",
        title: "Deleted",
        message: `Ticket TKT-${id} permanently deleted`,
      });
    } catch (e) {
      console.error(e);
      showToast({
        type: "error",
        title: "Failed",
        message: e?.message || "Failed to delete",
      });
      loadAll();
    }
  };

  const bulkArchive = async () => {
    if (selected.size === 0) return;
    if (!window.confirm(`Archive ${selected.size} ticket(s)?`)) return;
    const ids = Array.from(selected);
    try {
      ids.forEach((id) => applyLocalUpdate(id, { status: "archived" }));
      await Promise.all(
        ids.map((id) => updateTicket(id, { status: "archived" })),
      );
      setSelected(new Set());
      showToast({
        type: "success",
        title: "Archived",
        message: `${ids.length} tickets archived`,
      });
    } catch (e) {
      console.error(e);
      showToast({
        type: "error",
        title: "Failed",
        message: e?.message || "Bulk archive failed",
      });
      loadAll();
    }
  };

  const bulkUnarchive = async () => {
    if (selected.size === 0) return;
    if (!window.confirm(`Unarchive ${selected.size} ticket(s)?`)) return;
    const ids = Array.from(selected);
    try {
      ids.forEach((id) => applyLocalUpdate(id, { status: "open" }));
      await Promise.all(ids.map((id) => updateTicket(id, { status: "open" })));
      setSelected(new Set());
      showToast({
        type: "success",
        title: "Unarchived",
        message: `${ids.length} tickets restored from archive`,
      });
    } catch (e) {
      console.error(e);
      showToast({
        type: "error",
        title: "Failed",
        message: e?.message || "Bulk unarchive failed",
      });
      loadAll();
    }
  };

  const bulkTrash = async () => {
    if (selected.size === 0) return;
    if (!window.confirm(`Move ${selected.size} ticket(s) to trash?`)) return;
    const ids = Array.from(selected);
    try {
      setTickets((prev) => prev.filter((t) => !selected.has(t.id)));
      setTotal((prev) => Math.max(0, (prev || 0) - ids.length));
      await Promise.all(ids.map((id) => moveToTrash(id)));
      setSelected(new Set());
      showToast({
        type: "success",
        title: "Trashed",
        message: `${ids.length} tickets moved to trash`,
      });
    } catch (e) {
      console.error(e);
      showToast({
        type: "error",
        title: "Failed",
        message: e?.message || "Bulk trash failed",
      });
      loadAll();
    }
  };

  const bulkRestore = async () => {
    if (selected.size === 0) return;
    if (!window.confirm(`Restore ${selected.size} ticket(s) from trash?`))
      return;
    const ids = Array.from(selected);
    try {
      ids.forEach((id) =>
        applyLocalUpdate(id, {
          status: "open",
          trashed_at: null,
        }),
      );
      await Promise.all(
        ids.map((id) =>
          updateTicket(id, {
            status: "open",
            trashed_at: null,
          }),
        ),
      );
      setSelected(new Set());
      showToast({
        type: "success",
        title: "Restored",
        message: `${ids.length} tickets restored from trash`,
      });
    } catch (e) {
      console.error(e);
      showToast({
        type: "error",
        title: "Failed",
        message: e?.message || "Bulk restore failed",
      });
      loadAll();
    }
  };

  const bulkDelete = async () => {
    if (selected.size === 0) return;
    if (
      !window.confirm(
        `Permanently delete ${selected.size} ticket(s)? This action cannot be undone.`,
      )
    )
      return;
    const ids = Array.from(selected);
    try {
      setTickets((prev) => prev.filter((t) => !selected.has(t.id)));
      setTotal((prev) => Math.max(0, (prev || 0) - ids.length));
      await Promise.all(ids.map((id) => deleteTicket(id)));
      setSelected(new Set());
      showToast({
        type: "success",
        title: "Deleted",
        message: `${ids.length} tickets permanently deleted`,
      });
    } catch (e) {
      console.error(e);
      showToast({
        type: "error",
        title: "Failed",
        message: e?.message || "Bulk delete failed",
      });
      loadAll();
    }
  };

  // Function to open report modal - UPDATED with formatted ticket ID (TKT-{id})
  const openReportModal = () => {
    const reportColumns = [
      { key: "id", label: "Ticket ID", defaultSelected: true, required: true },
      { key: "user_name", label: "Requester Name", defaultSelected: true },
      { key: "user_email", label: "Requester Email", defaultSelected: true },
      { key: "user_designation", label: "Designation", defaultSelected: true },
      { key: "title", label: "Subject", defaultSelected: true },
      { key: "details", label: "Issue Details", defaultSelected: true },
      { key: "remarks", label: "Remarks", defaultSelected: true },
      { key: "request_category", label: "Category", defaultSelected: true },
      { key: "priority", label: "Priority", defaultSelected: true },
      { key: "status", label: "Status", defaultSelected: true },
      {
        key: "request_time",
        label: "Request Date & Time",
        defaultSelected: true,
      },
      { key: "created_at", label: "Created At", defaultSelected: false },
      { key: "updated_at", label: "Last Updated", defaultSelected: false },
      { key: "resolve_time", label: "Resolve Time", defaultSelected: false },
      {
        key: "last_update_time",
        label: "Last Update Time",
        defaultSelected: false,
      },
      { key: "assigned_by_name", label: "Assigned By", defaultSelected: true },
      { key: "assigned_to_users", label: "Assigned To", defaultSelected: true },
      { key: "location_name", label: "Location", defaultSelected: true },
      {
        key: "location_address",
        label: "Location Address",
        defaultSelected: false,
      },
      { key: "doc", label: "Document", defaultSelected: false },
      { key: "doc_url", label: "Document URL", defaultSelected: false },
    ];

    // Format ticket IDs as TKT-{id} for the report
    const reportData = (tickets || []).map((ticket) => ({
      ...ticket,
      id: `TKT-${ticket.id}`,
    }));

    setReportModal({
      show: true,
      data: reportData,
      columns: reportColumns,
      systemName: "HelpDesk",
      filters: {
        status: {
          label: "Status",
          type: "select",
          options: [
            { value: "", label: "All Status" },
            { value: "open", label: "Open" },
            { value: "in_progress", label: "In Progress" },
            { value: "on_hold", label: "On Hold" },
            { value: "resolved", label: "Resolved" },
            { value: "archived", label: "Archived" },
          ],
        },
        priority: {
          label: "Priority",
          type: "select",
          options: [
            { value: "", label: "All Priority" },
            { value: "urgent", label: "Urgent" },
            { value: "high", label: "High" },
            { value: "medium", label: "Medium" },
            { value: "low", label: "Low" },
          ],
        },
      },
    });
  };

  const filtered = useMemo(() => {
    if (!tickets) return [];

    let startIso = startDateInput || "";
    let endIso = endDateInput || "";

    if (!startIso && monthValue) {
      const [y, m] = monthValue.split("-").map(Number);
      const first = new Date(y, m - 1, 1);
      startIso = formatDateISO(first);
    }
    if (!endIso && monthValue) {
      const [y, m] = monthValue.split("-").map(Number);
      const last = new Date(y, m, 0);
      endIso = formatDateISO(last);
    }

    const startD = startIso ? parseToDateStartOfDay(startIso) : null;
    const endD = endIso ? parseToDateEndOfDay(endIso) : null;

    const q = (search || "").trim().toLowerCase();

    return (tickets || []).filter((t) => {
      const trashed = isTrashedFlag(t);
      const archived = isArchivedFlag(t);
      const unassigned = isUnassignedFlag(t);

      if (showAll) {
      } else {
        if (showArchived && !showTrashed) {
          if (!archived) return false;
        } else if (showTrashed && !showArchived) {
          if (!trashed) return false;
        } else if (showTrashed && showArchived) {
          if (!trashed && !archived) return false;
        } else {
          if (trashed || archived) return false;
        }

        if (showUnassigned && !unassigned) return false;
      }

      if (startD || endD) {
        if (!t.request_time) return false;
        const td = new Date(t.request_time);
        if (startD && td < startD) return false;
        if (endD && td > endD) return false;
      }

      if (q) {
        if (
          !String(t.title || "")
            .toLowerCase()
            .includes(q) &&
          !String(t.details || "")
            .toLowerCase()
            .includes(q) &&
          !String(t.user_name || "")
            .toLowerCase()
            .includes(q) &&
          !String(t.user_designation || "")
            .toLowerCase()
            .includes(q) &&
          !String(t.remarks || "")
            .toLowerCase()
            .includes(q)
        )
          return false;
      }

      if (statusFilter && String(t.status || "") !== String(statusFilter))
        return false;

      if (priorityFilter && String(t.priority || "") !== String(priorityFilter))
        return false;

      return true;
    });
  }, [
    tickets,
    search,
    statusFilter,
    priorityFilter,
    showArchived,
    showTrashed,
    showUnassigned,
    showAll,
    monthValue,
    startDateInput,
    endDateInput,
  ]);

  const totalPages = Math.ceil(filtered.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedTickets = filtered.slice(startIndex, endIndex);

  const goToPage = (page) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleSelectAll = () => {
    if ((selected.size || 0) >= paginatedTickets.length) setSelected(new Set());
    else setSelected(new Set(paginatedTickets.map((t) => t.id)));
  };

  const toggleSelectRow = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openViewer = (url, filename) => {
    if (!url) return;
    const ext = getExtensionFromString(filename || url);
    if (isImage(ext))
      setViewer({
        open: true,
        src: url,
        type: "image",
        title: filename || url,
      });
    else if (isVideo(ext))
      setViewer({
        open: true,
        src: url,
        type: "video",
        title: filename || url,
      });
    else if (isPdf(ext))
      setViewer({ open: true, src: url, type: "pdf", title: filename || url });
    else if (isDoc(ext))
      setViewer({ open: true, src: url, type: "doc", title: filename || url });
    else
      setViewer({
        open: true,
        src: url,
        type: "other",
        title: filename || url,
      });
  };

  const PdfIcon = ({ size = 28 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"
        fill="#dc3545"
      />
      <text x="6.1" y="17" fontSize="7" fontWeight="700" fill="#fff">
        PDF
      </text>
    </svg>
  );

  const DocIcon = ({ size = 28 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"
        fill="#0d6efd"
      />
      <text x="6.2" y="17" fontSize="7" fontWeight="700" fill="#fff">
        DOC
      </text>
    </svg>
  );

  const RemarksIcon = ({ hasRemarks, remarks }) => {
    if (!hasRemarks) return null;

    return (
      <div
        className="position-relative d-inline-block"
        data-bs-toggle="tooltip"
        data-bs-placement="top"
        title={remarks}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="text-info"
          style={{ cursor: "pointer" }}
        >
          <path
            d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"
            fill="currentColor"
          />
        </svg>
        <div className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-info">
          !
        </div>
      </div>
    );
  };

  const ImageThumb = ({ src }) => (
    <img
      src={src}
      alt="thumb"
      style={{
        width: 40,
        height: 40,
        objectFit: "cover",
        borderRadius: 6,
        border: "1px solid rgba(15,23,42,0.06)",
      }}
    />
  );

  const formatDateTime = (iso) => {
    if (!iso) return { date: "-", time: "-" };
    try {
      const d = new Date(iso);
      const dateStr = d.toLocaleDateString(undefined, {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      const timeStr = d
        .toLocaleTimeString(undefined, {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        })
        .toLowerCase();
      return { date: dateStr, time: timeStr };
    } catch (e) {
      return { date: iso, time: "-" };
    }
  };

  const getBulkActions = () => {
    if (selected.size === 0) return null;

    if (showArchived && !showTrashed) {
      return (
        <>
          <button
            className="btn btn-sm btn-outline-primary"
            onClick={bulkUnarchive}
            disabled={loadingOp}
          >
            Unarchive Selected
          </button>
          <button
            className="btn btn-sm btn-outline-danger"
            onClick={bulkTrash}
            disabled={loadingOp}
          >
            Trash Selected
          </button>
        </>
      );
    } else if (showTrashed && !showArchived) {
      return (
        <>
          <button
            className="btn btn-sm btn-outline-primary"
            onClick={bulkRestore}
            disabled={loadingOp}
          >
            Restore Selected
          </button>
          <button
            className="btn btn-sm btn-outline-danger"
            onClick={bulkDelete}
            disabled={loadingOp}
          >
            Delete Permanently
          </button>
        </>
      );
    } else if (showTrashed && showArchived) {
      return (
        <>
          <button
            className="btn btn-sm btn-outline-primary"
            onClick={bulkRestore}
            disabled={loadingOp}
          >
            Restore Selected
          </button>
          <button
            className="btn btn-sm btn-outline-danger"
            onClick={bulkDelete}
            disabled={loadingOp}
          >
            Delete Permanently
          </button>
        </>
      );
    } else {
      return (
        <>
          <button
            className="btn btn-sm btn-outline-primary"
            onClick={bulkArchive}
            disabled={loadingOp}
          >
            Archive Selected
          </button>
          <button
            className="btn btn-sm btn-outline-danger"
            onClick={bulkTrash}
            disabled={loadingOp}
          >
            Trash Selected
          </button>
        </>
      );
    }
  };

  const renderPagination = () => {
    if (filtered.length <= itemsPerPage) return null;

    const pageNumbers = [];
    const maxPagesToShow = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxPagesToShow / 2));
    let endPage = Math.min(totalPages, startPage + maxPagesToShow - 1);

    if (endPage - startPage + 1 < maxPagesToShow) {
      startPage = Math.max(1, endPage - maxPagesToShow + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
      pageNumbers.push(i);
    }

    return (
      <div className="d-flex justify-content-between align-items-center mt-3">
        <div className="small-muted">
          Showing {startIndex + 1}-{Math.min(endIndex, filtered.length)} of{" "}
          {filtered.length} tickets
        </div>
        <nav aria-label="Ticket pagination">
          <ul className="pagination pagination-sm mb-0">
            <li className={`page-item ${currentPage === 1 ? "disabled" : ""}`}>
              <button
                className="page-link"
                onClick={() => goToPage(1)}
                disabled={currentPage === 1}
                aria-label="First page"
              >
                «
              </button>
            </li>
            <li className={`page-item ${currentPage === 1 ? "disabled" : ""}`}>
              <button
                className="page-link"
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage === 1}
                aria-label="Previous page"
              >
                ‹
              </button>
            </li>

            {startPage > 1 && (
              <li className="page-item disabled">
                <span className="page-link">...</span>
              </li>
            )}

            {pageNumbers.map((page) => (
              <li
                key={page}
                className={`page-item ${currentPage === page ? "active" : ""}`}
              >
                <button className="page-link" onClick={() => goToPage(page)}>
                  {page}
                </button>
              </li>
            ))}

            {endPage < totalPages && (
              <li className="page-item disabled">
                <span className="page-link">...</span>
              </li>
            )}

            <li
              className={`page-item ${currentPage === totalPages ? "disabled" : ""}`}
            >
              <button
                className="page-link"
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage === totalPages}
                aria-label="Next page"
              >
                ›
              </button>
            </li>
            <li
              className={`page-item ${currentPage === totalPages ? "disabled" : ""}`}
            >
              <button
                className="page-link"
                onClick={() => goToPage(totalPages)}
                disabled={currentPage === totalPages}
                aria-label="Last page"
              >
                »
              </button>
            </li>
          </ul>
        </nav>
        <div className="small-muted">
          Page {currentPage} of {totalPages}
        </div>
      </div>
    );
  };

  return (
    <div className="container-fluid px-4" ref={wrapperRef}>
      <style>{`
        :root {
          --bs-primary: #0d6efd;
          --bs-secondary: #6c757d;
          --bs-success: #198754;
          --bs-danger: #dc3545;
          --bs-warning: #ffc107;
          --bs-info: #0dcaf0;
          --hd-font:15px;
          --hd-small:13px;
        }

        .hd-header { display:flex; justify-content:space-between; align-items:flex-end; margin:18px 0; }
        .hd-title { margin:0; font-size:22px; font-weight:700; color:#111827; }
        .hd-sub { font-size:14px; color:#6b7280; }

        .hd-card { background:#fff; border:1px solid rgba(15,23,42,0.04); border-radius:12px; box-shadow:0 8px 28px rgba(2,6,23,0.06); padding:16px; }

        .table-fixed { table-layout: fixed; width:100%; border-collapse:collapse; font-size:var(--hd-font); }
        .table-fixed thead th { font-weight:700; font-size:var(--hd-small); color:#374151; vertical-align:middle; padding:12px 10px; border-bottom:1px solid rgba(15,23,42,0.06); background:transparent; }
        .table-fixed tbody td { padding:12px 10px; vertical-align:middle; border-bottom:1px solid rgba(15,23,42,0.03); color:#374151; font-size:14px; }

        /* column widths - updated for remarks column and new last updated column */
        .c-ticket { width:70px; }
        .c-requester { width:170px; }
        .c-subject { width:160px; }
        .c-details { width:190px; }
        .c-assigned { width:120px; }
        .c-doc { width:90px; text-align:center; }
        .c-category { width:110px; }
        .c-priority { width:100px; text-align:center; }
        .c-status { width:110px; text-align:center; }
        .c-remarks { width:80px; text-align:center; }
        .c-datetime { width:120px; }
        .c-updated { width:120px; }  /* New column for last updated */

        .truncate-ellipsis { overflow:hidden; white-space:nowrap; text-overflow:ellipsis; display:block; }

        .three-dot-btn { background:transparent; border:0; padding:6px; border-radius:6px; }
        .three-dot-btn:hover { background:rgba(2,6,23,0.04); cursor:pointer; }

        /* action menu floating */
        .action-menu {
          position:absolute;
          right:6px;
          top:38px;
          min-width:220px;
          background:#fff;
          border:1px solid rgba(15,23,42,0.06);
          box-shadow:0 18px 44px rgba(2,6,23,0.18);
          border-radius:10px;
          z-index:999999;
          overflow:hidden;
        }
        .action-menu button { width:100%; display:block; text-align:left; padding:10px 14px; background:transparent; border:0; font-size:14px; }
        .action-menu button:hover { background:rgba(2,6,23,0.03); cursor:pointer; }

        .small-muted { color:#6b7280; font-size:13px; }

        /*
         * Final badge styles
         */
        .hd-badge-priority, .hd-badge-status {
          display:inline-flex;
          align-items:center;
          justify-content:center;
          padding: 4px 8px;
          border-radius: 999px;
          font-weight:700;
          font-size: 10px;
          line-height: 1;
          min-height: 24px;
          gap:6px;
          border: 1px solid transparent;
        }

        /* PRIORITY variants */
        .hd-badge-priority.urgent {
          color: #ffffff;
          background: #8B0000;
          border: 1px solid #8B0000;
        }
        
        .hd-badge-priority.danger {
          color: #dc3545;
          background: rgba(220, 53, 69, 0.18);
          border: 1px solid rgba(220, 53, 69, 0.55);
        }

        .hd-badge-priority.warning {
          color: #7a5d00;
          background: rgba(255, 193, 7, 0.28);
          border: 1px solid rgba(255, 193, 7, 0.55);
        }

        .hd-badge-priority.secondary {
          color: #6c757d;
          background: rgba(108, 117, 125, 0.18);
          border: 1px solid rgba(108, 117, 125, 0.55);
        }

        /* STATUS variants */
        .hd-badge-status.primary {
          color: #fff;
          background: #0d6efd;
          border: 1px solid #0d6efd;
        }

        .hd-badge-status.info {
          color: #fff;
          background: #0dcaf0;
          border: 1px solid #0dcaf0;
        }

        .hd-badge-status.warning {
          color: #fff;
          background: #ffc107;
          border: 1px solid #ffc107;
        }

        .hd-badge-status.success {
          color: #fff;
          background: #198754;
          border: 1px solid #198754;
        }

        .hd-badge-status.danger {
          color: #fff;
          background: #dc3545;
          border: 1px solid #dc3545;
        }

        .hd-badge-status.secondary {
          color: #fff;
          background: #6c757d;
          border: 1px solid #6c757d;
        }

        /* date/time */
        .date-block { display:flex; flex-direction:column; align-items:flex-start; gap:4px; }
        .date-block .date { font-weight:700; font-size:13px; }
        .date-block .time { font-size:12px; color:#6b7280; }

        /* Bulk actions header */
        .bulk-actions-header {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 16px;
          padding: 12px 16px;
          background: #f8f9fa;
          border-radius: 8px;
          border: 1px solid rgba(15,23,42,0.06);
        }

        /* Checkbox filters - always visible */
        .checkbox-filters {
          display: flex;
          align-items: center;
          gap: 16px;
          margin-top: 12px;
          flex-wrap: wrap;
        }
        .checkbox-filter-item {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .checkbox-filter-item input[type="checkbox"] {
          margin: 0;
        }
        .checkbox-filter-item label {
          margin: 0;
          font-size: 14px;
          font-weight: 500;
          color: #374151;
          cursor: pointer;
        }

        /* Pagination styles */
        .pagination {
          margin-bottom: 0;
        }
        .page-link {
          border: 1px solid rgba(15,23,42,0.08);
          color: #4b5563;
          padding: 0.375rem 0.75rem;
          font-size: 14px;
        }
        .page-link:hover {
          background-color: #f3f4f6;
          border-color: rgba(15,23,42,0.12);
        }
        .page-item.active .page-link {
          background-color: #0d6efd;
          border-color: #0d6efd;
        }
        .page-item.disabled .page-link {
          color: #9ca3af;
          background-color: #f9fafb;
          border-color: rgba(15,23,42,0.08);
        }

        /* Remarks tooltip */
        [data-bs-toggle="tooltip"] {
          position: relative;
        }
        [data-bs-toggle="tooltip"]::after {
          content: attr(title);
          position: absolute;
          bottom: 100%;
          left: 50%;
          transform: translateX(-50%);
          background: #333;
          color: #fff;
          padding: 8px 12px;
          border-radius: 4px;
          font-size: 12px;
          white-space: pre-wrap;
          max-width: 300px;
          width: max-content;
          z-index: 1000;
          opacity: 0;
          visibility: hidden;
          transition: opacity 0.2s;
          pointer-events: none;
        }
        [data-bs-toggle="tooltip"]:hover::after {
          opacity: 1;
          visibility: visible;
        }

        /* Mobile filter toggle */
        @media (max-width: 768px) {
          .filter-controls {
            display: none;
          }
          .filter-controls.show {
            display: block;
          }
        }
        @media (min-width: 769px) {
          .filter-controls {
            display: block !important;
          }
        }
      `}</style>
      {/* Add Helpdesk Overview Component */}
      {!loadingList && <HelpdeskOverview tickets={tickets || []} />}
      <div className="hd-header">
        <div>
          <h3 className="hd-title">Help Desk</h3>
          <div className="hd-sub">Tickets & requests</div>
        </div>

        <div className="d-flex align-items-center gap-2 flex-wrap">
          <button
            className="btn btn-outline-secondary btn-sm"
            onClick={loadAll}
            disabled={loadingList || loadingOp}
          >
            Refresh
          </button>
          {/* Add Export Report Button */}
          <button
            className="btn btn-outline-primary btn-sm"
            onClick={openReportModal}
            disabled={loadingList}
          >
            Export Report
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => setCreateOpen(true)}
          >
            Create Ticket
          </button>
        </div>
      </div>
      <div className="hd-card mb-3">
        {/* Month controls - visible only on mobile */}
        <div className="row gx-2 align-items-center mb-2 d-md-none">
          <div className="col-auto d-flex align-items-center gap-2">
            <button
              className="btn btn-sm btn-outline-secondary"
              onClick={prevMonth}
              title="Previous month"
            >
              ◀
            </button>
            <input
              type="month"
              className="form-control form-control-sm"
              value={monthValue}
              onChange={(e) => onMonthChange(e.target.value)}
            />
            <button
              className="btn btn-sm btn-outline-secondary"
              onClick={nextMonth}
              title="Next month"
            >
              ▶
            </button>
          </div>
        </div>

        {/* Mobile filter toggle checkbox - only visible on mobile */}
        <div className="d-md-none mb-2">
          <div className="form-check">
            <input
              type="checkbox"
              className="form-check-input"
              id="showMobileFilters"
              checked={showMobileFilters}
              onChange={(e) => setShowMobileFilters(e.target.checked)}
            />
            <label className="form-check-label" htmlFor="showMobileFilters">
              Show filters
            </label>
          </div>
        </div>

        {/* Filter controls - toggled on mobile, always visible on desktop */}
        <div className={`filter-controls ${showMobileFilters ? "show" : ""}`}>
          <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
            {/* Month controls - visible only on desktop */}
            <div className="d-none d-md-flex align-items-center gap-2">
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={prevMonth}
                title="Previous month"
              >
                ◀
              </button>
              <input
                type="month"
                className="form-control form-control-sm"
                value={monthValue}
                onChange={(e) => onMonthChange(e.target.value)}
              />
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={nextMonth}
                title="Next month"
              >
                ▶
              </button>
            </div>

            {/* Date range label - hidden on mobile */}
            <label className="small-muted mb-0 d-none d-md-inline">
              Date range
            </label>

            {/* Start date input */}
            <input
              type="date"
              className="form-control form-control-sm"
              style={{ width: "auto" }}
              value={startDateInput}
              onChange={(e) => setStartDateInput(e.target.value)}
            />

            {/* End date input */}
            <input
              type="date"
              className="form-control form-control-sm"
              style={{ width: "auto" }}
              value={endDateInput}
              onChange={(e) => setEndDateInput(e.target.value)}
            />

            {/* Apply button - hidden on mobile */}
            <button
              className="btn btn-sm btn-outline-secondary d-none d-md-inline-block"
              onClick={() => {
                setSelected(new Set());
                setCurrentPage(1);
              }}
            >
              Apply
            </button>

            {/* Clear button - hidden on mobile */}
            <button
              className="btn btn-sm btn-outline-secondary d-none d-md-inline-block"
              onClick={() => {
                const now = new Date();
                const currentMonth = `${now.getFullYear()}-${String(
                  now.getMonth() + 1,
                ).padStart(2, "0")}`;
                if (monthValue) {
                  const [y, m] = monthValue.split("-").map(Number);
                  const first = new Date(y, m - 1, 1);
                  const last = new Date(y, m, 0);
                  setStartDateInput(formatDateISO(first));
                  setEndDateInput(formatDateISO(last));
                } else {
                  setStartDateInput("");
                  setEndDateInput("");
                }
                setSelected(new Set());
                setCurrentPage(1);
              }}
            >
              Clear
            </button>

            {/* Status select */}
            <select
              className="form-select form-select-sm"
              style={{ width: "auto" }}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="">All status</option>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="on_hold">On Hold</option>
              <option value="resolved">Resolved</option>
              <option value="archived">Archived</option>
            </select>

            {/* Priority select */}
            <select
              className="form-select form-select-sm"
              style={{ width: "auto" }}
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="">All priority</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>

            {/* Count - pushed to right */}
            <div className="small-muted ms-auto">
              {filtered.length} / {total || 0} shown
            </div>
          </div>
        </div>

        {/* Checkbox Filters - always visible */}
        <div className="checkbox-filters">
          <div className="checkbox-filter-item">
            <input
              type="checkbox"
              id="showAll"
              checked={showAll}
              onChange={(e) => {
                setShowAll(e.target.checked);
                setSelected(new Set());
                setCurrentPage(1);
              }}
            />
            <label htmlFor="showAll">Show All</label>
          </div>
          <div className="checkbox-filter-item">
            <input
              type="checkbox"
              id="showArchived"
              checked={showArchived}
              onChange={(e) => {
                setShowArchived(e.target.checked);
                if (e.target.checked) setShowAll(false);
                setSelected(new Set());
                setCurrentPage(1);
              }}
            />
            <label htmlFor="showArchived">Show Archived</label>
          </div>
          <div className="checkbox-filter-item">
            <input
              type="checkbox"
              id="showTrashed"
              checked={showTrashed}
              onChange={(e) => {
                setShowTrashed(e.target.checked);
                if (e.target.checked) setShowAll(false);
                setSelected(new Set());
                setCurrentPage(1);
              }}
            />
            <label htmlFor="showTrashed">Show Trashed</label>
          </div>
          <div className="checkbox-filter-item">
            <input
              type="checkbox"
              id="showUnassigned"
              checked={showUnassigned}
              onChange={(e) => {
                setShowUnassigned(e.target.checked);
                if (e.target.checked) setShowAll(false);
                setSelected(new Set());
                setCurrentPage(1);
              }}
            />
            <label htmlFor="showUnassigned">Show Unassigned</label>
          </div>
        </div>

        {/* Bulk Actions Header */}
        {selected.size > 0 && (
          <div className="bulk-actions-header">
            <div className="d-flex align-items-center gap-3">
              <span className="fw-bold text-primary">
                {selected.size} selected
              </span>
              {getBulkActions()}
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={() => setSelected(new Set())}
              >
                Clear Selection
              </button>
            </div>
          </div>
        )}

        {/* table wrapper with horizontal scroll on mobile, vertical visible for menus */}
        <div style={{ overflowX: "auto", overflowY: "visible" }}>
          <table
            className="table table-borderless table-fixed mb-0"
            aria-label="Helpdesk tickets"
          >
            <thead>
              <tr>
                <th style={{ width: 36 }} className="text-start">
                  <input
                    type="checkbox"
                    checked={
                      paginatedTickets.length > 0 &&
                      selected.size === paginatedTickets.length
                    }
                    onChange={toggleSelectAll}
                    aria-label="Select all visible"
                  />
                </th>
                <th className="c-ticket">Ticket ID</th>
                <th className="c-requester">Requester</th>
                <th className="c-subject">Subject</th>
                <th className="c-details">Issue Details</th>
                <th className="c-assigned">Assigned</th>
                <th className="c-doc">Attachment</th>
                <th className="c-category">Category</th>
                <th className="c-priority">Priority</th>
                <th className="c-status">Status</th>
                <th className="c-remarks">Remarks</th>
                <th className="c-datetime">Date & Time</th>
                <th className="c-updated">Last Updated</th> {/* New column */}
                <th style={{ width: 56 }}></th>
              </tr>
            </thead>

            <tbody>
              {paginatedTickets.length === 0 && (
                <tr>
                  <td colSpan="14" className="text-center py-4 small-muted">
                    {loadingList
                      ? "Loading tickets..."
                      : "No tickets found for selected filters"}
                  </td>
                </tr>
              )}

              {paginatedTickets.map((t) => {
                const isSelected = selected.has(t.id);
                const docField = t.doc || t.doc_name || t.document || null;
                const docUrl = t.doc_url || t.doc_link || t.doc || null;
                const ext = getExtensionFromString(docField || docUrl || "");
                const img = isImage(ext);
                const pdf = isPdf(ext);
                const doc = isDoc(ext);
                const video = isVideo(ext);
                const { date: dateStr, time: timeStr } = formatDateTime(
                  t.request_time,
                );
                const { date: updatedDateStr, time: updatedTimeStr } =
                  formatDateTime(t.updated_at);

                const isArchived = isArchivedFlag(t);
                const isTrashed = isTrashedFlag(t);

                // Build assigned display - updated for your data structure
                const assignedUsers = Array.isArray(t.assigned_to_users)
                  ? t.assigned_to_users
                  : [];
                const assignedNames =
                  assignedUsers.length > 0
                    ? assignedUsers
                        .map((u) => u.name || `User #${u.id}`)
                        .join(", ")
                    : t.assigned_to_name || "Unassigned";

                return (
                  <tr key={t.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={!!isSelected}
                        onChange={() => toggleSelectRow(t.id)}
                      />
                    </td>

                    <td className="c-ticket">
                      <button
                        className="btn btn-link p-0"
                        onClick={() =>
                          setDetailsModal({ show: true, ticket: t })
                        }
                      >
                        TKT-{t.id}
                      </button>
                    </td>

                    <td className="c-requester">
                      <div
                        className="fw-semibold truncate-ellipsis"
                        title={t.user_name || `User #${t.user_id}`}
                      >
                        {t.user_name || `User #${t.user_id}`}
                      </div>
                      {t.user_designation && (
                        <div
                          className="small-muted truncate-ellipsis"
                          title={t.user_designation}
                        >
                          {t.user_designation}
                        </div>
                      )}
                    </td>

                    <td className="c-subject">
                      <div
                        className="fw-semibold truncate-ellipsis"
                        title={t.title}
                      >
                        {t.title}
                      </div>
                    </td>

                    <td className="c-details">
                      <div className="truncate-ellipsis" title={t.details}>
                        {t.details || "-"}
                      </div>
                    </td>

                    <td className="c-assigned">
                      <div className="truncate-ellipsis" title={assignedNames}>
                        {assignedNames}
                      </div>
                    </td>

                    <td className="c-doc">
                      {docField ? (
                        <>
                          {img ? (
                            <button
                              className="btn btn-link p-0"
                              onClick={() =>
                                openViewer(docUrl || docField, docField)
                              }
                            >
                              <ImageThumb src={docUrl || docField} />
                            </button>
                          ) : pdf ? (
                            <button
                              className="btn btn-link p-0"
                              onClick={() =>
                                openViewer(docUrl || docField, docField)
                              }
                              title="Open PDF"
                            >
                              <PdfIcon size={28} />
                            </button>
                          ) : doc ? (
                            <button
                              className="btn btn-link p-0"
                              onClick={() =>
                                openViewer(docUrl || docField, docField)
                              }
                              title="Open Document"
                            >
                              <DocIcon size={28} />
                            </button>
                          ) : video ? (
                            <button
                              className="btn btn-link p-0"
                              onClick={() =>
                                openViewer(docUrl || docField, docField)
                              }
                              title="Open Video"
                            >
                              <svg
                                width="32"
                                height="22"
                                viewBox="0 0 24 24"
                                fill="none"
                              >
                                <path
                                  d="M4 4v16h12l4 4V0l-4 4H4z"
                                  fill="#0dcaf0"
                                />
                              </svg>
                            </button>
                          ) : (
                            <a
                              href={docUrl || docField}
                              target="_blank"
                              rel="noreferrer"
                              className="small-muted"
                            >
                              {String(docField).length > 14
                                ? `${String(docField).slice(0, 12)}...`
                                : docField}
                            </a>
                          )}
                        </>
                      ) : (
                        <span className="small-muted">N/A</span>
                      )}
                    </td>

                    <td className="c-category">
                      <div
                        className="small-muted truncate-ellipsis"
                        title={t.request_category || ""}
                      >
                        {t.request_category || "-"}
                      </div>
                    </td>

                    <td className="c-priority text-center">
                      <span className={priorityClass(t.priority)}>
                        {t.priority ? t.priority.toUpperCase() : "LOW"}
                      </span>
                    </td>

                    <td className="c-status text-center">
                      <span className={statusClass(t.status)}>
                        {t.status
                          ? String(t.status).replace(/_/g, " ").toUpperCase()
                          : "OPEN"}
                      </span>
                    </td>

                    <td className="c-remarks text-center">
                      <div className="truncate-ellipsis" title={t.remarks}>
                        {t.remarks || "-"}
                      </div>
                    </td>

                    <td className="c-datetime">
                      <div
                        className="date-block"
                        title={`${dateStr} ${timeStr}`}
                      >
                        <div className="date">{dateStr}</div>
                        <div className="time">{timeStr}</div>
                      </div>
                    </td>

                    {/* New Last Updated column */}
                    <td className="c-updated">
                      <div
                        className="date-block"
                        title={`${updatedDateStr} ${updatedTimeStr}`}
                      >
                        <div className="date">{updatedDateStr}</div>
                        <div className="time">{updatedTimeStr}</div>
                      </div>
                    </td>

                    <td style={{ position: "relative" }}>
                      <button
                        className="three-dot-btn"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setOpenMenuId((prev) =>
                            prev === t.id ? null : t.id,
                          );
                        }}
                        aria-haspopup="true"
                        aria-expanded={openMenuId === t.id}
                        title="Actions"
                      >
                        <svg
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <circle cx="5" cy="12" r="2" fill="#374151" />
                          <circle cx="12" cy="12" r="2" fill="#374151" />
                          <circle cx="19" cy="12" r="2" fill="#374151" />
                        </svg>
                      </button>

                      {openMenuId === t.id && (
                        <div
                          className="action-menu"
                          ref={actionMenuRef}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => {
                              setAssignModal({ show: true, ticket: t });
                              setOpenMenuId(null);
                            }}
                          >
                            Assign to...
                          </button>

                          <div
                            style={{
                              height: 1,
                              background: "rgba(15,23,42,0.04)",
                            }}
                          />

                          <div
                            style={{
                              padding: "8px 12px",
                              color: "#6b7280",
                              fontSize: "13px",
                            }}
                          >
                            Set priority
                          </div>
                          <button
                            onClick={() => {
                              handlePriority(t.id, "urgent");
                              setOpenMenuId(null);
                            }}
                          >
                            Urgent
                          </button>
                          <button
                            onClick={() => {
                              handlePriority(t.id, "high");
                              setOpenMenuId(null);
                            }}
                          >
                            High
                          </button>
                          <button
                            onClick={() => {
                              handlePriority(t.id, "medium");
                              setOpenMenuId(null);
                            }}
                          >
                            Medium
                          </button>
                          <button
                            onClick={() => {
                              handlePriority(t.id, "low");
                              setOpenMenuId(null);
                            }}
                          >
                            Low
                          </button>

                          <div
                            style={{
                              height: 1,
                              background: "rgba(15,23,42,0.04)",
                            }}
                          />

                          <div
                            style={{
                              padding: "8px 12px",
                              color: "#6b7280",
                              fontSize: "13px",
                            }}
                          >
                            Set status
                          </div>
                          <button
                            onClick={() => {
                              handleStatus(t.id, "open");
                            }}
                          >
                            Set as Open
                          </button>
                          <button
                            onClick={() => {
                              handleStatus(t.id, "in_progress");
                            }}
                          >
                            Set as In Progress
                          </button>
                          <button
                            onClick={() => {
                              handleStatus(t.id, "on_hold");
                            }}
                          >
                            Set as On Hold
                          </button>
                          <button
                            onClick={() => {
                              handleStatus(t.id, "resolved");
                            }}
                          >
                            Set as Solved
                          </button>

                          <div
                            style={{
                              height: 1,
                              background: "rgba(15,23,42,0.04)",
                            }}
                          />

                          {isArchived ? (
                            <button
                              onClick={() => {
                                handleUnarchive(t.id);
                                setOpenMenuId(null);
                              }}
                            >
                              Restore from Archive
                            </button>
                          ) : isTrashed ? (
                            <>
                              <button
                                onClick={() => {
                                  handleRestore(t.id);
                                  setOpenMenuId(null);
                                }}
                              >
                                Restore from Trash
                              </button>
                              <button
                                onClick={() => {
                                  handleDelete(t.id);
                                  setOpenMenuId(null);
                                }}
                                style={{ color: "#b91c1c" }}
                              >
                                Delete Permanently
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => {
                                  handleArchive(t.id);
                                  setOpenMenuId(null);
                                }}
                              >
                                Move to Archive
                              </button>
                              <button
                                onClick={() => {
                                  handleTrash(t.id);
                                  setOpenMenuId(null);
                                }}
                                style={{ color: "#b91c1c" }}
                              >
                                Move to Trash
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {renderPagination()}
      </div>
      {/* Modals */}
      <CreateTicketModal
        show={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(c) => {
          if (c && c.id) {
            setTickets((prev) => {
              const f = prev.filter((x) => x.id !== c.id);
              return [c, ...f];
            });
            setTotal((prev) => (typeof prev === "number" ? prev + 1 : 1));
            showToast({
              type: "success",
              title: "Created",
              message: `Ticket TKT-${c.id} created`,
            });
          } else loadAll();
          setCreateOpen(false);
        }}
      />
      <TicketDetailsModal
        show={detailsModal.show}
        ticket={detailsModal.ticket}
        onClose={() => setDetailsModal({ show: false, ticket: null })}
        onOpenMedia={({ open, src, type, title }) =>
          setViewer({
            open: !!open,
            src: src || null,
            type: type || null,
            title: title || "",
          })
        }
      />

      <AssignModal
        show={assignModal.show}
        ticket={assignModal.ticket}
        members={enrichedMembers}
        allUsers={allUsers} // Pass all users
        loadingMembersList={loadingMembersList || loadingUsers}
        loadingOp={loadingOp}
        onClose={() => setAssignModal({ show: false, ticket: null })}
        onAssign={(memberIds) => {
          if (!assignModal.ticket) return;

          const isOpen = assignModal.ticket.status === "open";
          const isAssigning = memberIds.length > 0;

          const updates = {
            assigned_to: memberIds.length ? memberIds : null,
          };

          if (isOpen && isAssigning) {
            updates.status = "in_progress";
          }

          updateTicket(assignModal.ticket.id, updates)
            .then((updated) => {
              if (updated && updated.id) {
                setTickets((prev) =>
                  prev.map((t) =>
                    t.id === updated.id ? { ...t, ...updated } : t,
                  ),
                );

                let message;
                if (isAssigning) {
                  message = isOpen
                    ? `Ticket assigned to ${memberIds.length} user(s) and status changed to In Progress`
                    : `Ticket assigned to ${memberIds.length} user(s)`;
                } else {
                  message = `Ticket unassigned`;
                }

                showToast({
                  type: "success",
                  title: isAssigning ? "Assigned" : "Unassigned",
                  message,
                });
              } else {
                const names = isAssigning
                  ? allUsers
                      .filter((u) => memberIds.includes(u.id))
                      .map((u) => u.name || `User #${u.id}`)
                  : [];

                setTickets((prev) =>
                  prev.map((t) =>
                    t.id === assignModal.ticket.id
                      ? {
                          ...t,
                          assigned_to_ids: isAssigning ? memberIds : [],
                          assigned_to_name: names.join(", "),
                          assigned_to_users: isAssigning
                            ? allUsers
                                .filter((u) => memberIds.includes(u.id))
                                .map((u) => ({
                                  id: u.id,
                                  name: u.name,
                                }))
                            : [],
                          ...(isOpen &&
                            isAssigning && { status: "in_progress" }),
                        }
                      : t,
                  ),
                );

                let message;
                if (isAssigning) {
                  message = isOpen
                    ? `Ticket assigned to ${memberIds.length} user(s) and status changed to In Progress`
                    : `Ticket assigned to ${memberIds.length} user(s)`;
                } else {
                  message = `Ticket unassigned`;
                }

                showToast({
                  type: "success",
                  title: isAssigning ? "Assigned" : "Unassigned",
                  message,
                });
              }
            })
            .catch((e) => {
              showToast({
                type: "error",
                title: "Failed",
                message:
                  e?.message ||
                  (isAssigning ? "Assign failed" : "Unassign failed"),
              });
              loadAll();
            });

          setAssignModal({ show: false, ticket: null });
        }}
      />
      {/* Remarks Modal */}
      <RemarksModal
        show={remarksModal.show}
        ticket={remarksModal.ticket}
        onClose={() =>
          setRemarksModal({ show: false, ticket: null, newStatus: "" })
        }
        onSubmit={handleRemarksSubmit}
        loading={loadingOp}
      />
      {/* Report Exporter Modal */}
      <ReportExporterModal
        show={reportModal.show}
        onClose={() =>
          setReportModal({
            show: false,
            data: [],
            columns: [],
            systemName: "",
            filters: {},
          })
        }
        data={reportModal.data}
        columnsConfig={reportModal.columns}
        systemName={reportModal.systemName || "HelpDesk"}
        dateField="request_time"
        defaultFilters={reportModal.filters}
      />
      <MediaViewer
        open={viewer.open}
        src={viewer.src}
        type={viewer.type}
        title={viewer.title}
        onClose={() =>
          setViewer({ open: false, src: null, type: null, title: "" })
        }
      />
    </div>
  );
}
