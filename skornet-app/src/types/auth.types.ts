
export interface LoginRequest {
    email: string
    password: string
}

export interface LoginResponse {
    access_token: string
    token_type: string
    role: string
    full_name: string
    must_change_password: boolean
}

export interface AuthUser extends LoginResponse {
    sub?: string
    userId?: number
    fullName?: string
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

export interface ResetPasswordRequest {
    old_password: string
    new_password: string
    token?: string
}

export interface ResetPasswordResponse {
    message?: string
    detail?: string
    [key: string]: unknown
}

