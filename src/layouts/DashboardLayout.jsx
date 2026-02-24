// src/layouts/DashboardLayout.jsx
import React, { useState, useEffect, useCallback } from "react";
import Header from "../components/Header";
import Sidebar from "../components/Sidebar";
import { LoadingProvider } from "../contexts/LoadingContext";
import { ToastProvider } from "../contexts/ToastContext";
import feather from "feather-icons";

/**
 * DashboardLayout.jsx
 * - Responsive layout with header fixed at top.
 * - Desktop: persistent sidebar (pushes content). Collapse => main full width.
 * - Mobile: sidebar acts as overlay drawer. Header toggle opens/closes it.
 *
 * Keep SIDEBAR_WIDTH and HEADER_HEIGHT in sync with your CSS if needed.
 */

const SIDEBAR_WIDTH = 240;
const HEADER_HEIGHT = 64;
const TRANSITION_MS = 260;
const MOBILE_BREAKPOINT = 992;

export default function DashboardLayout({ children }) {
  // Start open on desktop, collapsed on mobile
  const getInitialOpen = () =>
    typeof window !== "undefined"
      ? window.innerWidth >= MOBILE_BREAKPOINT
      : true;

  const [sidebarOpen, setSidebarOpen] = useState(getInitialOpen);

  // Helper to check "mobile" at runtime
  const isMobile = useCallback(() => {
    if (typeof window === "undefined") return false;
    return window.innerWidth < MOBILE_BREAKPOINT;
  }, []);

  // Ensure body scrolling locked while mobile overlay open
  useEffect(() => {
    if (sidebarOpen && isMobile()) {
      document.body.classList.add("dashboard-no-scroll");
    } else {
      document.body.classList.remove("dashboard-no-scroll");
    }
    return () => document.body.classList.remove("dashboard-no-scroll");
  }, [sidebarOpen, isMobile]);

  // Ensure header toggle visible (z-index) and keep body class for collapsed state
  useEffect(() => {
    if (sidebarOpen) document.body.classList.remove("sidenav-collapsed");
    else document.body.classList.add("sidenav-collapsed");
    return () => document.body.classList.remove("sidenav-collapsed");
  }, [sidebarOpen]);

  // Keep layout responsive: if viewport changes from desktop -> mobile, auto-collapse
  useEffect(() => {
    function onResize() {
      const mobile = isMobile();
      if (mobile && sidebarOpen) {
        // keep current behavior: close automatically when switching into mobile view
        setSidebarOpen(false);
      }
      // if user is on mobile and expands viewport to desktop, open sidebar
      if (!mobile && !sidebarOpen) {
        // do not force open — keep collapsed if user intentionally collapsed.
        // you may choose to auto-open here by uncommenting:
        // setSidebarOpen(true);
      }
    }
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [sidebarOpen, isMobile]);

  // ESC closes overlay on mobile
  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape" && sidebarOpen && isMobile()) {
        setSidebarOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sidebarOpen, isMobile]);

  function handleSidebarToggle() {
    setSidebarOpen((s) => !s);
    window.dispatchEvent(
      new CustomEvent("app:toggleSidebar", { detail: { open: !sidebarOpen } })
    );
  }

  useEffect(() => {
    try {
      feather.replace();
    } catch (e) {
      // ignore if feather not available
    }
  }, []);

  return (
    <LoadingProvider>
      <ToastProvider>
        <div className="app-dashboard-root">
          {/* Header: pass toggle handler */}
          <Header onSidebarToggle={handleSidebarToggle} />

          {/* layout wrapper controls open/collapsed classes */}
          <div
            className={`layout-sidenav-wrapper ${sidebarOpen ? "open" : "collapsed"}`}
          >
            {/* Sidebar element (your Sidebar.jsx renders #layoutSidenav_nav) */}
            <Sidebar isOpen={sidebarOpen} />

            {/* Content area */}
            <div id="layoutSidenav_content">
              <main id="mainContent" className="main-content">
                {children}
              </main>

              {/* <footer className="footer-admin mt-auto footer-light">
                <div className="container-xl px-4">
                  <div className="row">
                    <div className="col-md-6 small">
                      Copyright © Your Website
                    </div>
                    <div className="col-md-6 text-md-end small">
                      <a href="#!">Privacy Policy</a> ·{" "}
                      <a href="#!">Terms &amp; Conditions</a>
                    </div>
                  </div>
                </div>
              </footer> */}
            </div>
          </div>

          {/* Backdrop for mobile overlay (only clickable when visible) */}
          <div
            className={`sidebar-backdrop ${sidebarOpen && isMobile() ? "visible" : ""}`}
            onClick={() => {
              if (isMobile()) setSidebarOpen(false);
            }}
            aria-hidden={!(sidebarOpen && isMobile())}
          />

          {/* Floating open handle when collapsed (desktop). Hidden on mobile */}
          {!sidebarOpen && !isMobile() && (
            <button
              aria-label="Open sidebar"
              className="sidebar-open-handle"
              onClick={() => setSidebarOpen(true)}
              title="Open sidebar"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
                <path
                  fill="currentColor"
                  d="M3 6h18v2H3zM3 11h18v2H3zM3 16h18v2H3z"
                />
              </svg>
            </button>
          )}

          {/* Scoped styles for responsive behavior */}
          <style>{`
        :root {
          --sidebar-w: ${SIDEBAR_WIDTH}px;
          --header-h: ${HEADER_HEIGHT}px;
          --transition-ms: ${TRANSITION_MS}ms;
        }

        .dashboard-no-scroll { overflow: hidden !important; }

        /* Header (assumes your Header renders .topnav) */
        .app-dashboard-root .topnav {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          height: var(--header-h);
          display: flex;
          align-items: center;
          z-index: 1400; /* ensure it's above sidebar */
          background: transparent;
        }

        /* Make sure toggle is visible above everything */
        .topnav #sidebarToggle {
          z-index: 1500;
          position: relative;
        }

        /* layout wrapper: content sits below header */
        .layout-sidenav-wrapper {
          margin-top: var(--header-h);
          min-height: calc(100vh - var(--header-h));
          position: relative;
        }

        /* Sidebar container (Sidebar.jsx should render id=layoutSidenav_nav) */
        #layoutSidenav_nav {
          position: fixed;
          top: var(--header-h);
          left: 0;
          width: var(--sidebar-w);
          height: 100%;
          overflow-y: auto;
          z-index: 1250;
          transition: transform var(--transition-ms) cubic-bezier(.4,0,.2,1), visibility calc(var(--transition-ms) / 2);
          will-change: transform;
          background: inherit;
        }

        /* Content area */
        #layoutSidenav_content {
          min-height: calc(100vh - var(--header-h));
          transition: margin-left var(--transition-ms) cubic-bezier(.4,0,.2,1), width var(--transition-ms) cubic-bezier(.4,0,.2,1);
          box-sizing: border-box;
        }

        .main-content {
          padding: 1.25rem;
          transition: box-shadow var(--transition-ms) ease, padding var(--transition-ms) ease;
          min-height: calc(100vh - var(--header-h) - 60px);
        }

        /* Desktop (persistent sidebar that pushes content) */
        @media (min-width: ${MOBILE_BREAKPOINT}px) {
          .layout-sidenav-wrapper.open #layoutSidenav_nav {
            transform: translateX(0);
            visibility: visible;
            pointer-events: auto;
          }
          .layout-sidenav-wrapper.open #layoutSidenav_content {
            margin-left: var(--sidebar-w);
          }

          .layout-sidenav-wrapper.collapsed #layoutSidenav_nav {
            transform: translateX(-100%);
            visibility: hidden;
            pointer-events: none;
          }
          .layout-sidenav-wrapper.collapsed #layoutSidenav_content {
            margin-left: 0;
          }

          /* floating handle when collapsed */
          .sidebar-open-handle {
            position: fixed;
            left: 8px;
            top: calc((var(--header-h) - 40px) / 2);
            z-index: 1450;
            width: 40px;
            height: 40px;
            border-radius: 8px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            background: #fff;
            border: 1px solid rgba(0,0,0,0.06);
            box-shadow: 0 6px 18px rgba(16,24,40,0.06);
            cursor: pointer;
            transition: transform 150ms ease, opacity 150ms ease;
          }
        }

        /* Mobile (overlay drawer) */
        @media (max-width: ${MOBILE_BREAKPOINT - 1}px) {
          /* Sidebar hidden by default (off-canvas) */
          .layout-sidenav-wrapper.collapsed #layoutSidenav_nav,
          #layoutSidenav_nav {
            transform: translateX(-100%);
            visibility: hidden;
            pointer-events: none;
          }

          /* when open: show overlayed sidebar */
          .layout-sidenav-wrapper.open #layoutSidenav_nav {
            transform: translateX(0);
            visibility: visible;
            pointer-events: auto;
            box-shadow: 8px 0 28px rgba(16,24,40,0.14);
          }

          /* content never gets pushed on mobile */
          #layoutSidenav_content {
            margin-left: 0 !important;
          }

          .sidebar-backdrop {
            position: fixed;
            left: 0;
            right: 0;
            top: var(--header-h);
            bottom: 0;
            background: rgba(6,10,15,0.48);
            z-index: 1230;
            opacity: 0;
            pointer-events: none;
            transition: opacity var(--transition-ms) ease;
          }
          .sidebar-backdrop.visible {
            opacity: 1;
            pointer-events: auto;
          }

          /* hide floating handle on mobile */
          .sidebar-open-handle { display: none; }
        }

        /* subtle depth for main when sidebar open */
      
      `}</style>
        </div>
      </ToastProvider>
    </LoadingProvider>
  );
}
