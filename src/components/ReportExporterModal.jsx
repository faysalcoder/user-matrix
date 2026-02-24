// src/components/ReportExporterModal.jsx
import React, { useState, useEffect } from "react";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";

const ReportExporterModal = ({
  show,
  onClose,
  data,
  columnsConfig,
  systemName = "System",
  dateField = "created_at",
  defaultFilters = {},
}) => {
  // State for selected fields
  const [selectedFields, setSelectedFields] = useState([]);

  // State for export format
  const [exportFormat, setExportFormat] = useState("csv");

  // State for date range - DEFAULT SET TO MONTHLY
  const [dateRange, setDateRange] = useState("monthly");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [monthYear, setMonthYear] = useState("");
  const [year, setYear] = useState("");

  // State for loading
  const [loading, setLoading] = useState(false);

  // Initialize date values
  useEffect(() => {
    if (show) {
      const now = new Date();
      const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      const currentYear = now.getFullYear().toString();

      setMonthYear(currentMonth);
      setYear(currentYear);

      // Set default from/to dates for current month
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);

      setFromDate(formatDate(firstDay));
      setToDate(formatDate(lastDay));

      // Initialize selected fields with default columns
      if (columnsConfig && columnsConfig.length > 0) {
        const defaultSelected = columnsConfig
          .filter((col) => col.defaultSelected)
          .map((col) => col.key);
        setSelectedFields(defaultSelected);
      }
    }
  }, [show, columnsConfig]);

  const formatDate = (date) => {
    if (!date) return "";
    const d = new Date(date);
    const yy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yy}-${mm}-${dd}`;
  };

  const handleFieldToggle = (fieldKey) => {
    setSelectedFields((prev) => {
      if (prev.includes(fieldKey)) {
        return prev.filter((f) => f !== fieldKey);
      } else {
        return [...prev, fieldKey];
      }
    });
  };

  const handleSelectAll = () => {
    if (selectedFields.length === columnsConfig.length) {
      setSelectedFields([]);
    } else {
      setSelectedFields(columnsConfig.map((col) => col.key));
    }
  };

  const generateSerialNumber = (filteredData) => {
    // Group by month for SL No. reset
    const groupedByMonth = {};

    filteredData.forEach((item) => {
      if (item[dateField]) {
        const date = new Date(item[dateField]);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

        if (!groupedByMonth[monthKey]) {
          groupedByMonth[monthKey] = [];
        }
        groupedByMonth[monthKey].push({ ...item });
      } else {
        // If no date, put in a special group
        if (!groupedByMonth["no-date"]) {
          groupedByMonth["no-date"] = [];
        }
        groupedByMonth["no-date"].push({ ...item });
      }
    });

    // Sort each group by date and assign SL No.
    Object.keys(groupedByMonth).forEach((monthKey) => {
      if (monthKey !== "no-date") {
        groupedByMonth[monthKey].sort(
          (a, b) => new Date(a[dateField]) - new Date(b[dateField]),
        );
      }

      groupedByMonth[monthKey].forEach((item, index) => {
        item._serialNo = index + 1;
      });
    });

    // Flatten back to array
    const result = [];
    Object.keys(groupedByMonth).forEach((monthKey) => {
      result.push(...groupedByMonth[monthKey]);
    });

    return result;
  };

  // Helper function to extract value from nested object/array
  const extractValue = (item, key) => {
    // Special handling for assigned_to_users array
    if (key === "assigned_to_users") {
      if (item[key] && Array.isArray(item[key])) {
        // Extract names from assigned_to_users array
        return item[key]
          .map((u) => u.name || u.email || `User #${u.id}`)
          .join(", ");
      }
      return "";
    }

    // Special handling for location_name (from nested location object)
    if (key === "location_name") {
      if (item.location && item.location.name) {
        return item.location.name;
      }
      return item[key] || "";
    }

    // Special handling for location_address (from nested location object)
    if (key === "location_address") {
      if (item.location && item.location.address) {
        return item.location.address;
      }
      return item[key] || "";
    }

    // For all other keys, return the value directly
    return item[key] || "";
  };

  const filterDataByDateRange = (data) => {
    if (!data || !Array.isArray(data) || data.length === 0) return [];

    let filtered = [...data];

    // Apply date range filter
    if (dateRange === "custom" && fromDate && toDate) {
      const startDate = new Date(fromDate);
      startDate.setHours(0, 0, 0, 0);
      const endDate = new Date(toDate);
      endDate.setHours(23, 59, 59, 999);

      filtered = filtered.filter((item) => {
        if (!item[dateField]) return false;
        const itemDate = new Date(item[dateField]);
        return itemDate >= startDate && itemDate <= endDate;
      });
    } else if (dateRange === "monthly" && monthYear) {
      const [year, month] = monthYear.split("-").map(Number);
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0);
      endDate.setHours(23, 59, 59, 999);

      filtered = filtered.filter((item) => {
        if (!item[dateField]) return false;
        const itemDate = new Date(item[dateField]);
        return itemDate >= startDate && itemDate <= endDate;
      });
    } else if (dateRange === "yearly" && year) {
      const startDate = new Date(year, 0, 1);
      const endDate = new Date(year, 11, 31);
      endDate.setHours(23, 59, 59, 999);

      filtered = filtered.filter((item) => {
        if (!item[dateField]) return false;
        const itemDate = new Date(item[dateField]);
        return itemDate >= startDate && itemDate <= endDate;
      });
    }
    // If dateRange is "all", don't filter by date

    return filtered;
  };

  const exportToCSV = (data, columns, filename) => {
    try {
      // Prepare CSV content
      const headers = columns.map((col) => {
        if (col === "_serialNo") return "SL No.";
        const columnConfig = columnsConfig.find((c) => c.key === col);
        return columnConfig?.label || col;
      });

      const csvRows = data.map((row) => {
        return columns.map((col) => {
          let value = "";

          // Handle serial number
          if (col === "_serialNo") {
            value = row._serialNo || "";
          } else {
            // Use extractValue helper for all other columns
            value = extractValue(row, col);
          }

          // Handle date formatting
          if (
            col.includes("date") ||
            col.includes("time") ||
            col.includes("_at")
          ) {
            if (value) {
              try {
                const date = new Date(value);
                value =
                  date.toLocaleDateString() + " " + date.toLocaleTimeString();
              } catch (e) {
                // Keep original value if date parsing fails
              }
            }
          }

          // Handle null/undefined
          if (value === null || value === undefined) return "";

          // Escape quotes and wrap in quotes if contains comma
          const stringValue = String(value);
          if (
            stringValue.includes(",") ||
            stringValue.includes('"') ||
            stringValue.includes("\n")
          ) {
            return `"${stringValue.replace(/"/g, '""')}"`;
          }
          return stringValue;
        });
      });

      // Combine headers and rows
      const csvContent = [
        headers.join(","),
        ...csvRows.map((row) => row.join(",")),
      ].join("\n");

      // Create blob and download
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      saveAs(blob, `${filename}.csv`);
    } catch (error) {
      console.error("CSV export error:", error);
      throw error;
    }
  };

  const exportToExcel = (data, columns, filename) => {
    try {
      // Prepare data for Excel
      const excelData = data.map((row) => {
        const excelRow = {};
        columns.forEach((col) => {
          let value = "";

          // Handle serial number
          if (col === "_serialNo") {
            value = row._serialNo || "";
          } else {
            // Use extractValue helper for all other columns
            value = extractValue(row, col);
          }

          // Handle date formatting for Excel
          if (
            col.includes("date") ||
            col.includes("time") ||
            col.includes("_at")
          ) {
            if (value) {
              try {
                const date = new Date(value);
                // Excel prefers ISO string
                value = date.toISOString();
              } catch (e) {
                // Keep original value if date parsing fails
              }
            }
          }

          const columnConfig = columnsConfig.find((c) => c.key === col);
          const columnName =
            col === "_serialNo" ? "SL No." : columnConfig?.label || col;
          excelRow[columnName] =
            value === null || value === undefined ? "" : value;
        });
        return excelRow;
      });

      // Create worksheet and workbook
      const worksheet = XLSX.utils.json_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Report");

      // Auto-size columns
      const ws = workbook.Sheets["Report"];
      const range = XLSX.utils.decode_range(ws["!ref"]);
      for (let C = range.s.c; C <= range.e.c; ++C) {
        const address = XLSX.utils.encode_col(C) + "1";
        if (!ws[address]) continue;
        ws[address].s = { font: { bold: true } };

        // Set column width
        const maxWidth = excelData.reduce((w, r) => {
          const cellValue = Object.values(r)[C];
          const length = cellValue ? String(cellValue).length : 0;
          return Math.max(w, length);
        }, 10);
        ws["!cols"] = ws["!cols"] || [];
        ws["!cols"][C] = { wch: Math.min(maxWidth + 2, 50) };
      }

      // Generate Excel file
      const excelBuffer = XLSX.write(workbook, {
        bookType: "xlsx",
        type: "array",
      });
      const blob = new Blob([excelBuffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      saveAs(blob, `${filename}.xlsx`);
    } catch (error) {
      console.error("Excel export error:", error);
      throw error;
    }
  };

  const handleExport = async () => {
    if (selectedFields.length === 0) {
      alert("Please select at least one field to export.");
      return;
    }

    if (!data || data.length === 0) {
      alert("No data available to export.");
      return;
    }

    setLoading(true);

    try {
      // Filter data by date range
      let dataToExport = filterDataByDateRange(data);

      if (dataToExport.length === 0) {
        alert(
          "No data found for the selected date range. Try changing your date range or select 'All Time'.",
        );
        setLoading(false);
        return;
      }

      // Generate serial numbers (always add SL No. for helpdesk)
      let exportColumns = [...selectedFields];
      if (systemName.toLowerCase().includes("helpdesk")) {
        dataToExport = generateSerialNumber(dataToExport);
        if (!exportColumns.includes("_serialNo")) {
          exportColumns.unshift("_serialNo");
        }
      }

      // Prepare filename
      const timestamp = new Date()
        .toISOString()
        .slice(0, 19)
        .replace(/:/g, "-");
      let datePart = "";

      if (dateRange === "all") {
        datePart = "all-time";
      } else if (dateRange === "monthly") {
        datePart = monthYear || "monthly";
      } else if (dateRange === "yearly") {
        datePart = year || "yearly";
      } else if (dateRange === "custom") {
        datePart =
          fromDate && toDate ? `${fromDate}_to_${toDate}` : "custom-range";
      }

      const filename = `${systemName}_Report_${datePart}_${timestamp}`;

      // Export based on format
      if (exportFormat === "csv") {
        exportToCSV(dataToExport, exportColumns, filename);
      } else {
        exportToExcel(dataToExport, exportColumns, filename);
      }

      onClose();
    } catch (error) {
      console.error("Export error:", error);
      alert(`Error generating report: ${error.message || "Please try again."}`);
    } finally {
      setLoading(false);
    }
  };

  if (!show) return null;

  return (
    <div
      className="modal fade show"
      style={{
        display: "block",
        backgroundColor: "rgba(0,0,0,0.5)",
        zIndex: 1050,
      }}
      tabIndex="-1"
      role="dialog"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-dialog modal-lg modal-dialog-centered"
        role="document"
      >
        <div className="modal-content">
          <div className="modal-header bg-primary text-white">
            <h5 className="modal-title" style={{ color: "white" }}>
              Export {systemName} Report
            </h5>
            <button
              type="button"
              className="btn-close btn-close-white"
              onClick={onClose}
              disabled={loading}
            ></button>
          </div>

          <div
            className="modal-body"
            style={{ maxHeight: "70vh", overflowY: "auto" }}
          >
            {/* Date Range Selection */}
            <div className="mb-4">
              <h6 className="mb-3">Select Date Range</h6>
              <div className="row g-3">
                <div className="col-md-4">
                  <select
                    className="form-select"
                    value={dateRange}
                    onChange={(e) => setDateRange(e.target.value)}
                    disabled={loading}
                  >
                    <option value="all">All Time</option>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                    <option value="custom">Custom Date Range</option>
                  </select>
                </div>

                {dateRange === "monthly" && (
                  <div className="col-md-8">
                    <input
                      type="month"
                      className="form-control"
                      value={monthYear}
                      onChange={(e) => setMonthYear(e.target.value)}
                      disabled={loading}
                    />
                  </div>
                )}

                {dateRange === "yearly" && (
                  <div className="col-md-8">
                    <input
                      type="number"
                      className="form-control"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      min="2000"
                      max="2100"
                      placeholder="Enter year"
                      disabled={loading}
                    />
                  </div>
                )}

                {dateRange === "custom" && (
                  <>
                    <div className="col-md-4">
                      <label className="form-label small">From Date</label>
                      <input
                        type="date"
                        className="form-control"
                        value={fromDate}
                        onChange={(e) => setFromDate(e.target.value)}
                        disabled={loading}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small">To Date</label>
                      <input
                        type="date"
                        className="form-control"
                        value={toDate}
                        onChange={(e) => setToDate(e.target.value)}
                        disabled={loading}
                      />
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Column Selection */}
            <div className="mb-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h6 className="mb-0">Select Columns to Export</h6>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  onClick={handleSelectAll}
                  disabled={loading}
                >
                  {selectedFields.length === columnsConfig?.length
                    ? "Deselect All"
                    : "Select All"}
                </button>
              </div>

              <div className="row">
                {columnsConfig?.map((column) => (
                  <div className="col-md-4 mb-2" key={column.key}>
                    <div className="form-check">
                      <input
                        type="checkbox"
                        className="form-check-input"
                        id={`field-${column.key}`}
                        checked={selectedFields.includes(column.key)}
                        onChange={() => handleFieldToggle(column.key)}
                        disabled={loading}
                      />
                      <label
                        className="form-check-label"
                        htmlFor={`field-${column.key}`}
                        style={{ cursor: "pointer" }}
                      >
                        {column.label}
                        {column.required && (
                          <span className="text-danger ms-1">*</span>
                        )}
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Export Format */}
            <div className="mb-4">
              <h6 className="mb-3">Export Format</h6>
              <div className="d-flex gap-3">
                <div className="form-check">
                  <input
                    type="radio"
                    className="form-check-input"
                    id="format-csv"
                    value="csv"
                    checked={exportFormat === "csv"}
                    onChange={(e) => setExportFormat(e.target.value)}
                    disabled={loading}
                  />
                  <label className="form-check-label" htmlFor="format-csv">
                    CSV (Compatible with Excel)
                  </label>
                </div>
                <div className="form-check">
                  <input
                    type="radio"
                    className="form-check-input"
                    id="format-excel"
                    value="excel"
                    checked={exportFormat === "excel"}
                    onChange={(e) => setExportFormat(e.target.value)}
                    disabled={loading}
                  />
                  <label className="form-check-label" htmlFor="format-excel">
                    Excel (XLSX Format)
                  </label>
                </div>
              </div>
            </div>

            {/* Preview Info */}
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
              onClick={handleExport}
              disabled={loading || selectedFields.length === 0}
            >
              {loading ? (
                <>
                  <span
                    className="spinner-border spinner-border-sm me-2"
                    role="status"
                    aria-hidden="true"
                  ></span>
                  Generating Report...
                </>
              ) : (
                `Export ${exportFormat.toUpperCase()} Report`
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportExporterModal;
