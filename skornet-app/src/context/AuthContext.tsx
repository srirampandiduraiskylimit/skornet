import {
    createContext,
    useContext,
    useState,
    type ReactNode,
} from 'react'

import { loginService, resetPasswordService } from '../services/auth.service'
import type { AuthUser, LoginResponse } from '../types/auth.types'
import { initialOwners } from '../utils/owner.shared'

export interface AuthContextType {
    user: AuthUser | null
    token: string | null
    role: string | null
    isOwner: boolean
    isSuperAdmin: boolean
    isAdmin: boolean
    roleTitle: string
    login: (
        email: string,
        password: string,
        remember?: boolean,
    ) => Promise<void>
    logout: () => void
    resetPassword: (
        payloadOrOldPassword: { old_password: string; new_password: string } | string,
        newPasswordOrToken?: string,
        tokenOverride?: string,
    ) => Promise<void>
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
    const sub = jwt?.sub
    const numSub = sub ? Number(sub) : undefined
    const role = (raw.role || jwt?.role || '').toLowerCase()
    const fullName = raw.full_name || (raw as any).fullName || ''

    let ownerData = (raw as any).ownerData ?? null
    let ownerId = (raw as any).ownerId

    if (role === 'owner') {
        const matched = initialOwners.find(
            (o) =>
                (numSub !== undefined && (o.userId === numSub || o.id === numSub)) ||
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
                id: numSub || 1,
                businessName: `${fullName ? fullName + ' Services' : 'Business'}`,
                fullName: fullName || 'Owner',
                phone: '',
                city: null,
                state: null,
                lastJobNumber: 0,
            }
            ownerId = numSub || 1
        }
    }

    return {
        ...raw,
        role,
        full_name: fullName,
        fullName,
        sub,
        userId: numSub,
        username: sub ? `user_${sub}` : fullName.toLowerCase().replace(/\s+/g, '.'),
        ownerData,
        ownerId,
    }
}

export function AuthProvider({ children }: { children: ReactNode }) {
    const [token, setToken] = useState<string | null>(
        () =>
            localStorage.getItem('access_token') ??
            sessionStorage.getItem('access_token'),
    )

    const [user, setUser] = useState<AuthUser | null>(() => {
        // 1. Try reading cached user session from storage
        const stored =
            localStorage.getItem('auth_user') ??
            sessionStorage.getItem('auth_user')

        if (stored) {
            try {
                return JSON.parse(stored) as AuthUser
            } catch {
                // If corrupted, fallback
            }
        }

        // 2. Fallback: inspect token in storage and reconstruct session
        const currentToken =
            localStorage.getItem('access_token') ??
            sessionStorage.getItem('access_token')

        if (currentToken) {
            const jwt = parseJwt(currentToken)
            if (jwt) {
                // Expired check
                if (jwt.exp && jwt.exp * 1000 < Date.now()) {
                    localStorage.removeItem('access_token')
                    sessionStorage.removeItem('access_token')
                    return null
                }

                const role = (jwt.role || '').toLowerCase()
                return buildUserSession({
                    access_token: currentToken,
                    token_type: 'bearer',
                    role,
                    full_name: role === 'super_admin' ? 'Kavi Arasan' : 'sriram',
                    must_change_password: false,
                })
            }
        }

        return null
    })

    const login = async (
        email: string,
        password: string,
        remember = false,
    ): Promise<void> => {
        const result = await loginService({
            email: email.trim(),
            password,
        })

        const sessionUser = buildUserSession(result)

        // Clear previous state in both storage locations
        localStorage.removeItem('access_token')
        sessionStorage.removeItem('access_token')
        localStorage.removeItem('auth_user')
        sessionStorage.removeItem('auth_user')

        if (remember) {
            localStorage.setItem('access_token', result.access_token)
            localStorage.setItem('auth_user', JSON.stringify(sessionUser))
        } else {
            sessionStorage.setItem('access_token', result.access_token)
            sessionStorage.setItem('auth_user', JSON.stringify(sessionUser))
        }

        setToken(result.access_token)
        setUser(sessionUser)
    }

    const logout = () => {
        localStorage.removeItem('access_token')
        sessionStorage.removeItem('access_token')
        localStorage.removeItem('auth_user')
        sessionStorage.removeItem('auth_user')
        setToken(null)
        setUser(null)
    }

    const resetPassword = async (
        payloadOrOldPassword: { old_password: string; new_password: string } | string,
        newPasswordOrToken?: string,
        tokenOverride?: string,
    ): Promise<void> => {
        let oldPassword = ''
        let newPassword = ''
        let override = tokenOverride

        if (typeof payloadOrOldPassword === 'object') {
            oldPassword = payloadOrOldPassword.old_password
            newPassword = payloadOrOldPassword.new_password
            override = newPasswordOrToken || tokenOverride
        } else {
            oldPassword = payloadOrOldPassword
            newPassword = newPasswordOrToken || ''
        }

        const activeToken =
            override ||
            token ||
            localStorage.getItem('access_token') ||
            sessionStorage.getItem('access_token')

        await resetPasswordService({
            old_password: oldPassword,
            new_password: newPassword,
            token: activeToken || undefined,
        })

        if (user) {
            const updatedUser: AuthUser = {
                ...user,
                must_change_password: false,
            }
            setUser(updatedUser)
            if (localStorage.getItem('access_token')) {
                localStorage.setItem('auth_user', JSON.stringify(updatedUser))
            } else {
                sessionStorage.setItem('auth_user', JSON.stringify(updatedUser))
            }
        }
    }

    const role = (user?.role || '').toLowerCase()
    const isOwner = role === 'owner'
    const isSuperAdmin = role === 'super_admin' || role === 'admin'
    const isAdmin = isSuperAdmin
    const roleTitle = isSuperAdmin
        ? 'Platform Admin'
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
                role: user?.role ?? null,
                isOwner,
                isSuperAdmin,
                isAdmin,
                roleTitle,
                login,
                logout,
                resetPassword,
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
