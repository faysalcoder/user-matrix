// src/components/dashboard/RecentHelpDesk.jsx
import React from "react";
import { Link } from "react-router-dom";

export default function RecentHelpDesk({
  showCard = true,
  cardTitle = "Helpdesk Dashboard",
  cardDescription = "Manage tickets and support requests",
  buttonText = "Go to Helpdesk",
  buttonVariant = "primary",
  showIcon = true,
}) {
  const Button = () => (
    <Link to="/help-desk/dashboard" className={`btn btn-${buttonVariant}`}>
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
          <h6 className="card-title mb-1">{cardTitle}</h6>
          <p className="text-muted small mb-0">{cardDescription}</p>
        </div>

        {/* Center content */}
        <div className="text-center py-4 flex-grow-1 d-flex flex-column justify-content-center">
          {showIcon && (
            <div className="mb-3">
              <i className="fas fa-headset fa-3x text-secondary"></i>
            </div>
          )}
          <p className="text-muted mb-3">
            View, respond, and resolve helpdesk tickets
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
              Open tickets, reply to users, close issues
            </small>
          </div>
        </div>
      </div>
    </div>
  );
}
