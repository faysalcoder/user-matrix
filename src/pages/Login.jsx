import React, { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import useAuth from "../hooks/useAuth";

import ForgotPasswordModal from "../components/auth/ForgotPasswordModal";
import ResetPasswordModal from "../components/auth/ResetPasswordModal";

import "../styles/login.css"; // styles for merged inputs + eye icon

export default function Login() {
  const { login, authError, setAuthError, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({
    loginInput: "",
    password: "",
    stayLoggedIn: false,
  });
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState(null);
  const [resetToken, setResetToken] = useState("");
  const [passwordFocused, setPasswordFocused] = useState(false);

  const from = location.state?.from?.pathname || "/";

  useEffect(() => {
    setAuthError && setAuthError(null);
    setLocalError(null);
    if (user) redirectByRole(user);

    const q = new URLSearchParams(location.search);
    const token = q.get("token") || "";
    if (token) {
      setResetToken(token);
      // show reset modal after mount
      setTimeout(() => showModal("resetPasswordModal"), 200);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onChange(e) {
    const { name, value, type, checked } = e.target;
    setForm((s) => ({ ...s, [name]: type === "checkbox" ? checked : value }));
  }

  function redirectByRole(u) {
    const role = String(u?.role ?? "");
    if (role === "0") navigate("/superadmin", { replace: true });
    else if (role === "1") navigate("/admin", { replace: true });
    else if (role === "3") navigate("/hod", { replace: true });
    else navigate(from, { replace: true });
  }

  function friendlyValidation() {
    if (!form.loginInput.trim())
      return "Please enter your email or employee ID.";
    if (!form.password) return "Please enter your password.";
    return null;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLocalError(null);
    setAuthError && setAuthError(null);

    const validation = friendlyValidation();
    if (validation) {
      setLocalError(validation);
      return;
    }

    setSubmitting(true);
    try {
      const res = await login({
        loginInput: form.loginInput.trim(),
        password: form.password,
      });
      setSubmitting(false);
      if (res && res.success) {
        const u = res.user ?? (res.data && res.data.user) ?? null;
        try {
          if (u?.employee_id)
            localStorage.setItem("employee_id", u.employee_id);
        } catch (e) {}
        redirectByRole(u || {});
      } else {
        const msg = (res && res.message) || "Invalid credentials";
        setAuthError && setAuthError(msg);
      }
    } catch (err) {
      setSubmitting(false);
      const fallback =
        (err && (err.message || "Login failed")) || "Login failed";
      setAuthError && setAuthError(fallback);
    }
  }

  /* ---------- Modal helpers ---------- */
  function showModal(domId) {
    try {
      const el = document.getElementById(domId);
      if (!el) {
        console.warn("Modal element not found:", domId);
        return;
      }

      // Use bootstrap Modal if available
      if (window.bootstrap && window.bootstrap.Modal) {
        const Modal = window.bootstrap.Modal;
        const inst =
          Modal.getInstance(el) ||
          new Modal(el, { backdrop: "static", keyboard: false });
        inst.show();
        return;
      }

      // Fallback: manually show modal and add backdrop
      const alreadyBackdrop = document.querySelector(
        ".modal-backdrop.fallback"
      );
      if (!alreadyBackdrop) {
        const backdrop = document.createElement("div");
        backdrop.className = "modal-backdrop fallback fade show";
        document.body.appendChild(backdrop);
      }
      el.classList.add("show", "d-block");
      el.style.display = "block";
      el.removeAttribute("aria-hidden");
      el.setAttribute("aria-modal", "true");
      return;
    } catch (e) {
      console.error("showModal error:", e);
    }
  }

  // keyboard handler for the eye icon (toggle with Enter / Space)
  function handleToggleKey(e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setShowPass((s) => !s);
    }
  }

  return (
    <>
      <ForgotPasswordModal id="forgotPasswordModal" />
      <ResetPasswordModal id="resetPasswordModal" initialToken={resetToken} />

      <main
        className="form-signin w-100 m-auto text-center"
        style={{
          maxWidth: 330,

          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#f5f5f5 !important",
        }}
      >
        <form className="w-100" onSubmit={handleSubmit} noValidate>
          <div className="text-center mb-3">
            <img
              src="https://www.swish.global/wp-content/uploads/2023/02/swish-logo-gray.png"
              alt="logo"
              style={{ maxWidth: 300 }}
            />
            <h5 className="mt-2">User Matrix Login</h5>
          </div>

          {authError && (
            <div
              className="alert alert-danger alert-dismissible fade show"
              role="alert"
            >
              {authError}
              <button
                type="button"
                className="btn-close"
                onClick={() => setAuthError && setAuthError(null)}
              />
            </div>
          )}

          {localError && (
            <div
              className="alert alert-warning alert-dismissible fade show"
              role="alert"
            >
              {localError}
              <button
                type="button"
                className="btn-close"
                onClick={() => setLocalError(null)}
              />
            </div>
          )}

          {/* merged inputs block (no extra gap between them) */}
          <div className="inputs-merged">
            <div className="form-floating email-floating">
              <input
                name="loginInput"
                value={form.loginInput}
                onChange={onChange}
                className="form-control"
                id="emailOrEmp"
                placeholder="Email or Employee ID"
                required
                autoComplete="username"
                disabled={submitting}
              />
              <label htmlFor="emailOrEmp">Email or Employee ID</label>
            </div>

            <div className="form-floating position-relative password-floating">
              <input
                name="password"
                value={form.password}
                onChange={onChange}
                type={showPass ? "text" : "password"}
                className="form-control"
                id="password"
                placeholder="Password"
                required
                autoComplete="current-password"
                disabled={submitting}
                onFocus={() => setPasswordFocused(true)}
                onBlur={() => setPasswordFocused(false)}
                style={{
                  paddingRight: 44, // leave room for the eye icon
                  ...(passwordFocused
                    ? {
                        borderColor: "#86b7fe",
                        boxShadow: "0 0 0 .25rem rgba(13,110,253,.25)",
                      }
                    : {}),
                }}
              />
              <label htmlFor="password">Password</label>

              <i
                className={`bi ${showPass ? "bi-eye-slash" : "bi-eye"} password-eye`}
                onClick={() => setShowPass((s) => !s)}
                onKeyDown={handleToggleKey}
                role="button"
                tabIndex={0}
                aria-label={showPass ? "Hide password" : "Show password"}
                title={showPass ? "Hide password" : "Show password"}
              />
            </div>
          </div>

          <div
            className="d-flex align-items-center justify-content-between mb-3"
            style={{ marginTop: 10 }}
          >
            <div className="form-check">
              <input
                name="stayLoggedIn"
                type="checkbox"
                className="form-check-input"
                id="stay_loggedin"
                checked={form.stayLoggedIn}
                onChange={onChange}
                disabled={submitting}
              />
              <label className="form-check-label" htmlFor="stay_loggedin">
                Stay logged in
              </label>
            </div>

            <div>
              <a
                href="#forgot"
                onClick={(e) => {
                  e.preventDefault();
                  showModal("forgotPasswordModal");
                }}
                className="text-decoration-none"
              >
                Forgot password?
              </a>
            </div>
          </div>

          <button
            className="btn btn-lg btn-dark w-100"
            type="submit"
            disabled={submitting}
          >
            {submitting ? (
              <>
                <span
                  className="spinner-border spinner-border-sm me-2"
                  role="status"
                  aria-hidden="true"
                />
                Logging in...
              </>
            ) : (
              "Login"
            )}
          </button>

          {/* <p className="text-center mt-3">
            Don't have an account? <Link to="/register">Register</Link>
          </p> */}
        </form>
      </main>
    </>
  );
}
