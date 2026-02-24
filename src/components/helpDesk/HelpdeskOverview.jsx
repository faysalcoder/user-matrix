import React, { useRef, useEffect, useState, useMemo } from "react";
import {
  Chart,
  PieController,
  LineController,
  ArcElement,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Title,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";

// Register Chart.js components
Chart.register(
  PieController,
  LineController,
  ArcElement,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Title,
  Tooltip,
  Legend,
  Filler
);

/* ---------- Chart Colors ---------- */
const CHART_COLORS = {
  primary: "#4e73df",
  success: "#1cc88a",
  warning: "#f6c23e",
  danger: "#e74a3b",
  info: "#36b9cc",
  secondary: "#858796",
  light: "#f8f9fc",
};

const STATUS_COLORS = {
  open: "#4e73df",
  in_progress: "#36b9cc",
  in_progress_alias: "#36b9cc",
  on_hold: "#f6c23e",
  resolved: "#1cc88a",
  solved: "#1cc88a",
  archived: "#858796",
  trash: "#e74a3b",
  deleted: "#e74a3b",
};

const PRIORITY_COLORS = {
  high: "#e74a3b",
  medium: "#f6c23e",
  low: "#858796",
  urgent: "#8B0000",
};

/* ---------- Helper Functions ---------- */
// Get start and end of current week (Monday to Sunday)
const getCurrentWeekRange = () => {
  const now = new Date();
  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day; // Adjust when day is Sunday

  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  monday.setHours(0, 0, 0, 0);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  return { start: monday, end: sunday };
};

// Get start and end of last week
const getLastWeekRange = () => {
  const now = new Date();
  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;

  const lastWeekMonday = new Date(now);
  lastWeekMonday.setDate(now.getDate() + diffToMonday - 7);
  lastWeekMonday.setHours(0, 0, 0, 0);

  const lastWeekSunday = new Date(lastWeekMonday);
  lastWeekSunday.setDate(lastWeekMonday.getDate() + 6);
  lastWeekSunday.setHours(23, 59, 59, 999);

  return { start: lastWeekMonday, end: lastWeekSunday };
};

// Check if date is within range
const isDateInRange = (dateString, start, end) => {
  if (!dateString) return false;
  try {
    const date = new Date(dateString);
    return date >= start && date <= end;
  } catch (e) {
    console.error("Invalid date:", dateString, e);
    return false;
  }
};

/* ---------- Chart Data Helpers ---------- */
function getChartData(tickets) {
  if (!tickets || !Array.isArray(tickets)) {
    return {
      priorityData: [],
      monthlyTrends: [],
      openUnassignedCount: 0,
      resolvedThisWeekCount: 0,
      weekImprovement: 0,
      avgResolvedTime: 0,
      avgImprovement: 0,
      totalResolvedTickets: 0,
      totalOpenTickets: 0,
      resolvedThisMonthCount: 0,
    };
  }

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  // Get week ranges
  const currentWeek = getCurrentWeekRange();
  const lastWeek = getLastWeekRange();

  // Helper to check if ticket is open and unassigned
  const isOpenAndUnassigned = (ticket) => {
    const isOpen = ticket.status === "open";
    const hasNoAssignment =
      !ticket.assigned_to_users ||
      !Array.isArray(ticket.assigned_to_users) ||
      ticket.assigned_to_users.length === 0;
    return isOpen && hasNoAssignment;
  };

  // Helper to check if ticket is resolved
  const isResolved = (ticket) => {
    return ticket.status === "resolved" || ticket.status === "solved";
  };

  // Get all resolved tickets
  const resolvedTickets = tickets.filter(isResolved);

  // Count tickets resolved this week - use resolve_time field
  const resolvedThisWeekCount = resolvedTickets.filter((ticket) => {
    // Use resolve_time from your data
    const resolveTime = ticket.resolve_time || ticket.resolved_time;
    return isDateInRange(resolveTime, currentWeek.start, currentWeek.end);
  }).length;

  // Count tickets resolved last week
  const resolvedLastWeekCount = resolvedTickets.filter((ticket) => {
    const resolveTime = ticket.resolve_time || ticket.resolved_time;
    return isDateInRange(resolveTime, lastWeek.start, lastWeek.end);
  }).length;

  // Calculate week improvement
  let weekImprovement = 0;
  if (resolvedLastWeekCount > 0) {
    weekImprovement =
      ((resolvedThisWeekCount - resolvedLastWeekCount) /
        resolvedLastWeekCount) *
      100;
  } else if (resolvedThisWeekCount > 0) {
    weekImprovement = 100;
  }

  // Get resolved tickets for current month
  const resolvedThisMonth = resolvedTickets.filter((ticket) => {
    const resolveTime = ticket.resolve_time || ticket.resolved_time;
    if (!resolveTime) return false;

    try {
      const resolvedDate = new Date(resolveTime);
      return (
        resolvedDate.getMonth() === currentMonth &&
        resolvedDate.getFullYear() === currentYear
      );
    } catch (e) {
      return false;
    }
  });

  // Get resolved tickets for previous month
  const resolvedLastMonth = resolvedTickets.filter((ticket) => {
    const resolveTime = ticket.resolve_time || ticket.resolved_time;
    if (!resolveTime) return false;

    try {
      const resolvedDate = new Date(resolveTime);
      const lastMonth = currentMonth === 0 ? 11 : currentMonth - 1;
      const year = currentMonth === 0 ? currentYear - 1 : currentYear;

      return (
        resolvedDate.getMonth() === lastMonth &&
        resolvedDate.getFullYear() === year
      );
    } catch (e) {
      return false;
    }
  });

  // Calculate average resolved time in hours
  const calculateAverageHours = (ticketList) => {
    if (!ticketList || ticketList.length === 0) return 0;

    let totalHours = 0;
    let validCount = 0;

    ticketList.forEach((ticket) => {
      const requestTime = ticket.request_time;
      const resolveTime = ticket.resolve_time || ticket.resolved_time;

      if (requestTime && resolveTime) {
        try {
          const created = new Date(requestTime);
          const resolved = new Date(resolveTime);

          // Make sure resolved is after created
          if (resolved > created) {
            const diffMs = resolved - created;
            const diffHours = diffMs / (1000 * 60 * 60);
            totalHours += diffHours;
            validCount++;
          }
        } catch (e) {
          console.error("Error calculating time difference:", e);
        }
      }
    });

    return validCount > 0 ? totalHours / validCount : 0;
  };

  const currentAvg = calculateAverageHours(resolvedThisMonth);
  const previousAvg = calculateAverageHours(resolvedLastMonth);

  let avgImprovement = 0;
  if (previousAvg > 0) {
    avgImprovement = ((previousAvg - currentAvg) / previousAvg) * 100;
  }

  // Get open tickets for priority pie chart (excluding trashed/deleted/archived)
  const openTickets = tickets.filter((ticket) => {
    return ticket.status === "open" && !ticket.trashed_at && !ticket.deleted_at;
  });

  const priorityData = {
    high: 0,
    medium: 0,
    low: 0,
    urgent: 0,
  };

  openTickets.forEach((ticket) => {
    const priority = (ticket.priority || "low").toLowerCase();
    if (priorityData.hasOwnProperty(priority)) {
      priorityData[priority]++;
    } else {
      priorityData.low++;
    }
  });

  const priorityChartData = [
    { priority: "High", count: priorityData.high, color: PRIORITY_COLORS.high },
    {
      priority: "Medium",
      count: priorityData.medium,
      color: PRIORITY_COLORS.medium,
    },
    { priority: "Low", count: priorityData.low, color: PRIORITY_COLORS.low },
    {
      priority: "Urgent",
      count: priorityData.urgent,
      color: PRIORITY_COLORS.urgent,
    },
  ].filter((item) => item.count > 0);

  // Get open & unassigned count
  const openUnassignedCount = openTickets.filter(isOpenAndUnassigned).length;

  // Get monthly trends for line chart (based on request_time)
  const monthNames = [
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
  const monthlyTrends = [];

  // Generate last 6 months data
  for (let i = 5; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthLabel = `${monthNames[date.getMonth()]} ${date.getFullYear().toString().slice(2)}`;

    // Filter tickets for this month based on request_time
    const monthTickets = tickets.filter((ticket) => {
      if (!ticket.request_time) return false;
      try {
        const ticketDate = new Date(ticket.request_time);
        return (
          ticketDate.getMonth() === date.getMonth() &&
          ticketDate.getFullYear() === date.getFullYear()
        );
      } catch (e) {
        return false;
      }
    });

    monthlyTrends.push({
      month: monthLabel,
      open: monthTickets.filter((t) => t.status === "open").length,
      in_progress: monthTickets.filter(
        (t) => t.status === "in_progress" || t.status === "in progress"
      ).length,
      on_hold: monthTickets.filter(
        (t) => t.status === "on_hold" || t.status === "on hold"
      ).length,
      resolved: monthTickets.filter(isResolved).length,
    });
  }

  return {
    priorityData: priorityChartData,
    monthlyTrends,
    openUnassignedCount,
    resolvedThisWeekCount,
    weekImprovement,
    avgResolvedTime: currentAvg,
    avgImprovement,
    totalResolvedTickets: resolvedTickets.length,
    totalOpenTickets: openTickets.length,
    resolvedThisMonthCount: resolvedThisMonth.length,
    totalTickets: tickets.length,
  };
}

/* ---------- HelpdeskOverview Component ---------- */
export default function HelpdeskOverview({ tickets = [] }) {
  const pieChartRef = useRef(null);
  const lineChartRef = useRef(null);
  const [chartInstances, setChartInstances] = useState({});
  const [monthFilter, setMonthFilter] = useState("6");

  // Compute chart data
  const chartData = useMemo(() => {
    return getChartData(tickets);
  }, [tickets]);

  // Filter monthly trends based on month filter
  const filteredMonthlyTrends = useMemo(() => {
    const months = parseInt(monthFilter);
    return chartData.monthlyTrends.slice(-months);
  }, [chartData.monthlyTrends, monthFilter]);

  // Initialize and update charts
  useEffect(() => {
    if (!pieChartRef.current || !lineChartRef.current) {
      return;
    }

    // Destroy existing charts
    Object.values(chartInstances).forEach((chart) => {
      if (chart) chart.destroy();
    });

    const newChartInstances = {};

    // Pie Chart - Priority Allocation (Open Tickets Only)
    try {
      const pieCtx = pieChartRef.current.getContext("2d");
      newChartInstances.pie = new Chart(pieCtx, {
        type: "pie",
        data: {
          labels: chartData.priorityData.map((item) => item.priority),
          datasets: [
            {
              data: chartData.priorityData.map((item) => item.count),
              backgroundColor: chartData.priorityData.map((item) => item.color),
              borderWidth: 2,
              borderColor: "#fff",
              hoverOffset: 15,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "bottom",
              labels: {
                padding: 20,
                font: {
                  size: 12,
                  family: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
                },
              },
            },
            tooltip: {
              callbacks: {
                label: function (context) {
                  const label = context.label || "";
                  const value = context.raw || 0;
                  const total = context.dataset.data.reduce((a, b) => a + b, 0);
                  const percentage =
                    total > 0 ? Math.round((value / total) * 100) : 0;
                  return `${label}: ${value} (${percentage}%)`;
                },
              },
            },
            title: {
              display: true,
              text: `Priority Distribution - Open Tickets`,
              font: {
                size: 16,
                weight: "bold",
              },
              color: "#4e73df",
              padding: {
                top: 10,
                bottom: 20,
              },
            },
          },
          animation: {
            animateScale: true,
            animateRotate: true,
          },
        },
      });
    } catch (error) {
      console.error("Error creating pie chart:", error);
    }

    // Line Chart - Monthly Ticket Trends
    try {
      const lineCtx = lineChartRef.current.getContext("2d");
      newChartInstances.line = new Chart(lineCtx, {
        type: "line",
        data: {
          labels: filteredMonthlyTrends.map((m) => m.month),
          datasets: [
            {
              label: "Open",
              data: filteredMonthlyTrends.map((m) => m.open),
              borderColor: STATUS_COLORS.open,
              backgroundColor: `${STATUS_COLORS.open}20`,
              tension: 0.3,
              fill: true,
              pointRadius: 4,
              pointHoverRadius: 6,
              pointBackgroundColor: STATUS_COLORS.open,
              borderWidth: 2,
            },
            {
              label: "In Progress",
              data: filteredMonthlyTrends.map((m) => m.in_progress),
              borderColor: STATUS_COLORS.in_progress,
              backgroundColor: `${STATUS_COLORS.in_progress}20`,
              tension: 0.3,
              fill: true,
              pointRadius: 4,
              pointHoverRadius: 6,
              pointBackgroundColor: STATUS_COLORS.in_progress,
              borderWidth: 2,
            },
            {
              label: "On Hold",
              data: filteredMonthlyTrends.map((m) => m.on_hold),
              borderColor: STATUS_COLORS.on_hold,
              backgroundColor: `${STATUS_COLORS.on_hold}20`,
              tension: 0.3,
              fill: true,
              pointRadius: 4,
              pointHoverRadius: 6,
              pointBackgroundColor: STATUS_COLORS.on_hold,
              borderWidth: 2,
            },
            {
              label: "Resolved",
              data: filteredMonthlyTrends.map((m) => m.resolved),
              borderColor: STATUS_COLORS.resolved,
              backgroundColor: `${STATUS_COLORS.resolved}20`,
              tension: 0.3,
              fill: true,
              pointRadius: 4,
              pointHoverRadius: 6,
              pointBackgroundColor: STATUS_COLORS.resolved,
              borderWidth: 2,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: {
            intersect: false,
            mode: "index",
          },
          plugins: {
            legend: {
              position: "bottom",
              labels: {
                padding: 20,
                font: {
                  size: 12,
                  family: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
                },
                usePointStyle: true,
              },
            },
            tooltip: {
              mode: "index",
              intersect: false,
              backgroundColor: "rgba(255, 255, 255, 0.95)",
              titleColor: "#4e73df",
              bodyColor: "#5a5c69",
              borderColor: "#e3e6f0",
              borderWidth: 1,
              padding: 12,
              boxPadding: 6,
            },
            title: {
              display: true,
              text: `Ticket Trends (Last ${monthFilter} Months)`,
              font: {
                size: 16,
                weight: "bold",
              },
              color: "#4e73df",
              padding: {
                top: 10,
                bottom: 20,
              },
            },
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: {
                precision: 0,
                font: {
                  size: 11,
                },
              },
              grid: {
                display: true,
                color: "rgba(0, 0, 0, 0.05)",
                drawBorder: false,
              },
            },
            x: {
              grid: {
                display: false,
              },
              ticks: {
                font: {
                  size: 11,
                },
              },
            },
          },
        },
      });
    } catch (error) {
      console.error("Error creating line chart:", error);
    }

    setChartInstances(newChartInstances);

    return () => {
      Object.values(newChartInstances).forEach((chart) => {
        if (chart) chart.destroy();
      });
    };
  }, [chartData, filteredMonthlyTrends, monthFilter]);

  // Format improvement percentage with sign
  const formatImprovement = (value) => {
    if (value === 0) return "0%";
    const sign = value > 0 ? "+" : "";
    return `${sign}${Math.abs(value).toFixed(1)}%`;
  };

  // Get improvement color
  const getImprovementColor = (value) => {
    if (value > 0) return "text-success";
    if (value < 0) return "text-danger";
    return "text-secondary";
  };

  // Get trend icon
  const getTrendIcon = (value) => {
    if (value > 0) return "↑";
    if (value < 0) return "↓";
    return "→";
  };

  // Format current week range for display
  const getCurrentWeekDisplay = () => {
    const { start, end } = getCurrentWeekRange();
    const formatDate = (date) => {
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    };
    return `${formatDate(start)} - ${formatDate(end)}`;
  };

  return (
    <div className="hd-overview">
      <style>{`
        .hd-overview {
          margin-bottom: 30px;
        }
        
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 20px;
          margin-bottom: 30px;
        }
        
        @media (max-width: 1200px) {
          .stats-grid {
            grid-template-columns: repeat(3, 1fr);
          }
        }
        
        @media (max-width: 992px) {
          .stats-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }
        
        @media (max-width: 768px) {
          .stats-grid {
            grid-template-columns: 1fr;
          }
        }
        
        .stat-card {
          background: #fff;
          border: 1px solid #e3e6f0;
          border-radius: 10px;
          padding: 20px;
          box-shadow: 0 0.15rem 1.75rem 0 rgba(58, 59, 69, 0.15);
          transition: all 0.3s ease;
          position: relative;
          overflow: hidden;
        }
        
        .stat-card:hover {
          transform: translateY(-5px);
          box-shadow: 0 0.5rem 2rem 0 rgba(58, 59, 69, 0.2);
        }
        
        .stat-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 4px;
        }
        
        .stat-card.open-unassigned::before {
          background: #4e73df;
        }
        
        .stat-card.resolved-week::before {
          background: #1cc88a;
        }
        
        .stat-card.avg-time::before {
          background: #6f42c1;
        }
        
        .stat-header {
          display: flex;
          align-items: center;
          margin-bottom: 15px;
        }
        
        .stat-icon {
          width: 50px;
          height: 50px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-right: 15px;
        }
        
        .stat-icon.open {
          background: rgba(78, 115, 223, 0.1);
          color: #4e73df;
        }
        
        .stat-icon.resolved {
          background: rgba(28, 200, 138, 0.1);
          color: #1cc88a;
        }
        
        .stat-icon.time {
          background: rgba(111, 66, 193, 0.1);
          color: #6f42c1;
        }
        
        .stat-title {
          font-size: 14px;
          color: #5a5c69;
          text-transform: uppercase;
          font-weight: 700;
          letter-spacing: 0.5px;
          margin: 0;
        }
        
        .stat-value {
          font-size: 32px;
          font-weight: 700;
          color: #5a5c69;
          line-height: 1.2;
          margin-bottom: 5px;
        }
        
        .stat-value.small {
          font-size: 24px;
        }
        
        .stat-trend {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 13px;
          font-weight: 600;
        }
        
        .trend-icon {
          display: flex;
          align-items: center;
        }
        
        .charts-grid {
          display: grid;
          grid-template-columns: 1fr 2fr;
          gap: 25px;
        }
        
        @media (max-width: 1200px) {
          .charts-grid {
            grid-template-columns: 1fr 1.5fr;
          }
        }
        
        @media (max-width: 992px) {
          .charts-grid {
            grid-template-columns: 1fr;
          }
        }
        
        .chart-card {
          background: #fff;
          border: 1px solid #e3e6f0;
          border-radius: 10px;
          box-shadow: 0 0.15rem 1.75rem 0 rgba(58, 59, 69, 0.15);
          overflow: hidden;
        }
        
        .chart-header {
          background: #f8f9fc;
          border-bottom: 1px solid #e3e6f0;
          padding: 15px 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        
        .chart-title {
          font-size: 16px;
          font-weight: 700;
          color: #4e73df;
          margin: 0;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        
        .chart-controls {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        
        .month-select {
          font-size: 13px;
          padding: 6px 12px;
          border-radius: 6px;
          border: 1px solid #d1d3e2;
          background: #fff;
          color: #6e707e;
          cursor: pointer;
          transition: all 0.2s;
          min-width: 120px;
        }
        
        .month-select:hover {
          border-color: #bac8f3;
        }
        
        .month-select:focus {
          outline: none;
          border-color: #4e73df;
          box-shadow: 0 0 0 0.2rem rgba(78, 115, 223, 0.25);
        }
        
        .chart-body {
          padding: 20px;
        }
        
        .chart-container {
          position: relative;
          height: 300px;
        }
        
        .chart-footer {
          padding: 15px 20px;
          background: #f8f9fc;
          border-top: 1px solid #e3e6f0;
          font-size: 13px;
          color: #858796;
        }
        
        .text-success {
          color: #1cc88a !important;
        }
        
        .text-danger {
          color: #e74a3b !important;
        }
        
        .text-secondary {
          color: #858796 !important;
        }
        
        .text-primary {
          color: #4e73df !important;
        }
        
        .fw-bold {
          font-weight: 700 !important;
        }
        
        .badge {
          display: inline-flex;
          align-items: center;
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 12px;
          font-weight: 600;
        }
        
        .badge-success {
          background: rgba(28, 200, 138, 0.1);
          color: #1cc88a;
        }
        
        .badge-danger {
          background: rgba(231, 74, 59, 0.1);
          color: #e74a3b;
        }
        
        .badge-secondary {
          background: rgba(133, 135, 150, 0.1);
          color: #858796;
        }
        
        .badge-info {
          background: rgba(54, 185, 204, 0.1);
          color: #36b9cc;
        }
        
        .week-range {
          font-size: 11px;
          color: #6b7280;
          margin-top: 4px;
        }
      `}</style>

      {/* Stats Cards */}
      <div className="stats-grid">
        {/* Open & Unassigned Card */}
        <div className="stat-card open-unassigned">
          <div className="stat-header">
            <div className="stat-icon open">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" />
              </svg>
            </div>
            <h6 className="stat-title">Open & Unassigned</h6>
          </div>
          <div className="stat-value">{chartData.openUnassignedCount}</div>
          <div className="stat-trend">
            <span className="badge badge-secondary">
              Requires immediate attention
            </span>
          </div>
          <div className="small text-muted mt-2">
            {chartData.totalOpenTickets} total open tickets
          </div>
        </div>

        {/* Resolved This Week Card */}
        <div className="stat-card resolved-week">
          <div className="stat-header">
            <div className="stat-icon resolved">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
              </svg>
            </div>
            <div>
              <h6 className="stat-title">Resolved This Week</h6>
              <div className="week-range">{getCurrentWeekDisplay()}</div>
            </div>
          </div>
          <div className="stat-value">{chartData.resolvedThisWeekCount}</div>
          <div className="stat-trend">
            <span className={getImprovementColor(chartData.weekImprovement)}>
              {getTrendIcon(chartData.weekImprovement)}{" "}
              {formatImprovement(chartData.weekImprovement)} vs Last Week
            </span>
          </div>
          <div className="small text-muted mt-2">
            {chartData.totalResolvedTickets} total resolved tickets
          </div>
        </div>

        {/* Avg Resolved Time Card */}
        <div className="stat-card avg-time">
          <div className="stat-header">
            <div className="stat-icon time">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67V7z" />
              </svg>
            </div>
            <h6 className="stat-title">Avg Resolved Time</h6>
          </div>
          <div className="stat-value small">
            {chartData.avgResolvedTime > 0
              ? chartData.avgResolvedTime.toFixed(1)
              : "0.0"}
            h
          </div>
          <div className="stat-trend">
            <span className={getImprovementColor(chartData.avgImprovement)}>
              {getTrendIcon(chartData.avgImprovement)}{" "}
              {formatImprovement(chartData.avgImprovement)} vs Previous Month
            </span>
          </div>
          <div className="small text-muted mt-2">
            Based on {chartData.resolvedThisMonthCount || 0} resolved tickets
            this month
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="charts-grid">
        {/* Pie Chart Card - Priority Distribution */}
        <div className="chart-card">
          <div className="chart-header">
            <h6 className="chart-title">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="#4e73df"
                className="me-2"
              >
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm7.93 9H13V4.07c3.61.45 6.48 3.32 6.93 6.93zM4 12c0-4.07 3.06-7.44 7-7.93v15.86c-3.94-.49-7-3.86-7-7.93zm9 7.93V13h6.93A8.002 8.002 0 0 1 13 19.93z" />
              </svg>
              Priority Distribution
            </h6>
            <div className="chart-controls">
              <span className="badge badge-secondary small">
                Open Tickets Only
              </span>
            </div>
          </div>
          <div className="chart-body">
            <div className="chart-container">
              <canvas ref={pieChartRef}></canvas>
            </div>
          </div>
          <div className="chart-footer">
            <div className="d-flex justify-content-between align-items-center">
              <span className="small">
                Total:{" "}
                <span className="fw-bold">
                  {chartData.priorityData.reduce(
                    (sum, item) => sum + item.count,
                    0
                  )}
                </span>{" "}
                open tickets
              </span>
              <span className="small text-muted">
                Updated{" "}
                {new Date().toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
          </div>
        </div>

        {/* Line Chart Card - Monthly Trends */}
        <div className="chart-card">
          <div className="chart-header">
            <h6 className="chart-title">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="#4e73df"
                className="me-2"
              >
                <path d="M16 6l2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6z" />
              </svg>
              Ticket Trends
            </h6>
            <div className="chart-controls">
              <span className="small text-muted me-2">Timeframe:</span>
              <select
                className="month-select"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
              >
                <option value="3">Last 3 Months</option>
                <option value="6">Last 6 Months</option>
                <option value="12">Last 12 Months</option>
              </select>
            </div>
          </div>
          <div className="chart-body">
            <div className="chart-container">
              <canvas ref={lineChartRef}></canvas>
            </div>
          </div>
          <div className="chart-footer">
            <div className="d-flex justify-content-between align-items-center">
              <span className="small">
                Showing <span className="fw-bold">{monthFilter} months</span> •
                Total:{" "}
                <span className="fw-bold">
                  {filteredMonthlyTrends.reduce(
                    (sum, m) =>
                      sum + m.open + m.in_progress + m.on_hold + m.resolved,
                    0
                  )}
                </span>{" "}
                tickets
              </span>
              <span className="small text-muted">Auto-refresh enabled</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
