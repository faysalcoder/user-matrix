// src/components/dashboard/RoleNotAllowed.jsx
import React from "react";
import { Link } from "react-router-dom";

export default function RoleNotAllowed() {
  return (
    <div className="text-center py-5">
      <h4>Access restricted</h4>
      <p>You don't have permission to view this content.</p>
      <Link to="/" className="btn btn-secondary">
        Go Home
      </Link>
    </div>
  );
}
