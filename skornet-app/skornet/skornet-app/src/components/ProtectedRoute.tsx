import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export interface ProtectedRouteProps {
    children?: ReactNode
    /**
     * Optional list of allowed roles (e.g. ['admin', 'super_admin', 'owner']).
     * If omitted, any authenticated user can access the route.
     */
    allowedRoles?: string[]
    /**
     * Fallback URL for unauthenticated users. Defaults to '/login'.
     */
    redirectTo?: string
    /**
     * Fallback URL for authenticated users lacking the required role.
     * Defaults to '/access-denied'.
     */
    deniedRedirectTo?: string
}

/**
 * Route guard component:
 * 1. Shows a loading screen while auth session is initializing on app load.
 * 2. Redirects unauthenticated requests to /login (preserving return location).
 * 3. Enforces mandatory password reset if required by backend.
 * 4. Checks role permissions against allowedRoles (case-insensitive & alias tolerant).
 * 5. Redirects unauthorized roles to /access-denied.
 */
export default function ProtectedRoute({
    children,
    allowedRoles,
    redirectTo = '/login',
    deniedRedirectTo = '/access-denied',
}: ProtectedRouteProps) {
    const { user, token, isAuthenticated, isLoading } = useAuth()
    const location = useLocation()

    // 1. Initial authentication loading state on page refresh
    if (isLoading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-background">
                <div className="flex flex-col items-center gap-3">
                    <div className="h-9 w-9 animate-spin rounded-full border-3 border-primary border-t-transparent" />
                    <p className="text-xs font-semibold text-muted">Verifying credentials...</p>
                </div>
            </div>
        )
    }

    // 2. Unauthenticated -> redirect to login
    if (!isAuthenticated || !token || !user) {
        return <Navigate to={redirectTo} state={{ from: location }} replace />
    }

    // 3. Mandatory password change check
    if (user.must_change_password && location.pathname !== '/change-password') {
        return <Navigate to="/change-password" replace />
    }

    // 4. Role-Based Access Control (RBAC)
    if (allowedRoles && allowedRoles.length > 0) {
        const rawRole = (user.role_name || user.role || '').toLowerCase().trim()
        const normalizedAllowed = allowedRoles.map((r) => r.toLowerCase().trim())

        const hasPermission = normalizedAllowed.some((targetRole) => {
            // Match super admin variations
            if (
                targetRole === 'super_admin' ||
                targetRole === 'superadmin' ||
                targetRole === 'super admin'
            ) {
                return (
                    rawRole === 'super_admin' ||
                    rawRole === 'superadmin' ||
                    rawRole === 'super admin'
                )
            }

            // Match admin variations
            if (targetRole === 'admin' || targetRole === 'administrator') {
                return rawRole === 'admin' || rawRole === 'administrator'
            }

            // Match owner
            if (targetRole === 'owner') {
                return rawRole === 'owner'
            }

            return rawRole === targetRole
        })

        if (!hasPermission) {
            return <Navigate to={deniedRedirectTo} replace />
        }
    }

    return <>{children}</>
}

