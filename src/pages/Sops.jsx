// src/pages/Sops.jsx
import React, { useEffect, useMemo, useState } from "react";
import useSops from "../hooks/useSops";
import useAuth from "../hooks/useAuth";
import feather from "feather-icons";
import MediaViewer from "../components/MediaViewer";
import SopTimeline from "../components/SopTimeline";

export default function Sops() {
  const { user, loading: authLoading } = useAuth();
  const userRole = user?.role;
  const userWingId = user?.wing_id;

  const {
    sops,
    loadingList,
    fetchSops,
    fetchSopFiles,
    wings,
    fetchWings,
    subwings,
    fetchSubwings,
    createSop,
    updateSop,
    deleteSop,
    uploadFileToSop,
  } = useSops();

  // Media Viewer state
  const [mediaViewerOpen, setMediaViewerOpen] = useState(false);
  const [mediaViewerSrc, setMediaViewerSrc] = useState("");
  const [mediaViewerType, setMediaViewerType] = useState("");
  const [mediaViewerTitle, setMediaViewerTitle] = useState("");

  // Modal states
  const [showView, setShowView] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

  const [activeSop, setActiveSop] = useState(null);
  const [filesList, setFilesList] = useState([]);

  // Form state - REMOVED version field, visibility will be handled by checkbox
  const [form, setForm] = useState({
    id: null,
    title: "",
    wing_id: "",
    subw_id: "",
    visibleToAllHODs: true, // Checkbox state: true = common, false = hod
    file: null,
  });

  const [loadingOp, setLoadingOp] = useState(false);
  const [opError, setOpError] = useState(null);

  // Tab state
  const [activeTab, setActiveTab] = useState("sops"); // "sops" or "timeline"

  // Search and pagination state
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Initial load - SUPER ADMIN AND TOP MANAGEMENT SHOULD FETCH ALL DATA
  useEffect(() => {
    if (userRole !== undefined) {
      fetchSops({ limit: 100, offset: 0 });
      fetchWings();
      feather.replace();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userRole]);

  // Update feather icons when data changes
  useEffect(() => {
    feather.replace();
  }, [
    sops,
    showView,
    showCreate,
    showUpload,
    showDelete,
    activeTab,
    currentPage,
    searchTerm,
  ]);

  useEffect(() => {
    if (form.wing_id) fetchSubwings(form.wing_id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.wing_id]);

  // HOD, super admin and top management can access this page
  const canAccessPage = userRole === 0 || userRole === 3 || userRole === 4;

  // Check if user can view SOP based on role and wing - UPDATED FOR SUPER ADMIN AND TOP MANAGEMENT
  const canViewSop = (sop) => {
    if (!sop || !sop.visibility) return false;

    const visibility = sop.visibility.toLowerCase();

    // Superadmin (0) and Top Management (4) can view everything
    if (userRole === 0 || userRole === 4) return true;

    // HOD (3) can view based on visibility and wing
    if (userRole === 3) {
      if (visibility === "common") return true;

      if (visibility === "hod") {
        // Check if HOD's wing matches SOP's wing
        return userWingId == sop.wing_id;
      }

      if (visibility === "others") {
        return true; // HOD can view "others" visibility SOPs
      }
    }

    return false;
  };

  // Check if user can manage SOP (edit/delete/upload) - UPDATED FOR SUPER ADMIN AND HOD
  const canManageSop = (sop) => {
    // Super admin can manage all SOPs
    if (userRole === 0) return true;

    // HOD can only manage SOPs in their wing
    if (userRole === 3) {
      return userWingId == sop.wing_id;
    }

    // Top Management can only view, not manage
    return false;
  };

  // Get filtered SOPs based on role and wing
  const filteredSops = useMemo(() => {
    if (!sops) return [];
    return sops.filter(canViewSop);
  }, [sops, userRole, userWingId]);

  // Reset current page when filtered sops change (e.g., after data refresh)
  useEffect(() => {
    setCurrentPage(1);
  }, [filteredSops]);

  // Apply search filter on top of visibility‑filtered sops
  const searchedSops = useMemo(() => {
    if (!searchTerm.trim()) return filteredSops;
    const term = searchTerm.toLowerCase();
    return filteredSops.filter(
      (sop) =>
        (sop.title && sop.title.toLowerCase().includes(term)) ||
        (sop.description && sop.description.toLowerCase().includes(term)),
    );
  }, [filteredSops, searchTerm]);

  // Paginate the searched sops
  const totalPages = Math.ceil(searchedSops.length / itemsPerPage);
  const paginatedSops = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return searchedSops.slice(start, start + itemsPerPage);
  }, [searchedSops, currentPage]);

  // Get wings for dropdown - UPDATED FOR TOP MANAGEMENT
  const availableWings = useMemo(() => {
    if (userRole === 0 || userRole === 4) {
      // Super admin and Top Management see all wings
      return wings || [];
    } else if (userRole === 3) {
      // HOD sees only their wing
      return wings?.filter((w) => w.id == userWingId) || [];
    }
    return [];
  }, [wings, userRole, userWingId]);

  // Reset form - UPDATED: removed version, visibleToAllHODs defaults to true
  const resetForm = () =>
    setForm({
      id: null,
      title: "",
      wing_id: userRole === 3 ? String(userWingId) : "", // Pre-fill for HOD
      subw_id: "",
      visibleToAllHODs: false, // Default to visible to all HODs
      file: null,
    });

  // Open Create Modal
  const openCreate = () => {
    // Only Super Admin and HOD can create SOPs
    if (userRole !== 0 && userRole !== 3) {
      alert("Only Super Administrators and HODs can create SOPs");
      return;
    }

    resetForm();
    setOpError(null);
    setShowCreate(true);
  };

  // Open Edit Modal - UPDATED: Map visibility to checkbox
  const openEdit = (sop) => {
    if (!canManageSop(sop)) {
      alert("You don't have permission to edit this SOP");
      return;
    }

    // Convert visibility to checkbox state
    const visibleToAllHODs = sop.visibility === "common";

    setForm({
      id: sop.id,
      title: sop.title || "",
      wing_id: sop.wing_id || "",
      subw_id: sop.subw_id || "",
      visibleToAllHODs: visibleToAllHODs,
      file: null,
    });
    setOpError(null);
    setShowCreate(true);
  };

  // Open View Modal
  const openView = async (sop) => {
    if (!canViewSop(sop)) {
      alert("You don't have permission to view this SOP");
      return;
    }

    setActiveSop(sop);
    try {
      const files = await fetchSopFiles(sop.id);
      const sortedFiles = (files || []).sort((a, b) => {
        const dateA = new Date(a.created_at || a.timestamp || 0);
        const dateB = new Date(b.created_at || b.timestamp || 0);
        return dateB - dateA;
      });
      setFilesList(sortedFiles);
    } catch (e) {
      const sortedFiles = (sop.files || []).sort((a, b) => {
        const dateA = new Date(a.created_at || a.timestamp || 0);
        const dateB = new Date(b.created_at || b.timestamp || 0);
        return dateB - dateA;
      });
      setFilesList(sortedFiles);
    }
    setShowView(true);
  };

  // Open Upload Modal
  const openUpload = (sop) => {
    if (!canManageSop(sop)) {
      alert("You don't have permission to upload files to this SOP");
      return;
    }

    setForm({ ...form, id: sop.id, title: "" });
    setOpError(null);
    setShowUpload(true);
  };

  // Open Delete Modal
  const openDelete = (sop) => {
    if (!canManageSop(sop)) {
      alert("You don't have permission to delete this SOP");
      return;
    }

    setActiveSop(sop);
    setOpError(null);
    setShowDelete(true);
  };

  // Submit create / update - UPDATED: Convert checkbox to visibility, remove version
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoadingOp(true);
    setOpError(null);
    try {
      const fd = new FormData();
      fd.append("title", form.title);
      fd.append("wing_id", form.wing_id);
      fd.append("subw_id", form.subw_id);

      // Convert checkbox to visibility string
      const visibility = form.visibleToAllHODs ? "common" : "hod";
      fd.append("visibility", visibility);

      // Version is handled automatically by backend
      // No version field needed in form

      if (form.file) fd.append("file", form.file);

      if (!form.id) {
        await createSop(fd);
      } else {
        fd.append("_method", "PUT");
        await updateSop(form.id, fd);
      }
      setShowCreate(false);
      await fetchSops({ limit: 100, offset: 0 });
    } catch (err) {
      setOpError(err?.message || String(err));
    } finally {
      setLoadingOp(false);
    }
  };

  // Delete SOP
  const handleDelete = async () => {
    if (!activeSop) return;
    setLoadingOp(true);
    setOpError(null);
    try {
      await deleteSop(activeSop.id);
      setShowDelete(false);
      setActiveSop(null);
      await fetchSops({ limit: 100, offset: 0 });
    } catch (err) {
      setOpError(err?.message || String(err));
    } finally {
      setLoadingOp(false);
    }
  };

  // Upload file for existing SOP
  const handleUpload = async (e) => {
    e.preventDefault();
    if (!form.id || !form.file) return setOpError("Please choose a file first");
    setLoadingOp(true);
    setOpError(null);
    try {
      const fd = new FormData();
      fd.append("file", form.file);
      fd.append("_method", "PUT");
      if (form.title) fd.append("title", form.title);
      await uploadFileToSop(form.id, fd);
      setShowUpload(false);
      setForm({ ...form, file: null });
      await fetchSops({ limit: 100, offset: 0 });
    } catch (err) {
      setOpError(err?.message || String(err));
    } finally {
      setLoadingOp(false);
    }
  };

  // Open Media Viewer
  const openMediaViewer = (file) => {
    if (!file) return;

    const fileUrl = file.doc_url || file.file_url;
    if (!fileUrl) return;

    const extension = fileUrl.split(".").pop().toLowerCase();
    let type = "";

    if (["png", "jpg", "jpeg", "gif", "webp", "bmp"].includes(extension)) {
      type = "image";
    } else if (["pdf"].includes(extension)) {
      type = "pdf";
    } else if (
      ["doc", "docx", "ppt", "pptx", "xls", "xlsx"].includes(extension)
    ) {
      type = "doc";
    } else if (["mp4", "m4v", "webm", "ogv", "ogg"].includes(extension)) {
      type = "video";
    } else {
      type = "other";
    }

    setMediaViewerSrc(fileUrl);
    setMediaViewerType(type);
    setMediaViewerTitle(file.doc_name || file.title || "SOP Document");
    setMediaViewerOpen(true);
  };

  // Download file
  const downloadFile = (file) => {
    const fileUrl = file.doc_url || file.file_url;
    if (!fileUrl) return;

    const link = document.createElement("a");
    link.href = fileUrl;
    link.download = file.doc_name || file.title || "sop_document";
    link.target = "_blank";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Format date
  const formatDate = (dateOrString) => {
    if (!dateOrString) return "—";
    const d = new Date(dateOrString);
    if (isNaN(d)) return "—";

    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  // Format date/time for display
  const formatDateTimeLines = (dateOrString) => {
    if (!dateOrString) return { dateLine: "-", timeLine: "-" };
    const d =
      dateOrString instanceof Date ? dateOrString : new Date(dateOrString);
    if (isNaN(d)) return { dateLine: "-", timeLine: "-" };

    const pad = (n) => (n < 10 ? `0${n}` : `${n}`);
    const day = pad(d.getDate());
    const monthsLower = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const month = monthsLower[d.getMonth()] || "";
    const year = d.getFullYear();

    let hours = d.getHours();
    const minutes = pad(d.getMinutes());
    const ampm = hours >= 12 ? "PM" : "AM";
    const hours12 = hours % 12 === 0 ? 12 : hours % 12;
    const hoursStr = pad(hours12);

    const timeLine = `${hoursStr}:${minutes} ${ampm}`;
    const dateLine = `${day} ${month} ${year}`;

    return { dateLine, timeLine };
  };

  // Get file icon based on file extension
  const getFileIcon = (fileUrl) => {
    if (!fileUrl) return "file";
    const extension = fileUrl.split(".").pop().toLowerCase();

    if (["pdf"].includes(extension)) return "file-text";
    if (["doc", "docx"].includes(extension)) return "file-text";
    if (["xls", "xlsx"].includes(extension)) return "file-text";
    if (["ppt", "pptx"].includes(extension)) return "file-text";
    if (["png", "jpg", "jpeg", "gif", "webp", "bmp"].includes(extension))
      return "image";
    if (["mp4", "m4v", "webm", "ogv", "ogg"].includes(extension))
      return "video";
    return "file";
  };

  // Get file type color
  const getFileIconColor = (fileUrl) => {
    if (!fileUrl) return "#6b7280";
    const extension = fileUrl.split(".").pop().toLowerCase();

    if (["pdf"].includes(extension)) return "#ef4444";
    if (["doc", "docx"].includes(extension)) return "#3b82f6";
    if (["xls", "xlsx"].includes(extension)) return "#10b981";
    if (["ppt", "pptx"].includes(extension)) return "#f59e0b";
    if (["png", "jpg", "jpeg", "gif", "webp", "bmp"].includes(extension))
      return "#8b5cf6";
    if (["mp4", "m4v", "webm", "ogv", "ogg"].includes(extension))
      return "#ec4899";
    return "#6b7280";
  };

  // Get latest file
  const getLatestFile = (files) => {
    if (!files || !files.length) return null;
    return files.reduce((latest, file) => {
      const latestDate = new Date(latest.created_at || latest.timestamp || 0);
      const fileDate = new Date(file.created_at || file.timestamp || 0);
      return fileDate > latestDate ? file : latest;
    });
  };

  // Visibility options - Updated to match ManageSops
  const VISIBILITY_OPTIONS = [
    { value: "common", label: "Common", icon: "globe", color: "#10b981" },
    { value: "hod", label: "HOD", icon: "users", color: "#3b82f6" },
    { value: "others", label: "Others", icon: "shield", color: "#8b5cf6" },
  ];

  // Get visibility badge
  const getVisibilityBadge = (visibility) => {
    const option =
      VISIBILITY_OPTIONS.find((opt) => opt.value === visibility) ||
      VISIBILITY_OPTIONS[0];
    return option;
  };

  // Get user role label
  const getUserRoleLabel = (role) => {
    switch (role) {
      case 0:
        return "Super Admin";
      case 1:
        return "Admin";
      case 2:
        return "User";
      case 3:
        return "Head of Department";
      case 4:
        return "Top Management";
      default:
        return "User";
    }
  };

  // Get user wing name
  const getUserWingName = () => {
    if (userRole === 0 || userRole === 4) return "All Wings";
    if (!userWingId || !wings) return "N/A";
    const wing = wings.find((w) => w.id == userWingId);
    return wing ? wing.name : "N/A";
  };

  // Get wing name by ID - UPDATED to check sop.wing object first
  const getWingNameById = (sop) => {
    if (!sop) return "—";
    // Check if sop has wing object with name
    if (sop.wing && sop.wing.name) return sop.wing.name;
    // Fallback to ID lookup
    if (!sop.wing_id || !wings) return "—";
    const wing = wings.find((w) => w.id == sop.wing_id);
    return wing ? wing.name : "—";
  };

  // Get subwing name by ID - UPDATED to check sop.subwing object first
  const getSubwingNameById = (sop) => {
    if (!sop) return "—";
    // Check if sop has subwing object with name
    if (sop.subwing && sop.subwing.name) return sop.subwing.name;
    // Fallback to ID lookup
    if (!sop.wing_id || !sop.subw_id || !subwings[sop.wing_id]) return "—";
    const subwing = subwings[sop.wing_id]?.find((sw) => sw.id == sop.subw_id);
    return subwing ? subwing.name : "—";
  };

  // Show loading while auth is loading
  if (authLoading || userRole === undefined) {
    return (
      <div className="container-fluid px-3 px-md-4 py-5">
        <style>{`
          .loading-container {
            max-width: 500px;
            margin: 0 auto;
            text-align: center;
            padding: 5rem 2rem;
          }
          .spinner {
            width: 48px;
            height: 48px;
            border: 4px solid #f3f3f3;
            border-top: 4px solid #4f46e5;
            border-radius: 50%;
            animation: spin 1s linear infinite;
            margin: 0 auto 2rem;
          }
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
        <div className="loading-container">
          <div className="spinner"></div>
          <h4 className="font-weight-bold mb-3">Loading...</h4>
          <p className="text-muted">Checking your access permissions</p>
        </div>
      </div>
    );
  }

  // If not HOD, super admin, or top management, show access denied
  if (!canAccessPage) {
    return (
      <div className="container-fluid px-3 px-md-4 py-5">
        <style>{`
          .access-denied {
            max-width: 500px;
            margin: 0 auto;
            text-align: center;
            padding: 3rem 2rem;
          }
        `}</style>
        <div className="access-denied">
          <div className="bg-red-50 border border-red-200 rounded-lg p-5">
            <i
              data-feather="alert-triangle"
              style={{ width: "64px", height: "64px", color: "#ef4444" }}
              className="mb-4"
            />
            <h2 className="font-weight-bold mb-3">Access Denied</h2>
            <p className="text-muted mb-4">
              This page is only accessible to Heads of Department, Super
              Administrators, and Top Management. Your current role (
              {getUserRoleLabel(userRole)}) does not have permission to access
              this page.
            </p>
            <button
              className="btn btn-primary"
              onClick={() => window.history.back()}
            >
              Go Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container-fluid px-md-4">
      {/* Modern Minimal CSS - Updated to match ManageSops */}
      <style>{`
        /* Modern minimalist design */
        :root {
          --primary: #4f46e5;
          --primary-light: #818cf8;
          --secondary: #6b7280;
          --success: #10b981;
          --danger: #ef4444;
          --warning: #f59e0b;
          --info: #0ea5e9;
          --light: #f9fafb;
          --dark: #111827;
          --border: #e5e7eb;
          --shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06);
          --shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
        }
        
        /* Modern modal */
        .modern-modal {
          position: fixed;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          z-index: 1060;
          width: 90%;
          max-width: 800px;
          background: white;
          border-radius: 12px;
          box-shadow: var(--shadow-lg);
          overflow: hidden;
        }
        
        /* Table styling */
        .modern-table {
          width: 100%;
          border-collapse: separate;
          border-spacing: 0;
        }
        
        .modern-table thead th {
          background: #f8fafc;
          color: #64748b;
          font-weight: 600;
          font-size: 0.875rem;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          padding: 1rem 1rem;
          border-bottom: 1px solid var(--border);
        }
        
        .modern-table tbody td {
          padding: 1rem 1rem;
          border-bottom: 1px solid var(--border);
          vertical-align: middle;
        }
        
        .modern-table tbody tr:hover {
          background: #f8fafc;
        }
        
        .modern-table tbody tr:last-child td {
          border-bottom: none;
        }
        
        /* Card design */
        .modern-card {
          background: white;
          border-radius: 12px;
          box-shadow: var(--shadow);
          border: 1px solid var(--border);
          overflow: hidden;
        }
        
        .modern-card-header {
          padding: 1.25rem 1.5rem;
          border-bottom: 1px solid var(--border);
          background: #f8fafc;
        }
        
        .modern-card-body {
          padding: 1.5rem;
        }
        
        /* Button styling */
        .btn-modern {
          border-radius: 8px;
          font-weight: 500;
          padding: 0.5rem 1rem;
          transition: all 0.2s ease;
          border: 1px solid transparent;
        }
        
        .btn-modern-primary {
          background: var(--primary);
          color: white;
        }
        
        .btn-modern-primary:hover {
          background: #4338ca;
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(79, 70, 229, 0.2);
        }
        
        .btn-modern-secondary {
          background: white;
          color: var(--secondary);
          border-color: var(--border);
        }
        
        .btn-modern-secondary:hover {
          background: #f9fafb;
          border-color: #d1d5db;
        }
        
        /* Badge styling */
        .badge-modern {
          display: inline-flex;
          align-items: center;
          padding: 0.25rem 0.75rem;
          border-radius: 9999px;
          font-size: 0.75rem;
          font-weight: 500;
          line-height: 1;
        }
        
        /* Form styling */
        .form-modern {
          background: white;
          border-radius: 8px;
        }
        
        .form-modern .form-control {
          border-radius: 8px;
          border: 1px solid var(--border);
          padding: 0.75rem 1rem;
          transition: all 0.2s ease;
        }
        
        .form-modern .form-control:focus {
          border-color: var(--primary-light);
          box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.1);
          outline: none;
        }
        
        /* File link */
        .file-link-modern {
          display: inline-flex;
          align-items: center;
          color: var(--primary);
          text-decoration: none;
          font-weight: 500;
          transition: color 0.2s ease;
          gap: 0.5rem;
        }
        
        .file-link-modern:hover {
          color: #4338ca;
          text-decoration: underline;
        }
        
        /* Loading animation */
        .loading-shimmer {
          background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
          background-size: 200% 100%;
          animation: shimmer 1.5s infinite;
        }
        
        @keyframes shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
        
        /* Utility classes */
        .text-muted-modern {
          color: #6b7280;
          font-size: 0.875rem;
        }
        
        .text-title {
          color: var(--dark);
          font-weight: 600;
          font-size: 1.125rem;
        }
        
        .text-subtitle {
          color: var(--secondary);
          font-size: 0.875rem;
        }
        
        /* Action buttons */
        .action-btn {
          width: 36px;
          height: 36px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 8px;
          border: 1px solid var(--border);
          background: white;
          color: var(--secondary);
          transition: all 0.2s ease;
        }
        
        .action-btn:hover {
          background: #f9fafb;
          border-color: #d1d5db;
          color: var(--dark);
          transform: translateY(-1px);
        }
        
        .action-btn-view:hover { color: var(--info); border-color: #93c5fd; }
        .action-btn-edit:hover { color: var(--warning); border-color: #fcd34d; }
        .action-btn-upload:hover { color: var(--success); border-color: #86efac; }
        .action-btn-delete:hover { color: var(--danger); border-color: #fca5a5; }
        
        /* Empty state */
        .empty-state {
          padding: 4rem 2rem;
          text-align: center;
          color: #6b7280;
        }
        
        .empty-state-icon {
          width: 64px;
          height: 64px;
          margin: 0 auto 1.5rem;
          color: #d1d5db;
        }
        
        /* Date/Time display */
        .dt-compact {
          display: flex;
          flex-direction: column;
          line-height: 1;
        }
        
        .dt-date {
          font-size: 0.875rem;
          color: #495057;
          text-transform: none;
        }
        
        .dt-time {
          font-size: 0.8125rem;
          font-weight: 500;
          color: #6b7280;
          margin-top: 2px;
        }
        
        /* Version display */
        .version-display {
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 0.5rem;
          border-radius: 8px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          min-width: 100px;
        }
        
        .version-number {
          font-size: 1rem;
          font-weight: 700;
          color: #1e40af;
          font-family: 'SF Mono', Menlo, Monaco, Consolas, monospace;
        }
        
        .version-date {
          font-size: 0.75rem;
          color: #6b7280;
          margin-top: 4px;
          text-align: center;
        }
        
        /* Responsive adjustments */
        @media (max-width: 768px) {
          .modern-modal {
            width: 95%;
            max-width: 95%;
            position: absolute;
            top: 62%;
          }
          
          .modern-table {
            display: block;
            overflow-x: auto;
          }
          
          .action-buttons {
            display: flex;
            gap: 0.5rem;
          }
          
          .dt-date { font-size: 0.8125rem; }
          .dt-time { font-size: 0.75rem; }
        }
        
        /* Custom file upload */
        .custom-file-upload {
          border: 2px dashed #d1d5db;
          border-radius: 8px;
          padding: 2rem;
          text-align: center;
          cursor: pointer;
          transition: all 0.3s ease;
        }
        
        .custom-file-upload:hover {
          border-color: var(--primary);
          background: #f8fafc;
        }
        
        .custom-file-upload input[type="file"] {
          display: none;
        }
        
        .custom-file-label {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 1rem;
          color: #6b7280;
        }
        
        /* Search bar */
        .search-modern {
          position: relative;
          width: 300px;
        }
        
        .search-modern input {
    padding: 10px 40px !important;
          border-radius: 8px;
          border: 1px solid var(--border);
          transition: all 0.3s ease;
        }
        
        .search-modern input:focus {
          border-color: var(--primary);
          box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.1);
        }
        
        .search-modern .search-icon {
          position: absolute;
          left: 0.75rem;
          top: 50%;
          transform: translateY(-50%);
          color: #9ca3af;
          pointer-events: none;
        }
        
        /* Two-column grid for modals */
        .modal-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1.5rem;
        }
        
        @media (max-width: 768px) {
          .modal-grid {
            grid-template-columns: 1fr;
          }

          .search-modern {
         width: 150px;
        }
         .search-modern input{
          padding: 10px 10px 10px 32px !important;}
        }
        
        /* File list item */
        .file-list-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0.75rem;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          margin-bottom: 0.5rem;
          transition: all 0.2s ease;
        }
        
        .file-list-item:hover {
          background: #f8fafc;
          border-color: var(--primary-light);
        }
        
        .file-info {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }
        
        .file-icon-wrapper {
          width: 40px;
          height: 40px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        
        /* Modal padding fix */
        .modal-padded {
          padding: 1.5rem;
        }
        
        .modal-padded-sm {
          padding: 1rem;
        }
        
        /* Table row improvements */
        .table-row-compact td {
          padding-top: 0.875rem !important;
          padding-bottom: 0.875rem !important;
        }
        
        /* Category display - SMALLER */
        .category-display {
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
          max-width: 140px;
        }
        
        .category-main {
          font-weight: 600;
          color: #1f2937;
          font-size: 0.875rem;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        
        .category-sub {
          font-size: 0.8125rem;
          color: #6b7280;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        
        /* File preview button */
        .file-preview-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.375rem 0.75rem;
          background: #f3f4f6;
          border: 1px solid #e5e7eb;
          border-radius: 6px;
          color: #374151;
          font-size: 0.875rem;
          transition: all 0.2s;
          cursor: pointer;
          text-decoration: none;
        }
        
        .file-preview-btn:hover {
          background: #e5e7eb;
          color: #111827;
          text-decoration: none;
        }
        
        /* Visibility badge */
        .visibility-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.375rem 0.75rem;
          border-radius: 9999px;
          font-size: 0.75rem;
          font-weight: 500;
          line-height: 1;
        }
        
        /* Version history item */
        .version-history-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0.75rem;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          margin-bottom: 0.5rem;
          transition: all 0.2s ease;
        }
        
        .version-history-item:hover {
          background: #f8fafc;
          border-color: var(--primary-light);
        }
        
        .version-history-info {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          flex: 1;
        }
        
        .version-history-details {
          flex: 1;
        }
        
        .version-history-version {
          font-size: 0.875rem;
          font-weight: 600;
          color: #1e40af;
          font-family: 'SF Mono', Menlo, Monaco, Consolas, monospace;
        }
        
        .version-history-date {
          font-size: 0.75rem;
          color: #6b7280;
          margin-top: 2px;
        }
        
        /* Loading skeleton */
        .skeleton {
          background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
          background-size: 200% 100%;
          animation: shimmer 1.5s infinite;
          border-radius: 4px;
        }
        
        /* Clickable title */
        .title-clickable {
          cursor: pointer;
          color: #2563eb;
          transition: all 0.2s ease;
        }
        
        .title-clickable:hover {
          color: #1d4ed8;
          text-decoration: underline;
        }
        
        /* Spin animation */
        .spin {
          animation: spin 1s linear infinite;
        }
        
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        
        /* Alert colors */
        .alert-danger {
          background-color: #fef2f2;
          border-color: #fecaca;
          color: #991b1b;
        }
        
        .alert-info {
          background-color: #eff6ff;
          border-color: #bfdbfe;
          color: #1e40af;
        }
        
        .alert-success {
          background-color: #f0fdf4;
          border-color: #bbf7d0;
          color: #166534;
        }
        
        .alert-light {
          background-color: #f9fafb;
          border-color: #e5e7eb;
          color: #6b7280;
        }
        
        /* Colors */
        .bg-red-50 { background-color: #fef2f2; }
        .border-red-200 { border-color: #fecaca; }
        .text-red-600 { color: #dc2626; }
        .text-red-500 { color: #ef4444; }
        .text-red-700 { color: #b91c1c; }
        
        .bg-gray-50 { background-color: #f9fafb; }
        .border-gray-200 { border-color: #e5e7eb; }
        
        .bg-red-100 { background-color: #fee2e2; }
        
        .bg-indigo-50 { background-color: #eef2ff; }
        .text-indigo-600 { color: #4f46e5; }
        
        /* View modal specific styles - Keep these */
        .sop-info-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 1rem;
          margin-bottom: 1.5rem;
        }
        
        .sop-info-item {
          background: #f8fafc;
          border-radius: 8px;
          padding: 1rem;
        }
        
        .sop-info-label {
          font-size: 0.75rem;
          color: #6b7280;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          margin-bottom: 0.25rem;
        }
        
        .sop-info-value {
          font-size: 0.875rem;
          font-weight: 600;
          color: #1f2937;
        }
        
        .sop-header {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          padding: 1.5rem;
          color: white;
          margin-bottom: 1.5rem;
        }
        
        .sop-title {
          font-size: 1.5rem;
          font-weight: 700;
          margin-bottom: 0.5rem;
          color: white;
        }
        
        .sop-meta {
          display: flex;
          gap: 1rem;
          align-items: center;
          flex-wrap: wrap;
        }
        
        .sop-version {
          background: rgba(255, 255, 255, 0.2);
          padding: 0.25rem 0.75rem;
          border-radius: 9999px;
          font-weight: 600;
          font-size: 0.875rem;
        }
        
        .sop-date {
          font-size: 0.875rem;
          opacity: 0.9;
        }
        
        .file-list {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
          max-height: 400px;
          overflow-y: auto;
          padding-right: 0.5rem;
        }
        
        .file-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 1rem;
          background: #f9fafb;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          transition: all 0.2s ease;
        }
        
        .file-item:hover {
          background: #f3f4f6;
          border-color: #d1d5db;
        }
        
        .file-item-main {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          flex: 1;
          min-width: 0;
        }
        
        .file-icon-container {
          width: 40px;
          height: 40px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        
        .file-details {
          flex: 1;
          min-width: 0;
        }
        
        .file-name {
          font-weight: 600;
          color: #1f2937;
          font-size: 0.875rem;
          margin-bottom: 0.25rem;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        
        .file-meta {
          display: flex;
          gap: 0.75rem;
          align-items: center;
          font-size: 0.75rem;
          color: #6b7280;
        }
        
        .file-version {
          background: #e0e7ff;
          color: #3730a3;
          padding: 0.125rem 0.5rem;
          border-radius: 4px;
          font-weight: 600;
        }
        
        .file-actions {
          display: flex;
          gap: 0.5rem;
          flex-shrink: 0;
        }
        
        .btn-icon {
          width: 32px;
          height: 32px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: white;
          color: #6b7280;
          transition: all 0.2s ease;
        }
        
        .btn-icon:hover {
          transform: translateY(-1px);
        }
        
        .btn-icon-view {
          color: #3b82f6;
          border-color: #bfdbfe;
        }
        
        .btn-icon-view:hover {
          background: #3b82f6;
          color: white;
          border-color: #3b82f6;
        }
        
        .btn-icon-download {
          color: #10b981;
          border-color: #a7f3d0;
        }
        
        .btn-icon-download:hover {
          background: #10b981;
          color: white;
          border-color: #10b981;
        }
        
        .section-title {
          font-size: 1rem;
          font-weight: 600;
          color: #1f2937;
          margin-bottom: 1rem;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        
        .section-title i {
          width: 18px;
          height: 18px;
        }
        
        .no-files {
          text-align: center;
          padding: 2rem;
          color: #6b7280;
        }
        
        .no-files i {
          width: 48px;
          height: 48px;
          margin-bottom: 1rem;
          color: #d1d5db;
        }
        
        /* Scrollbar styling */
        .file-list::-webkit-scrollbar {
          width: 6px;
        }
        
        .file-list::-webkit-scrollbar-track {
          background: #f1f1f1;
          border-radius: 3px;
        }
        
        .file-list::-webkit-scrollbar-thumb {
          background: #c1c1c1;
          border-radius: 3px;
        }
        
        .file-list::-webkit-scrollbar-thumb:hover {
          background: #a1a1a1;
        }
        
        /* Responsive adjustments */
        @media (max-width: 640px) {
          .sop-info-grid {
            grid-template-columns: 1fr;
          }
          
          .file-item {
            flex-direction: column;
            align-items: flex-start;
            gap: 1rem;
          }
          
          .file-actions {
            align-self: flex-end;
          }
        }
        
        /* Super admin badge */
        .super-admin-badge {
          background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
          color: white;
          font-weight: 600;
        }
        
        /* Top Management badge */
        .top-management-badge {
          background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%);
          color: white;
          font-weight: 600;
        }
        
        /* Utility classes */
        .d-flex { display: flex; }
        .d-block { display: block; }
        .inline-flex { display: inline-flex; }
        .flex-column { flex-direction: column; }
        .align-items-center { align-items: center; }
        .align-items-start { align-items: flex-start; }
        .align-items-end { align-items: flex-end; }
        .justify-content-between { justify-content: space-between; }
        .justify-content-end { justify-content: flex-end; }
        .justify-content-center { justify-content: center; }
        .flex-shrink-0 { flex-shrink: 0; }
        .flex-1 { flex: 1; }
        
        .text-center { text-align: center; }
        .text-muted { color: #6b7280 !important; }
        
        .font-weight-bold { font-weight: 600; }
        .font-weight-medium { font-weight: 500; }
        .font-weight-semibold { font-weight: 600; }
        
        .small { font-size: 0.875rem; }
        
        .rounded-lg { border-radius: 0.5rem; }
        .rounded-full { border-radius: 9999px; }
        
        .table-responsive {
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }
        
        .modal-backdrop {
          position: fixed;
          top: 0;
          left: 0;
          z-index: 1040;
          width: 100vw;
          height: 100vh;
          background-color: rgba(0, 0, 0, 0.5);
        }
        
        .btn-sm {
          padding: 0.25rem 0.5rem;
          font-size: 0.875rem;
        }
        
        .btn-outline-danger {
          color: #ef4444;
          border-color: #ef4444;
        }
        
        .btn-outline-danger:hover {
          background-color: #ef4444;
          color: white;
        }
        
        /* Margin and padding utilities */
        .mr-1 { margin-right: 0.25rem; }
        .mr-2 { margin-right: 0.5rem; }
        .mr-3 { margin-right: 0.75rem; }
        .ml-2 { margin-left: 0.5rem; }
        .ml-auto { margin-left: auto; }
        .mb-0 { margin-bottom: 0 !important; }
        .mb-1 { margin-bottom: 0.25rem !important; }
        .mb-2 { margin-bottom: 0.5rem !important; }
        .mb-3 { margin-bottom: 0.75rem !important; }
        .mb-4 { margin-bottom: 1rem !important; }
        .mb-5 { margin-bottom: 1.25rem !important; }
        .mt-2 { margin-top: 0.5rem; }
        .mt-4 { margin-top: 1rem; }
        .py-3 { padding-top: 0.75rem; padding-bottom: 0.75rem; }
        .py-4 { padding-top: 1rem; padding-bottom: 1rem; }
        .py-5 { padding-top: 1.25rem; padding-bottom: 1.25rem; }
        .px-3 { padding-left: 0.75rem; padding-right: 0.75rem; }
        .px-4 { padding-left: 1rem; padding-right: 1rem; }
        .px-5 { padding-left: 1.25rem; padding-right: 1.25rem; }
        .p-0 { padding: 0 !important; }
        .p-4 { padding: 1rem; }
        .p-5 { padding: 1.25rem; }
        
        /* Action buttons container */
        .action-buttons {
          display: flex;
          gap: 0.5rem;
        }
        
        .text-title-large {
          font-size: 1.75rem;
          font-weight: 700;
          color: #1f2937;
        }
        
        /* Tab Navigation */
        .sop-tabs {
          display: flex;
          border-bottom: 2px solid #e5e7eb;
          margin-bottom: 2rem;
        }
        
        .sop-tab {
          padding: 1rem 1.5rem;
          background: none;
          border: none;
          font-weight: 600;
          color: #6b7280;
          cursor: pointer;
          position: relative;
          transition: all 0.2s ease;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        
        .sop-tab:hover {
          color: #4f46e5;
        }
        
        .sop-tab.active {
          color: #4f46e5;
        }
        
        .sop-tab.active::after {
          content: '';
          position: absolute;
          bottom: -2px;
          left: 0;
          right: 0;
          height: 2px;
          background: #4f46e5;
        }
        
        .sop-tab-badge {
          background: #e5e7eb;
          color: #4b5563;
          padding: 0.125rem 0.5rem;
          border-radius: 9999px;
          font-size: 0.75rem;
          font-weight: 600;
        }
        
        .sop-tab.active .sop-tab-badge {
          background: #4f46e5;
          color: white;
        }
        
        /* Checkbox styling */
        .form-check-input {
          width: 1.25em;
          height: 1.25em;
          margin-top: 0.125em;
          vertical-align: top;
          background-color: #fff;
          background-repeat: no-repeat;
          background-position: center;
          background-size: contain;
          border: 1px solid #d1d5db;
          -webkit-appearance: none;
          -moz-appearance: none;
          appearance: none;
          -webkit-print-color-adjust: exact;
          color-adjust: exact;
          border-radius: 0.375rem;
          transition: background-color 0.15s ease-in-out, border-color 0.15s ease-in-out, box-shadow 0.15s ease-in-out;
        }
        
        .form-check-input:checked {
          background-color: #4f46e5;
          border-color: #4f46e5;
        }
        
        .form-check-input:checked[type="checkbox"] {
          background-image: url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'%3e%3cpath fill='none' stroke='%23fff' stroke-linecap='round' stroke-linejoin='round' stroke-width='3' d='M6 10l3 3l6-6'/%3e%3c/svg%3e");
        }
        
        .form-check-input:focus {
          border-color: #818cf8;
          outline: 0;
          box-shadow: 0 0 0 0.2rem rgba(79, 70, 229, 0.25);
        }
        
        .form-check-label {
          margin-left: 0.5rem;
          font-weight: 500;
          color: #374151;
        }
        
        .form-check {
          display: flex;
          align-items: flex-start;
          margin-bottom: 0.5rem;
        }
      `}</style>

      {/* Header */}
      <div className="d-flex align-items-center justify-content-between mb-5">
        <div>
          <h1 className="text-title-large mb-1">
            Standard Operating Procedures
          </h1>
          <p className="text-muted-modern mb-0">
            Manage SOPs for {getUserRoleLabel(userRole)} -{" "}
            {userRole === 0 || userRole === 4
              ? "All Wings"
              : `Wing: ${getUserWingName()}`}
          </p>
        </div>
        <div className="d-flex align-items-center gap-3">
          {userRole === 3 && (
            <div
              className="badge-modern"
              style={{ background: "#d1fae5", color: "#065f46" }}
            >
              <i
                data-feather="layers"
                className="mr-1"
                style={{ width: "12px", height: "12px" }}
              />
              Wing: {getUserWingName()}
            </div>
          )}
          {/* Show Create SOP button only for Super Admin and HOD */}
          {(userRole === 0 || userRole === 3) && (
            <button
              className="btn btn-modern btn-modern-primary d-flex align-items-center"
              onClick={openCreate}
            >
              <i
                data-feather="plus"
                className="mr-2"
                style={{ width: "18px", height: "18px" }}
              />
              New SOP
            </button>
          )}
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="sop-tabs">
        <button
          className={`sop-tab ${activeTab === "sops" ? "active" : ""}`}
          onClick={() => setActiveTab("sops")}
        >
          <i data-feather="list" style={{ width: "18px", height: "18px" }} />
          All SOPs
        </button>
        <button
          className={`sop-tab ${activeTab === "timeline" ? "active" : ""}`}
          onClick={() => setActiveTab("timeline")}
        >
          <i
            data-feather="calendar"
            style={{ width: "18px", height: "18px" }}
          />
          SOP Timeline
        </button>
      </div>

      {/* Content based on active tab */}
      {activeTab === "sops" ? (
        /* SOPs Table */
        <div className="modern-card">
          <div className="modern-card-header d-flex align-items-center justify-content-between py-3">
            <div className="d-flex align-items-center gap-3">
              <h6 className="mb-0 font-weight-bold text-dark">
                Available SOPs
              </h6>
              {loadingList && (
                <span className="text-muted-modern">
                  <i
                    data-feather="loader"
                    className="mr-1 spin"
                    style={{
                      width: "14px",
                      height: "14px",
                    }}
                  />
                  Loading...
                </span>
              )}
            </div>
            <div className="d-flex align-items-center gap-3">
              {/* Search input */}
              <div className="search-modern">
                <i
                  className="search-icon"
                  data-feather="search"
                  style={{ width: "18px", height: "18px" }}
                />
                <input
                  type="text"
                  className="form-control form-modern"
                  placeholder="Search by title or description..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                />
              </div>
              <button
                className="btn btn-modern btn-modern-secondary btn-sm"
                onClick={() => fetchSops({ limit: 100, offset: 0 })}
              >
                <i
                  data-feather="refresh-cw"
                  style={{ width: "14px", height: "14px" }}
                />
              </button>
            </div>
          </div>

          <div className="modern-card-body p-0">
            <div className="table-responsive">
              <table className="modern-table">
                <thead>
                  <tr>
                    <th className="px-4">Title</th>
                    <th style={{ width: 120 }} className="px-4">
                      Wing
                    </th>
                    <th style={{ width: 120 }} className="px-4">
                      Subwing
                    </th>
                    <th style={{ width: 100 }} className="px-4">
                      Version
                    </th>
                    <th style={{ width: 100 }} className="px-4">
                      Visibility
                    </th>
                    <th style={{ width: 120 }} className="px-4">
                      Latest File
                    </th>
                    <th style={{ width: 160 }} className="px-4">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loadingList ? (
                    Array.from({ length: 5 }).map((_, index) => (
                      <tr key={index}>
                        <td className="px-4">
                          <div
                            className="skeleton"
                            style={{ height: "24px", width: "200px" }}
                          ></div>
                        </td>
                        <td className="px-4">
                          <div
                            className="skeleton"
                            style={{ height: "24px", width: "100px" }}
                          ></div>
                        </td>
                        <td className="px-4">
                          <div
                            className="skeleton"
                            style={{ height: "24px", width: "100px" }}
                          ></div>
                        </td>
                        <td className="px-4">
                          <div
                            className="skeleton"
                            style={{ height: "24px", width: "80px" }}
                          ></div>
                        </td>
                        <td className="px-4">
                          <div
                            className="skeleton"
                            style={{ height: "24px", width: "80px" }}
                          ></div>
                        </td>
                        <td className="px-4">
                          <div
                            className="skeleton"
                            style={{ height: "24px", width: "100px" }}
                          ></div>
                        </td>
                        <td className="px-4">
                          <div
                            className="skeleton"
                            style={{ height: "24px", width: "140px" }}
                          ></div>
                        </td>
                      </tr>
                    ))
                  ) : paginatedSops && paginatedSops.length ? (
                    paginatedSops.map((s) => {
                      const latestFile = getLatestFile(s.files || []);
                      const updatedLines = formatDateTimeLines(s.updated_at);
                      const createdLines = formatDateTimeLines(s.created_at);
                      const visibilityBadge = getVisibilityBadge(s.visibility);
                      const userCanManage = canManageSop(s);

                      return (
                        <tr key={s.id} className="table-row-compact">
                          <td className="px-4">
                            <div className="d-flex flex-column">
                              <div
                                className="font-weight-bold text-dark mb-1 title-clickable"
                                onClick={() => openView(s)}
                                style={{ cursor: "pointer" }}
                              >
                                {s.title || "Untitled SOP"}
                              </div>
                              {s.description && (
                                <small
                                  className="text-muted-modern text-truncate"
                                  style={{ maxWidth: "250px" }}
                                >
                                  {s.description}
                                </small>
                              )}
                            </div>
                          </td>
                          <td className="px-4">
                            <div className="category-main">
                              {getWingNameById(s)}
                            </div>
                          </td>
                          <td className="px-4">
                            <div className="category-sub">
                              {getSubwingNameById(s)}
                            </div>
                          </td>
                          <td className="px-4">
                            <div className="version-display">
                              <div className="version-number">
                                v{s.version || "1.0"}
                              </div>
                              <div className="version-date">
                                {createdLines.dateLine}
                              </div>
                            </div>
                          </td>
                          <td className="px-4">
                            <span
                              className="visibility-badge"
                              style={{
                                background: `${visibilityBadge.color}15`,
                                color: visibilityBadge.color,
                                border: `1px solid ${visibilityBadge.color}30`,
                              }}
                            >
                              <i
                                data-feather={visibilityBadge.icon}
                                style={{ width: "12px", height: "12px" }}
                              />
                              {visibilityBadge.label}
                            </span>
                          </td>
                          <td className="px-4">
                            {latestFile ? (
                              <div className="d-flex align-items-center gap-2">
                                <div
                                  className="file-icon-wrapper"
                                  style={{
                                    background: `${getFileIconColor(
                                      latestFile.doc_url || latestFile.file_url,
                                    )}15`,
                                  }}
                                >
                                  <i
                                    data-feather={getFileIcon(
                                      latestFile.doc_url || latestFile.file_url,
                                    )}
                                    style={{
                                      width: "20px",
                                      height: "20px",
                                      color: getFileIconColor(
                                        latestFile.doc_url ||
                                          latestFile.file_url,
                                      ),
                                    }}
                                  />
                                </div>
                                <div className="d-flex flex-column">
                                  <button
                                    className="file-preview-btn"
                                    onClick={() => openMediaViewer(latestFile)}
                                    style={{
                                      padding: "0.25rem 0.5rem",
                                      fontSize: "0.75rem",
                                    }}
                                  >
                                    <i
                                      data-feather="eye"
                                      style={{ width: "12px", height: "12px" }}
                                    />
                                    Preview
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <span className="text-muted-modern d-flex align-items-center">
                                <i
                                  data-feather="file"
                                  className="mr-2"
                                  style={{ width: "16px", height: "16px" }}
                                />
                                No file
                              </span>
                            )}
                          </td>
                          <td className="px-4">
                            <div className="d-flex action-buttons gap-2">
                              <button
                                className="action-btn action-btn-view"
                                onClick={() => openView(s)}
                                title="View Details"
                              >
                                <i
                                  data-feather="eye"
                                  style={{ width: "16px", height: "16px" }}
                                />
                              </button>

                              {userCanManage && (
                                <>
                                  <button
                                    className="action-btn action-btn-edit"
                                    onClick={() => openEdit(s)}
                                    title="Edit SOP"
                                  >
                                    <i
                                      data-feather="edit-2"
                                      style={{ width: "16px", height: "16px" }}
                                    />
                                  </button>
                                  <button
                                    className="action-btn action-btn-upload"
                                    onClick={() => openUpload(s)}
                                    title="Upload File"
                                  >
                                    <i
                                      data-feather="upload"
                                      style={{ width: "16px", height: "16px" }}
                                    />
                                  </button>
                                  <button
                                    className="action-btn action-btn-delete"
                                    onClick={() => openDelete(s)}
                                    title="Delete SOP"
                                  >
                                    <i
                                      data-feather="trash"
                                      style={{ width: "16px", height: "16px" }}
                                    />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} className="px-4 py-5">
                        <div className="empty-state">
                          <i
                            data-feather="file-text"
                            className="empty-state-icon"
                          />
                          <h4 className="mb-2">
                            {searchTerm ? "No matching SOPs" : "No SOPs Found"}
                          </h4>
                          <p className="text-muted-modern mb-4">
                            {searchTerm
                              ? `No SOPs match "${searchTerm}". Try a different search term.`
                              : userRole === 0 || userRole === 4
                                ? "No SOPs found in the system."
                                : "No SOPs are available for your current access level."}
                          </p>
                          {/* Show Create button only for Super Admin and HOD */}
                          {(userRole === 0 || userRole === 3) &&
                            !searchTerm && (
                              <button
                                className="btn btn-modern btn-modern-primary"
                                onClick={openCreate}
                              >
                                Create First SOP
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination controls */}
            {searchedSops.length > 0 && (
              <div className="d-flex align-items-center justify-content-center justify-content-md-between px-4 py-3 border-top">
                <span className="text-muted-modern d-md-block d-none">
                  Showing {(currentPage - 1) * itemsPerPage + 1} to{" "}
                  {Math.min(currentPage * itemsPerPage, searchedSops.length)} of{" "}
                  {searchedSops.length} entries
                </span>
                <div className="d-flex gap-2">
                  <button
                    className="btn btn-modern btn-modern-secondary btn-sm"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  <span
                    className="btn btn-modern btn-modern-primary btn-sm disabled"
                    style={{ opacity: 1, cursor: "default" }}
                  >
                    Page {currentPage} of {totalPages || 1}
                  </span>
                  <button
                    className="btn btn-modern btn-modern-secondary btn-sm"
                    disabled={currentPage === totalPages || totalPages === 0}
                    onClick={() =>
                      setCurrentPage((p) => Math.min(totalPages, p + 1))
                    }
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* SOP Timeline */
        <SopTimeline
          sops={filteredSops}
          onViewSop={openView}
          onUploadSop={openUpload}
        />
      )}

      {/* ---------- Create/Edit Modal ---------- */}
      {showCreate && (
        <>
          <div
            className="modal-backdrop fade show"
            style={{ zIndex: 1040 }}
          ></div>
          <div
            className="modern-modal"
            role="dialog"
            aria-modal="true"
            style={{ zIndex: 1050 }}
          >
            <div className="modal-padded">
              <div className="d-flex align-items-center justify-content-between mb-4">
                <div>
                  <h3 className="font-weight-bold mb-1">
                    {form.id ? "Edit SOP" : "Create SOP"}
                  </h3>
                  <p className="text-muted-modern mb-0">
                    {form.id
                      ? "Update the SOP details"
                      : "Fill in the details to create a new SOP"}
                  </p>
                </div>
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => setShowCreate(false)}
                >
                  <i
                    data-feather="x"
                    style={{ width: "20px", height: "20px" }}
                  />
                </button>
              </div>

              {opError && (
                <div
                  className="alert alert-danger d-flex align-items-center mb-4"
                  role="alert"
                >
                  <i data-feather="alert-circle" className="mr-2" />
                  {String(opError)}
                </div>
              )}

              <form onSubmit={handleSubmit}>
                <div className="modal-grid">
                  <div>
                    <div className="mb-4">
                      <h5 className="font-weight-bold mb-3 text-dark">
                        <i data-feather="file-text" className="mr-2" />
                        Basic Information
                      </h5>

                      <div className="mb-3">
                        <label className="form-label font-weight-bold">
                          SOP Title *
                        </label>
                        <input
                          className="form-control form-modern"
                          value={form.title}
                          onChange={(e) =>
                            setForm({ ...form, title: e.target.value })
                          }
                          required
                          placeholder="Enter SOP title"
                        />
                      </div>

                      {/* UPDATED: Removed version input, added checkbox for visibility */}
                      <div className="mb-3">
                        <div className="form-check">
                          <input
                            type="checkbox"
                            className="form-check-input"
                            id="visibleToAllHODs"
                            checked={form.visibleToAllHODs}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                visibleToAllHODs: e.target.checked,
                              })
                            }
                          />
                          <label
                            className="form-check-label"
                            htmlFor="visibleToAllHODs"
                          >
                            Make visible to all HODs
                          </label>
                        </div>
                        <small className="text-muted-modern d-block mt-1">
                          {form.visibleToAllHODs
                            ? "This SOP will be visible to HODs of all wings."
                            : "This SOP will only be visible to HODs of the selected wing."}
                        </small>
                      </div>
                    </div>

                    <div className="mb-4">
                      <h5 className="font-weight-bold mb-3 text-dark">
                        <i data-feather="folder" className="mr-2" />
                        Category
                      </h5>

                      <div className="mb-3">
                        <label className="form-label font-weight-bold">
                          Wing *
                        </label>
                        <select
                          className="form-control form-modern"
                          value={form.wing_id}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              wing_id: e.target.value,
                              subw_id: "",
                            })
                          }
                          required
                          disabled={userRole === 3 && !form.id} // HOD can't change wing for new SOPs
                        >
                          <option value="">Select a wing</option>
                          {availableWings.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name}
                            </option>
                          ))}
                        </select>
                        {userRole === 3 && !form.id && (
                          <small className="text-muted-modern">
                            As HOD, you can only create SOPs in your assigned
                            wing.
                          </small>
                        )}
                      </div>

                      <div className="mb-3">
                        <label className="form-label font-weight-bold">
                          Subwing *
                        </label>
                        <select
                          className="form-control form-modern"
                          value={form.subw_id}
                          onChange={(e) =>
                            setForm({ ...form, subw_id: e.target.value })
                          }
                          required
                          disabled={!form.wing_id}
                        >
                          <option value="">Select a subwing</option>
                          {(subwings[form.wing_id] || []).map((sw) => (
                            <option key={sw.id} value={sw.id}>
                              {sw.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="mb-4">
                      <h5 className="font-weight-bold mb-3 text-dark">
                        <i data-feather="upload" className="mr-2" />
                        File Attachment
                      </h5>

                      <div className="custom-file-upload mb-3">
                        <label className="custom-file-label">
                          <i
                            data-feather="upload-cloud"
                            style={{ width: "48px", height: "48px" }}
                          />
                          <div>
                            <div className="font-weight-bold">
                              Click to upload
                            </div>
                            <div className="text-muted-modern">
                              {form.id
                                ? "Upload a new file version"
                                : "Upload initial SOP file"}
                            </div>
                          </div>
                          <input
                            type="file"
                            onChange={(e) =>
                              setForm({
                                ...form,
                                file: e.target.files?.[0] || null,
                              })
                            }
                          />
                        </label>
                      </div>

                      {form.file && (
                        <div className="alert alert-info d-flex align-items-center">
                          <i data-feather="file" className="mr-2" />
                          <div>
                            <div className="font-weight-bold">
                              {form.file.name}
                            </div>
                            <div className="text-muted-modern small">
                              {(form.file.size / 1024 / 1024).toFixed(2)} MB
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger ml-auto"
                            onClick={() => setForm({ ...form, file: null })}
                          >
                            <i data-feather="x" />
                          </button>
                        </div>
                      )}

                      <div className="alert alert-light">
                        <small className="text-muted-modern">
                          <i data-feather="info" className="mr-2" />
                          Supported formats: PDF, DOC, DOCX, XLS, XLSX, PPT,
                          PPTX, TXT
                          <br />
                          Max file size: 10MB
                        </small>
                      </div>
                    </div>

                    <div className="d-flex justify-content-end gap-3 mt-4">
                      <button
                        type="button"
                        className="btn btn-modern btn-modern-secondary"
                        onClick={() => setShowCreate(false)}
                      >
                        <i data-feather="x" className="mr-2" />
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="btn btn-modern btn-modern-primary"
                        disabled={loadingOp}
                      >
                        {loadingOp ? (
                          <>
                            <i data-feather="loader" className="mr-2 spin" />
                            {form.id ? "Saving..." : "Creating..."}
                          </>
                        ) : (
                          <>
                            <i
                              data-feather={form.id ? "save" : "plus"}
                              className="mr-2"
                            />
                            {form.id ? "Update SOP" : "Create SOP"}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </>
      )}

      {/* ---------- View Modal (Read-only) ---------- */}
      {showView && activeSop && (
        <>
          <div
            className="modal-backdrop fade show"
            style={{ zIndex: 1040 }}
          ></div>
          <div
            className="modern-modal"
            role="dialog"
            aria-modal="true"
            style={{ zIndex: 1050, maxWidth: "900px" }}
          >
            {/* SOP Header */}
            <div className="sop-header">
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <h2 className="sop-title">{activeSop.title}</h2>
                  <div className="sop-meta">
                    <span className="sop-version">v{activeSop.version}</span>
                    {activeSop.created_at && (
                      <span className="sop-date">
                        Created: {formatDate(activeSop.created_at)}
                      </span>
                    )}
                    {activeSop.updated_at && (
                      <span className="sop-date">
                        Updated: {formatDate(activeSop.updated_at)}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-icon"
                  onClick={() => setShowView(false)}
                  style={{
                    background: "rgba(255, 255, 255, 0.2)",
                    border: "1px solid rgba(255, 255, 255, 0.3)",
                    color: "white",
                  }}
                >
                  <i
                    data-feather="x"
                    style={{ width: "20px", height: "20px" }}
                  />
                </button>
              </div>
            </div>

            <div className="modal-padded">
              {/* SOP Information Grid */}
              <div className="sop-info-grid">
                <div className="sop-info-item">
                  <div className="sop-info-label">Wing</div>
                  <div className="sop-info-value">
                    {getWingNameById(activeSop)}
                  </div>
                </div>
                <div className="sop-info-item">
                  <div className="sop-info-label">Subwing</div>
                  <div className="sop-info-value">
                    {getSubwingNameById(activeSop)}
                  </div>
                </div>
                <div className="sop-info-item">
                  <div className="sop-info-label">Visibility</div>
                  <div className="d-flex align-items-center gap-2">
                    {(() => {
                      const visibilityBadge = getVisibilityBadge(
                        activeSop.visibility,
                      );
                      return (
                        <span
                          className="visibility-badge"
                          style={{
                            background: `${visibilityBadge.color}15`,
                            color: visibilityBadge.color,
                            border: `1px solid ${visibilityBadge.color}30`,
                          }}
                        >
                          <i
                            data-feather={visibilityBadge.icon}
                            style={{ width: "12px", height: "12px" }}
                          />
                          {visibilityBadge.label}
                        </span>
                      );
                    })()}
                  </div>
                </div>
                <div className="sop-info-item">
                  <div className="sop-info-label">Files</div>
                  <div className="sop-info-value">
                    {filesList?.length || 0} files
                  </div>
                </div>
              </div>

              {/* SOP Description */}
              {activeSop.description && (
                <div className="mb-4">
                  <div className="section-title">
                    <i data-feather="file-text" />
                    Description
                  </div>
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <p
                      className="mb-0"
                      style={{ color: "#4b5563", lineHeight: 1.6 }}
                    >
                      {activeSop.description}
                    </p>
                  </div>
                </div>
              )}

              {/* Files Section */}
              <div>
                <div className="section-title">
                  <i data-feather="file" />
                  Files ({filesList?.length || 0})
                </div>

                {filesList && filesList.length > 0 ? (
                  <div className="file-list">
                    {filesList.map((file, index) => {
                      const versionNumber = filesList.length - index;
                      const fileDate =
                        file.created_at || file.timestamp
                          ? new Date(file.created_at || file.timestamp * 1000)
                          : new Date();
                      const dateLines = formatDateTimeLines(fileDate);
                      const fileIconColor = getFileIconColor(
                        file.doc_url || file.file_url,
                      );

                      return (
                        <div key={file.id} className="file-item">
                          <div className="file-item-main">
                            <div
                              className="file-icon-container"
                              style={{ background: `${fileIconColor}15` }}
                            >
                              <i
                                data-feather={getFileIcon(
                                  file.doc_url || file.file_url,
                                )}
                                style={{
                                  width: "20px",
                                  height: "20px",
                                  color: fileIconColor,
                                }}
                              />
                            </div>
                            <div className="file-details">
                              <div className="file-name">
                                {file.doc_name || `File ${index + 1}`}
                              </div>
                              <div className="file-meta">
                                <span className="file-version">
                                  v{versionNumber}.0
                                </span>
                                <span>{dateLines.dateLine}</span>
                                <span>{dateLines.timeLine}</span>
                                {index === 0 && (
                                  <span
                                    style={{
                                      background: "#d1fae5",
                                      color: "#065f46",
                                      padding: "0.125rem 0.5rem",
                                      borderRadius: "4px",
                                      fontSize: "0.7rem",
                                      fontWeight: "600",
                                    }}
                                  >
                                    Latest
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="file-actions">
                            <button
                              className="btn-icon btn-icon-view"
                              onClick={() => openMediaViewer(file)}
                              title="Preview"
                            >
                              <i
                                data-feather="eye"
                                style={{ width: "16px", height: "16px" }}
                              />
                            </button>
                            <button
                              className="btn-icon btn-icon-download"
                              onClick={() => downloadFile(file)}
                              title="Download"
                            >
                              <i
                                data-feather="download"
                                style={{ width: "16px", height: "16px" }}
                              />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="no-files">
                    <i data-feather="file" />
                    <p className="mb-0">No files uploaded yet</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* ---------- Upload Modal ---------- */}
      {showUpload && (
        <>
          <div
            className="modal-backdrop fade show"
            style={{ zIndex: 1040 }}
          ></div>
          <div
            className="modern-modal"
            role="dialog"
            aria-modal="true"
            style={{ zIndex: 1050, maxWidth: "600px" }}
          >
            <div className="modal-padded">
              <div className="d-flex align-items-center justify-content-between mb-4">
                <div>
                  <h3 className="font-weight-bold mb-1">Upload New Version</h3>
                  <p className="text-muted-modern mb-0">
                    Add a new file version to the SOP
                  </p>
                </div>
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => setShowUpload(false)}
                >
                  <i
                    data-feather="x"
                    style={{ width: "20px", height: "20px" }}
                  />
                </button>
              </div>

              {opError && (
                <div
                  className="alert alert-danger d-flex align-items-center mb-4"
                  role="alert"
                >
                  <i data-feather="alert-circle" className="mr-2" />
                  {String(opError)}
                </div>
              )}

              <form onSubmit={handleUpload}>
                <div className="mb-4">
                  <div className="custom-file-upload">
                    <label className="custom-file-label">
                      <i
                        data-feather="upload-cloud"
                        style={{ width: "64px", height: "64px" }}
                      />
                      <div>
                        <div className="font-weight-bold">
                          Drop files here or click to browse
                        </div>
                        <div className="text-muted-modern">
                          Max file size: 10MB
                        </div>
                      </div>
                      <input
                        type="file"
                        onChange={(e) =>
                          setForm({
                            ...form,
                            file: e.target.files?.[0] || null,
                          })
                        }
                        required
                      />
                    </label>
                  </div>

                  {form.file && (
                    <div className="alert alert-success mt-3 d-flex align-items-center">
                      <i
                        data-feather="check-circle"
                        className="mr-2 text-success"
                      />
                      <div>
                        <div className="font-weight-bold">{form.file.name}</div>
                        <div className="text-muted-modern small">
                          {(form.file.size / 1024 / 1024).toFixed(2)} MB
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger ml-auto"
                        onClick={() => setForm({ ...form, file: null })}
                      >
                        <i data-feather="x" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="mb-4">
                  <label className="form-label font-weight-bold mb-2">
                    File Title (Optional)
                  </label>
                  <input
                    className="form-control form-modern"
                    value={form.title}
                    onChange={(e) =>
                      setForm({ ...form, title: e.target.value })
                    }
                    placeholder="Enter a descriptive title for this file"
                  />
                  <div className="text-muted-modern small mt-2">
                    If left empty, the original filename will be used
                  </div>
                </div>

                <div className="alert alert-info">
                  <div className="d-flex align-items-center">
                    <i data-feather="info" className="mr-3" />
                    <div>
                      <strong>Note:</strong> This will create a new version
                      entry while keeping previous files accessible in the
                      history. The new file will become the latest version.
                    </div>
                  </div>
                </div>

                <div className="d-flex justify-content-end gap-3 mt-4">
                  <button
                    type="button"
                    className="btn btn-modern btn-modern-secondary"
                    onClick={() => setShowUpload(false)}
                  >
                    <i data-feather="x" className="mr-2" />
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-modern btn-modern-primary"
                    disabled={loadingOp || !form.file}
                  >
                    {loadingOp ? (
                      <>
                        <i data-feather="loader" className="mr-2 spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <i data-feather="upload" className="mr-2" />
                        Upload New Version
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </>
      )}

      {/* ---------- Delete Modal ---------- */}
      {showDelete && activeSop && (
        <>
          <div
            className="modal-backdrop fade show"
            style={{ zIndex: 1040 }}
          ></div>
          <div
            className="modern-modal"
            role="dialog"
            aria-modal="true"
            style={{ zIndex: 1050, maxWidth: "500px" }}
          >
            <div className="modal-padded">
              <div className="text-center mb-4">
                <div className="bg-red-100 text-red-600 rounded-full p-4 inline-flex mb-4">
                  <i
                    data-feather="trash-2"
                    style={{ width: "32px", height: "32px" }}
                  />
                </div>
                <h3 className="font-weight-bold mb-2">Delete SOP</h3>
                <p className="text-muted-modern">
                  This action cannot be undone
                </p>
              </div>

              <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
                <div className="d-flex">
                  <i
                    data-feather="alert-triangle"
                    className="text-red-500 mr-3"
                  />
                  <div>
                    <div className="font-weight-medium text-red-700 mb-1">
                      Warning
                    </div>
                    <div className="text-red-600">
                      You are about to delete "
                      <span className="font-weight-medium">
                        {activeSop.title}
                      </span>
                      " and all associated files ({filesList?.length || 0}{" "}
                      files).
                    </div>
                  </div>
                </div>
              </div>

              {opError && (
                <div className="alert alert-danger mb-4">
                  <i data-feather="alert-circle" className="mr-2" />
                  {String(opError)}
                </div>
              )}

              <div className="text-muted-modern mb-4">
                <div className="d-flex justify-content-between mb-2">
                  <span>SOP ID:</span>
                  <span className="font-weight-bold">#{activeSop.id}</span>
                </div>
                <div className="d-flex justify-content-between mb-2">
                  <span>Current Version:</span>
                  <span className="font-weight-bold">v{activeSop.version}</span>
                </div>
                <div className="d-flex justify-content-between mb-2">
                  <span>Total Files:</span>
                  <span className="font-weight-bold">
                    {filesList?.length || 0} files
                  </span>
                </div>
                <div className="d-flex justify-content-between">
                  <span>Created:</span>
                  <span className="font-weight-medium">
                    {activeSop.created_at
                      ? new Date(activeSop.created_at).toLocaleDateString()
                      : "—"}
                  </span>
                </div>
              </div>

              <div className="d-flex justify-content-end gap-3">
                <button
                  className="btn btn-modern btn-modern-secondary"
                  onClick={() => setShowDelete(false)}
                >
                  <i data-feather="x" className="mr-2" />
                  Cancel
                </button>
                <button
                  className="btn btn-modern"
                  style={{ background: "#ef4444", color: "white" }}
                  onClick={handleDelete}
                  disabled={loadingOp}
                >
                  {loadingOp ? (
                    <>
                      <i data-feather="loader" className="mr-2 spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <i data-feather="trash-2" className="mr-2" />
                      Delete Permanently
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ---------- Media Viewer ---------- */}
      <MediaViewer
        open={mediaViewerOpen}
        src={mediaViewerSrc}
        type={mediaViewerType}
        title={mediaViewerTitle}
        onClose={() => setMediaViewerOpen(false)}
      />
    </div>
  );
}
