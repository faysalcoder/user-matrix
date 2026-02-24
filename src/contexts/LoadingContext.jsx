// src/contexts/LoadingContext.jsx
import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

const LoadingContext = createContext(null);

export function LoadingProvider({ children }) {
  const [loadingCount, setLoadingCount] = useState(0);
  const show = useCallback(() => setLoadingCount((c) => c + 1), []);
  const hide = useCallback(
    () => setLoadingCount((c) => Math.max(0, c - 1)),
    []
  );
  const isLoading = loadingCount > 0;

  const withLoading = useCallback(
    async (fn) => {
      try {
        show();
        const result = await fn();
        hide();
        return result;
      } catch (err) {
        hide();
        throw err;
      }
    },
    [show, hide]
  );

  const value = useMemo(
    () => ({ show, hide, withLoading, isLoading }),
    [show, hide, withLoading, isLoading]
  );

  return (
    <LoadingContext.Provider value={value}>
      {children}
      <GlobalLoading visible={isLoading} />
    </LoadingContext.Provider>
  );
}

export function useLoading() {
  const ctx = useContext(LoadingContext);
  if (!ctx) {
    throw new Error("useLoading must be used inside a LoadingProvider");
  }
  return ctx;
}

/* Global loading overlay component */
function GlobalLoading({ visible }) {
  if (!visible) return null;
  return (
    <div style={overlayStyle} aria-hidden={!visible}>
      <div style={spinnerBoxStyle}>
        <div
          className="spinner-border"
          role="status"
          style={{ width: 48, height: 48 }}
        >
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    </div>
  );
}

/* Styles */
const overlayStyle = {
  position: "fixed",
  inset: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: "rgba(16,24,40,0.24)",
  zIndex: 1500,
  transition: "opacity 160ms ease",
};

const spinnerBoxStyle = {
  padding: 16,
  borderRadius: 12,
  background: "rgba(255,255,255,0.95)",
  boxShadow: "0 6px 18px rgba(16,24,40,0.12)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};
