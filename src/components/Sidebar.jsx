// src/components/Sidebar.jsx
import React, { useEffect, useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import feather from "feather-icons";
import useAuth from "../hooks/useAuth";

/**
 * Sidebar component (nav only)
 * Props:
 *  - isOpen (bool) : whether sidebar is open (true) or collapsed (false).
 *  - className (string) : optional extra classes.
 *
 * Role mapping on user.role:
 * 0 = superadmin, 1 = admin, 2 = user, 3 = hod
 */
export default function Sidebar({ isOpen = true, className = "" }) {
  const { user } = useAuth();
  const location = useLocation();
  const role = String(user?.role ?? "2");

  // ensure feather icons render on mount and whenever location or menu structure changes
  useEffect(() => {
    try {
      feather.replace();
    } catch (e) {
      // ignore
    }
  }, [location.pathname]);

  const menu = useMemo(
    () => [
      {
        heading: "Home",
        items: [
          {
            key: "dashboard",
            title: "My Dashboard",
            icon: "airplay",
            to: "/",
            allowed: ["0", "1", "2", "3", "4"],
          },
          {
            key: "notices",
            title: "All Notices",
            icon: "bell",
            to: "/notices",
            allowed: ["0", "1", "2", "3", "4"],
          },
          {
            key: "sops",
            title: "All SOP files",
            icon: "file",
            to: "/sops",
            allowed: ["0", "3", "4"],
          },
          {
            key: "forms",
            title: "All Forms",
            icon: "file",
            to: "/forms",
            allowed: ["0", "1", "2", "3", "4"],
          },
        ],
      },
      {
        heading: "RACI Matrix",
        items: [
          {
            key: "raci-dashboard",
            title: "RACI Dashboard",
            icon: "bar-chart-2",
            to: "/raci/dashboard",
            allowed: ["0", "1", "2", "3", "4"],
          },
          {
            key: "my-work",
            title: "My Work",
            icon: "check-square",
            to: "/raci/my-work",
            allowed: ["0", "1", "2", "3", "4"],
          },
        ],
      },
      {
        heading: "Help Desk",
        items: [
          {
            key: "helpdesk-dashboard",
            title: "Help Desk Dashboard",
            icon: "grid",
            to: "/help-desk/dashboard",
            allowed: ["0", "1", "4"],
          },
          {
            key: "create-new-ticket",
            title: "Create New Ticket",
            icon: "file-plus",
            to: "/help-desk/my-tickets/create",
            allowed: ["0", "1", "2", "3", "4"],
          },

          {
            key: "my-tickets",
            title: "My Tickets",
            icon: "file-text",
            to: "/help-desk/my-tickets",
            allowed: ["0", "1", "2", "3", "4"],
          },
        ],
      },
      {
        heading: "Meeting Room Booking",
        items: [
          {
            key: "meeting-room-booking",
            title: "Meeting Room Booking",
            icon: "calendar",
            to: "/meeting-room-booking",
            allowed: ["0", "1", "2", "3", "4"],
          },
          {
            key: "manage-meetings",
            title: "Manage Meetings",
            icon: "clock",
            to: "/manage-meetings",
            allowed: ["0", "1"],
          },
        ],
      },
      {
        heading: "Super Admin",
        items: [
          {
            key: "manage-users",
            title: "Manage Users",
            icon: "users",
            to: "/manage-users",
            allowed: ["0"],
          },
          {
            key: "manage-wings",
            title: "Manage Wing & Subwing",
            icon: "check",
            to: "/manage-wings",
            allowed: ["0"],
          },
          {
            key: "manage-locations",
            title: "Manage Locations",
            icon: "map",
            to: "/manage-locations",
            allowed: ["0"],
          },
          {
            key: "manage-notices",
            title: "Manage Notices",
            icon: "bell",
            to: "/manage-notices",
            allowed: ["0"],
          },
          {
            key: "manage-raci",
            title: "Manage Raci",
            icon: "share-2",
            to: "/raci/manage",
            allowed: ["0"],
          },
          {
            key: "manage-helpdesk-members",
            title: "Manage Help Desk Members",
            icon: "user-plus",
            to: "/manage-helpdesk-members",
            allowed: ["0"],
          },
          {
            key: "manage-meetings",
            title: "Manage Meetings",
            icon: "calendar",
            to: "/manage-meetings",
            allowed: ["0"],
          },

          {
            key: "manage-forms",
            title: "Manage Forms",
            icon: "file-plus",
            to: "/manage-forms",
            allowed: ["0"],
          },
          {
            key: "manage-sops",
            title: "Manage SOPs",
            icon: "file-text",
            to: "/manage-sops",
            allowed: ["0"],
          },
          {
            key: "manage-emails",
            title: "Manage Emails",
            icon: "mail",
            to: "/manage-emails",
            allowed: ["0"],
          },
        ],
      },
    ],
    [],
  );

  function collapseId(prefix) {
    return `collapse-${String(prefix).replace(/\s+/g, "-").toLowerCase()}`;
  }

  function allowed(allowedRoles) {
    if (!allowedRoles || !Array.isArray(allowedRoles)) return true;
    return allowedRoles.includes(role);
  }

  function renderLinkItem(item) {
    const isActive =
      item.to &&
      (location.pathname === item.to ||
        location.pathname.startsWith(item.to + "/"));
    return (
      <Link
        to={item.to || "#"}
        className={`nav-link ${isActive ? "active" : ""}`}
        key={item.title + (item.to || "")}
      >
        {item.title}
        {item.badge && (
          <span className={`badge ${item.badge.variant} ms-auto`}>
            {item.badge.text}
          </span>
        )}
      </Link>
    );
  }

  function renderCollapseItem(item, prefixKey) {
    const id = collapseId(prefixKey || item.key || item.title);
    return (
      <React.Fragment key={id}>
        <a
          className="nav-link collapsed"
          href="#!"
          data-bs-toggle="collapse"
          data-bs-target={`#${id}`}
          aria-expanded="false"
          aria-controls={id}
        >
          <div className="nav-link-icon">
            <i data-feather={item.icon || "circle"} />
          </div>
          {item.title}
          <div className="sidenav-collapse-arrow">
            <i className="fas fa-angle-down" />
          </div>
        </a>

        <div className="collapse" id={id} data-bs-parent="#accordionSidenav">
          <nav className="sidenav-menu-nested nav accordion">
            {item.children &&
              item.children.map((c, idx) => {
                if (c.type === "collapse") {
                  const subPrefix = `${prefixKey || item.key || item.title}-${idx}-${(c.title || "").replace(/\s+/g, "-")}`;
                  const subId = collapseId(subPrefix);
                  return (
                    <React.Fragment key={subId}>
                      <a
                        className="nav-link collapsed"
                        href="#!"
                        data-bs-toggle="collapse"
                        data-bs-target={`#${subId}`}
                        aria-expanded="false"
                        aria-controls={subId}
                      >
                        {c.title}
                        <div className="sidenav-collapse-arrow">
                          <i className="fas fa-angle-down" />
                        </div>
                      </a>

                      <div
                        className="collapse"
                        id={subId}
                        data-bs-parent={`#${id}`}
                      >
                        <nav className="sidenav-menu-nested nav">
                          {c.children &&
                            c.children.map((leaf) => renderLinkItem(leaf))}
                        </nav>
                      </div>
                    </React.Fragment>
                  );
                } else {
                  return renderLinkItem(c);
                }
              })}
          </nav>
        </div>
      </React.Fragment>
    );
  }

  // Inline styles to keep the footer fixed and allow menu to scroll
  const navStyle = {
    display: "flex",
    flexDirection: "column",
    height: "94vh", // ensure entire sidebar takes full viewport height
    minHeight: 0, // allow child flex overflow to work correctly
  };

  const menuStyle = {
    flex: "1 1 auto",
    overflowY: "auto",
    WebkitOverflowScrolling: "touch",
    paddingRight: 8, // small padding so content doesn't hide under scrollbar
    scrollBehavior: "smooth",
    minHeight: 0,
  };

  const footerStyle = {
    borderTop: "1px solid rgba(0,0,0,0.06)",
    padding: "0.75rem 1rem",
    background: "transparent",
    flexShrink: 0,
  };

  return (
    /* NOTE: this renders only the nav wrapper. DashboardLayout composes the full container. */
    <div id="layoutSidenav_nav">
      <nav
        className={`sidenav shadow-right sidenav-light ${className} ${isOpen ? "" : "sidenav-collapsed"}`}
        style={navStyle}
      >
        {/* menu area - scrollable */}
        <div className="sidenav-menu" style={menuStyle}>
          <div className="nav accordion" id="accordionSidenav">
            {/* small-screen account quick links */}

            {/* iterate menu sections */}
            {menu.map((section, sidx) => {
              const anyAllowed =
                section.items &&
                section.items.some((it) => allowed(it.allowed));
              if (!anyAllowed) return null;

              return (
                <React.Fragment key={`section-${sidx}`}>
                  {section.heading && (
                    <div className="sidenav-menu-heading">
                      {section.heading}
                    </div>
                  )}

                  {section.items.map((item) => {
                    if (!allowed(item.allowed)) return null;
                    if (item.type === "collapse") {
                      return renderCollapseItem(
                        item,
                        `${item.key || item.title}-${sidx}`,
                      );
                    } else {
                      const isActive =
                        item.to &&
                        (location.pathname === item.to ||
                          location.pathname.startsWith(item.to + "/"));
                      return (
                        <a
                          className={`nav-link ${isActive ? "active" : ""}`}
                          href={item.to || "#"}
                          key={item.key || item.title}
                        >
                          <div className="nav-link-icon">
                            <i data-feather={item.icon || "circle"} />
                          </div>
                          {item.title}
                        </a>
                      );
                    }
                  })}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* fixed footer showing logged in user */}
        <div className="sidenav-footer" style={footerStyle}>
          <div className="sidenav-footer-content">
            <div className="sidenav-footer-subtitle">Logged in as:</div>
            <div className="sidenav-footer-title" title={user?.email || ""}>
              {user?.name || "Unknown User"}
            </div>
          </div>
        </div>
      </nav>
    </div>
  );
}
