export interface UserItem {
    id: string
    role_id: string
    full_name: string
    email: string
    phone: string
    is_active: boolean
    must_change_password: boolean

    // Frontend aliases and normalized properties
    fullName?: string
    isActive?: boolean
    mustChangePassword?: boolean
    role_name?: string
    roleName?: string
}

export interface GetUsersParams {
    page?: number
    page_size?: number
    size?: number
    search?: string
    role_id?: string
    is_active?: boolean
}

export interface GetUsersResponse {
    items: UserItem[]
    total: number
    page: number
    page_size: number
}

export interface ApiErrorResponse {
    detail?: string | Array<{ msg?: string; loc?: Array<string | number> }>
    message?: string
    error?: string
}

export interface CreateUserRequest {
    full_name: string
    email: string
    phone: string
    role_id: string
}

export interface CreateUserResponse {
    id: string
    role_id?: string
    full_name?: string
    email?: string
    phone?: string
    is_active?: boolean
    must_change_password?: boolean
    [key: string]: unknown
}

