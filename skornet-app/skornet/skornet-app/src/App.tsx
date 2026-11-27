import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from 'react-router-dom'

import MainLayout from './layouts/MainLayout'
import Dashboard from './pages/Dashboard'
import OwnerDetails from './pages/OwnerDetails'
import UsersPage from './pages/UsersPage'
import TechnicianList from './pages/TechnicianList'
import WorkList from './pages/WorkList'
import TransferWorkPage from './pages/TransferWorkPage'
import LoginPage from './pages/LoginPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import ChangePasswordPage from './pages/ChangePasswordPage'
import AccessDeniedPage from './pages/AccessDeniedPage'
import AddOwnerPage from './pages/AddOwnerPage'
import AddTechnicianPage from './pages/AddTechnicianPage'
import ProtectedRoute from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route
            index
            element={<Navigate to="/login" replace />}
          />
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<AddOwnerPage />} />
          <Route path="register-owner" element={<AddOwnerPage />} />
          <Route path="register/owner" element={<AddOwnerPage />} />
          <Route path="register-technician" element={<AddTechnicianPage />} />
          <Route path="register/technician" element={<AddTechnicianPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route path="forgot-password" element={<ResetPasswordPage />} />
          <Route path="change-password" element={<ChangePasswordPage />} />
          <Route path="access-denied" element={<AccessDeniedPage />} />

          {/* Authenticated Application Shell */}
          <Route
            element={
              <ProtectedRoute>
                <MainLayout />
              </ProtectedRoute>
            }
          >
            <Route path="dashboard" element={<Dashboard />} />
            <Route
              path="owner"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'superadmin']}>
                  <OwnerDetails />
                </ProtectedRoute>
              }
            />
            <Route
              path="owner/new"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'superadmin']}>
                  <OwnerDetails />
                </ProtectedRoute>
              }
            />
            <Route
              path="users"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'superadmin']}>
                  <UsersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="super-admin/technicians"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'superadmin']}>
                  <TechnicianList isSuperAdminView={true} />
                </ProtectedRoute>
              }
            />
            <Route
              path="super-admin/technicians/new"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'superadmin']}>
                  <TechnicianList isSuperAdminView={true} />
                </ProtectedRoute>
              }
            />
            <Route
              path="super-admin-technicians"
              element={<Navigate to="/super-admin/technicians" replace />}
            />
            <Route path="technician" element={<TechnicianList />} />
            <Route path="technician/new" element={<TechnicianList />} />
            <Route path="work" element={<WorkList />} />
            <Route path="work/new" element={<WorkList />} />
            <Route path="transfers" element={<TransferWorkPage />} />
            <Route path="transfer-work" element={<TransferWorkPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
