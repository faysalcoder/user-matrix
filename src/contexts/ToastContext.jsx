// src/contexts/ToastContext.jsx
import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

const ToastContext = createContext(null);

let idCounter = 1;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const showToast = useCallback(
    ({ title = "", message = "", type = "success", duration = 4000 } = {}) => {
      const id = idCounter++;
      const created = {
        id,
        title,
        message,
        type,
        createdAt: Date.now(),
        duration,
      };
      setToasts((t) => [created, ...t]);

      if (duration > 0) {
        setTimeout(() => removeToast(id), duration);
      }
      return id;
    },
    [removeToast]
  );

  const value = useMemo(
    () => ({ showToast, removeToast }),
    [showToast, removeToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="toast-wrapper"
        style={wrapperStyle}
      >
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onClose={() => removeToast(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToastContext() {
  return useContext(ToastContext);
}

/* small presentational component */
function ToastItem({ toast, onClose }) {
  const { id, title, message, type } = toast;
  const bg =
    type === "success"
      ? "bg-success text-white"
      : type === "error"
        ? "bg-danger text-white"
        : "bg-secondary text-white";
  return (
    <div
      className={`toast shadow-sm mb-2 ${bg}`}
      role="alert"
      style={toastStyle}
    >
      <div className="d-flex">
        <div className="toast-body small">
          {title && <div className="fw-bold">{title}</div>}
          <div>{message}</div>
        </div>
        <button
          type="button"
          className="btn btn-sm btn-link text-white align-self-start me-1"
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </button>
      </div>
    </div>
  );
}

/* Hook for consumers */
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used inside a ToastProvider");
  }
  return ctx;
}

/* CSS-in-JS minimal styles (you can move to your CSS file) */
const wrapperStyle = {
  position: "fixed",
  top: 74, // just below header — adjust to match your header height
  right: 24,
  zIndex: 1600,
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-end",
  gap: 8,
  pointerEvents: "none", // allow clicks through to small gaps - buttons override
};

const toastStyle = {
  minWidth: 260,
  maxWidth: 420,
  pointerEvents: "auto",
  borderRadius: 8,
  overflow: "hidden",
};
