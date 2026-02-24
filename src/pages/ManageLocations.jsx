// src/pages/ManageLocations.jsx
import React, { useEffect, useRef, useState } from "react";
import feather from "feather-icons";
import useLocation, {
  TYPE_OPTIONS,
  STATUS_OPTIONS,
} from "../hooks/useLocation";

/* Spinner */
function Spinner({ size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 38 38"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g
        transform="translate(1 1)"
        strokeWidth="2"
        fill="none"
        fillRule="evenodd"
      >
        <circle strokeOpacity="0.25" stroke="#0d6efd" cx="18" cy="18" r="18" />
        <path d="M36 18c0-9.94-8.06-18-18-18" stroke="#0d6efd">
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="0 18 18"
            to="360 18 18"
            dur="1s"
            repeatCount="indefinite"
          />
        </path>
      </g>
    </svg>
  );
}

/* Modal wrapper */
function Modal({ open, title, onClose, footer, children }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" style={{ zIndex: 1400 }}>
      <div
        className="modal d-block"
        role="dialog"
        onClick={onClose}
        style={{ zIndex: 1401 }}
      >
        <div
          className="modal-dialog modal-md"
          role="document"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">{title}</h5>
              <button type="button" className="btn-close" onClick={onClose} />
            </div>
            <div className="modal-body">{children}</div>
            {footer && <div className="modal-footer">{footer}</div>}
          </div>
        </div>
      </div>
      <style>{`.modal-backdrop{position:fixed;inset:0;background:rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center}`}</style>
    </div>
  );
}

/* UI badges & row class mapping for DB status values */
function StatusBadge({ status }) {
  const map = {
    active: "success",
    close: "warning",
    permanentlyclose: "danger",
  };
  const cls = map[status] || "secondary";
  const label = STATUS_OPTIONS.find((s) => s.value === status)?.label ?? "-";
  return (
    <span className={`badge bg-${cls}`} style={{ textTransform: "none" }}>
      {label}
    </span>
  );
}

function TypeBadge({ type }) {
  const label = TYPE_OPTIONS.find((t) => t.value === type)?.label ?? "-";
  return (
    <span className="badge bg-secondary" style={{ textTransform: "none" }}>
      {label}
    </span>
  );
}

function rowClassForStatus(status) {
  switch (status) {
    case "active":
      return "table-primary";
    case "close":
      return "table-warning";
    case "permanentlyclose":
      return "table-danger";
    default:
      return "";
  }
}

