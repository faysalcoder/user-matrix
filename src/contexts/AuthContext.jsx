// src/contexts/AuthContext.jsx
import React, { createContext, useContext, useEffect, useState } from "react";
import API, { setAuthHeader, clearAuthHeader } from "../api/axios";

const AuthContext = createContext();

/**
 * AuthProvider
 * - login(payload) expects { loginInput, password } where loginInput can be email or employee id
 * - register(payload) optional (kept minimal)
 * - logout() clears storage and axios defaults
 * - user: user object from backend, token: jwt or token string
 */
export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem("token");
    } catch {
      return null;
    }
  });
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [authError, setAuthError] = useState(null);

  // Ensure axios default header is in sync with initial token (in case other modules use API.defaults)
  useEffect(() => {
    if (token) {
      setAuthHeader(token);
    } else {
      clearAuthHeader();
    }
  }, []); // run once on mount

  // Initialize user if token exists
  useEffect(() => {
    let mounted = true;

    async function init() {
      if (!token) {
        // ensure no default auth header and nothing cached in memory
        clearAuthHeader();
        setLoading(false);
        return;
      }

      // Make sure axios default header mirrors token right before making the call
      setAuthHeader(token);

      try {
        const res = await API.get("/api/v1/auth/me");
        // Normalize response shapes: res.data.data or res.data
        const payload = res?.data?.data ?? res?.data ?? null;
        if (mounted) {
          setUser(payload);
          setAuthError(null);
        }
      } catch (err) {
        console.error(
          "Auth init /me error:",
          err?.response?.data ?? err.message
        );
        // token invalid or other issue -> logout (this will clear axios defaults too)
        logout();
      } finally {
        if (mounted) setLoading(false);
      }
    }

    init();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Helper to extract a friendly message from axios error
  function extractErrorMessage(err) {
    if (!err) return "Request failed";
    if (typeof err === "string") return err;
    if (err?.response?.data) {
      const d = err.response.data;
      // common shapes: { message: '...', error: '...' } or { errors: { field: ['x'] } }
      if (d.message) return d.message;
      if (d.error) return d.error;
      if (d.errors) {
        const k = Object.keys(d.errors)[0];
        const v = d.errors[k];
        if (Array.isArray(v)) return v.join(", ");
        return String(v);
      }
      // fallback stringify
      return JSON.stringify(d);
    }
    return err.message || String(err);
  }

  // LOGIN: accepts { loginInput, password }
  async function login({ loginInput, password }) {
    setAuthError(null);
    try {
      // Send both fields so backend can match either email OR employee_id.
      const payload = {
        email: loginInput,
        employee_id: loginInput,
        password,
      };

      const res = await API.post("/api/v1/auth/login", payload);

      // Expected response shapes:
      // { success:true, data: { token, user } } OR { token: '...', user: {...} }
      const data = res?.data?.data ?? res?.data ?? {};
      const tokenFromRes = data.token ?? res?.data?.token ?? null;
      // Sometimes user is nested in data.user
      const userFromRes = data.user ?? res?.data?.user ?? data ?? null;

      if (!tokenFromRes) {
        // If backend returns token in a non-standard place, try to find it
        const msg = res?.data?.message || "No token returned from server";
        setAuthError(msg);
        return { success: false, message: msg };
      }

      // persist token & employee_id
      try {
        localStorage.setItem("token", tokenFromRes);
        if (userFromRes?.employee_id) {
          localStorage.setItem("employee_id", userFromRes.employee_id);
        }
      } catch (e) {
        // ignore localStorage errors
      }

      // Make axios defaults reflect the new token immediately
      setAuthHeader(tokenFromRes);

      setToken(tokenFromRes);
      setUser(userFromRes);
      setAuthError(null);
      return { success: true, user: userFromRes, token: tokenFromRes };
    } catch (err) {
      console.error("Login error:", err?.response?.data ?? err.message);
      const msg = extractErrorMessage(err);
      setAuthError(msg);
      return { success: false, message: msg };
    }
  }

  // REGISTER (minimal) - optional usage
  async function register(payload) {
    setAuthError(null);
    try {
      const res = await API.post("/api/v1/auth/register", payload);
      return { success: true, data: res.data };
    } catch (err) {
      const msg = extractErrorMessage(err);
      setAuthError(msg);
      return { success: false, message: msg };
    }
  }

  function logout() {
    try {
      localStorage.removeItem("token");
      localStorage.removeItem("employee_id");
    } catch {}
    // ensure axios default header removed immediately
    clearAuthHeader();

    // clear react state
    setToken(null);
    setUser(null);
    setAuthError(null);
  }

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        loading,
        authError,
        setAuthError,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// hook
export function useAuthContext() {
  return useContext(AuthContext);
}
export default useAuthContext;
