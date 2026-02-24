// src/App.jsx
import React, { Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "./routes/ProtectedRoute";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";

import Unauthorized from "./pages/Unauthorized";
import Account from "./pages/Account";
import DashboardLayout from "./layouts/DashboardLayout";

// new imports
import SuperAdminRoute from "./routes/SuperAdminRoute";
import ManageUsers from "./pages/ManageUsers";
import WingsSubwings from "./pages/WingsSubwings";
import ManageLocations from "./pages/ManageLocations";
import ManageNotices from "./pages/ManageNotices";
import HelpDeskDashboard from "./pages/HelpDesk/HelpDeskDashboard";

import AdminRoute from "./routes/AdminRoute";
import ManageRaci from "./pages/ManageRaci";
import RaciDashboard from "./pages/raci/RaciDashboard";
import MyWork from "./pages/raci/MyWork";
import HelpdeskMembers from "./pages/HelpdeskMembers";
import MyTickets from "./pages/HelpDesk/MyTickets";
import ManageEmails from "./pages/ManageEmails";
import ManageMeetings from "./pages/ManageMeetings";
import MeetingBookingPage from "./pages/meeting/MeetingBookingPage";
import Notices from "./pages/Notices";
import ManageSops from "./pages/ManageSops";
import Sops from "./pages/Sops";
import ManageForms from "./pages/ManageForms";
import Forms from "./pages/Forms";

// RACI pages

export default function App() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/account"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <Account />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />

        {/* Super admin only route */}
        <Route
          path="/manage-users"
          element={
            <SuperAdminRoute>
              <DashboardLayout>
                <ManageUsers />
              </DashboardLayout>
            </SuperAdminRoute>
          }
        />
        <Route
          path="/manage-wings"
          element={
            <SuperAdminRoute>
              <DashboardLayout>
                <WingsSubwings />
              </DashboardLayout>
            </SuperAdminRoute>
          }
        />
        <Route
          path="/manage-locations"
          element={
            <SuperAdminRoute>
              <DashboardLayout>
                <ManageLocations />
              </DashboardLayout>
            </SuperAdminRoute>
          }
        />
        <Route
          path="/manage-notices"
          element={
            <SuperAdminRoute>
              <DashboardLayout>
                <ManageNotices />
              </DashboardLayout>
            </SuperAdminRoute>
          }
        />

        <Route
          path="/raci/manage"
          element={
            <SuperAdminRoute>
              <DashboardLayout>
                <ManageRaci />
              </DashboardLayout>
            </SuperAdminRoute>
          }
        />
        <Route
          path="/manage-helpdesk-members"
          element={
            <SuperAdminRoute>
              <DashboardLayout>
                <HelpdeskMembers />
              </DashboardLayout>
            </SuperAdminRoute>
          }
        />
        <Route
          path="/manage-emails"
          element={
            <SuperAdminRoute>
              <DashboardLayout>
                <ManageEmails />
              </DashboardLayout>
            </SuperAdminRoute>
          }
        />
        <Route
          path="/manage-sops"
          element={
            <SuperAdminRoute>
              <DashboardLayout>
                <ManageSops />
              </DashboardLayout>
            </SuperAdminRoute>
          }
        />
        <Route
          path="/manage-meetings"
          element={
            <AdminRoute allowedRoles={[0, 1]}>
              <DashboardLayout>
                <ManageMeetings />
              </DashboardLayout>
            </AdminRoute>
          }
        />
        <Route
          path="/manage-forms"
          element={
            <SuperAdminRoute>
              <DashboardLayout>
                <ManageForms />
              </DashboardLayout>
            </SuperAdminRoute>
          }
        />

        {/* Help Desk routes */}
        <Route
          path="/help-desk/dashboard"
          element={
            <AdminRoute allowedRoles={[0, 1, 4]}>
              <DashboardLayout>
                <HelpDeskDashboard />
              </DashboardLayout>
            </AdminRoute>
          }
        />
        {/* 
        <Route
          path="/help-desk/handle-ticket"
          element={
            <AdminRoute allowedRoles={[0, 1]}>
              <DashboardLayout>
                <HandleTickets />
              </DashboardLayout>
            </AdminRoute>
          }
        /> */}

        {/* <Route
          path="/help-desk/create-ticket"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <MyOpenTickets />
              </DashboardLayout>
            </ProtectedRoute>
          }
        /> */}
        <Route
          path="/help-desk/my-tickets"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <MyTickets />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/help-desk/my-tickets/create"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <MyTickets />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/meeting-room-booking"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <MeetingBookingPage />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />
        {/* <Route
          path="/help-desk/my-open-tickets"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <MyOpenTickets />
              </DashboardLayout>
            </ProtectedRoute>
          }
        /> */}
        {/* <Route
          path="/help-desk/tickets"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <Tickets />
              </DashboardLayout>
            </ProtectedRoute>
          }
        >
         
          <Route
            index
            element={<Navigate to="/help-desk/tickets/all" replace />}
          />
          <Route path="all" element={<Tickets />} />
          <Route path="open" element={<Tickets />} />
          <Route path="in-progress" element={<Tickets />} />
          <Route path="on-hold" element={<Tickets />} />
          <Route path="solved" element={<Tickets />} />
        </Route> */}

        <Route
          path="/raci/dashboard"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <RaciDashboard />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/raci/my-work"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <MyWork />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/notices"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <Notices />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/sops"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <Sops />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/forms"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <Forms />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />

        <Route path="/unauthorized" element={<Unauthorized />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
