export type RoleName =
    | 'super_admin'
    | 'admin'
    | 'technician'
    | 'customer'
    | (string & {})

export interface Role {
    id: string
    name: RoleName
    description: string
}

export interface GetRolesParams {
    page?: number
    page_size?: number
    size?: number
    search?: string
}

export interface GetRolesResponse {
    items: Role[]
    total: number
    page: number
    page_size: number
}

export interface ApiErrorResponse {
    detail?: string | Array<{ msg?: string; loc?: Array<string | number> }>
    message?: string
    error?: string
}

