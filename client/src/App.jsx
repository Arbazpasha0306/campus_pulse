import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import AnnouncementsPage from './pages/AnnouncementsPage';
import EventsPage from './pages/EventsPage';
import EventCheckInPage from './pages/EventCheckInPage';
import PlacementsPage from './pages/PlacementsPage';
import PlacementApplicantsPage from './pages/PlacementApplicantsPage';
import TimetablePage from './pages/TimetablePage';
import AssistantPage from './pages/AssistantPage';
import NotificationsPage from './pages/NotificationsPage';
import DepartmentsPage from './pages/DepartmentsPage';
import ProfilePage from './pages/ProfilePage';
import NotificationSettingsPage from './pages/NotificationSettingsPage';
import AdminPage from './pages/AdminPage';
import NotFoundPage from './pages/NotFoundPage';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route element={<DashboardLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/dashboard" element={<Navigate to="/" replace />} />
              <Route path="/announcements" element={<AnnouncementsPage />} />
              <Route path="/events" element={<EventsPage />} />
              <Route
                path="/events/:id/checkin"
                element={
                  <ProtectedRoute roles={['club_lead', 'faculty', 'super_admin']}>
                    <EventCheckInPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/placements" element={<PlacementsPage />} />
              <Route
                path="/placements/:id/applicants"
                element={
                  <ProtectedRoute roles={['placement_officer', 'super_admin']}>
                    <PlacementApplicantsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/timetable" element={<TimetablePage />} />
              <Route path="/assistant" element={<AssistantPage />} />
              <Route path="/departments" element={<DepartmentsPage />} />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute
                    roles={['faculty', 'club_lead', 'placement_officer', 'super_admin']}
                  >
                    <AdminPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/notifications"
                element={
                  <ProtectedRoute>
                    <NotificationsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings/notifications"
                element={
                  <ProtectedRoute>
                    <NotificationSettingsPage />
                  </ProtectedRoute>
                }
              />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
