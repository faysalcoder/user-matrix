// src/api/axios.js
import axios from "axios";

const API = axios.create({
  baseURL: "http://localhost:8000",
  // baseURL: "https://matrix.swish.global",
  timeout: 15000,
});

// Helper: set default auth header for any callers that rely on defaults
export function setAuthHeader(token) {
  if (token) {
    API.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  }
}

// Helper: clear default auth header
export function clearAuthHeader() {
  try {
    delete API.defaults.headers.common["Authorization"];
  } catch (e) {
    // ignore
  }
}

// Attach token automatically if present in localStorage at request-time
API.interceptors.request.use(
  (config) => {
    try {
      const token = localStorage.getItem("token");
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      } else if (config.headers && config.headers.Authorization === undefined) {
        // ensure we don't accidentally leave an old header
        delete config.headers.Authorization;
      }
    } catch (e) {
      // ignore storage errors
    }

    // Instead of setting Cache-Control header (which triggers CORS preflight),
    // append a cache-busting query param for GET requests so browser won't return stale cached responses.
    // You can opt out per-request by passing config.cacheBuster = false
    if (
      config.method &&
      config.method.toLowerCase() === "get" &&
      config.cacheBuster !== false
    ) {
      // preserve existing params if any
      config.params = config.params ? { ...config.params } : {};
      // add timestamp
      config.params._ts = Date.now();
    }

    return config;
  },
  (err) => Promise.reject(err),
);

export default API;
