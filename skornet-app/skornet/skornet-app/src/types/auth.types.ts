
export interface LoginRequest {
    email: string
    password: string
}

export interface UserPayload {
    id: string
    role_id: string
    role_name: string
    full_name: string
    email: string
    phone?: string | null
    is_active?: boolean
    must_change_password?: boolean
}

export interface LoginResponse {
    access_token: string
    refresh_token?: string
    token_type: string
    must_change_password: boolean
    user: UserPayload
    // Legacy / top-level aliases for backwards compatibility
    role?: string
    full_name?: string
}

export interface AuthUser {
    id: string
    role: string
    role_name: string
    role_id?: string
    full_name: string
    fullName: string
    email: string
    phone?: string | null
    is_active?: boolean
    must_change_password: boolean
    access_token: string
    refresh_token?: string
    token_type: string
    user: UserPayload
    sub?: string
    userId?: number | string
    username?: string
    ownerId?: number
    ownerData?: {
        id: number
        businessName: string
        fullName: string
        phone: string
        city: string | null
        state?: string | null
        lastJobNumber?: number
    } | null
}

export interface ApiErrorResponse {
    detail?: string | Array<{ msg?: string }>
    message?: string
}

export interface ChangePasswordRequest {
    current_password: string
    new_password: string
    token?: string
    old_password?: string
}

export type ResetPasswordRequest = ChangePasswordRequest

export interface CurrentUserResponse {
    id: string
    role_id: string
    role_name: string
    full_name: string
    email: string
    phone?: string | null
    is_active: boolean
    must_change_password: boolean
    [key: string]: unknown
}

export interface MessageResponse {
    message: string
    detail?: string
}

export interface RefreshTokenRequest {
    refresh_token: string
}

export interface LogoutRequest {
    refresh_token: string
}

export interface ResetPasswordResponse {
    message?: string
    detail?: string
    [key: string]: unknown
}

