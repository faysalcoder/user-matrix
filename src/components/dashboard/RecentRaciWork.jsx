// src/components/dashboard/RecentRaciWork.jsx
import React from "react";
import { Link } from "react-router-dom";

export default function RecentRaciWork({
  showCard = true,
  cardTitle = "RACI Dashboard",
  cardDescription = "Manage tasks and responsibilities",
  buttonText = "Go to RACI Dashboard",
  buttonVariant = "primary",
  showIcon = true,
  showStats = false,
  stats = { totalTasks: 0, inProgress: 0, completed: 0 },
}) {
  const Button = () => (
    <Link to="/raci/dashboard" className={`btn btn-${buttonVariant}`}>
      {showIcon && <i className="fas fa-tasks me-2"></i>}
      {buttonText}
    </Link>
  );

  if (!showCard) {
    return <Button />;
  }

  return (
    <div className="card shadow-sm border-0 h-100">
      <div className="card-body d-flex flex-column h-100 p-3">
        {/* Header */}
        <div className="mb-3">
          <h5 className="card-title mb-1">{cardTitle}</h5>
          <p className="text-muted small mb-0">{cardDescription}</p>
        </div>

        {/* Optional Stats */}
        {showStats && (
          <div className="row g-2 mb-3">
            <div className="col-4">
              <div className="text-center">
                <div className="h5 mb-0">{stats.totalTasks}</div>
                <small className="text-muted">Total</small>
              </div>
            </div>
            <div className="col-4">
              <div className="text-center">
                <div className="h5 mb-0 text-info">{stats.inProgress}</div>
                <small className="text-muted">In Progress</small>
              </div>
            </div>
            <div className="col-4">
              <div className="text-center">
                <div className="h5 mb-0 text-success">{stats.completed}</div>
                <small className="text-muted">Completed</small>
              </div>
            </div>
          </div>
        )}

        {/* Center content */}
        <div className="text-center py-4 flex-grow-1 d-flex flex-column justify-content-center">
          <div className="mb-3">
            <i className="fas fa-tasks fa-3x text-primary opacity-75"></i>
          </div>
          <p className="text-muted mb-3">
            Access all your RACI tasks and responsibilities
          </p>
        </div>

        {/* Footer with button */}
        <div className="mt-auto">
          <div className="d-grid">
            <Button />
          </div>
          <div className="text-center mt-2">
            <small className="text-muted">
              <i className="fas fa-arrow-right me-1"></i>
              Manage tasks, assign roles, track progress
            </small>
          </div>
        </div>
      </div>
    </div>
  );
}
