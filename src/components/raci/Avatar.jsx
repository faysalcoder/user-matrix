// src/components/Avatar.jsx
import React, { useState, useMemo } from "react";

/**
 * Avatar
 * Props:
 *  - user: { id, name, profile_img, imageReady, wing_icon, wing_name }
 *  - size: number (pixels)
 *  - onClick: fn
 *  - badgeLetter: 'R'|'A'|'C'|'I' or null
 *  - showRemove, onRemove (optional)
 *  - wingBadge: wing icon URL or emoji for cross-wing task badge
 *  - isMyWingUser: boolean to show colored outline for HOD's wing users
 *  - myWingIcon: HOD's wing icon for comparison
 *  - isHod: boolean indicating if current user is HOD
 *  - isTopManagementUser: boolean indicating if this avatar user is from Top Management
 *  - isCrossWingTask: boolean indicating if this is a cross-wing task
 *  - isCurrentUser: boolean indicating if this is the current logged-in user's avatar
 */
function initials(name = "") {
  return (name || "")
    .split(" ")
    .map((s) => s[0] || "")
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function colorFromString(s = "") {
  let h = 0;
  for (let i = 0; i < (s || "").length; i++)
    h = s.charCodeAt(i) + ((h << 5) - h);
  const c = (h & 0x00ffffff).toString(16).toUpperCase();
  return "#" + ("000000" + c).slice(-6);
}

/* Badge colors for RACI letters (customizable) */
const BADGE_COLORS = {
  R: "#0d6efd", // blue
  A: "#198754", // green
  C: "#f59e0b", // amber
  I: "#7c3aed", // purple
};

export default function Avatar({
  user = {},
  size = 34,
  onClick,
  badgeLetter = null,
  showRemove = false,
  onRemove,
  wingBadge = null,
  isMyWingUser = false,
  myWingIcon = null,
  isHod = false,
  isTopManagementUser = false,
  isCrossWingTask = false,
  isCurrentUser = false, // NEW: prop to identify current user's avatar
}) {
  const name = user?.name || (user?.emp ? String(user.emp) : "");
  const imgSrc = user?.profile_img ?? user?.profile ?? user?.avatar ?? "";
  const imageReady = Boolean(user?.imageReady && imgSrc);
  const [imgError, setImgError] = useState(false);
  const [wingBadgeError, setWingBadgeError] = useState(false);

  const uid = useMemo(
    () => `avatar-tooltip-${Math.random().toString(36).slice(2, 9)}`,
    []
  );

  const { initialsText, bg } = useMemo(() => {
    const text = initials(name || "");
    return {
      initialsText: text || "?",
      bg: colorFromString(name || String(Math.random())),
    };
  }, [name]);

  // Determine if wing badge is an image URL or emoji
  const isWingBadgeImage = wingBadge && wingBadge.startsWith("http");
  const showWingBadge = wingBadge && !wingBadgeError;

  // Determine outline style for HOD's wing users
  const outlineStyle = useMemo(() => {
    if (!isMyWingUser) return {};

    // Green outline with glow effect for HOD's wing users in cross-wing tasks
    return {
      boxShadow: "0 0 0 3px #10b981, 0 0 0 6px rgba(16, 185, 129, 0.3)",
      border: "3px solid transparent",
    };
  }, [isMyWingUser]);

  // NEW: Fade border style for current user's avatar
  const currentUserStyle = useMemo(() => {
    if (!isCurrentUser) return {};

    // Blue gradient fade border for current user
    return {
      boxShadow: "0 0 0 2px #4da1ff, 0 0 0 4px rgba(77, 161, 255, 0.5)",
      border: "2px solid rgba(77, 161, 255, 0.3)",
    };
  }, [isCurrentUser]);

  const wrapperStyle = {
    width: size,
    height: size,
    borderRadius: "50%",
    overflow: "hidden",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 700,
    fontSize: Math.max(10, Math.floor(size / 3)),
    color: "#fff",
    background: imageReady && !imgError ? "transparent" : bg,
    cursor: onClick ? "pointer" : "default",
    position: "relative",
    userSelect: "none",
    ...outlineStyle, // Apply HOD wing user outline
    ...currentUserStyle, // Apply current user fade border
  };

  const imgStyle = {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    display: "block",
  };

  // badge style
  const badgeBg =
    BADGE_COLORS[String(badgeLetter || "").toUpperCase()] || "#111827";

  return (
    <div
      className="avatar-with-badge"
      style={{ display: "inline-block", position: "relative", lineHeight: 0 }}
    >
      {/* Tooltip */}
      <div
        id={uid}
        role="tooltip"
        aria-hidden="true"
        className="avatar-tooltip"
        style={{
          position: "absolute",
          left: "50%",
          transform: "translateX(-50%) translateY(6px)",
          bottom: `calc(${size}px + 8px)`,
          whiteSpace: "nowrap",
          background: "rgba(0,0,0,0.82)",
          color: "#fff",
          padding: "12px 10px",
          borderRadius: 6,
          fontSize: 12,
          pointerEvents: "none",
          opacity: 0,
          transition: "opacity 160ms ease, transform 160ms ease",
          zIndex: 9999,
          textAlign: "center",
          minWidth: "120px",
        }}
      >
        <div style={{ fontWeight: "bold", marginBottom: "4px" }}>
          {name || "Unknown"}
          {isCurrentUser && (
            <span
              style={{ marginLeft: "4px", color: "#4da1ff", fontSize: "10px" }}
            >
              (You)
            </span>
          )}
        </div>

        {/* Show wing information for HOD users in cross-wing tasks (including Top Management) */}
        {isHod && isCrossWingTask && user?.wing_name && (
          <div
            style={{
              fontSize: "10px",
              marginTop: "10px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {user.wing_icon && user.wing_icon.startsWith("http") ? (
              <img
                src={user.wing_icon}
                alt=""
                style={{
                  width: 12,
                  height: 12,
                  objectFit: "contain",
                  marginRight: "4px",
                }}
              />
            ) : user.wing_icon ? (
              <span style={{ marginRight: "4px" }}>{user.wing_icon}</span>
            ) : null}
            {user.wing_name}
            {isTopManagementUser && (
              <span
                style={{
                  marginLeft: "4px",
                  color: "#f59e0b",
                  fontWeight: "bold",
                }}
              >
                (Top Management)
              </span>
            )}
          </div>
        )}

        {/* Show Top Management badge for HOD users in cross-wing tasks */}
        {isHod &&
          isCrossWingTask &&
          isTopManagementUser &&
          !user?.wing_name && (
            <div
              style={{
                fontSize: "10px",
                marginTop: "15px",
                color: "#f59e0b",
                fontWeight: "bold",
              }}
            >
              Top Management
            </div>
          )}

        {/* Non-HOD users see minimal information */}
        {!isHod &&
          isCrossWingTask &&
          user?.wing_name &&
          !isTopManagementUser && (
            <div
              style={{
                fontSize: "10px",
                marginTop: "15px",
                color: "#d1d5db",
              }}
            >
              {user.wing_name}
            </div>
          )}

        <span
          aria-hidden
          style={{
            position: "absolute",
            left: "50%",
            transform: "translateX(-50%)",
            top: "100%",
            width: 0,
            height: 0,
            borderLeft: "6px solid transparent",
            borderRight: "6px solid transparent",
            borderTop: "6px solid rgba(0,0,0,0.82)",
          }}
        />
      </div>

      {/* Avatar clickable/focusable element */}
      <div
        className="avatar small"
        style={wrapperStyle}
        onClick={onClick}
        role={onClick ? "button" : "img"}
        tabIndex={onClick ? 0 : -1}
        aria-describedby={uid}
        onKeyDown={(e) => {
          if (!onClick) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick(e);
          }
        }}
        onMouseEnter={() => {
          // make tooltip visible via CSS class
          const el = document.getElementById(uid);
          if (el) {
            el.style.opacity = "1";
            el.style.transform = "translateX(-50%) translateY(-6px)";
            el.setAttribute("aria-hidden", "false");
          }
        }}
        onMouseLeave={() => {
          const el = document.getElementById(uid);
          if (el) {
            el.style.opacity = "0";
            el.style.transform = "translateX(-50%) translateY(6px)";
            el.setAttribute("aria-hidden", "true");
          }
        }}
        onFocus={() => {
          const el = document.getElementById(uid);
          if (el) {
            el.style.opacity = "1";
            el.style.transform = "translateX(-50%) translateY(-6px)";
            el.setAttribute("aria-hidden", "false");
          }
        }}
        onBlur={() => {
          const el = document.getElementById(uid);
          if (el) {
            el.style.opacity = "0";
            el.style.transform = "translateX(-50%) translateY(6px)";
            el.setAttribute("aria-hidden", "true");
          }
        }}
        aria-label={name || "avatar"}
        data-userid={user?.id ?? ""}
        data-current-user={isCurrentUser}
      >
        {imageReady && !imgError ? (
          <img
            src={imgSrc}
            alt={name || "avatar"}
            style={imgStyle}
            onError={() => setImgError(true)}
          />
        ) : (
          <span
            style={{
              display: "inline-block",
              width: "100%",
              textAlign: "center",
              color: "#fff",
            }}
          >
            {initialsText}
          </span>
        )}
      </div>

      {/* Wing Badge for Cross-Wing Tasks (Top-Right) - Now including Top Management for HOD */}
      {showWingBadge && (
        <div
          className="wing-badge"
          style={{
            position: "absolute",
            top: -6,
            right: -6,
            width: 18,
            height: 18,
            borderRadius: "50%",
            backgroundColor: isTopManagementUser ? "#fef3c7" : "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
            zIndex: 4,
            fontSize: 10,
            overflow: "hidden",
            border: isTopManagementUser
              ? "1px solid #f59e0b"
              : "1px solid #fff",
          }}
          title={
            isTopManagementUser
              ? "Top Management"
              : `${user.wing_name || "Wing"} icon`
          }
        >
          {isWingBadgeImage ? (
            <img
              src={wingBadge}
              alt={
                isTopManagementUser
                  ? "Top Management"
                  : user.wing_name || "Wing"
              }
              style={{
                width: "100%",
                height: "100%",
                objectFit: "contain",
                borderRadius: "50%",
              }}
              onError={() => setWingBadgeError(true)}
            />
          ) : (
            <span
              style={{
                fontSize: "12px",
                color: isTopManagementUser ? "#d97706" : "inherit",
              }}
            >
              {wingBadge}
            </span>
          )}
        </div>
      )}

      {/* RACI Letter Badge (Bottom-Right) */}
      {badgeLetter && (
        <div
          className="avatar-badge"
          style={{
            position: "absolute",
            right: -4,
            bottom: -4,
            minWidth: 18,
            height: 18,
            borderRadius: 999,
            background: badgeBg,
            color: badgeBg === "#f59e0b" ? "#000" : "#fff",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 10,
            fontWeight: "bold",
            boxShadow: "0 2px 6px rgba(0,0,0,0.3)",
            zIndex: 3,
          }}
        >
          {String(badgeLetter).toUpperCase()}
        </div>
      )}

      {/* Remove Button (Top-Left) */}
      {showRemove && (
        <button
          onClick={onRemove}
          style={{
            position: "absolute",
            top: -8,
            left: -8,
            borderRadius: "999px",
            width: 22,
            height: 22,
            border: "none",
            background: "#fff",
            boxShadow: "0 2px 6px rgba(0,0,0,0.3)",
            cursor: "pointer",
            fontSize: 14,
            fontWeight: "bold",
            lineHeight: "18px",
            padding: 0,
            zIndex: 5,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#dc3545",
          }}
          title="Remove"
          aria-label="Remove"
        >
          ×
        </button>
      )}

      {/* Scoped styles to ensure smoothness even if your global CSS differs */}
      <style>{`
        /* Ensure tooltip visibility is animated even when JS toggles inline styles above */
        .avatar-with-badge .avatar-tooltip {
          will-change: opacity, transform;
        }
        /* show tooltip for keyboard focus when user focuses avatar root (fallback if JS didn't run) */
        .avatar-with-badge .avatar:focus + .avatar-tooltip,
        .avatar-with-badge .avatar:focus-within + .avatar-tooltip {
          opacity: 1 !important;
          transform: translateX(-50%) translateY(-6px) !important;
        }
        
        /* Hover effects for wing badge */
        .avatar-with-badge:hover .wing-badge {
          transform: scale(1.15);
          transition: transform 0.2s ease;
        }
        
        .wing-badge {
          transition: transform 0.2s ease;
        }

        /* Pulse animation for HOD wing user outline */
        @keyframes pulseOutline {
          0% { box-shadow: 0 0 0 3px #10b981, 0 0 0 6px rgba(16, 185, 129, 0.3); }
          50% { box-shadow: 0 0 0 3px #10b981, 0 0 0 8px rgba(16, 185, 129, 0.5); }
          100% { box-shadow: 0 0 0 3px #10b981, 0 0 0 6px rgba(16, 185, 129, 0.3); }
        }

        .avatar-with-badge .avatar[style*="box-shadow"] {
          animation: pulseOutline 2s ease-in-out infinite;
        }

        /* Special styling for Top Management wing badges */
        .wing-badge[style*="background-color: #fef3c7"]:hover {
          transform: scale(1.2);
          box-shadow: 0 2px 12px rgba(245, 158, 11, 0.4);
        }

        /* Glow animation for current user's avatar */
        @keyframes currentUserGlow {
          0% { box-shadow: 0 0 0 2px #4da1ff, 0 0 0 4px rgba(77, 161, 255, 0.5); }
          50% { box-shadow: 0 0 0 2px #4da1ff, 0 0 0 6px rgba(77, 161, 255, 0.3); }
          100% { box-shadow: 0 0 0 2px #4da1ff, 0 0 0 4px rgba(77, 161, 255, 0.5); }
        }

        .avatar-with-badge .avatar[data-current-user="true"] {
          animation: currentUserGlow 3s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}
