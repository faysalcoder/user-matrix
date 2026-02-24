// src/pages/Register.jsx
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../api/axios"; // adjust path if your axios instance is elsewhere

export default function Register() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    employee_id: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [alert, setAlert] = useState(null); // { type: 'success'|'danger', text: '' }

  function onChange(e) {
    setForm((s) => ({ ...s, [e.target.name]: e.target.value }));
  }

  function validate() {
    if (!form.name.trim()) return "Please enter your full name.";
    if (!form.employee_id.trim()) return "Please enter your employee ID.";
    if (!form.email.trim()) return "Please enter your email.";
    // simple email regex
    // eslint-disable-next-line
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRe.test(form.email)) return "Please enter a valid email address.";
    if (form.password.length < 6)
      return "Password must be at least 6 characters.";
    if (form.password !== form.confirmPassword)
      return "Passwords do not match.";
    return null;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setAlert(null);

    const v = validate();
    if (v) {
      setAlert({ type: "danger", text: v });
      return;
    }

    setSubmitting(true);
    try {
      // send employee_id too — backend may accept or ignore it
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        employee_id: form.employee_id.trim(),
      };

      const res = await API.post("/api/v1/auth/register", payload);

      // attempt to detect success
      const success =
        res?.data?.success ?? (res.status >= 200 && res.status < 300);

      if (success) {
        setAlert({
          type: "success",
          text: "Registered successfully. Redirecting to login...",
        });
        setTimeout(() => navigate("/login"), 1000);
      } else {
        const msg = res?.data?.message || "Registration failed";
        setAlert({
          type: "danger",
          text: Array.isArray(msg) ? msg.join(", ") : msg,
        });
      }
    } catch (err) {
      console.error("Register error:", err);
      const message =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.response?.data?.errors ||
        err.message ||
        "Registration failed";
      // handle validation object responses
      let text = message;
      if (typeof message === "object") {
        // extract first error string
        const firstKey = Object.keys(message)[0];
        text = Array.isArray(message[firstKey])
          ? message[firstKey].join(", ")
          : String(message[firstKey]);
      }
      setAlert({ type: "danger", text });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main
      className="form-signin w-100 m-auto"
      style={{
        maxWidth: 420,
        padding: 18,
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
      }}
    >
      <form className="w-100" onSubmit={handleSubmit}>
        <div className="text-center mb-3">
          <img
            src="https://www.swish.global/wp-content/uploads/2023/02/swish-logo-gray.png"
            alt="logo"
            style={{ maxWidth: 180 }}
          />
          <h5 className="mt-2">User Matrix Register</h5>
        </div>

        {alert && (
          <div
            className={`alert alert-${alert.type} alert-dismissible fade show`}
            role="alert"
          >
            {alert.text}
            <button
              type="button"
              className="btn-close"
              onClick={() => setAlert(null)}
            ></button>
          </div>
        )}

        <div className="form-floating mb-2">
          <input
            name="name"
            value={form.name}
            onChange={onChange}
            required
            className="form-control"
            id="name"
            placeholder="Full Name"
          />
          <label htmlFor="name">Full Name</label>
        </div>

        <div className="form-floating mb-2">
          <input
            name="employee_id"
            value={form.employee_id}
            onChange={onChange}
            required
            className="form-control"
            id="employee_id"
            placeholder="Employee ID"
          />
          <label htmlFor="employee_id">Employee ID</label>
        </div>

        <div className="form-floating mb-2">
          <input
            name="email"
            value={form.email}
            onChange={onChange}
            type="email"
            required
            className="form-control"
            id="email"
            placeholder="Email"
          />
          <label htmlFor="email">Email</label>
        </div>

        <div className="form-floating position-relative mb-2">
          <input
            name="password"
            value={form.password}
            onChange={onChange}
            type={showPass ? "text" : "password"}
            required
            className="form-control"
            id="password"
            placeholder="Password"
            minLength={6}
          />
          <label htmlFor="password">Password</label>
          <i
            className={`bi ${showPass ? "bi-eye-slash" : "bi-eye"}`}
            style={{
              position: "absolute",
              right: 12,
              top: "50%",
              transform: "translateY(-50%)",
              cursor: "pointer",
              fontSize: 18,
            }}
            onClick={() => setShowPass((s) => !s)}
          ></i>
        </div>

        <div className="form-floating position-relative mb-3">
          <input
            name="confirmPassword"
            value={form.confirmPassword}
            onChange={onChange}
            type={showConfirm ? "text" : "password"}
            required
            className="form-control"
            id="confirmPassword"
            placeholder="Confirm Password"
            minLength={6}
          />
          <label htmlFor="confirmPassword">Confirm Password</label>
          <i
            className={`bi ${showConfirm ? "bi-eye-slash" : "bi-eye"}`}
            style={{
              position: "absolute",
              right: 12,
              top: "50%",
              transform: "translateY(-50%)",
              cursor: "pointer",
              fontSize: 18,
            }}
            onClick={() => setShowConfirm((s) => !s)}
          ></i>
        </div>

        <button
          className="btn btn-lg btn-dark w-100 mb-2"
          type="submit"
          disabled={submitting}
        >
          {submitting ? "Registering..." : "Register"}
        </button>

        <div className="text-center">
          <small>
            Already registered? <Link to="/login">Login</Link>
          </small>
        </div>
      </form>
    </main>
  );
}
