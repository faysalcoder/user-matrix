// src/components/raci/ArchiveModal.jsx
import React, { useState } from "react";

export default function ArchiveModal({ visible, task, onClose, onArchive }) {
  const [archiveReason, setArchiveReason] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!archiveReason.trim()) {
      alert("Please provide a reason for archiving this task.");
      return;
    }

    onArchive(task, archiveReason.trim());
    setArchiveReason("");
  };

  const handleCancel = () => {
    setArchiveReason("");
    onClose();
  };

  if (!visible) return null;

  return (
    <div
      className="modal show d-block"
      tabIndex="-1"
      role="dialog"
      style={{ background: "rgba(0,0,0,0.35)" }}
    >
      <div className="modal-dialog modal-dialog-centered" role="document">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title">Archive Task</h5>
            <button
              type="button"
              className="btn-close"
              onClick={handleCancel}
            />
          </div>
          <form onSubmit={handleSubmit}>
            <div className="modal-body">
              <div className="mb-3">
                <p>
                  Are you sure you want to archive the task:{" "}
                  <strong>"{task?.title}"</strong>?
                </p>
                <p className="text-muted small">
                  Archived tasks will be moved to the Archived tab and can be
                  restored later by the Accountable person.
                </p>
              </div>
              <div className="mb-3">
                <label htmlFor="archiveReason" className="form-label">
                  Reason for archiving <span className="text-danger">*</span>
                </label>
                <textarea
                  id="archiveReason"
                  className="form-control"
                  rows="3"
                  value={archiveReason}
                  onChange={(e) => setArchiveReason(e.target.value)}
                  placeholder="Please provide the reason for archiving this task..."
                  required
                />
                <div className="form-text">
                  This reason will be added to the task notes.
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={handleCancel}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-warning">
                Confirm Archive
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
