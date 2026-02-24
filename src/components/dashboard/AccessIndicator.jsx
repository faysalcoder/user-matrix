// src/components/dashboard/AccessIndicator.jsx
import React from "react";

/**
 * AccessIndicator - Visual indicator of access levels
 *
 * Props:
 *  - accessLevel: 'full', 'limited', 'readonly', 'none'
 *  - label: Display label
 *  - color: Custom color
 *  - icon: Optional icon
 */
export default function AccessIndicator({
  accessLevel = "full",
  label = "Access",
  color = null,
  icon = null,
}) {
  const getColor = () => {
    if (color) return color;
    switch (accessLevel) {
      case "full":
        return "#10B981";
      case "limited":
        return "#F59E0B";
      case "readonly":
        return "#6B7280";
      case "none":
        return "#EF4444";
      default:
        return "#6B7280";
    }
  };

  const getText = () => {
    switch (accessLevel) {
      case "full":
        return "FULL ACCESS";
      case "limited":
        return "LIMITED";
      case "readonly":
        return "READ ONLY";
      case "none":
        return "NO ACCESS";
      default:
        return accessLevel.toUpperCase();
    }
  };

  return (
    <div className="access-indicator">
      <div className="d-flex align-items-center mb-1">
        {icon && <span className="me-2">{icon}</span>}
        <span className="access-label">{label}</span>
      </div>
      <div className="access-level" style={{ color: getColor() }}>
        {getText()}
        <span
          className="access-dot ms-2"
          style={{ backgroundColor: getColor() }}
        ></span>
      </div>
      <style jsx="true">{`
        .access-indicator {
          padding: 8px;
          border-radius: 6px;
          background: white;
        }
        .access-label {
          font-weight: 600;
          font-size: 0.85rem;
          color: #374151;
        }
        .access-level {
          font-size: 0.75rem;
          font-weight: 700;
          display: flex;
          align-items: center;
        }
        .access-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
        }
      `}</style>
    </div>
  );
}