export default function ManageLocations() {
  const {
    listLocations,
    createLocation,
    updateLocation,
    updateStatus,
    deleteLocation,
    listLoading,
    loading: opLoading,
  } = useLocation();

  const [locations, setLocations] = useState([]);
  const [search, setSearch] = useState("");
  const [toasts, setToasts] = useState([]);

  // filters
  const [filterType, setFilterType] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  // modal (create/edit)
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    country: "",
    address: "",
    type: TYPE_OPTIONS[0].value,
    status: STATUS_OPTIONS[0].value,
  });
  const inputRef = useRef(null);

  const pushToast = (t) => {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    setToasts((s) => [{ id, ...t }, ...s]);
    setTimeout(() => setToasts((s) => s.filter((x) => x.id !== id)), 6000);
    return id;
  };

  async function load() {
    try {
      const res = await listLocations({ limit: 1000 });
      let rows = Array.isArray(res) ? res : (res?.data ?? []);
      if (search) {
        rows = rows.filter(
          (r) =>
            (r.country || "").toLowerCase().includes(search.toLowerCase()) ||
            (r.address || "").toLowerCase().includes(search.toLowerCase())
        );
      }
      if (filterType) rows = rows.filter((r) => (r.type || "") === filterType);
      if (filterStatus)
        rows = rows.filter((r) => (r.status || "") === filterStatus);
      setLocations(rows);
    } catch (err) {
      pushToast({
        title: "Error",
        message: "Failed to load locations",
        type: "error",
      });
    }
  }

  useEffect(() => {
    load(); /* eslint-disable-next-line */
  }, [search, filterType, filterStatus]);

  useEffect(() => {
    if (feather && typeof feather.replace === "function") feather.replace();
  }, [locations, toasts]);

  useEffect(() => {
    if (inputRef.current) inputRef.current.focus();
  }, [modalOpen]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      country: "",
      address: "",
      type: TYPE_OPTIONS[0].value,
      status: STATUS_OPTIONS[0].value,
    });
    setModalOpen(true);
    setTimeout(() => inputRef.current && inputRef.current.focus(), 60);
  };

  const openEdit = (loc) => {
    setEditing(loc);
    setForm({
      country: loc.country || "",
      address: loc.address || "",
      type: loc.type || TYPE_OPTIONS[0].value,
      status: loc.status || STATUS_OPTIONS[0].value,
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.country || form.country.trim() === "") {
      pushToast({
        title: "Validation",
        message: "Country required",
        type: "error",
      });
      return;
    }
    if (!form.address || form.address.trim() === "") {
      pushToast({
        title: "Validation",
        message: "Address required",
        type: "error",
      });
      return;
    }

    try {
      if (editing) {
        await updateLocation(editing.id, {
          country: form.country.trim(),
          address: form.address.trim(),
          type: form.type || null, // DB value
          status: form.status || null, // DB value
        });
        pushToast({
          title: "Saved",
          message: "Location updated",
          type: "success",
        });
      } else {
        await createLocation({
          country: form.country.trim(),
          address: form.address.trim(),
          type: form.type || null,
          status: form.status || null,
        });
        pushToast({
          title: "Created",
          message: "Location created",
          type: "success",
        });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      pushToast({
        title: "Error",
        message: String(
          err?.response?.data?.message || err?.message || "Save failed"
        ),
        type: "error",
      });
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this location?")) return;
    try {
      await deleteLocation(id);
      pushToast({
        title: "Deleted",
        message: "Location removed",
        type: "success",
      });
      await load();
    } catch (err) {
      pushToast({
        title: "Delete failed",
        message: String(
          err?.response?.data?.message || err?.message || "Delete failed"
        ),
        type: "error",
      });
    }
  };

  // change status for a single location (optimistic update)
  const changeStatus = async (locId, newStatus) => {
    // save previous to revert on error
    const prev = locations.slice();
    setLocations((ls) =>
      ls.map((r) => (r.id === locId ? { ...r, status: newStatus } : r))
    );

    try {
      await updateStatus(locId, newStatus); // server PATCH expects DB value e.g. 'close'
      pushToast({ title: "Saved", message: "Status updated", type: "success" });
    } catch (err) {
      setLocations(prev); // revert
      pushToast({
        title: "Error",
        message: String(
          err?.response?.data?.message || err?.message || "Status update failed"
        ),
        type: "error",
      });
    }
  };

  useEffect(() => {
    if (feather && typeof feather.replace === "function") feather.replace();
  }, []);

  return (
    <main>
      <header className="page-header page-header-compact page-header-light border-bottom bg-white mb-4">
        <div className="container-xl px-4">
          <div className="page-header-content">
            <div className="row align-items-center justify-content-between pt-3">
              <div className="col-auto mb-3">
                <h1 className="page-header-title">
                  <div className="page-header-icon">
                    <i data-feather="map-pin" />
                  </div>
                  Locations
                </h1>
                <div className="small text-muted">
                  Manage countries & locations (country, address, type, status)
                </div>
              </div>
              <div className="col-12 col-xl-auto mb-3">
                <button
                  className="btn btn-sm btn-light text-primary"
                  onClick={openCreate}
                >
                  <i className="me-1" data-feather="plus" /> New Location
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="container-xl px-4">
        <div className="row mb-3 g-2 align-items-center">
          <div className="col-md-3">
            <div className="card">
              <div className="card-body d-flex align-items-center gap-3">
                <div
                  style={{
                    width: 48,
                    height: 48,
                    display: "grid",
                    placeItems: "center",
                    background: "#f1f5f9",
                    borderRadius: 8,
                  }}
                >
                  <i data-feather="map" />
                </div>
                <div>
                  <div className="small text-muted">Total locations</div>
                  <div className="h4">{locations.length}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="col-md-5">
            <div className="input-group">
              <input
                className="form-control"
                placeholder="Search by country or address..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <button
                className="btn btn-outline-secondary"
                onClick={() => load()}
                title="Refresh"
              >
                <i data-feather="refresh-ccw" />
              </button>
            </div>
          </div>

          <div className="col-md-2">
            <select
              className="form-select"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
            >
              <option value="">All types</option>
              {TYPE_OPTIONS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-2">
            <select
              className="form-select"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="card">
          <div className="card-body p-0">
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Country</th>
                    <th>Address</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th style={{ width: 140 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {listLoading ? (
                    <tr>
                      <td colSpan="5" className="text-center py-4">
                        <Spinner /> Loading...
                      </td>
                    </tr>
                  ) : locations.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="text-center py-4 text-muted">
                        No locations
                      </td>
                    </tr>
                  ) : (
                    locations.map((l) => (
                      <tr
                        key={l.id}
                        className={rowClassForStatus(l.status || "")}
                      >
                        <td style={{ fontWeight: 600 }}>{l.country}</td>
                        <td
                          className="small text-muted"
                          style={{
                            maxWidth: 420,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {l.address || "-"}
                        </td>
                        <td>
                          <TypeBadge type={l.type} />
                        </td>
                        <td style={{ minWidth: 220 }}>
                          <div className="d-flex gap-2 align-items-center">
                            <StatusBadge status={l.status} />
                            <select
                              className="form-select form-select-sm"
                              value={l.status || ""}
                              onChange={(e) =>
                                changeStatus(l.id, e.target.value)
                              }
                              style={{ width: 200 }}
                            >
                              {STATUS_OPTIONS.map((s) => (
                                <option key={s.value} value={s.value}>
                                  {s.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </td>
                        <td>
                          <div className="d-flex gap-1">
                            <button
                              className="btn btn-sm btn-light"
                              onClick={() => openEdit(l)}
                            >
                              <i data-feather="edit" />
                            </button>
                            <button
                              className="btn btn-sm btn-light text-danger"
                              onClick={() => remove(l.id)}
                            >
                              <i data-feather="trash-2" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Toasts */}
        <div style={{ position: "fixed", top: 16, right: 16, zIndex: 1500 }}>
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`toast show align-items-center text-bg-${t.type === "error" ? "danger" : t.type === "success" ? "success" : "secondary"} mb-2`}
              role="alert"
              style={{ minWidth: 260 }}
            >
              <div className="d-flex">
                <div className="toast-body" style={{ paddingRight: 8 }}>
                  <strong style={{ display: "block" }}>{t.title}</strong>
                  <div style={{ whiteSpace: "pre-wrap" }}>{t.message}</div>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white me-2 m-auto"
                  onClick={() =>
                    setToasts((s) => s.filter((x) => x.id !== t.id))
                  }
                />
              </div>
            </div>
          ))}
        </div>

        {/* Modal (create/edit) */}
        <Modal
          open={modalOpen}
          title={
            editing ? `Edit location: ${editing.country}` : "Create location"
          }
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <button
                className="btn btn-secondary"
                onClick={() => setModalOpen(false)}
                disabled={opLoading}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={save}
                disabled={opLoading}
              >
                {opLoading ? (
                  <>
                    <Spinner size={14} /> Saving...
                  </>
                ) : editing ? (
                  "Save changes"
                ) : (
                  "Create"
                )}
              </button>
            </>
          }
        >
          <div className="mb-3">
            <label className="small mb-1">Country</label>
            <input
              ref={inputRef}
              className="form-control"
              value={form.country}
              onChange={(e) =>
                setForm((s) => ({ ...s, country: e.target.value }))
              }
            />
          </div>

          <div className="mb-3">
            <label className="small mb-1">Address</label>
            <textarea
              className="form-control"
              rows={2}
              value={form.address}
              onChange={(e) =>
                setForm((s) => ({ ...s, address: e.target.value }))
              }
            />
          </div>

          <div className="mb-3">
            <label className="small mb-1">Type</label>
            <select
              className="form-select"
              value={form.type}
              onChange={(e) => setForm((s) => ({ ...s, type: e.target.value }))}
            >
              {TYPE_OPTIONS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            <div className="form-text small">
              Choose the type (Head Office / Showroom / Franchise / Other).
            </div>
          </div>

          <div className="mb-3">
            <label className="small mb-1">Status</label>
            <select
              className="form-select"
              value={form.status}
              onChange={(e) =>
                setForm((s) => ({ ...s, status: e.target.value }))
              }
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <div className="form-text small">
              Status stored as DB values: active / close / permanentlyclose.
            </div>
          </div>
        </Modal>
      </div>
    </main>
  );
}
