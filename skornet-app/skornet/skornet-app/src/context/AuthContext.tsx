import {
    createContext,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from 'react'

import {
    login as loginApi,
    logout as logoutApi,
    logoutAll as logoutAllApi,
    getCurrentUser as getCurrentUserApi,
    changePasswordService,
    resetPasswordService,
    refreshTokenService,
} from '../services/authService'
import type { AuthUser, CurrentUserResponse, LoginResponse } from '../types/auth.types'
import { initialOwners } from '../utils/owner.shared'

export interface AuthContextType {
    user: AuthUser | null
    token: string | null
    isAuthenticated: boolean
    isLoading: boolean
    role: string | null
    isOwner: boolean
    isSuperAdmin: boolean
    isAdmin: boolean
    roleTitle: string
    login: (
        email: string,
        password: string,
        remember?: boolean,
    ) => Promise<AuthUser>
    logout: () => Promise<void>
    logoutAll: () => Promise<void>
    getCurrentUserProfile: () => Promise<CurrentUserResponse | null>
    changePassword: (
        currentPassword: string,
        newPassword: string,
        tokenOverride?: string,
    ) => Promise<{ message?: string; detail?: string }>
    resetPassword: (
        payloadOrCurrentPassword: { current_password?: string; old_password?: string; new_password: string } | string,
        newPasswordOrToken?: string,
        tokenOverride?: string,
    ) => Promise<{ message?: string; detail?: string }>
    refreshSession: () => Promise<AuthUser | null>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

/**
 * Safely parses the payload of a JWT token without requiring external libraries.
 */
function parseJwt(
    token: string,
): { sub?: string; role?: string; exp?: number } | null {
    try {
        const parts = token.split('.')
        if (parts.length < 2) return null
        const base64Url = parts[1]
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
        const jsonPayload = decodeURIComponent(
            atob(base64)
                .split('')
                .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                .join(''),
        )
        return JSON.parse(jsonPayload)
    } catch {
        return null
    }
}

/**
 * Normalizes user data and attaches role, claims, and owner context if role is owner.
 */
function buildUserSession(raw: LoginResponse): AuthUser {
    const jwt = parseJwt(raw.access_token)
    const userObj = raw.user || (raw as any)

    const sub = jwt?.sub || userObj?.id || ''
    const numSub = sub && !isNaN(Number(sub)) ? Number(sub) : undefined

    const role = (
        userObj?.role_name ||
        raw.role ||
        jwt?.role ||
        ''
    ).toLowerCase().trim()

    const fullName =
        userObj?.full_name ||
        raw.full_name ||
        (raw as any).fullName ||
        ''

    const email = userObj?.email || (raw as any).email || ''
    const phone = userObj?.phone || (raw as any).phone || ''
    const id = userObj?.id || sub || ''
    const roleId = userObj?.role_id || ''
    const roleName = userObj?.role_name || role
    const isActive = userObj?.is_active ?? true
    const mustChangePassword =
        raw.must_change_password ??
        userObj?.must_change_password ??
        false

    const username =
        (userObj?.email && userObj.email.split('@')[0]) ||
        (fullName ? fullName.toLowerCase().replace(/\s+/g, '.') : '') ||
        (sub ? `user_${sub}` : 'user')

    let ownerData = (raw as any).ownerData ?? null
    let ownerId = (raw as any).ownerId

    if (role === 'owner') {
        const matched = initialOwners.find(
            (o) =>
                (numSub !== undefined && (o.userId === numSub || o.id === numSub)) ||
                (email && o.email && o.email.toLowerCase() === email.toLowerCase()) ||
                (fullName &&
                    (o.fullName.toLowerCase() === fullName.toLowerCase() ||
                        o.username.toLowerCase() === fullName.toLowerCase())),
        )

        if (matched) {
            ownerData = {
                id: matched.id,
                businessName: matched.businessName || matched.companyName || '',
                fullName: matched.fullName,
                phone: matched.phone || matched.mobileNo || '',
                city: matched.city ?? null,
                state: matched.state ?? null,
                lastJobNumber: matched.lastJobNumber ?? 0,
            }
            ownerId = matched.id
        } else {
            ownerData = {
                id: numSub !== undefined ? numSub : 1,
                businessName: `${fullName ? fullName + ' Services' : 'Business'}`,
                fullName: fullName || 'Owner',
                phone: phone || '',
                city: null,
                state: null,
                lastJobNumber: 0,
            }
            ownerId = numSub !== undefined ? numSub : 1
        }
    }

    return {
        ...raw,
        id,
        user: {
            ...userObj,
            id,
            role_id: roleId,
            role_name: roleName,
            full_name: fullName,
            email,
            phone,
            is_active: isActive,
            must_change_password: mustChangePassword,
        },
        role,
        role_name: roleName,
        role_id: roleId,
        full_name: fullName,
        fullName,
        email,
        phone,
        is_active: isActive,
        must_change_password: mustChangePassword,
        access_token: raw.access_token,
        refresh_token: raw.refresh_token,
        token_type: raw.token_type || 'bearer',
        sub,
        userId: numSub ?? id,
        username,
        ownerData,
        ownerId,
    }
}

export function AuthProvider({ children }: { children: ReactNode }) {
    const [token, setToken] = useState<string | null>(null)
    const [user, setUser] = useState<AuthUser | null>(null)
    const [isLoading, setIsLoading] = useState<boolean>(true)

    // Restore user state from storage on app mount
    useEffect(() => {
        const restoreSession = () => {
            try {
                const storedToken =
                    localStorage.getItem('access_token') ??
                    sessionStorage.getItem('access_token')

                const storedUserJson =
                    localStorage.getItem('auth_user') ??
                    sessionStorage.getItem('auth_user')

                if (storedUserJson && storedToken) {
                    try {
                        const parsedUser = JSON.parse(storedUserJson) as AuthUser
                        setToken(storedToken)
                        setUser(parsedUser)
                        setIsLoading(false)
                        return
                    } catch {
                        // ignore and try jwt reconstruction
                    }
                }

                if (storedToken) {
                    const jwt = parseJwt(storedToken)
                    if (jwt && (!jwt.exp || jwt.exp * 1000 > Date.now())) {
                        const role = (jwt.role || '').toLowerCase()
                        const sessionUser = buildUserSession({
                            access_token: storedToken,
                            token_type: 'bearer',
                            role,
                            full_name: role === 'super_admin' ? 'Kavi Arasan' : 'User',
                            must_change_password: false,
                            user: {
                                id: jwt.sub || '',
                                role_id: '',
                                role_name: role,
                                full_name: role === 'super_admin' ? 'Kavi Arasan' : 'User',
                                email: '',
                                must_change_password: false,
                            },
                        })
                        setToken(storedToken)
                        setUser(sessionUser)
                    } else {
                        // Token expired or invalid
                        localStorage.removeItem('access_token')
                        sessionStorage.removeItem('access_token')
                        localStorage.removeItem('refresh_token')
                        sessionStorage.removeItem('refresh_token')
                        localStorage.removeItem('auth_user')
                        sessionStorage.removeItem('auth_user')
                    }
                }
            } catch {
                // fall through
            } finally {
                setIsLoading(false)
            }
        }

        restoreSession()
    }, [])

    // Synchronize logout if triggered from axios interceptor or another window event
    useEffect(() => {
        const handleAuthLogout = () => {
            setToken(null)
            setUser(null)
        }

        const handleAuthRefreshed = (e: Event) => {
            const custom = e as CustomEvent<{
                access_token: string
                refresh_token?: string
                user?: Record<string, unknown>
            }>
            if (custom.detail?.access_token) {
                setToken(custom.detail.access_token)
                setUser((prev) => {
                    if (!prev) return null
                    return {
                        ...prev,
                        access_token: custom.detail.access_token,
                        refresh_token: custom.detail.refresh_token || prev.refresh_token,
                        ...(custom.detail.user ? { user: { ...prev.user, ...custom.detail.user } } : {}),
                    }
                })
            }
        }

        window.addEventListener('auth:logout', handleAuthLogout)
        window.addEventListener('auth:refreshed', handleAuthRefreshed)

        return () => {
            window.removeEventListener('auth:logout', handleAuthLogout)
            window.removeEventListener('auth:refreshed', handleAuthRefreshed)
        }
    }, [])

    const login = async (
        email: string,
        password: string,
        remember = false,
    ): Promise<AuthUser> => {
        const result = await loginApi(email.trim(), password)
        const sessionUser = buildUserSession(result)

        // Clear existing session
        localStorage.removeItem('access_token')
        sessionStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
        sessionStorage.removeItem('refresh_token')
        localStorage.removeItem('auth_user')
        sessionStorage.removeItem('auth_user')

        if (remember) {
            localStorage.setItem('access_token', result.access_token)
            if (result.refresh_token) {
                localStorage.setItem('refresh_token', result.refresh_token)
            }
            localStorage.setItem('auth_user', JSON.stringify(sessionUser))
        } else {
            sessionStorage.setItem('access_token', result.access_token)
            if (result.refresh_token) {
                sessionStorage.setItem('refresh_token', result.refresh_token)
            }
            sessionStorage.setItem('auth_user', JSON.stringify(sessionUser))
        }

        setToken(result.access_token)
        setUser(sessionUser)
        return sessionUser
    }

    const logout = async (): Promise<void> => {
        try {
            await logoutApi()
        } finally {
            setToken(null)
            setUser(null)
        }
    }

    const logoutAll = async (): Promise<void> => {
        try {
            await logoutAllApi()
        } finally {
            setToken(null)
            setUser(null)
        }
    }

    const getCurrentUserProfile = async (): Promise<CurrentUserResponse | null> => {
        try {
            const profile = await getCurrentUserApi()
            if (profile && user) {
                setUser((prev) =>
                    prev
                        ? {
                              ...prev,
                              user: {
                                  ...prev.user,
                                  ...profile,
                                  phone: profile.phone ?? prev.user.phone ?? undefined,
                              },
                          }
                        : prev,
                )
            }
            return profile
        } catch {
            return null
        }
    }

    const refreshSession = async (): Promise<AuthUser | null> => {
        const refreshToken =
            localStorage.getItem('refresh_token') ??
            sessionStorage.getItem('refresh_token')
        if (!refreshToken) return null

        try {
            const result = await refreshTokenService(refreshToken)
            const sessionUser = buildUserSession(result)
            const isLocal = Boolean(localStorage.getItem('access_token'))

            if (isLocal) {
                localStorage.setItem('access_token', result.access_token)
                if (result.refresh_token) {
                    localStorage.setItem('refresh_token', result.refresh_token)
                }
                localStorage.setItem('auth_user', JSON.stringify(sessionUser))
            } else {
                sessionStorage.setItem('access_token', result.access_token)
                if (result.refresh_token) {
                    sessionStorage.setItem('refresh_token', result.refresh_token)
                }
                sessionStorage.setItem('auth_user', JSON.stringify(sessionUser))
            }

            setToken(result.access_token)
            setUser(sessionUser)
            return sessionUser
        } catch {
            await logout()
            return null
        }
    }

    const resetPassword = async (
        payloadOrCurrentPassword: { current_password?: string; old_password?: string; new_password: string } | string,
        newPasswordOrToken?: string,
        tokenOverride?: string,
    ): Promise<{ message?: string; detail?: string }> => {
        let currentPassword = ''
        let newPassword = ''
        let override = tokenOverride

        if (typeof payloadOrCurrentPassword === 'object') {
            currentPassword =
                payloadOrCurrentPassword.current_password ||
                payloadOrCurrentPassword.old_password ||
                ''
            newPassword = payloadOrCurrentPassword.new_password
            override = newPasswordOrToken || tokenOverride
        } else {
            currentPassword = payloadOrCurrentPassword
            newPassword = newPasswordOrToken || ''
        }

        const activeToken =
            override ||
            token ||
            localStorage.getItem('access_token') ||
            sessionStorage.getItem('access_token')

        const response = await resetPasswordService({
            current_password: currentPassword,
            new_password: newPassword,
            token: activeToken || undefined,
        })

        return response
    }

    const changePassword = async (
        currentPassword: string,
        newPassword: string,
        tokenOverride?: string,
    ): Promise<{ message?: string; detail?: string }> => {
        const activeToken =
            tokenOverride ||
            token ||
            localStorage.getItem('access_token') ||
            sessionStorage.getItem('access_token') ||
            undefined

        return await changePasswordService({
            current_password: currentPassword,
            new_password: newPassword,
            token: activeToken,
        })
    }

    const role = (
        user?.role_name ||
        user?.role ||
        (user as any)?.user?.role_name ||
        (user as any)?.user?.role ||
        ''
    )
        .toLowerCase()
        .trim()

    const isAuthenticated = Boolean(user && token)
    const isOwner = role === 'owner'
    const isSuperAdmin =
        role === 'super_admin' || role === 'superadmin' || role === 'super admin'
    const isAdmin =
        (role === 'admin' || role === 'administrator') && !isSuperAdmin

    const roleTitle = isSuperAdmin
        ? 'Platform Admin'
        : isAdmin
            ? 'Admin'
            : isOwner
                ? 'Owner'
                : role
                    ? role.charAt(0).toUpperCase() + role.slice(1)
                    : ''

    return (
        <AuthContext.Provider
            value={{
                user,
                token,
                isAuthenticated,
                isLoading,
                role: user?.role ?? null,
                isOwner,
                isSuperAdmin,
                isAdmin,
                roleTitle,
                login,
                logout,
                logoutAll,
                getCurrentUserProfile,
                changePassword,
                resetPassword,
                refreshSession,
            }}
        >
            {children}
        </AuthContext.Provider>
    )
}

export function useAuth() {
    const context = useContext(AuthContext)

    if (!context) {
        throw new Error('useAuth must be used inside AuthProvider')
    }

    return context
}
