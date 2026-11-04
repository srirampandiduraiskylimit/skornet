
import type { ReactNode } from 'react'
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from 'react-router-dom'

import MainLayout from './layouts/MainLayout'
import Dashboard from './pages/Dashboard'
import OwnerDetails from './pages/OwnerDetails'
import TechnicianList from './pages/TechnicianList'
import WorkList from './pages/WorkList'
import LoginPage from './pages/LoginPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import { AuthProvider, useAuth } from './context/AuthContext'

import AddOwnerPage from './pages/AddOwnerPage'

function ProtectedLayout() {
  const { user } = useAuth()
  if (!user) {
    return <Navigate to="/login" replace />
  }
  return <MainLayout />
}

function OwnerRoute({ children }: { children: ReactNode }) {
  const { isOwner } = useAuth()
  if (!isOwner) {
    return <Navigate to="/dashboard" replace />
  }
  return <>{children}</>
}

function AdminRoute({ children }: { children: ReactNode }) {
  const { isSuperAdmin } = useAuth()
  if (!isSuperAdmin) {
    return <Navigate to="/dashboard" replace />
  }
  return <>{children}</>
}

// Dashboard route accessible for all authenticated roles (Admin and Owner)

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
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route path="forgot-password" element={<ResetPasswordPage />} />
          <Route path="change-password" element={<ResetPasswordPage />} />

          <Route element={<ProtectedLayout />}>
            <Route path="dashboard" element={<Dashboard />} />
            <Route
              path="owner"
              element={
                <AdminRoute>
                  <OwnerDetails />
                </AdminRoute>
              }
            />
            <Route path="technician" element={<TechnicianList />} />
            <Route
              path="work"
              element={
                <OwnerRoute>
                  <WorkList />
                </OwnerRoute>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
