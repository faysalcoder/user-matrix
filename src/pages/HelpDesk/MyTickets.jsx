// src/pages/helpDesk/MyTickets.jsx
import React, {
  useEffect,
  useState,
  useMemo,
  useCallback,
  useRef,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import useHelpdesk from "../../hooks/useHelpdesk";
import useAuth from "../../hooks/useAuth";
import { useToast } from "../../contexts/ToastContext";
import TicketDetailsModal from "../../components/helpDesk/TicketDetailsModal";
import MediaViewer from "../../components/MediaViewer";
import EditTicketModal from "../../components/helpDesk/EditTicketModal";
import CreateTicketModal from "../../components/helpDesk/CreateTicketModal";
import useEmail from "../../hooks/useEmail";

export default function MyTickets() {
  const location = useLocation();
  const navigate = useNavigate();

  const {
    fetchTickets,
    tickets,
    loadingList,
    updateTicket,
    moveToTrash,
    restoreTicket,
    createTicket,
    setTickets,
    setTotal,
  } = useHelpdesk();

  const { user } = useAuth();
  const { showToast } = useToast();
  const { sendEmail, sending: emailSending } = useEmail();

  // Tab state for My Tickets section
  const [activeTab, setActiveTab] = useState("all");

  // Trash view toggle for Section 1
  const [showTrashedInFirstSection, setShowTrashedInFirstSection] =
    useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [detailsModal, setDetailsModal] = useState({
    show: false,
    ticket: null,
  });
  const [editModal, setEditModal] = useState({ show: false, ticket: null });
  const [viewer, setViewer] = useState({
    open: false,
    src: null,
    type: null,
    title: "",
  });
  const [opLoading, setOpLoading] = useState(false);
  const [openMenuId, setOpenMenuId] = useState(null);

  // Search state for My Tickets section
  const [searchMyTickets, setSearchMyTickets] = useState("");

  // Date filtering state for My Tickets section
  const currentDate = new Date();
  const [dateFilter, setDateFilter] = useState({
    year: currentDate.getFullYear(),
    month: currentDate.getMonth() + 1,
  });

  // Priority filtering state for My Tickets section
  const [priorityFilter, setPriorityFilter] = useState("all");

  // Mobile filters toggle
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const wrapperRef = useRef(null);

  // Updated location type to top management role user IDs mapping
  // Each location type now maps to an array of top management user IDs
  const locationTypeEmployeeMapping = {
    showroom: [10001, 10002], // All top management user IDs for showroom
  };

  // Check URL path to determine if we should open create modal automatically
  useEffect(() => {
    if (location.pathname === "/help-desk/my-tickets/create") {
      setCreateOpen(true);
    }
  }, [location.pathname]);

  // Generate years (from 2020 to current year + 1)
  const years = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const yearsList = [];
    for (let y = 2020; y <= currentYear + 1; y++) {
      yearsList.push(y);
    }
    return yearsList;
  }, []);

  const months = [
    { value: 1, label: "January" },
    { value: 2, label: "February" },
    { value: 3, label: "March" },
    { value: 4, label: "April" },
    { value: 5, label: "May" },
    { value: 6, label: "June" },
    { value: 7, label: "July" },
    { value: 8, label: "August" },
    { value: 9, label: "September" },
    { value: 10, label: "October" },
    { value: 11, label: "November" },
    { value: 12, label: "December" },
  ];

  // Fetch tickets based on status and user
  useEffect(() => {
    if (!user) return;

    const filters = {
      limit: 500,
    };

    fetchTickets(filters).catch((error) => {
      console.error("Failed to fetch tickets:", error);
      showToast({
        type: "error",
        title: "Failed to load tickets",
        message: "Please try again later",
      });
    });
  }, [user, fetchTickets, showToast]);

  useEffect(() => {
    function onDocClick(e) {
      if (!wrapperRef.current) return;
      if (!wrapperRef.current.contains(e.target)) setOpenMenuId(null);
    }
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, []);

  // Helper functions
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

  // Check if ticket is assigned
  const isAssigned = useCallback((t) => {
    if (!t) return false;
    if (Array.isArray(t.assigned_to) && t.assigned_to.length > 0) return true;
    if (Array.isArray(t.assigned_to_ids) && t.assigned_to_ids.length > 0)
      return true;
    if (Array.isArray(t.assigned_to_users) && t.assigned_to_users.length > 0)
      return true;
    if (t.assigned_to && typeof t.assigned_to === "number") return true;
    if (t.assigned_to_name && String(t.assigned_to_name).trim()) return true;
    return false;
  }, []);

  // Check if user can edit/delete a ticket
  const canEditDeleteTicket = useCallback(
    (ticket) => {
      if (!ticket) return false;
      const isOpen = String(ticket.status || "").toLowerCase() === "open";
      const isUnassigned = !isAssigned(ticket);
      return isOpen && isUnassigned;
    },
    [isAssigned],
  );

  // Helper to get assigned names from assigned_to_users array
  const getAssignedNames = (ticket) => {
    if (!ticket) return [];

    if (
      Array.isArray(ticket.assigned_to_users) &&
      ticket.assigned_to_users.length > 0
    ) {
      return ticket.assigned_to_users
        .map(
          (user) => user.name || user.full_name || user.username || "Unknown",
        )
        .filter(Boolean);
    }

    if (ticket.assigned_to_name) {
      return [ticket.assigned_to_name];
    }

    if (
      Array.isArray(ticket.assigned_to_users) &&
      ticket.assigned_to_users[0]?.name
    ) {
      return [ticket.assigned_to_users[0].name];
    }

    if (ticket.assigned_to_user?.name) {
      return [ticket.assigned_to_user.name];
    }

    return [];
  };

  // ========== SECTION 1: My Open & Unassigned Tickets OR Trashed Tickets ==========
  const myOpenUnassignedOrTrashed = useMemo(() => {
    if (!tickets || !user) return [];

    if (showTrashedInFirstSection) {
      return tickets.filter(
        (t) =>
          (t.user_id === user.id || Number(t.user_id) === Number(user.id)) &&
          String(t.status || "").toLowerCase() === "trash",
      );
    } else {
      return tickets.filter(
        (t) =>
          (t.user_id === user.id || Number(t.user_id) === Number(user.id)) &&
          String(t.status || "").toLowerCase() === "open" &&
          !isAssigned(t),
      );
    }
  }, [tickets, user, isAssigned, showTrashedInFirstSection]);

  // ========== SECTION 2: My Tickets (Tabbed View) ==========
  const myTicketsByStatus = useMemo(() => {
    if (!tickets || !user) return [];

    const userTickets = tickets.filter(
      (t) => t.user_id === user.id || Number(t.user_id) === Number(user.id),
    );

    if (activeTab === "all") {
      return userTickets.filter((t) => isAssigned(t));
    }

    const statusMap = {
      open: "open",
      "in-progress": "in_progress",
      "on-hold": "on_hold",
      solved: "resolved",
    };

    const targetStatus = statusMap[activeTab] || activeTab;

    if (activeTab === "open") {
      return userTickets.filter(
        (t) =>
          String(t.status || "").toLowerCase() === targetStatus.toLowerCase() &&
          isAssigned(t),
      );
    }

    return userTickets.filter(
      (t) =>
        String(t.status || "").toLowerCase() === targetStatus.toLowerCase(),
    );
  }, [tickets, user, activeTab, isAssigned]);

  const filteredMyTicketsByDate = useMemo(() => {
    if (!myTicketsByStatus.length) return [];

    return myTicketsByStatus.filter((ticket) => {
      if (!ticket.request_time) return false;

      const ticketDate = new Date(ticket.request_time);
      const ticketYear = ticketDate.getFullYear();
      const ticketMonth = ticketDate.getMonth() + 1;

      return ticketYear === dateFilter.year && ticketMonth === dateFilter.month;
    });
  }, [myTicketsByStatus, dateFilter]);

  const filteredMyTicketsByPriority = useMemo(() => {
    if (priorityFilter === "all") return filteredMyTicketsByDate;

    return filteredMyTicketsByDate.filter(
      (ticket) =>
        String(ticket.priority || "").toLowerCase() ===
        priorityFilter.toLowerCase(),
    );
  }, [filteredMyTicketsByDate, priorityFilter]);

  const filteredMyTickets = useMemo(() => {
    if (!filteredMyTicketsByPriority) return [];
    const q = (searchMyTickets || "").trim().toLowerCase();
    if (!q) return filteredMyTicketsByPriority;

    return filteredMyTicketsByPriority.filter((t) => {
      const assignedNames = getAssignedNames(t).join(" ").toLowerCase();
      const remarks = t.remarks ? String(t.remarks).toLowerCase() : "";
      return (
        String(t.title || "")
          .toLowerCase()
          .includes(q) ||
        String(t.details || "")
          .toLowerCase()
          .includes(q) ||
        String(t.request_category || "")
          .toLowerCase()
          .includes(q) ||
        String(t.id || "")
          .toLowerCase()
          .includes(q) ||
        assignedNames.includes(q) ||
        remarks.includes(q)
      );
    });
  }, [filteredMyTicketsByPriority, searchMyTickets]);

  const myTotalTickets = useMemo(() => {
    if (!tickets || !user) return 0;
    return tickets.filter(
      (t) => t.user_id === user.id || Number(t.user_id) === Number(user.id),
    ).length;
  }, [tickets, user]);

  const myTrashedTickets = useMemo(() => {
    if (!tickets || !user) return 0;
    return tickets.filter(
      (t) =>
        (t.user_id === user.id || Number(t.user_id) === Number(user.id)) &&
        String(t.status || "").toLowerCase() === "trash",
    ).length;
  }, [tickets, user]);

  const myAssignedTickets = useMemo(() => {
    if (!tickets || !user) return 0;
    return tickets.filter(
      (t) =>
        (t.user_id === user.id || Number(t.user_id) === Number(user.id)) &&
        isAssigned(t),
    ).length;
  }, [tickets, user, isAssigned]);

  const myHighPriorityTickets = useMemo(() => {
    if (!tickets || !user) return 0;
    return tickets.filter(
      (t) =>
        (t.user_id === user.id || Number(t.user_id) === Number(user.id)) &&
        String(t.priority || "").toLowerCase() === "high",
    ).length;
  }, [tickets, user]);

  // Badge classes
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
      case "trash":
        return "hd-badge-status danger";
      case "archived":
        return "hd-badge-status secondary";
      default:
        return "hd-badge-status primary";
    }
  };

  const priorityClass = (p) => {
    switch ((p || "").toLowerCase()) {
      case "high":
        return "hd-badge-priority danger";
      case "medium":
        return "hd-badge-priority warning";
      case "low":
        return "hd-badge-priority secondary";
      default:
        return "hd-badge-priority secondary";
    }
  };

  // Media viewer handler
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

  // Refresh tickets
  const refreshTickets = useCallback(async () => {
    if (!user) return;
    try {
      await fetchTickets({ limit: 500 });
      showToast({
        type: "success",
        title: "Refreshed",
        message: "Tickets refreshed successfully",
      });
    } catch (error) {
      console.error("Failed to refresh tickets:", error);
      showToast({
        type: "error",
        title: "Refresh Failed",
        message: "Failed to refresh tickets",
      });
    }
  }, [user, fetchTickets, showToast]);

  // Function to fetch admin users (role=1)
  const fetchAdminUsers = useCallback(async () => {
    try {
      const response = await fetch("/api/v1/users?role=1", {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch admin users: ${response.status}`);
      }

      const data = await response.json();

      // Return array of admin users with email
      if (data.data && Array.isArray(data.data)) {
        return data.data.filter((admin) => admin.email);
      } else if (Array.isArray(data)) {
        return data.filter((admin) => admin.email);
      }

      return [];
    } catch (error) {
      console.error("Error fetching admin users:", error);
      return [];
    }
  }, []);

  // Function to fetch employees by IDs
  const fetchEmployeesByIds = useCallback(async (employeeIds) => {
    if (
      !employeeIds ||
      !Array.isArray(employeeIds) ||
      employeeIds.length === 0
    ) {
      return [];
    }

    try {
      const response = await fetch(`/api/v1/users`, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch employees: ${response.status}`);
      }

      const result = await response.json();

      // normalize list (handles different API shapes)
      const employees = Array.isArray(result.data)
        ? result.data
        : Array.isArray(result)
          ? result
          : [];

      // Filter employees by IDs from the mapping
      const matchedEmployees = employees.filter((emp) =>
        employeeIds.some(
          (id) =>
            String(emp.id) === String(id) ||
            String(emp.employee_id) === String(id),
        ),
      );

      return matchedEmployees || [];
    } catch (error) {
      console.error(`Error fetching employees with IDs ${employeeIds}:`, error);
      return [];
    }
  }, []);

  // Function to fetch location by ID
  const fetchLocationById = useCallback(async (locationId) => {
    try {
      const response = await fetch(`/api/v1/locations/${locationId}`, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch location: ${response.status}`);
      }

      const data = await response.json();

      // Handle different API response structures
      if (data.data && data.data.type) {
        return data.data;
      } else if (data.type) {
        return data;
      }

      return null;
    } catch (error) {
      console.error(`Error fetching location with ID ${locationId}:`, error);
      return null;
    }
  }, []);

  // Enhanced Function to send email to admin when ticket is created
  const sendTicketEmailToAdmin = useCallback(
    async (ticket) => {
      if (!ticket || !user) return;

      try {
        // Fetch admin users (role=1)
        const adminUsers = await fetchAdminUsers();

        if (adminUsers.length === 0) {
          console.warn("No admin users found to send email to");
        }

        // Extract admin emails
        const adminEmails = adminUsers
          .map((admin) => admin.email)
          .filter(Boolean);

        // Check if ticket has location_id
        let locationType = null;
        let locationCn = null;
        let topManagementEmails = [];
        let topManagementNames = [];

        if (ticket.location_id) {
          try {
            const location = await fetchLocationById(ticket.location_id);

            if (location && location.type) {
              locationType = location.type.toLowerCase();
              locationCn = location.country || null;
              console.log(
                `Ticket location type: ${locationType}, country: ${locationCn}`,
              );

              // Check if this location type has a top management employee IDs mapping
              const topManagementIds =
                locationTypeEmployeeMapping[locationType];

              if (
                topManagementIds &&
                Array.isArray(topManagementIds) &&
                topManagementIds.length > 0
              ) {
                // Fetch all top management employees
                const topManagementEmployees =
                  await fetchEmployeesByIds(topManagementIds);

                if (topManagementEmployees.length > 0) {
                  // Extract emails and names
                  topManagementEmails = topManagementEmployees
                    .map((emp) => emp.email)
                    .filter(Boolean);

                  topManagementNames = topManagementEmployees
                    .map(
                      (emp) =>
                        emp.name ||
                        emp.full_name ||
                        `Employee ${emp.id || emp.employee_id}`,
                    )
                    .filter(Boolean);

                  console.log(
                    `Found ${topManagementEmployees.length} top management employees for ${locationType} location:`,
                    topManagementNames,
                  );
                }
              }
            }
          } catch (error) {
            console.error("Error fetching location or employees:", error);
            // Continue with admin emails only if there's an error
          }
        }

        // Prepare final recipients list
        let finalRecipients = [...adminEmails];
        let additionalRecipientsInfo = [];

        // Add top management emails if found and not already in the list
        topManagementEmails.forEach((email) => {
          if (email && !finalRecipients.includes(email)) {
            finalRecipients.push(email);
          }
        });

        if (topManagementNames.length > 0) {
          additionalRecipientsInfo.push(
            `${topManagementNames.length} top management staff for ${locationType} location`,
          );
        }

        if (finalRecipients.length === 0) {
          console.warn("No recipients found to send email to");
          return;
        }

        // Prepare email content
        const emailBody = `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 10px 10px 0 0; }
            .content { padding: 30px; background: #f9f9f9; border-radius: 0 0 10px 10px; }
            .ticket-info { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea; }
            .ticket-id { font-size: 24px; font-weight: bold; color: #667eea; }
            .label { font-weight: bold; color: #555; }
            .value { margin-bottom: 10px; }
            .location-badge { 
              display: inline-block;
              padding: 4px 12px;
              background: rgba(59, 130, 246, 0.1);
              color: #3b82f6;
              border-radius: 20px;
              font-size: 12px;
              font-weight: 600;
              margin-left: 8px;
            }
            .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; color: #777; font-size: 14px; }
            .recipients-info {
              background: #f0f9ff;
              border-left: 4px solid #3b82f6;
              padding: 12px;
              margin: 15px 0;
              border-radius: 4px;
              font-size: 14px;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h2>🎫 New Help Desk Ticket Created</h2>
            </div>
            <div class="content">
              <p>A new help desk ticket has been created and requires your attention.</p>
              
              <div class="ticket-info">
                <div class="ticket-id">TKT-${ticket.id}
                  ${locationType ? `<span class="location-badge">${locationType.toUpperCase()} </span>` : ""}
                 
                </div>
                <br>
                <div class="value">
                  <span class="label">Subject:</span><br>
                  ${ticket.title || "No subject"}
                </div>
                <div class="value">
                  <span class="label">Description:</span><br>
                  ${ticket.details || "No description provided"}
                </div>
                <div class="value">
                  <span class="label">Category:</span><br>
                  ${ticket.request_category || "Not specified"}
                </div>
                <div class="value">
                  <span class="label">Priority:</span><br>
                  <span style="
                    padding: 3px 10px;
                    border-radius: 20px;
                    font-size: 12px;
                    font-weight: bold;
                    ${ticket.priority === "high" ? "background: #f8d7da; color: #721c24;" : ""}
                    ${ticket.priority === "medium" ? "background: #fff3cd; color: #856404;" : ""}
                    ${ticket.priority === "low" ? "background: #d1ecf1; color: #0c5460;" : ""}
                    ${ticket.priority === "urgent" ? "background: #f8d7da; color: #721c24; border: 1px solid #721c24;" : ""}
                  ">
                    ${ticket.priority ? ticket.priority.toUpperCase() : "LOW"}
                  </span>
                </div>
                <div class="value">
                  <span class="label">Created by:</span><br>
                  ${user.name || user.username || "User"} (${user.email})
                </div>
                ${
                  locationType
                    ? `
                <div class="value">
                  <span class="label">Location Type:</span><br>
                  <strong>${locationType.charAt(0).toUpperCase() + locationType.slice(1)} - </strong>
                  <strong>${locationCn ? locationCn.charAt(0).toUpperCase() + locationCn.slice(1) : "Location"}</strong>
                </div>
                `
                    : ""
                }
                <div class="value">
                  <span class="label">Created at:</span><br>
                  ${new Date().toLocaleString()}
                </div>
              </div>
              
              ${
                additionalRecipientsInfo.length > 0
                  ? `
              <div class="recipients-info">
                <strong>Additional Notification:</strong><br>
                This ticket has been automatically forwarded to ${additionalRecipientsInfo.join(", ")} 
                because it's associated with a ${locationType} location.
              </div>
              `
                  : ""
              }
              
              <p>
                <strong>Action Required:</strong><br>
                Please review this ticket in the help desk system and assign it to an appropriate staff member.
              </p>
              
              <div class="footer">
                <p>This is an automated notification from the Help Desk System.</p>
                <p>You can view the ticket by logging into the help desk system.</p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `;

        // Prepare email payload - ONLY send to recipients (admins + top management), NOT to requester
        const emailPayload = {
          subject: `New Help Desk Ticket: TKT-${ticket.id} - ${ticket.title || "No Subject"}`,
          email_body: emailBody,
          recipients: finalRecipients,
          requester_id: user.id,
          requester_email: user.email,
          // Set send_mode to 'recipients' to only send to recipients, not to requester
          send_mode: "recipients",
        };

        // Send email
        await sendEmail(emailPayload);

        // Show success toast for email
        const recipientCount = finalRecipients.length;
        const adminCount = adminEmails.length;
        const topManagementCount = recipientCount - adminCount;

        let message = `Email notification sent to ${adminCount} admin${adminCount !== 1 ? "s" : ""}`;

        if (topManagementCount > 0) {
          message += ` and ${topManagementCount} top management staff${topManagementCount !== 1 ? "" : ""} for ${locationType} location`;
        }

        showToast({
          type: "success",
          title: "Notification Sent",
          message: message,
        });
      } catch (error) {
        console.error("Failed to send email:", error);
        // Don't show error toast for email failure to avoid confusing user
      }
    },
    [
      user,
      sendEmail,
      fetchAdminUsers,
      fetchEmployeesByIds,
      fetchLocationById,
      showToast,
    ],
  );

  // Handle modal close - navigate back to main tickets page
  const handleCreateClose = () => {
    setCreateOpen(false);
    if (location.pathname === "/help-desk/my-tickets/create") {
      navigate("/help-desk/my-tickets");
    }
  };

  // Update the handleTicketCreated function to send email
  const handleTicketCreated = async (newTicket) => {
    if (newTicket && newTicket.id) {
      // Add the new ticket to the beginning of the list
      setTickets((prev) => {
        const filtered = prev.filter((x) => x.id !== newTicket.id);
        return [newTicket, ...filtered];
      });
      setTotal((prev) => (typeof prev === "number" ? prev + 1 : 1));

      showToast({
        type: "success",
        title: "Created",
        message: `Ticket TKT-${newTicket.id} created successfully`,
      });

      // Send email to admin users (role=1) AND top management based on location type
      if (user) {
        try {
          await sendTicketEmailToAdmin(newTicket);
        } catch (error) {
          console.error("Email sending failed:", error);
          // Don't show error to user - email is secondary
        }
      }

      // Refresh the list to ensure we have the latest data
      setTimeout(() => {
        refreshTickets();
      }, 500);
    } else {
      // If no newTicket data, just refresh
      refreshTickets();
    }

    handleCreateClose();
  };

  // Action handlers
  const handleDelete = async (ticket) => {
    if (!ticket) return;
    if (!window.confirm(`Move ticket TKT-${ticket.id} to trash?`)) return;
    setOpLoading(true);
    try {
      await moveToTrash(ticket.id);
      showToast({
        type: "success",
        title: "Trashed",
        message: `Ticket TKT-${ticket.id} moved to trash`,
      });
      await refreshTickets();
    } catch (e) {
      console.error(e);
      showToast({
        type: "error",
        title: "Failed",
        message: e?.message || "Failed to move ticket to trash",
      });
    } finally {
      setOpLoading(false);
    }
  };

  // Handle restore ticket
  const handleRestore = async (ticket) => {
    if (!ticket) return;
    if (!window.confirm(`Restore ticket TKT-${ticket.id} from trash?`)) return;
    setOpLoading(true);
    try {
      if (typeof restoreTicket === "function") {
        await restoreTicket(ticket.id);
      } else {
        const formData = new FormData();
        formData.append("status", "open");
        await updateTicket(ticket.id, formData);
      }

      showToast({
        type: "success",
        title: "Restored",
        message: `Ticket TKT-${ticket.id} restored successfully`,
      });
      await refreshTickets();
    } catch (e) {
      console.error("Restore error:", e);
      showToast({
        type: "error",
        title: "Failed",
        message: e?.message || "Failed to restore ticket",
      });
    } finally {
      setOpLoading(false);
    }
  };

  // Update the handleEditSave function
  const handleEditSave = async (ticketId, formData) => {
    setOpLoading(true);
    try {
      console.log("Updating ticket:", ticketId);

      if (formData instanceof FormData) {
        console.log("Sending FormData with fields:");
        for (let [key, value] of formData.entries()) {
          console.log(key, value);
        }
      }

      const response = await updateTicket(ticketId, formData);

      if (!response || !response.id) {
        throw new Error("Invalid response from server");
      }

      showToast({
        type: "success",
        title: "Updated",
        message: `Ticket TKT-${ticketId} updated successfully`,
      });

      await refreshTickets();

      return response;
    } catch (e) {
      console.error("Update error details:", e);

      let errorMessage = "Failed to update ticket";

      if (e.response) {
        console.error("Response error:", e.response);
        errorMessage =
          e.response.data?.message ||
          e.response.data?.error ||
          `Server error: ${e.response.status} ${e.response.statusText}`;
      } else if (e.request) {
        console.error("Request error:", e.request);
        errorMessage = "No response from server. Please check your connection.";
      } else {
        errorMessage = e.message || errorMessage;
      }

      showToast({
        type: "error",
        title: "Update failed",
        message: errorMessage,
      });

      throw e;
    } finally {
      setOpLoading(false);
    }
  };

  // Get page title based on activeTab for tabbed section
  const getTabSectionTitle = () => {
    const titleMap = {
      all: "All My Assigned Tickets",
      open: "My Open & Assigned Tickets",
      "in-progress": "My In Progress Tickets",
      "on-hold": "My On Hold Tickets",
      solved: "My Solved Tickets",
    };

    return (
      titleMap[activeTab] ||
      `My ${activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} Tickets`
    );
  };

  // Status tabs for My Tickets section
  const statusTabs = [
    { id: "all", label: "All" },
    { id: "open", label: "Open" },
    { id: "in-progress", label: "In Progress" },
    { id: "on-hold", label: "On Hold" },
    { id: "solved", label: "Solved" },
  ];

  // Reset filters for My Tickets section
  const resetFilters = () => {
    setPriorityFilter("all");
    setSearchMyTickets("");
  };

  // Handle tab change
  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
  };

  // Icon components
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

  // Add RemarksIcon component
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

  return (
    <div className="container-fluid px-l-4" ref={wrapperRef}>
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

        .hd-card { background:#fff; border:1px solid rgba(15,23,42,0.04); border-radius:12px; box-shadow:0 8px 28px rgba(2,6,23,0.06); padding:16px; margin-bottom:24px; }

        .table-fixed { table-layout: fixed; width:100%; border-collapse:collapse; font-size:var(--hd-font); }
        .table-fixed thead th { font-weight:700; font-size:var(--hd-small); color:#374151; vertical-align:middle; padding:12px 10px; border-bottom:1px solid rgba(15,23,42,0.06); background:transparent; }
        .table-fixed tbody td { padding:12px 10px; vertical-align:middle; border-bottom:1px solid rgba(15,23,42,0.03); color:#374151; font-size:14px; }

        /* Column widths for My Open Tickets (Section 1) - REMOVED priority column */
        .c-ticket { width:100px; }
        .c-subject { width:240px; } /* Increased from 220px */
        .c-details { width:300px; } /* Increased from 280px */
        .c-doc { width:140px; text-align:center; }
        .c-category { width:140px; }
        /* REMOVED: .c-priority { width:110px; text-align:center; } */
        .c-status { width:120px; text-align:center; }
        .c-datetime { width:140px; }
        .c-actions { width:80px; }

        /* Column widths for My Tickets section (Section 2) - ADDED remarks column */
        .c2-ticket { width:100px; }
        .c2-subject { width:180px; } /* Reduced from 200px */
        .c2-details { width:230px; } /* Reduced from 250px */
        .c2-doc { width:110px; text-align:center; } /* Reduced from 120px */
        .c2-category { width:110px; } /* Reduced from 120px */
        .c2-priority { width:90px; text-align:center; } /* Reduced from 100px */
        .c2-status { width:100px; text-align:center; } /* Reduced from 110px */
        .c2-assigned { width:110px; } /* Reduced from 120px */
        .c2-remarks { width:90px; text-align:center; } /* NEW column for remarks */
        .c2-datetime { width:130px; } /* Kept same */
        .c2-actions { width:80px; } /* Kept same */

        .truncate-ellipsis { overflow:hidden; white-space:nowrap; text-overflow:ellipsis; display:block; }

        .three-dot-btn { background:transparent; border:0; padding:6px; border-radius:6px; }
        .three-dot-btn:hover { background:rgba(2,6,23,0.04); cursor:pointer; }
        .three-dot-btn:disabled { opacity:0.5; cursor:not-allowed; }

        /* Action menu floating */
        .action-menu {
          position:absolute;
          right:6px;
          top:38px;
          min-width:160px;
          background:#fff;
          border:1px solid rgba(15,23,42,0.06);
          box-shadow:0 18px 44px rgba(2,6,23,0.18);
          border-radius:10px;
          z-index:999999;
          overflow:hidden;
        }
        .action-menu button { width:100%; display:block; text-align:left; padding:10px 14px; background:transparent; border:0; font-size:14px; }
        .action-menu button:hover { background:rgba(2,6,23,0.03); cursor:pointer; }
        .action-menu button:disabled { opacity:0.5; cursor:not-allowed; background:transparent; }

        .small-muted { color:#6b7280; font-size:13px; }

        /* Badge styles */
        .hd-badge-priority, .hd-badge-status {
          display:inline-flex;
          align-items:center;
          justify-content:center;
          padding: 4px 8px;
          border-radius: 999px;
          font-weight: 700;
          font-size: 10px;
          line-height: 1;
          min-height: 24px;
          gap:6px;
          border: 1px solid transparent;
        }

        /* PRIORITY variants */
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

        /* Date/time */
        .date-block { display:flex; flex-direction:column; align-items:flex-start; gap:4px; }
        .date-block .date { font-weight:700; font-size:13px; }
        .date-block .time { font-size:12px; color:#6b7280; }

        /* Search box */
        .search-box {
          width: 300px;
          position: relative;
        }
        .search-box input {
          padding-left: 36px;
        }
        .search-box .search-icon {
          position: absolute;
          left: 12px;
          top: 50%;
          transform: translateY(-50%);
          color: #6b7280;
          pointer-events: none;
        }

        /* Stats card */
        .stats-card {
          background: linear-gradient(135deg, #f8fafc, #f1f5f9);
          border: 1px solid rgba(15,23,42,0.04);
          border-radius: 10px;
          padding: 16px;
          margin-bottom: 16px;
        }
        .stat-value {
          font-size: 28px;
          font-weight: 700;
          color: #111827;
        }
        .stat-label {
          font-size: 13px;
          color: #6b7280;
        }

        /* Status tabs */
        .status-tabs {
          display: flex;
          gap: 4px;
          border-bottom: 1px solid rgba(15,23,42,0.06);
          margin-bottom: 20px;
          padding-bottom: 0;
        }
        .status-tab {
          padding: 10px 20px;
          background: transparent;
          border: none;
          border-bottom: 3px solid transparent;
          font-size: 14px;
          font-weight: 600;
          color: #6b7280;
          cursor: pointer;
          transition: all 0.2s;
        }
        .status-tab:hover {
          color: #111827;
          border-bottom-color: rgba(13,110,253,0.3);
        }
        .status-tab.active {
          color: #0d6efd;
          border-bottom-color: #0d6efd;
        }

        /* Filter controls */
        .filter-controls {
          display: flex;
          gap: 12px;
          align-items: center;
          margin-bottom: 20px;
          flex-wrap: wrap;
        }
        .filter-control {
          display: flex;
          flex-direction: column;
          min-width: 150px;
        }
        .filter-control label {
          font-size: 12px;
          color: #6b7280;
          margin-bottom: 4px;
          font-weight: 600;
        }

        /* Empty state */
        .empty-state {
          text-align: center;
          padding: 60px 20px;
          color: #6b7280;
        }
        .empty-state-icon {
          font-size: 48px;
          margin-bottom: 16px;
          opacity: 0.5;
        }
        .empty-state-title {
          font-size: 18px;
          font-weight: 600;
          margin-bottom: 8px;
          color: #374151;
        }
        .empty-state-description {
          max-width: 400px;
          margin: 0 auto 20px;
          line-height: 1.5;
        }

        /* Assigned badge */
        .assigned-badge {
          display: inline-flex;
          align-items: center;
          padding: 4px 8px;
          background: rgba(25,135,84,0.08);
          color: #198754;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 600;
          max-width: 100%;
          overflow: hidden;
        }
        .unassigned-badge {
          display: inline-flex;
          align-items: center;
          padding: 4px 8px;
          background: rgba(108,117,125,0.08);
          color: #6c757d;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 600;
        }
        
        /* Multi-user display */
        .user-chip {
          background: rgba(25,135,84,0.12);
          color: #198754;
          padding: 2px 6px;
          border-radius: 4px;
          font-size: 11px;
          font-weight: 600;
          white-space: nowrap;
          margin: 1px;
          line-height: 1.4;
          display: inline-block;
        }
        .more-chip {
          background: rgba(13,110,253,0.12);
          color: #0d6efd;
          padding: 2px 6px;
          border-radius: 4px;
          font-size: 11px;
          font-weight: 600;
          display: inline-block;
          margin: 1px;
          line-height: 1.4;
        }

        /* Section headers */
        .section-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
          padding-bottom: 12px;
          border-bottom: 1px solid rgba(15,23,42,0.06);
        }
        .section-title {
          font-size: 18px;
          font-weight: 700;
          color: #111827;
          margin: 0;
        }
        .section-subtitle {
          font-size: 14px;
          color: #6b7280;
        }

        /* Toggle switch */
        .toggle-switch {
          position: relative;
          display: inline-block;
          width: 48px;
          height: 24px;
          margin-right: 8px;
        }

        .toggle-switch input {
          opacity: 0;
          width: 0;
          height: 0;
        }

        .toggle-slider {
          position: absolute;
          cursor: pointer;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background-color: #e5e7eb;
          transition: .4s;
          border-radius: 34px;
        }

        .toggle-slider:before {
          position: absolute;
          content: "";
          height: 18px;
          width: 18px;
          left: 3px;
          bottom: 3px;
          background-color: white;
          transition: .4s;
          border-radius: 50%;
        }

        input:checked + .toggle-slider {
          background-color: #dc3545;
        }

        input:checked + .toggle-slider:before {
          transform: translateX(24px);
        }

        .toggle-label {
          display: flex;
          align-items: center;
          font-size: 14px;
          color: #374151;
          cursor: pointer;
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

        /* ========== MOBILE STYLES ========== */
        @media (max-width: 768px) {
          /* Stats card - 2 columns */
          .stats-card .row {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 16px;
          }
          .stats-card .col-md-3 {
            width: 100%;
          }

          /* Table containers - horizontal scroll */
          .table-responsive {
            overflow-x: auto !important;
            -webkit-overflow-scrolling: touch;
          }
          .table-fixed {
            min-width: 1000px; /* Forces horizontal scroll on mobile */
          }

          /* Tabs - scrollable */
          .status-tabs {
            overflow-x: auto;
            white-space: nowrap;
            flex-wrap: nowrap;
            -webkit-overflow-scrolling: touch;
            padding-bottom: 8px;
          }
          .status-tab {
            font-size: 12px;
            padding: 8px 12px;
          }

          /* Filters - toggle with checkbox */
          .filter-toggle {
            display: block;
            margin-bottom: 16px;
          }
          .filter-controls {
            display: ${showMobileFilters ? "flex" : "none"};
            flex-direction: column;
            align-items: stretch;
          }
          .filter-control {
            min-width: 100%;
          }
          .search-box {
            width: 100%;
            margin-left: 0 !important;
            margin-top: 8px;
          }
        }
        @media (min-width: 769px) {
          .filter-toggle {
            display: none; /* Hide checkbox on desktop */
          }
        }
      `}</style>

      <div className="hd-header">
        <div>
          <h3 className="hd-title">My Tickets</h3>
          <div className="hd-sub">Manage all your tickets in one place</div>
        </div>

        <div className="d-flex align-items-center gap-2">
          <button
            className="btn btn-outline-secondary"
            onClick={refreshTickets}
            disabled={loadingList || opLoading || emailSending}
          >
            Refresh
          </button>
          <button
            className="btn btn-primary"
            onClick={() => setCreateOpen(true)}
            disabled={opLoading || emailSending}
          >
            Create Ticket
          </button>
        </div>
      </div>

      {/* Single Stats Card */}
      <div className="stats-card">
        <div className="row">
          <div className="col-md-3">
            <div className="stat-value">{myTotalTickets}</div>
            <div className="stat-label">Total Tickets</div>
          </div>
          <div className="col-md-3">
            <div className="stat-value">{myOpenUnassignedOrTrashed.length}</div>
            <div className="stat-label">
              {showTrashedInFirstSection
                ? "Trashed Tickets"
                : "Open & Unassigned"}
            </div>
          </div>
          <div className="col-md-3">
            <div className="stat-value">{myHighPriorityTickets}</div>
            <div className="stat-label">High Priority</div>
          </div>
          <div className="col-md-3">
            <div className="stat-value">{myTrashedTickets}</div>
            <div className="stat-label">Trashed</div>
          </div>
        </div>
      </div>

      {/* ========== SECTION 1: My Open & Unassigned Tickets OR Trashed Tickets ========== */}
      <div className="hd-card">
        <div className="section-header">
          <div>
            <h4 className="section-title">
              {showTrashedInFirstSection
                ? "My Trashed Tickets"
                : "My Open & Unassigned Tickets"}
            </h4>
            <div className="section-subtitle">
              {showTrashedInFirstSection
                ? "Tickets that have been moved to trash"
                : "Tickets that are open and waiting to be assigned to helpdesk staff"}
            </div>
          </div>

          <div className="toggle-label">
            <label className="toggle-switch">
              <input
                type="checkbox"
                checked={showTrashedInFirstSection}
                onChange={(e) => setShowTrashedInFirstSection(e.target.checked)}
              />
              <span className="toggle-slider"></span>
            </label>
            <span>Show Trashed Tickets</span>
          </div>
        </div>

        {/* Table or Empty State */}
        {myOpenUnassignedOrTrashed.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <svg
                width="64"
                height="64"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M9 12H15"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M12 9V15"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z"
                  stroke="currentColor"
                  strokeWidth="2"
                />
              </svg>
            </div>
            <div className="empty-state-title">
              {loadingList
                ? "Loading tickets..."
                : showTrashedInFirstSection
                  ? "No trashed tickets found"
                  : "No open & unassigned tickets found"}
            </div>
            <div className="empty-state-description">
              {loadingList
                ? "Please wait while we load your tickets..."
                : showTrashedInFirstSection
                  ? "You have no tickets in trash. Move tickets to trash to see them here."
                  : "You have no open & unassigned tickets. Create a new ticket to get started!"}
            </div>
            {!loadingList && !showTrashedInFirstSection && (
              <button
                className="btn btn-primary"
                onClick={() => setCreateOpen(true)}
                style={{ padding: "10px 24px", fontSize: "15px" }}
                disabled={emailSending}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  style={{ marginRight: "8px" }}
                >
                  <path
                    d="M12 5V19"
                    stroke="white"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M5 12H19"
                    stroke="white"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
                Create Your First Ticket
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Table - REMOVED priority column */}
            <div style={{ overflow: "visible" }} className="table-responsive">
              <table
                className="table table-borderless table-fixed mb-0"
                aria-label={
                  showTrashedInFirstSection
                    ? "My trashed tickets"
                    : "My open unassigned tickets"
                }
              >
                <thead>
                  <tr>
                    <th className="c-ticket">Ticket ID</th>
                    <th className="c-subject">Subject</th>
                    <th className="c-details">Issue Details</th>
                    <th className="c-doc">DOC</th>
                    <th className="c-category">Category</th>
                    {/* REMOVED Priority column */}
                    <th className="c-status">Status</th>
                    <th className="c-datetime">Date & Time</th>
                    <th className="c-actions"></th>
                  </tr>
                </thead>

                <tbody>
                  {myOpenUnassignedOrTrashed.map((t) => {
                    const docField =
                      t.doc || t.doc_name || t.document || t.doc_url || "";
                    const docUrl = t.doc_url || t.doc || t.doc_link || "";
                    const ext = getExtensionFromString(
                      docField || docUrl || "",
                    );
                    const img = isImage(ext);
                    const pdf = isPdf(ext);
                    const doc = isDoc(ext);
                    const video = isVideo(ext);
                    const { date: dateStr, time: timeStr } = formatDateTime(
                      t.request_time,
                    );

                    return (
                      <tr key={t.id}>
                        <td className="c-ticket">
                          <button
                            className="btn btn-link p-0 fw-semibold"
                            onClick={() =>
                              setDetailsModal({ show: true, ticket: t })
                            }
                          >
                            TKT-{t.id}
                          </button>
                        </td>

                        <td className="c-subject">
                          <div
                            className="fw-semibold truncate-ellipsis"
                            title={t.title}
                          >
                            {t.title || "-"}
                          </div>
                        </td>

                        <td className="c-details">
                          <div className="truncate-ellipsis" title={t.details}>
                            {t.details || "-"}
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
                                  style={{ fontSize: "12px" }}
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

                        {/* REMOVED Priority cell */}

                        <td className="c-status text-center">
                          <span className={statusClass(t.status)}>
                            {t.status
                              ? String(t.status)
                                  .replace(/_/g, " ")
                                  .toUpperCase()
                              : showTrashedInFirstSection
                                ? "TRASHED"
                                : "OPEN"}
                          </span>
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
                            disabled={opLoading || emailSending}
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
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={() => {
                                  setDetailsModal({ show: true, ticket: t });
                                  setOpenMenuId(null);
                                }}
                              >
                                <svg
                                  width="16"
                                  height="16"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  style={{ marginRight: "8px" }}
                                >
                                  <path
                                    d="M1 12C1 12 5 4 12 4C19 4 23 12 23 12C23 12 19 20 12 20C5 20 1 12 1 12Z"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                  <path
                                    d="M12 15C13.6569 15 15 13.6569 15 12C15 10.3431 13.6569 9 12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15Z"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                                View Details
                              </button>

                              {showTrashedInFirstSection ? (
                                <button
                                  onClick={() => {
                                    handleRestore(t);
                                    setOpenMenuId(null);
                                  }}
                                  style={{ color: "#198754" }}
                                >
                                  <svg
                                    width="16"
                                    height="16"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    style={{ marginRight: "8px" }}
                                  >
                                    <path
                                      d="M20 7L9.00004 18L3.99994 13"
                                      stroke="currentColor"
                                      strokeWidth="2"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                    />
                                  </svg>
                                  Restore Ticket
                                </button>
                              ) : (
                                <>
                                  <button
                                    onClick={() => {
                                      setEditModal({ show: true, ticket: t });
                                      setOpenMenuId(null);
                                    }}
                                  >
                                    <svg
                                      width="16"
                                      height="16"
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      style={{ marginRight: "8px" }}
                                    >
                                      <path
                                        d="M11 4H4C3.46957 4 2.96086 4.21071 2.58579 4.58579C2.21071 4.96086 2 5.46957 2 6V20C2 20.5304 2.21071 21.0391 2.58579 21.4142C2.96086 21.7893 3.46957 22 4 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V13"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      />
                                      <path
                                        d="M18.5 2.50001C18.8978 2.10219 19.4374 1.87869 20 1.87869C20.5626 1.87869 21.1022 2.10219 21.5 2.50001C21.8978 2.89784 22.1213 3.4374 22.1213 4.00001C22.1213 4.56262 21.8978 5.10219 21.5 5.50001L12 15L8 16L9 12L18.5 2.50001Z"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      />
                                    </svg>
                                    Edit Ticket
                                  </button>
                                  <button
                                    onClick={() => {
                                      handleDelete(t);
                                      setOpenMenuId(null);
                                    }}
                                    style={{ color: "#b91c1c" }}
                                  >
                                    <svg
                                      width="16"
                                      height="16"
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      style={{ marginRight: "8px" }}
                                    >
                                      <path
                                        d="M3 6H5H21"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      />
                                      <path
                                        d="M8 6V4C8 3.46957 8.21071 2.96086 8.58579 2.58579C8.96086 2.21071 9.46957 2 10 2H14C14.5304 2 15.0391 2.21071 15.4142 2.58579C15.7893 2.96086 16 3.46957 16 4V6M19 6V20C19 20.5304 18.7893 21.0391 18.4142 21.4142C18.0391 21.7893 17.5304 22 17 22H7C6.46957 22 5.96086 21.7893 5.58579 21.4142C5.21071 21.0391 5 20.5304 5 20V6H19Z"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      />
                                      <path
                                        d="M10 11V17"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      />
                                      <path
                                        d="M14 11V17"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      />
                                    </svg>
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

            <div className="mt-3 small-muted text-center">
              <em>
                {showTrashedInFirstSection
                  ? "These tickets are in trash. You can restore them to make them active again."
                  : "These tickets are unassigned and awaiting assignment to helpdesk staff. You can edit details or add attachments while waiting."}
              </em>
            </div>
          </>
        )}
      </div>

      {/* ========== SECTION 2: My Tickets (Tabbed View) ========== */}
      <div className="hd-card">
        <div className="section-header">
          <div>
            <h4 className="section-title">{getTabSectionTitle()}</h4>
            <div className="section-subtitle">
              {activeTab === "all"
                ? "All your assigned tickets organized by status"
                : "All your tickets organized by status"}
            </div>
          </div>
        </div>

        {/* Status Tabs */}
        <div className="status-tabs">
          {statusTabs.map((tab) => (
            <button
              key={tab.id}
              className={`status-tab ${activeTab === tab.id ? "active" : ""}`}
              onClick={() => handleTabChange(tab.id)}
              disabled={emailSending}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Filter Toggle for Mobile */}
        <div className="filter-toggle">
          <label>
            <input
              type="checkbox"
              checked={showMobileFilters}
              onChange={(e) => setShowMobileFilters(e.target.checked)}
            />{" "}
            Show filters
          </label>
        </div>

        {/* Filter Controls for My Tickets */}
        <div className="filter-controls">
          <div className="filter-control">
            <label>Month</label>
            <select
              className="form-control form-control-sm"
              value={dateFilter.month}
              onChange={(e) =>
                setDateFilter((prev) => ({
                  ...prev,
                  month: parseInt(e.target.value),
                }))
              }
              disabled={emailSending}
            >
              {months.map((month) => (
                <option key={month.value} value={month.value}>
                  {month.label}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-control">
            <label>Year</label>
            <select
              className="form-control form-control-sm"
              value={dateFilter.year}
              onChange={(e) =>
                setDateFilter((prev) => ({
                  ...prev,
                  year: parseInt(e.target.value),
                }))
              }
              disabled={emailSending}
            >
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-control">
            <label>Priority</label>
            <select
              className="form-control form-control-sm"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              disabled={emailSending}
            >
              <option value="all">All Priorities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          <button
            className="btn btn-outline-secondary btn-sm"
            onClick={resetFilters}
            style={{ marginTop: "24px", height: "31px" }}
            disabled={emailSending}
          >
            Reset Filters
          </button>

          <div className="search-box" style={{ marginLeft: "auto" }}>
            <div className="search-icon">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M11 19C15.4183 19 19 15.4183 19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19Z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M21 21L16.65 16.65"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="Search your tickets..."
              value={searchMyTickets}
              onChange={(e) => setSearchMyTickets(e.target.value)}
              disabled={emailSending}
            />
          </div>
        </div>

        {/* Summary for My Tickets */}
        <div className="row gx-2 align-items-center mb-3">
          <div className="col-md-6">
            <div className="small-muted">
              Showing {filteredMyTickets.length} ticket
              {filteredMyTickets.length !== 1 ? "s" : ""}
              {dateFilter.month &&
                ` for ${months.find((m) => m.value === dateFilter.month)?.label} ${dateFilter.year}`}
              {priorityFilter !== "all" && `, ${priorityFilter} priority only`}
              {activeTab === "all" && " (Assigned tickets only)"}
            </div>
          </div>
          <div className="col-md-6 text-end small-muted">
            Filters are preserved when switching tabs
          </div>
        </div>

        {/* Table or Empty State for My Tickets */}
        {filteredMyTickets.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <svg
                width="64"
                height="64"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M9 12H15"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M12 9V15"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z"
                  stroke="currentColor"
                  strokeWidth="2"
                />
              </svg>
            </div>
            <div className="empty-state-title">
              {loadingList ? "Loading tickets..." : "No tickets found"}
            </div>
            <div className="empty-state-description">
              {loadingList
                ? "Please wait while we load tickets..."
                : searchMyTickets
                  ? "No tickets match your search. Try different keywords or clear the search."
                  : activeTab === "all"
                    ? `No assigned tickets found for ${months.find((m) => m.value === dateFilter.month)?.label} ${dateFilter.year}${priorityFilter !== "all" ? ` with ${priorityFilter} priority` : ""}.`
                    : activeTab === "open"
                      ? `No open and assigned tickets found for ${months.find((m) => m.value === dateFilter.month)?.label} ${dateFilter.year}${priorityFilter !== "all" ? ` with ${priorityFilter} priority` : ""}. Unassigned open tickets appear in the section above.`
                      : `No ${activeTab !== "all" ? activeTab.replace("-", " ") + " " : ""}tickets found for ${months.find((m) => m.value === dateFilter.month)?.label} ${dateFilter.year}${priorityFilter !== "all" ? ` with ${priorityFilter} priority` : ""}.`}
            </div>
            {!loadingList && (
              <button
                className="btn btn-outline-primary"
                onClick={resetFilters}
                style={{
                  padding: "10px 24px",
                  fontSize: "15px",
                  marginTop: "10px",
                }}
                disabled={emailSending}
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Table for My Tickets - ADDED remarks column */}
            <div style={{ overflow: "visible" }} className="table-responsive">
              <table
                className="table table-borderless table-fixed mb-0"
                aria-label="My tickets table"
              >
                <thead>
                  <tr>
                    <th className="c2-ticket">Ticket ID</th>
                    <th className="c2-subject">Subject</th>
                    <th className="c2-details">Issue Details</th>
                    <th className="c2-doc">DOC</th>
                    <th className="c2-category">Category</th>
                    <th className="c2-priority">Priority</th>
                    <th className="c2-status">Status</th>
                    <th className="c2-assigned">Assigned To</th>
                    <th className="c2-remarks">Remarks</th> {/* NEW column */}
                    <th className="c2-datetime">Date & Time</th>
                    <th className="c2-actions"></th>
                  </tr>
                </thead>

                <tbody>
                  {filteredMyTickets.map((t) => {
                    const docField =
                      t.doc || t.doc_name || t.document || t.doc_url || "";
                    const docUrl = t.doc_url || t.doc || t.doc_link || "";
                    const ext = getExtensionFromString(
                      docField || docUrl || "",
                    );
                    const img = isImage(ext);
                    const pdf = isPdf(ext);
                    const doc = isDoc(ext);
                    const video = isVideo(ext);
                    const { date: dateStr, time: timeStr } = formatDateTime(
                      t.request_time,
                    );

                    const assignedNames = getAssignedNames(t);
                    const isTicketAssigned = assignedNames.length > 0;
                    const allNames = assignedNames.join(", ");

                    const canEditDelete = canEditDeleteTicket(t);

                    const getAssignedDisplay = () => {
                      if (!isTicketAssigned) return null;

                      if (assignedNames.length <= 3) {
                        return (
                          <div title={allNames}>
                            {assignedNames.map((name, index) => (
                              <span
                                key={index}
                                className="user-chip"
                                style={{
                                  display: "inline-block",
                                  marginRight: "2px",
                                  marginBottom: "2px",
                                }}
                              >
                                {name.length > 8
                                  ? `${name.substring(0, 6)}...`
                                  : name}
                              </span>
                            ))}
                          </div>
                        );
                      } else {
                        const visibleNames = assignedNames.slice(0, 3);
                        const remainingCount = assignedNames.length - 3;

                        return (
                          <div title={allNames}>
                            {visibleNames.map((name, index) => (
                              <span
                                key={index}
                                className="user-chip"
                                style={{
                                  display: "inline-block",
                                  marginRight: "2px",
                                  marginBottom: "2px",
                                }}
                              >
                                {name.length > 6
                                  ? `${name.substring(0, 4)}..`
                                  : name}
                              </span>
                            ))}
                            <span className="more-chip">+{remainingCount}</span>
                          </div>
                        );
                      }
                    };

                    return (
                      <tr key={t.id}>
                        <td className="c2-ticket">
                          <button
                            className="btn btn-link p-0 fw-semibold"
                            onClick={() =>
                              setDetailsModal({ show: true, ticket: t })
                            }
                          >
                            TKT-{t.id}
                          </button>
                        </td>

                        <td className="c2-subject">
                          <div
                            className="fw-semibold truncate-ellipsis"
                            title={t.title}
                          >
                            {t.title || "-"}
                          </div>
                        </td>

                        <td className="c2-details">
                          <div className="truncate-ellipsis" title={t.details}>
                            {t.details || "-"}
                          </div>
                        </td>

                        <td className="c2-doc">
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
                                  style={{ fontSize: "12px" }}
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

                        <td className="c2-category">
                          <div
                            className="small-muted truncate-ellipsis"
                            title={t.request_category || ""}
                          >
                            {t.request_category || "-"}
                          </div>
                        </td>

                        <td className="c2-priority text-center">
                          <span className={priorityClass(t.priority)}>
                            {t.priority ? t.priority.toUpperCase() : "LOW"}
                          </span>
                        </td>

                        <td className="c2-status text-center">
                          <span className={statusClass(t.status)}>
                            {t.status
                              ? String(t.status)
                                  .replace(/_/g, " ")
                                  .toUpperCase()
                              : "OPEN"}
                          </span>
                        </td>

                        <td className="c2-assigned">
                          {isTicketAssigned ? (
                            getAssignedDisplay()
                          ) : (
                            <span className="unassigned-badge">Unassigned</span>
                          )}
                        </td>

                        {/* NEW Remarks column */}
                        <td className="c2-remarks text-center">
                          <div className="truncate-ellipsis" title={t.remarks}>
                            {t.remarks || "-"}
                          </div>
                        </td>

                        <td className="c2-datetime">
                          <div
                            className="date-block"
                            title={`${dateStr} ${timeStr}`}
                          >
                            <div className="date">{dateStr}</div>
                            <div className="time">{timeStr}</div>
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
                            disabled={opLoading || emailSending}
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
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={() => {
                                  setDetailsModal({ show: true, ticket: t });
                                  setOpenMenuId(null);
                                }}
                              >
                                <svg
                                  width="16"
                                  height="16"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  style={{ marginRight: "8px" }}
                                >
                                  <path
                                    d="M1 12C1 12 5 4 12 4C19 4 23 12 23 12C23 12 19 20 12 20C5 20 1 12 1 12Z"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                  <path
                                    d="M12 15C13.6569 15 15 13.6569 15 12C15 10.3431 13.6569 9 12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15Z"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                                View Details
                              </button>

                              <button
                                onClick={() => {
                                  setEditModal({ show: true, ticket: t });
                                  setOpenMenuId(null);
                                }}
                                disabled={
                                  !canEditDelete || opLoading || emailSending
                                }
                                title={
                                  canEditDelete
                                    ? "Edit Ticket"
                                    : "Editing disabled for assigned or closed tickets"
                                }
                              >
                                <svg
                                  width="16"
                                  height="16"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  style={{ marginRight: "8px" }}
                                >
                                  <path
                                    d="M11 4H4C3.46957 4 2.96086 4.21071 2.58579 4.58579C2.21071 4.96086 2 5.46957 2 6V20C2 20.5304 2.21071 21.0391 2.58579 21.4142C2.96086 21.7893 3.46957 22 4 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V13"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                  <path
                                    d="M18.5 2.50001C18.8978 2.10219 19.4374 1.87869 20 1.87869C20.5626 1.87869 21.1022 2.10219 21.5 2.50001C21.8978 2.89784 22.1213 3.4374 22.1213 4.00001C22.1213 4.56262 21.8978 5.10219 21.5 5.50001L12 15L8 16L9 12L18.5 2.50001Z"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                                Edit Ticket
                                {!canEditDelete && (
                                  <span
                                    className="small-muted d-block"
                                    style={{ fontSize: "11px" }}
                                  >
                                    (Read-only)
                                  </span>
                                )}
                              </button>
                              <button
                                onClick={() => {
                                  handleDelete(t);
                                  setOpenMenuId(null);
                                }}
                                style={{ color: "#b91c1c" }}
                                disabled={
                                  !canEditDelete || opLoading || emailSending
                                }
                                title={
                                  canEditDelete
                                    ? "Move to Trash"
                                    : "Deletion disabled for assigned or closed tickets"
                                }
                              >
                                <svg
                                  width="16"
                                  height="16"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  style={{ marginRight: "8px" }}
                                >
                                  <path
                                    d="M3 6H5H21"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                  <path
                                    d="M8 6V4C8 3.46957 8.21071 2.96086 8.58579 2.58579C8.96086 2.21071 9.46957 2 10 2H14C14.5304 2 15.0391 2.21071 15.4142 2.58579C15.7893 2.96086 16 3.46957 16 4V6M19 6V20C19 20.5304 18.7893 21.0391 18.4142 21.4142C18.0391 21.7893 17.5304 22 17 22H7C6.46957 22 5.96086 21.7893 5.58579 21.4142C5.21071 21.0391 5 20.5304 5 20V6H19Z"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                  <path
                                    d="M10 11V17"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                  <path
                                    d="M14 11V17"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                                Move to Trash
                                {!canEditDelete && (
                                  <span
                                    className="small-muted d-block"
                                    style={{ fontSize: "11px" }}
                                  >
                                    (Disabled)
                                  </span>
                                )}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-3 small-muted text-center">
              <em>
                {activeTab === "open"
                  ? "These tickets are open and assigned to helpdesk staff. Unassigned open tickets appear in the section above."
                  : activeTab === "in-progress"
                    ? "These tickets are currently being worked on. Monitor progress and provide updates as needed."
                    : activeTab === "on-hold"
                      ? "These tickets are on hold pending additional information or external dependencies."
                      : activeTab === "solved"
                        ? "These tickets have been resolved. Review for quality assurance and customer satisfaction."
                        : "Showing all your assigned tickets. Use the tabs above to filter by status."}
                <br />
                <strong>Note:</strong> Edit and delete options are only
                available for open and unassigned tickets.
              </em>
            </div>
          </>
        )}
      </div>

      {/* Modals */}
      <CreateTicketModal
        show={createOpen}
        onClose={handleCreateClose}
        onCreated={handleTicketCreated}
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

      <EditTicketModal
        show={editModal.show}
        ticket={editModal.ticket}
        onClose={() => setEditModal({ show: false, ticket: null })}
        onSave={handleEditSave}
        loading={opLoading}
        user={user}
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
