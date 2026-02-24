// src/pages/ManageSops.jsx
import React, { useEffect, useMemo, useState } from "react";
import useSops from "../hooks/useSops";
import feather from "feather-icons";
import MediaViewer from "../components/MediaViewer";

export default function ManageSops() {
  const {
    sops,
    total,
    loadingList,
    fetchSops,
    createSop,
    updateSop,
    deleteSop,
    fetchSopFiles,
    uploadFileToSop,
    wings,
    fetchWings,
    subwings,
    fetchSubwings,
  } = useSops();

  // UI & form state
  const [pageParams] = useState({ limit: 25, offset: 0 });
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [showView, setShowView] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

  // Updated form state: removed version, visibility is now checkbox
  const [form, setForm] = useState({
    id: null,
    title: "",
    wing_id: "",
    subw_id: "",
    visibleToAllHODs: true, // Checkbox state: true = common, false = hod
    file: null,
  });

  const [activeSop, setActiveSop] = useState(null);
  const [filesList, setFilesList] = useState([]);
  const [loadingOp, setLoadingOp] = useState(false);
  const [opError, setOpError] = useState(null);

  // Media Viewer state
  const [mediaViewerOpen, setMediaViewerOpen] = useState(false);
  const [mediaViewerSrc, setMediaViewerSrc] = useState("");
  const [mediaViewerType, setMediaViewerType] = useState("");
  const [mediaViewerTitle, setMediaViewerTitle] = useState("");

  // Initial load
  useEffect(() => {
    fetchSops({ limit: pageParams.limit, offset: pageParams.offset });
    fetchWings();
    feather.replace();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    feather.replace();
  }, [sops, showCreate, showView, showUpload, showDelete]);

  useEffect(() => {
    if (form.wing_id) fetchSubwings(form.wing_id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.wing_id]);

  const resetForm = () =>
    setForm({
      id: null,
      title: "",
      wing_id: "",
      subw_id: "",
      visibleToAllHODs: true, // Default to visible to all HODs
      file: null,
    });

  const openCreate = () => {
    resetForm();
    setOpError(null);
    setShowCreate(true);
  };

  // Updated: Map visibility to checkbox state
  const openEdit = (sop) => {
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

  const openView = async (sop) => {
    setActiveSop(sop);
    setOpError(null);
    try {
      const files = await fetchSopFiles(sop.id);
      // Sort files by creation date (latest to oldest)
      const sortedFiles = (files || []).sort((a, b) => {
        const dateA = new Date(a.created_at || a.timestamp || 0);
        const dateB = new Date(b.created_at || b.timestamp || 0);
        return dateB - dateA; // Changed to dateB - dateA for latest first
      });
      setFilesList(sortedFiles);
    } catch (e) {
      // fallback to what came with the sop
      const sortedFiles = (sop.files || []).sort((a, b) => {
        const dateA = new Date(a.created_at || a.timestamp || 0);
        const dateB = new Date(b.created_at || b.timestamp || 0);
        return dateB - dateA; // Changed to dateB - dateA for latest first
      });
      setFilesList(sortedFiles);
    }
    setShowView(true);
  };

  const openUpload = (sop) => {
    setForm({ ...form, id: sop.id, title: "" });
    setOpError(null);
    setShowUpload(true);
  };

  const openDelete = (sop) => {
    setActiveSop(sop);
    setOpError(null);
    setShowDelete(true);
  };

  // Open Media Viewer
  const openMediaViewer = (file) => {
    if (!file) return;

    const fileUrl = file.doc_url || file.file_url;
    if (!fileUrl) return;

    // Determine file type from extension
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

  // Submit create / update - Updated: Convert checkbox to visibility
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
      await fetchSops({ limit: pageParams.limit, offset: pageParams.offset });
    } catch (err) {
      setOpError(err?.message || String(err));
    } finally {
      setLoadingOp(false);
    }
  };

  // Delete
  const handleDelete = async () => {
    if (!activeSop) return;
    setLoadingOp(true);
    setOpError(null);
    try {
      await deleteSop(activeSop.id);
      setShowDelete(false);
      setActiveSop(null);
      await fetchSops({ limit: pageParams.limit, offset: pageParams.offset });
    } catch (err) {
      setOpError(err?.message || String(err));
    } finally {
      setLoadingOp(false);
    }
  };

  // Upload file for existing sop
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
      await fetchSops({ limit: pageParams.limit, offset: pageParams.offset });
    } catch (err) {
      setOpError(err?.message || String(err));
    } finally {
      setLoadingOp(false);
    }
  };

  const filtered = useMemo(() => {
    if (!search) return sops;
    const q = search.toLowerCase();
    return (sops || []).filter(
      (s) =>
        (s.title || "").toLowerCase().includes(q) ||
        String(s.id || "").includes(q) ||
        (s.wing?.name || "").toLowerCase().includes(q) ||
        (s.subwing?.name || "").toLowerCase().includes(q),
    );
  }, [sops, search]);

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

  // Get latest file (most recent by date)
  const getLatestFile = (files) => {
    if (!files || !files.length) return null;
    return files.reduce((latest, file) => {
      const latestDate = new Date(latest.created_at || latest.timestamp || 0);
      const fileDate = new Date(file.created_at || file.timestamp || 0);
      return fileDate > latestDate ? file : latest;
    });
  };

  // Visibility options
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

  // Calculate version numbers for history - v1.0, v2.0, v3.0, etc. (latest to oldest)
  const getVersionHistory = (files, sopVersion) => {
    if (!files || files.length === 0) return [];

    // Sort files by creation date (latest to oldest)
    const sortedFiles = [...files].sort((a, b) => {
      const dateA = new Date(a.created_at || a.timestamp || 0);
      const dateB = new Date(b.created_at || b.timestamp || 0);
      return dateB - dateA; // Latest first
    });

    // Calculate total files count
    const totalFiles = sortedFiles.length;

    // Assign version numbers: latest gets sopVersion, then count down
    return sortedFiles.map((file, index) => {
      // For the latest file (first index), use the SOP's version from data
      // For older files, decrement by 1 for each step back
      let versionNumber;
      if (index === 0) {
        // Latest file - use the SOP version from data
        versionNumber = sopVersion || `${totalFiles}.0`;
      } else {
        // Older files - count down from sopVersion
        // Try to parse sopVersion as a number
        const baseVersion = parseFloat(sopVersion) || totalFiles;
        versionNumber = `${baseVersion - index}.0`;
      }

      // Ensure version has "v" prefix
      const versionDisplay = versionNumber.startsWith("v")
        ? versionNumber
        : `v${versionNumber}`;

      return {
        ...file,
        version: versionDisplay,
        versionNumber: parseFloat(versionNumber),
        isLatest: index === 0, // First item is latest
        isOldest: index === totalFiles - 1, // Last item is oldest
      };
    });
  };

  return (
    <div className="container-fluid px-3 px-md-4">
      {/* Modern Minimal CSS */}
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
          border-radius: 12px;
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
            position:absolute;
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
        }
        
        .search-modern input {
          padding-left: 2.5rem;
          border-radius: 8px;
          border: 1px solid var(--border);
          transition: all 0.3s ease;
        }
        
        .search-modern input:focus {
          border-color: var(--primary);
          box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.1);
        }
        
        .search-modern i {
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
          <h1 className="text-title mb-1">Standard Operating Procedures</h1>
          <p className="text-muted-modern mb-0">
            Create, manage, and organize all SOPs with version control
          </p>
        </div>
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
      </div>

      {/* Search Bar */}
      <div className="modern-card mb-5">
        <div className="modern-card-body py-3">
          <div className="row align-items-center">
            <div className="col-md-8 mb-3 mb-md-0">
              <div className="search-modern">
                <i
                  data-feather="search"
                  style={{
                    width: "18px",
                    height: "18px",
                    position: "absolute",
                    left: "0.75rem",
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "#9ca3af",
                    pointerEvents: "none",
                  }}
                />
                <input
                  className="form-control"
                  placeholder="Search SOPs by title, ID, wing, or subwing..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="col-md-4">
              <div className="d-flex align-items-center justify-content-between">
                <div className="text-muted-modern">
                  <span className="font-weight-bold text-dark">
                    {total || 0}
                  </span>{" "}
                  SOPs total
                </div>
                <div className="text-muted-modern">
                  {filtered?.length || 0} shown
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SOPs Table */}
      <div className="modern-card">
        <div className="modern-card-header d-flex align-items-center justify-content-between py-3">
          <div>
            <h6 className="mb-0 font-weight-bold text-dark">All SOPs</h6>
            {loadingList && (
              <span className="text-muted-modern ml-2">
                <i
                  data-feather="loader"
                  className="mr-1"
                  style={{
                    width: "14px",
                    height: "14px",
                    animation: "spin 1s linear infinite",
                  }}
                />
                Loading...
              </span>
            )}
          </div>
          <button
            className="btn btn-modern btn-modern-secondary btn-sm"
            onClick={() =>
              fetchSops({ limit: pageParams.limit, offset: pageParams.offset })
            }
          >
            <i
              data-feather="refresh-cw"
              style={{ width: "14px", height: "14px" }}
            />
          </button>
        </div>

        <div className="modern-card-body p-0">
          <div className="table-responsive">
            <table className="modern-table">
              <thead>
                <tr>
                  <th style={{ width: 80 }} className="px-4">
                    ID
                  </th>
                  <th className="px-4">Title</th>
                  <th style={{ width: 140 }} className="px-4">
                    Category
                  </th>
                  <th style={{ width: 100 }} className="px-4">
                    Version
                  </th>
                  <th style={{ width: 120 }} className="px-4">
                    Visibility
                  </th>
                  <th style={{ width: 200 }} className="px-4">
                    Latest File
                  </th>
                  <th style={{ width: 140 }} className="px-4">
                    Updated
                  </th>
                  <th style={{ width: 160 }} className="px-4">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {loadingList ? (
                  Array.from({ length: 5 }).map((_, index) => (
                    <tr key={index} className="table-row-compact">
                      <td className="px-4">
                        <div
                          className="skeleton"
                          style={{ height: "24px", width: "40px" }}
                        ></div>
                      </td>
                      <td className="px-4">
                        <div
                          className="skeleton"
                          style={{ height: "24px", width: "200px" }}
                        ></div>
                      </td>
                      <td className="px-4">
                        <div
                          className="skeleton"
                          style={{ height: "24px", width: "120px" }}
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
                          style={{ height: "24px", width: "150px" }}
                        ></div>
                      </td>
                      <td className="px-4">
                        <div
                          className="skeleton"
                          style={{ height: "24px", width: "120px" }}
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
                ) : filtered && filtered.length ? (
                  filtered.map((s) => {
                    const latestFile = getLatestFile(s.files || []);
                    const updatedAt = s.updated_at || s.updatedAt;
                    const createdLines = formatDateTimeLines(s.created_at);
                    const updatedLines = formatDateTimeLines(updatedAt);
                    const visibilityBadge = getVisibilityBadge(s.visibility);

                    return (
                      <tr key={s.id} className="table-row-compact">
                        <td className="px-4">
                          <div className="font-weight-bold text-primary">
                            #{s.id}
                          </div>
                        </td>
                        <td className="px-4">
                          <div className="d-flex flex-column">
                            <div className="font-weight-bold text-dark mb-1">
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
                          <div className="category-display">
                            <div className="category-main">
                              {s.wing?.name || "—"}
                            </div>
                            <div className="category-sub">
                              {s.subwing?.name || "No subwing"}
                            </div>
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
                                  background: `${getFileIconColor(latestFile.doc_url || latestFile.file_url)}15`,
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
                                      latestFile.doc_url || latestFile.file_url,
                                    ),
                                  }}
                                />
                              </div>
                              <div className="d-flex flex-column">
                                <button
                                  className="file-preview-btn "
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
                          <div className="dt-compact">
                            <div className="dt-date">
                              {updatedLines.dateLine}
                            </div>
                            <div className="dt-time">
                              {updatedLines.timeLine}
                            </div>
                          </div>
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
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="px-4 py-5">
                      <div className="empty-state">
                        <i
                          data-feather="file-text"
                          className="empty-state-icon"
                        />
                        <h4 className="mb-2">No SOPs Found</h4>
                        <p className="text-muted-modern mb-4">
                          {search
                            ? "Try adjusting your search terms"
                            : "Get started by creating your first SOP"}
                        </p>
                        {!search && (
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
        </div>
      </div>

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
                        >
                          <option value="">Select a wing</option>
                          {(wings || []).map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name}
                            </option>
                          ))}
                        </select>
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

      {/* ---------- View Modal ---------- */}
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
            <div className="modal-padded">
              <div className="d-flex align-items-center justify-content-between mb-4">
                <div className="d-flex align-items-center">
                  <div className="bg-indigo-50 text-indigo-600 rounded-lg p-3 mr-4">
                    <i
                      data-feather="file-text"
                      style={{ width: "32px", height: "32px" }}
                    />
                  </div>
                  <div>
                    <h3 className="font-weight-bold mb-1">{activeSop.title}</h3>
                    <div className="d-flex align-items-center gap-3 text-muted-modern">
                      <span>ID: #{activeSop.id}</span>
                      <span
                        className="version-display"
                        style={{ padding: "0.25rem 0.5rem" }}
                      >
                        <div className="version-number">
                          v{activeSop.version}
                        </div>
                      </span>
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
                </div>
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => setShowView(false)}
                >
                  <i
                    data-feather="x"
                    style={{ width: "20px", height: "20px" }}
                  />
                </button>
              </div>

              <div className="modal-grid">
                <div>
                  <div className="modern-card mb-4">
                    <div className="modern-card-header py-3">
                      <h6 className="m-0 font-weight-bold text-dark">
                        <i data-feather="info" className="mr-2" />
                        SOP Information
                      </h6>
                    </div>
                    <div className="modern-card-body">
                      <div className="row mb-3">
                        <div className="col-6">
                          <div className="text-muted-modern small mb-1">ID</div>
                          <div className="font-weight-bold">
                            #{activeSop.id}
                          </div>
                        </div>
                        <div className="col-6">
                          <div className="text-muted-modern small mb-1">
                            Version
                          </div>
                          <div className="font-weight-bold">
                            v{activeSop.version}
                          </div>
                        </div>
                      </div>

                      <div className="row mb-3">
                        <div className="col-6">
                          <div className="text-muted-modern small mb-1">
                            Wing
                          </div>
                          <div className="font-weight-medium d-flex align-items-center">
                            {activeSop.wing?.name || "—"}
                          </div>
                        </div>
                        <div className="col-6">
                          <div className="text-muted-modern small mb-1">
                            Subwing
                          </div>
                          <div className="font-weight-medium d-flex align-items-center">
                            {activeSop.subwing?.name || "—"}
                          </div>
                        </div>
                      </div>

                      <div className="row">
                        <div className="col-6">
                          <div className="text-muted-modern small mb-1">
                            Created
                          </div>
                          <div className="font-weight-medium">
                            {activeSop.created_at
                              ? new Date(activeSop.created_at).toLocaleString()
                              : "—"}
                          </div>
                        </div>
                        <div className="col-6">
                          <div className="text-muted-modern small mb-1">
                            Last Updated
                          </div>
                          <div className="font-weight-medium">
                            {activeSop.updated_at
                              ? new Date(activeSop.updated_at).toLocaleString()
                              : "—"}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="modern-card mb-4">
                    <div className="modern-card-header py-3 d-flex justify-content-between align-items-center">
                      <h6 className="m-0 font-weight-bold text-dark">
                        <i data-feather="file" className="mr-2" />
                        Version History ({filesList?.length || 0})
                      </h6>
                      <button
                        className="btn btn-sm btn-modern btn-modern-primary"
                        onClick={() => {
                          setShowView(false);
                          setTimeout(() => openUpload(activeSop), 100);
                        }}
                      >
                        <i data-feather="upload" className="mr-1" />
                        Upload New
                      </button>
                    </div>
                    <div
                      className="modern-card-body"
                      style={{ maxHeight: "300px", overflowY: "auto" }}
                    >
                      {filesList && filesList.length > 0 ? (
                        <div>
                          {getVersionHistory(filesList, activeSop.version).map(
                            (f, index) => {
                              const fileDate =
                                f.created_at || f.timestamp
                                  ? new Date(f.created_at || f.timestamp * 1000)
                                  : new Date();
                              const dateLines = formatDateTimeLines(fileDate);

                              return (
                                <div
                                  key={f.id}
                                  className="version-history-item"
                                >
                                  <div className="version-history-info">
                                    <div
                                      className="file-icon-wrapper"
                                      style={{
                                        background: `${getFileIconColor(f.doc_url || f.file_url)}15`,
                                        minWidth: "40px",
                                      }}
                                    >
                                      <i
                                        data-feather={getFileIcon(
                                          f.doc_url || f.file_url,
                                        )}
                                        style={{
                                          width: "20px",
                                          height: "20px",
                                          color: getFileIconColor(
                                            f.doc_url || f.file_url,
                                          ),
                                        }}
                                      />
                                    </div>
                                    <div className="version-history-details">
                                      <div className="d-flex align-items-center gap-2">
                                        <span className="version-history-version">
                                          {f.version || `v${index + 1}.0`}
                                        </span>
                                        {f.isLatest && (
                                          <span
                                            className="badge-modern"
                                            style={{
                                              background: "#d1fae5",
                                              color: "#065f46",
                                              fontSize: "0.65rem",
                                              padding: "0.125rem 0.375rem",
                                            }}
                                          >
                                            Latest
                                          </span>
                                        )}
                                        {f.isOldest && (
                                          <span
                                            className="badge-modern"
                                            style={{
                                              background: "#fef3c7",
                                              color: "#92400e",
                                              fontSize: "0.65rem",
                                              padding: "0.125rem 0.375rem",
                                            }}
                                          >
                                            Oldest
                                          </span>
                                        )}
                                      </div>
                                      <div className="version-history-date">
                                        {dateLines.dateLine} •{" "}
                                        {dateLines.timeLine}
                                      </div>
                                      <div
                                        className="font-weight-medium mt-1"
                                        style={{ fontSize: "0.875rem" }}
                                      >
                                        {f.doc_name || `File ${index + 1}`}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="d-flex gap-2">
                                    <button
                                      className="file-preview-btn"
                                      onClick={() => openMediaViewer(f)}
                                      title="Preview"
                                      style={{ padding: "0.375rem" }}
                                    >
                                      <i
                                        data-feather="eye"
                                        style={{
                                          width: "14px",
                                          height: "14px",
                                        }}
                                      />
                                    </button>
                                    <a
                                      href={f.doc_url || f.file_url}
                                      download
                                      className="file-preview-btn"
                                      title="Download"
                                      style={{ padding: "0.375rem" }}
                                    >
                                      <i
                                        data-feather="download"
                                        style={{
                                          width: "14px",
                                          height: "14px",
                                        }}
                                      />
                                    </a>
                                  </div>
                                </div>
                              );
                            },
                          )}
                        </div>
                      ) : (
                        <div className="text-center py-4">
                          <i
                            data-feather="file"
                            className="display-4 text-muted mb-3"
                          />
                          <p className="text-muted-modern">
                            No files uploaded yet
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="modern-card">
                    <div className="modern-card-header py-3">
                      <h6 className="m-0 font-weight-bold text-dark">
                        <i data-feather="zap" className="mr-2" />
                        Quick Actions
                      </h6>
                    </div>
                    <div className="modern-card-body">
                      <div className="d-grid gap-2">
                        <button
                          className="btn btn-modern btn-modern-secondary d-flex align-items-center justify-content-center"
                          onClick={() => {
                            setShowView(false);
                            setTimeout(() => openEdit(activeSop), 100);
                          }}
                        >
                          <i data-feather="edit-2" className="mr-2" />
                          Edit SOP Details
                        </button>
                        <button
                          className="btn btn-modern btn-modern-primary d-flex align-items-center justify-content-center"
                          onClick={() => {
                            setShowView(false);
                            setTimeout(() => openUpload(activeSop), 100);
                          }}
                        >
                          <i data-feather="upload" className="mr-2" />
                          Upload New Version
                        </button>
                        <button
                          className="btn btn-modern d-flex align-items-center justify-content-center"
                          style={{
                            background: "#fee2e2",
                            color: "#991b1b",
                            borderColor: "#fecaca",
                          }}
                          onClick={() => {
                            setShowView(false);
                            setTimeout(() => openDelete(activeSop), 100);
                          }}
                        >
                          <i data-feather="trash" className="mr-2" />
                          Delete SOP
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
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
