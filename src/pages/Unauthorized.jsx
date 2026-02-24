// src/pages/Unauthorized.jsx
import React from "react";
import { Link } from "react-router-dom";

export default function Unauthorized() {
  return (
    <div className="container py-5 text-center">
      <h3>Unauthorized</h3>
      <p>You don't have permission to view this page.</p>
      <Link to="/" className="btn btn-secondary">
        Go Home
      </Link>
    </div>
  );
}
