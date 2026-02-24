import React, { useRef, useEffect, useState, useMemo } from "react";
import {
  Chart,
  LineController,
  BarController,
  PieController,
  LineElement,
  BarElement,
  ArcElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Title,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";

// Register Chart.js components
Chart.register(
  LineController,
  BarController,
  PieController,
  LineElement,
  BarElement,
  ArcElement,
  PointElement,
  LinearScale,
  CategoryScale,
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
  secondary: "#858796",
  dark: "#5a5c69",
  light: "#f8f9fc",
};

const STATUS_COLORS = {
  "In Progress": CHART_COLORS.primary,
  "Not Started": CHART_COLORS.secondary,
  Completed: CHART_COLORS.success,
  "On Hold": CHART_COLORS.warning,
  Overdue: CHART_COLORS.danger,
};

/* ---------- Chart Data Helpers ---------- */
function getChartData(tasks) {
  if (!tasks || !tasks.length) {
    return {
      monthlyLineData: [],
      currentMonthPieData: [],
    };
  }

  // Monthly data for line chart (last 10 months)
  const monthlyLineData = {};
  const currentDate = new Date();

  // Initialize last 10 months
  for (let i = 9; i >= 0; i--) {
    const date = new Date();
    date.setMonth(currentDate.getMonth() - i);
    const monthKey = `${date.getFullYear()}-${String(
      date.getMonth() + 1
    ).padStart(2, "0")}`;
    const monthLabel = date.toLocaleDateString("en-US", {
      month: "short",
      year: "2-digit",
    });
    monthlyLineData[monthKey] = {
      label: monthLabel,
      inProgress: 0,
      notStarted: 0,
      completed: 0,
      onHold: 0,
      overdue: 0,
    };
  }

  // Current month data for pie chart
  const currentMonth = `${currentDate.getFullYear()}-${String(
    currentDate.getMonth() + 1
  ).padStart(2, "0")}`;
  const currentMonthPieData = {
    inProgress: 0,
    notStarted: 0,
    completed: 0,
    onHold: 0,
    overdue: 0,
  };

  // Process tasks for both charts
  tasks.forEach((task) => {
    const statusRaw = task.status || "In Progress";
    const status = String(statusRaw).trim().toLowerCase();

    // Categorize task status (case-insensitive)
    let statusCategory = "inProgress";
    if (status.includes("not started") || status.includes("not-started")) {
      statusCategory = "notStarted";
    } else if (status.includes("completed")) {
      statusCategory = "completed";
    } else if (status.includes("overdue")) {
      statusCategory = "overdue";
    } else if (status.includes("on hold") || status.includes("on-hold")) {
      statusCategory = "onHold";
    } else {
      // anything else treat as inProgress
      statusCategory = "inProgress";
    }

    // Update current month pie chart data
    if (task.start_date) {
      const startDate = new Date(task.start_date);
      if (!isNaN(startDate)) {
        const taskMonth = `${startDate.getFullYear()}-${String(
          startDate.getMonth() + 1
        ).padStart(2, "0")}`;
        if (taskMonth === currentMonth) {
          currentMonthPieData[statusCategory]++;
        }
      }
    }

    // Update monthly line chart data
    if (task.start_date) {
      const startDate = new Date(task.start_date);
      if (!isNaN(startDate)) {
        const monthKey = `${startDate.getFullYear()}-${String(
          startDate.getMonth() + 1
        ).padStart(2, "0")}`;
        if (monthlyLineData[monthKey]) {
          monthlyLineData[monthKey][statusCategory]++;
        }
      }
    }
  });

  return {
    monthlyLineData: Object.values(monthlyLineData),
    currentMonthPieData: Object.entries(currentMonthPieData)
      .map(([status, count]) => ({
        status:
          status === "inProgress"
            ? "In Progress"
            : status === "notStarted"
              ? "Not Started"
              : status === "completed"
                ? "Completed"
                : status === "onHold"
                  ? "On Hold"
                  : "Overdue",
        count,
      }))
      .filter((item) => item.count > 0),
  };
}

/* ---------- RaciCharts Component ---------- */
export default function RaciCharts({
  tasks = [],
  isHod = false,
  isTopManagement = false,
  showAllTasks = false,
}) {
  const lineChartRef = useRef(null);
  const pieChartRef = useRef(null);
  const [chartInstances, setChartInstances] = useState({});

  // Compute chart data based on props - always show all status data
  const chartData = useMemo(() => {
    return getChartData(tasks);
  }, [tasks]);

  // Initialize and update charts
  useEffect(() => {
    if (!lineChartRef.current || !pieChartRef.current) {
      return;
    }

    // Destroy existing charts
    Object.values(chartInstances).forEach((chart) => {
      if (chart) chart.destroy();
    });

    const newChartInstances = {};

    // Line Chart - Monthly Task Status Trends (10 months)
    try {
      const lineCtx = lineChartRef.current.getContext("2d");
      newChartInstances.line = new Chart(lineCtx, {
        type: "line",
        data: {
          labels: chartData.monthlyLineData.map((m) => m.label),
          datasets: [
            {
              label: "Not Started",
              data: chartData.monthlyLineData.map((m) => m.notStarted),
              borderColor: CHART_COLORS.secondary,
              backgroundColor: `${CHART_COLORS.secondary}20`,
              tension: 0.4,
              fill: false,
            },
            {
              label: "In Progress",
              data: chartData.monthlyLineData.map((m) => m.inProgress),
              borderColor: CHART_COLORS.primary,
              backgroundColor: `${CHART_COLORS.primary}20`,
              tension: 0.4,
              fill: false,
            },
            {
              label: "Completed",
              data: chartData.monthlyLineData.map((m) => m.completed),
              borderColor: CHART_COLORS.success,
              backgroundColor: `${CHART_COLORS.success}20`,
              tension: 0.4,
              fill: false,
            },
            {
              label: "On Hold",
              data: chartData.monthlyLineData.map((m) => m.onHold),
              borderColor: CHART_COLORS.warning,
              backgroundColor: `${CHART_COLORS.warning}20`,
              tension: 0.4,
              fill: false,
            },
            {
              label: "Overdue",
              data: chartData.monthlyLineData.map((m) => m.overdue),
              borderColor: CHART_COLORS.danger,
              backgroundColor: `${CHART_COLORS.danger}20`,
              tension: 0.4,
              fill: false,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "top",
            },
            title: {
              display: true,
              text: `Task Status Trends (Last 10 Months)${
                isHod
                  ? " - HOD View"
                  : isTopManagement && showAllTasks
                    ? " - All Tasks"
                    : " - My Assigned Work"
              }`,
            },
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: {
                precision: 0,
              },
            },
          },
        },
      });
    } catch (error) {
      console.error("Error creating line chart:", error);
    }

    // Pie Chart - Current Month Task Distribution
    try {
      const pieCtx = pieChartRef.current.getContext("2d");
      newChartInstances.pie = new Chart(pieCtx, {
        type: "pie",
        data: {
          labels: chartData.currentMonthPieData.map((item) => item.status),
          datasets: [
            {
              data: chartData.currentMonthPieData.map((item) => item.count),
              backgroundColor: chartData.currentMonthPieData.map(
                (item) => STATUS_COLORS[item.status]
              ),
              borderWidth: 2,
              borderColor: CHART_COLORS.light,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "bottom",
            },
            title: {
              display: true,
              text: `Current Month Task Distribution${
                isHod
                  ? " - HOD View"
                  : isTopManagement && showAllTasks
                    ? " - All Tasks"
                    : " - My Assigned Work"
              }`,
            },
          },
        },
      });
    } catch (error) {
      console.error("Error creating pie chart:", error);
    }

    setChartInstances(newChartInstances);

    return () => {
      Object.values(newChartInstances).forEach((chart) => {
        if (chart) chart.destroy();
      });
    };
  }, [chartData, isHod, isTopManagement, showAllTasks]);

  return (
    <div className="row">
      {/* Line Chart */}
      <div className="col-xl-8 col-lg-7">
        <div className="card shadow-sm mb-4">
          <div className="card-header bg-white py-3">
            <h6 className="m-0 font-weight-bold text-primary">
              <i className="fas fa-chart-line me-2"></i>
              Task Status Trends (Last 10 Months)
            </h6>
          </div>
          <div className="card-body">
            <div className="chart-area" style={{ height: "300px" }}>
              <canvas ref={lineChartRef} id="myLineChart"></canvas>
            </div>
          </div>
          <div className="card-footer small text-muted bg-white">
            Updated {new Date().toLocaleDateString()} at{" "}
            {new Date().toLocaleTimeString()}
            {isHod && " - Real-time HOD View"}
            {isTopManagement && showAllTasks && " - All Tasks View"}
          </div>
        </div>
      </div>

      {/* Pie Chart */}
      <div className="col-xl-4 col-lg-5">
        <div className="card shadow-sm mb-4">
          <div className="card-header bg-white py-3">
            <h6 className="m-0 font-weight-bold text-primary">
              <i className="fas fa-chart-pie me-2"></i>
              Current Month Task Distribution
            </h6>
          </div>
          <div className="card-body">
            <div className="chart-pie" style={{ height: "250px" }}>
              <canvas ref={pieChartRef} id="myPieChart"></canvas>
            </div>
          </div>
          <div className="card-footer small text-muted bg-white">
            {isHod
              ? "Showing HOD view data"
              : isTopManagement
                ? showAllTasks
                  ? "Showing all tasks"
                  : "Showing assigned tasks"
                : "Showing assigned tasks"}
          </div>
        </div>
      </div>
    </div>
  );
}
