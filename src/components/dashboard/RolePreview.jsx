// src/components/dashboard/RolePreview.jsx
// DEV only: toggle role preview locally (does not change server token)
import React, { useState } from "react";

/**
 * Use this component to preview how the dashboard looks for different roles.
 * It only modifies a transient query param and does not persist anywhere.
 */
export default function RolePreview() {
  const [role, setRole] = useState("");

  return (
    <div className="d-flex gap-2 align-items-center">
      <label className="mb-0 me-2">Preview as:</label>
      <select
        className="form-select form-select-sm w-auto"
        value={role}
        onChange={(e) => setRole(e.target.value)}
      >
        <option value="">(use your real account)</option>
        <option value="0">Superadmin (0)</option>
        <option value="1">Admin (1)</option>
        <option value="2">User (2)</option>
        <option value="3">HOD (3)</option>
      </select>

      <div className="ms-3">
        <small className="text-muted">
          Selecting a role only demonstrates layout — keep your real login for
          real data.
        </small>
      </div>

      {/* show tiny hint */}
      {role && (
        <div className="ms-auto">
          <span className="badge bg-info">Previewing role {role}</span>
        </div>
      )}
    </div>
  );
}
