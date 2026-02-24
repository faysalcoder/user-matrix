// src/components/auth/ForgotPasswordModal.jsx
import React, { useEffect, useRef, useState } from "react";
import API from "../../api/axios";

/**
 * ForgotPasswordModal - Bootstrap modal component with fallback
 * id prop default: "forgotPasswordModal"
 */
export default function ForgotPasswordModal({ id = "forgotPasswordModal" }) {
  const ref = useRef(null);
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);
  const [validationError, setValidationError] = useState(null);

  // If bootstrap is not present, provide a close handler to cleanup backdrop
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    // wire up any close buttons to also remove fallback backdrop
    const closeBtns = root.querySelectorAll("[data-fallback-close]");
    const handler = () => removeFallbackBackdrop();
    closeBtns.forEach((b) => b.addEventListener("click", handler));
    return () =>
      closeBtns.forEach((b) => b.removeEventListener("click", handler));
  }, []);

  async function handleSubmit(e) {
    e && e.preventDefault();
    setValidationError(null);
    setMessage(null);

    const emailTrim = (email || "").trim();
    if (!emailTrim) {
      setValidationError("Please enter your registered email address.");
      return;
    }
    // basic email check
    // eslint-disable-next-line
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRe.test(emailTrim)) {
      setValidationError("Please provide a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await API.post("/api/v1/auth/forgot-password", {
        email: emailTrim,
      });
      const msg =
        res?.data?.message ??
        "If that email is registered, a reset link has been sent.";
      setMessage({ type: "success", text: msg });
    } catch (err) {
      console.error(
        "Forgot password error:",
        err?.response?.data ?? err.message
      );
      const serverMsg =
        err?.response?.data?.message ||
        "Unable to process request. Try again later.";
      setMessage({ type: "danger", text: serverMsg });
    } finally {
      setSubmitting(false);
    }
  }

  // Fallback cleanup: remove modal backdrop if we created one
  function removeFallbackBackdrop() {
    const existing = document.querySelector(".modal-backdrop.fallback");
    if (existing) existing.remove();
    const el = document.getElementById(id);
    if (el) {
      el.classList.remove("show", "d-block");
      el.style.display = "none";
      el.setAttribute("aria-hidden", "true");
      el.removeAttribute("aria-modal");
    }
  }

  return (
    <div
      className="modal fade"
      id={id}
      tabIndex="-1"
      aria-labelledby={`${id}Label`}
      aria-hidden="true"
      ref={ref}
      data-bs-backdrop="static"
      data-bs-keyboard="false"
    >
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content">
          <form onSubmit={handleSubmit} noValidate>
            <div className="modal-header">
              <h5 className="modal-title" id={`${id}Label`}>
                Forgot Password
              </h5>
              <button
                type="button"
                className="btn-close"
                data-bs-dismiss="modal"
                aria-label="Close"
                data-fallback-close="true"
                disabled={submitting}
              />
            </div>

            <div className="modal-body">
              <p>
                Enter the email associated with your account. You’ll receive a
                reset link if it exists.
              </p>

              {message && (
                <div
                  className={`alert alert-${message.type} alert-dismissible fade show`}
                  role="alert"
                >
                  {message.text}
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => setMessage(null)}
                  />
                </div>
              )}

              {validationError && (
                <div
                  className="alert alert-warning alert-dismissible fade show"
                  role="alert"
                >
                  {validationError}
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => setValidationError(null)}
                  />
                </div>
              )}

              <div className="mb-3">
                <label htmlFor={`${id}-email`} className="form-label">
                  Email address
                </label>
                <input
                  id={`${id}-email`}
                  className="form-control"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                data-bs-dismiss="modal"
                data-fallback-close="true"
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <span
                      className="spinner-border spinner-border-sm me-2"
                      role="status"
                      aria-hidden="true"
                    />
                    Sending...
                  </>
                ) : (
                  "Send reset link"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
