// src/components/Header.jsx
import React, { useEffect, useState, useMemo, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import feather from "feather-icons";
import useAuth from "../hooks/useAuth";
import useEmail from "../hooks/useEmail";
import EmailDetailModal from "./EmailDetailModal";
import NoticesAlertsDropdown from "./NoticesAlertsDropdown";

/**
 * Header.jsx
 * - Exact header structure with alerts, messages, emails and user dropdown
 * - Shows emails where current user is recipient or requester
 * - Shows only title and time in dropdown
 */
export default function Header({
  alerts = [],
  messages = [],
  onSidebarToggle,
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { emails, listEmails, listLoading } = useEmail();

  // State for emails dropdown
  const [userEmails, setUserEmails] = useState([]);
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [showEmailModal, setShowEmailModal] = useState(false);

  // Run feather.replace on mount
  useEffect(() => {
    try {
      feather.replace();
    } catch (e) {
      // ignore if feather not available
    }
  }, []);

  // Fetch emails on component mount and when user changes
  useEffect(() => {
    if (user?.id) {
      listEmails({ limit: 100, offset: 0 });
    }
  }, [user?.id, listEmails]);

  // Filter emails where user is recipient or requester
  useEffect(() => {
    if (user?.id && emails.length > 0) {
      const filtered = emails
        .filter((email) => {
          // Check if user is the requester
          if (email.requester_id === user.id) return true;

          // Check if user is in recipients array
          if (email.recipients && Array.isArray(email.recipients)) {
            return email.recipients.some((recipient) => {
              if (typeof recipient === "string") {
                return recipient === user.email;
              }
              return (
                recipient.user_id === user.id || recipient.email === user.email
              );
            });
          }

          return false;
        })
        .sort((a, b) => {
          // Sort by date (newest first)
          const dateA = new Date(a.created_at || a.sent_at || a.createdAt || 0);
          const dateB = new Date(b.created_at || b.sent_at || b.createdAt || 0);
          return dateB - dateA;
        })
        .slice(0, 5); // Get only 5 most recent

      setUserEmails(filtered);
    }
  }, [emails, user]);

  // Default demo messages if none provided
  const _messages = useMemo(() => {
    return messages.length
      ? messages
      : [
          {
            id: 1,
            img: "/assets/img/illustrations/profiles/profile-2.png",
            from: "Thomas Wilcox",
            text: "Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
            time: "58m",
          },
          {
            id: 2,
            img: "/assets/img/illustrations/profiles/profile-3.png",
            from: "Emily Fowler",
            text: "Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
            time: "2d",
          },
          {
            id: 3,
            img: "/assets/img/illustrations/profiles/profile-4.png",
            from: "Marshall Rosencrantz",
            text: "Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
            time: "3d",
          },
          {
            id: 4,
            img: "/assets/img/illustrations/profiles/profile-5.png",
            from: "Colby Newton",
            text: "Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
            time: "3d",
          },
        ];
  }, [messages]);

  const handleSidebarToggle = useCallback(
    (e) => {
      e && e.preventDefault();
      if (typeof onSidebarToggle === "function") onSidebarToggle();
      window.dispatchEvent(new CustomEvent("app:toggleSidebar"));
    },
    [onSidebarToggle],
  );

  const handleLogout = useCallback(
    (e) => {
      e && e.preventDefault();
      try {
        logout && logout();
      } catch (err) {
        console.error(err);
      }
      navigate("/login", { replace: true });
    },
    [logout, navigate],
  );

  const handleEmailClick = useCallback((email) => {
    setSelectedEmail(email);
    setShowEmailModal(true);
  }, []);

  const closeEmailModal = useCallback(() => {
    setShowEmailModal(false);
    setSelectedEmail(null);
  }, []);

  // Format time for dropdown
  const formatTimeForDropdown = useCallback((dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now - date) / (1000 * 60 * 60));

    if (diffInHours < 24) {
      return date.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    } else if (diffInHours < 168) {
      // Less than 7 days
      const days = Math.floor(diffInHours / 24);
      return `${days}d ago`;
    } else {
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
    }
  }, []);

  // Get email icon based on user role
  const getEmailIcon = useCallback(
    (email) => {
      if (email.requester_id === user?.id) {
        return "send"; // Sent by user
      }
      return "inbox"; // Received
    },
    [user],
  );

  return (
    <>
      <nav
        className="topnav navbar navbar-expand shadow justify-content-between justify-content-sm-start navbar-light bg-white"
        id="sidenavAccordion"
      >
        {/* Sidenav Toggle Button*/}
        <button
          className="btn btn-icon btn-transparent-dark order-1 order-lg-0 me-2 ms-lg-2 me-lg-0"
          id="sidebarToggle"
          onClick={handleSidebarToggle}
          aria-label="Toggle sidebar"
        >
          <i data-feather="menu"></i>
        </button>

        {/* Navbar Brand */}
        <Link className="navbar-brand pe-3 ps-5 ps-lg-2" to="/">
          <img
            src="https://www.swish.global/wp-content/uploads/2025/07/logo.png"
            alt=""
          />
          <h1
            style={{
              fontSize: "12px",
              marginLeft: "5px",
            }}
          >
            User Matrix
          </h1>
        </Link>

        {/* Navbar Items */}
        <ul className="navbar-nav align-items-center ms-auto">
          {/* Mobile search (kept) */}
          <li className="nav-item dropdown no-caret me-3 d-lg-none">
            <a
              className="btn btn-icon btn-transparent-dark dropdown-toggle"
              id="searchDropdown"
              href="#!"
              role="button"
              data-bs-toggle="dropdown"
              aria-haspopup="true"
              aria-expanded="false"
            >
              <i data-feather="search"></i>
            </a>
            <div
              className="dropdown-menu dropdown-menu-end p-3 shadow animated--fade-in-up"
              aria-labelledby="searchDropdown"
            >
              <form
                className="form-inline me-auto w-100"
                onSubmit={(e) => e.preventDefault()}
              >
                <div className="input-group input-group-joined input-group-solid">
                  <input
                    className="form-control pe-0"
                    type="text"
                    placeholder="Search for..."
                    aria-label="Search"
                  />
                  <div className="input-group-text">
                    <i data-feather="search"></i>
                  </div>
                </div>
              </form>
            </div>
          </li>

          {/* Notices Alerts Dropdown */}
          <NoticesAlertsDropdown />

          {/* Messages Dropdown (Kept as demo) */}
          <li className="nav-item dropdown no-caret d-none d-sm-block me-3 dropdown-notifications">
            {/* <a
              className="btn btn-icon btn-transparent-dark dropdown-toggle"
              id="navbarDropdownMessages"
              href="#!"
              role="button"
              data-bs-toggle="dropdown"
              aria-haspopup="true"
              aria-expanded="false"
            >
              <i data-feather="message-square"></i>
            </a> */}
            <div
              className="dropdown-menu dropdown-menu-end border-0 shadow animated--fade-in-up"
              aria-labelledby="navbarDropdownMessages"
            >
              <h6 className="dropdown-header dropdown-notifications-header">
                <i className="me-2" data-feather="message-square"></i>
                Message Center
              </h6>

              {_messages.map((m) => (
                <a
                  key={m.id}
                  className="dropdown-item dropdown-notifications-item"
                  href="#!"
                >
                  <img
                    className="dropdown-notifications-item-img"
                    src={m.img}
                    alt={m.from}
                  />
                  <div className="dropdown-notifications-item-content">
                    <div className="dropdown-notifications-item-content-text">
                      {m.text}
                    </div>
                    <div className="dropdown-notifications-item-content-details">
                      {m.from} · {m.time}
                    </div>
                  </div>
                </a>
              ))}

              <a
                className="dropdown-item dropdown-notifications-footer"
                href="#!"
              >
                Read All Messages
              </a>
            </div>
          </li>

          {/* User Dropdown */}
          <li className="nav-item dropdown no-caret dropdown-user me-3 me-lg-4">
            <a
              className="btn btn-icon btn-transparent-dark dropdown-toggle"
              id="navbarDropdownUserImage"
              href="#!"
              role="button"
              data-bs-toggle="dropdown"
              aria-haspopup="true"
              aria-expanded="false"
            >
              <img
                className="img-fluid"
                src={
                  user?.profile_img ||
                  "/assets/img/illustrations/profiles/profile-1.png"
                }
                alt="profile"
              />
            </a>
            <div
              className="dropdown-menu dropdown-menu-end border-0 shadow animated--fade-in-up"
              aria-labelledby="navbarDropdownUserImage"
            >
              <h6 className="dropdown-header d-flex align-items-center">
                <img
                  className="dropdown-user-img"
                  src={
                    user?.profile_img ||
                    "/assets/img/illustrations/profiles/profile-1.png"
                  }
                  alt="user"
                />
                <div className="dropdown-user-details">
                  <div className="dropdown-user-details-name">
                    {user?.name || "Valerie Luna"}
                  </div>
                  <div className="dropdown-user-details-email">
                    {user?.email ? (
                      <span>{user.email}</span>
                    ) : (
                      <a href="#!">[email&nbsp;protected]</a>
                    )}
                  </div>
                </div>
              </h6>

              <div className="dropdown-divider"></div>

              <Link className="dropdown-item" to="/account">
                <div className="dropdown-item-icon">
                  <i data-feather="settings"></i>
                </div>
                Account
              </Link>

              <a className="dropdown-item" href="#!" onClick={handleLogout}>
                <div className="dropdown-item-icon">
                  <i data-feather="log-out"></i>
                </div>
                Logout
              </a>
            </div>
          </li>
        </ul>
      </nav>

      {/* Email Detail Modal */}
      {showEmailModal && (
        <EmailDetailModal
          email={selectedEmail}
          user={user}
          onClose={closeEmailModal}
        />
      )}
    </>
  );
}
