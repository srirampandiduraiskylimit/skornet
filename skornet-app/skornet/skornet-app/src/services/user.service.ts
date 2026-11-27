import axios from 'axios'
import axiosInstance from './axiosInstance'
import type {
    UserItem,
    GetUsersParams,
    GetUsersResponse,
    CreateUserRequest,
    CreateUserResponse,
    ApiErrorResponse,
} from '../types/user.types'

const formatApiDetail = (
    detail?: string | Array<{ msg?: string; loc?: Array<string | number> }>,
): string | undefined => {
    if (!detail) return undefined
    if (Array.isArray(detail)) {
        return detail
            .map((d) => (typeof d === 'object' && d?.msg ? d.msg : String(d)))
            .filter(Boolean)
            .join(', ')
    }
    return detail
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function toText(value: unknown): string {
    if (value === null || value === undefined) return ''
    return String(value)
}

export function toUserItem(item: unknown): UserItem {
    if (!isRecord(item)) {
        return {
            id: '',
            role_id: '',
            full_name: '',
            email: '',
            phone: '',
            is_active: true,
            must_change_password: false,
        }
    }

    const id = toText(item.id ?? item._id ?? item.user_id)
    const roleId = toText(item.role_id ?? item.roleId)
    const fullName = toText(item.full_name ?? item.fullName ?? item.name)
    const email = toText(item.email ?? item.email_id)
    const phone = toText(item.phone ?? item.mobile_no ?? item.mobile ?? item.contact_phone)
    const isActive = Boolean(item.is_active ?? item.isActive ?? true)
    const mustChangePassword = Boolean(
        item.must_change_password ?? item.mustChangePassword ?? false,
    )
    const roleName = toText(item.role_name ?? item.roleName)

    return {
        ...item,
        id,
        role_id: roleId,
        full_name: fullName,
        fullName,
        email,
        phone,
        is_active: isActive,
        isActive,
        must_change_password: mustChangePassword,
        mustChangePassword,
        role_name: roleName || undefined,
        roleName: roleName || undefined,
    }
}

/**
 * GET /api/v1/users/
 * Fetches users with search, status filtering, and pagination support.
 */
export async function getUsersService(
    params: GetUsersParams = {},
): Promise<GetUsersResponse> {
    const page = Math.max(1, params.page ?? 1)
    const size = Math.min(15, Math.max(1, params.page_size ?? params.size ?? 15))

    try {
        const response = await axiosInstance.get<unknown>(
            '/api/v1/users',
            {
                params: {
                    ...(params.search?.trim() ? { search: params.search.trim() } : {}),
                    ...(params.role_id ? { role_id: params.role_id } : {}),
                    ...(params.is_active !== undefined
                        ? { is_active: params.is_active }
                        : {}),
                    page,
                    size,
                    page_size: size,
                },
            },
        )

        const data = response.data

        // 1. Direct array response: UserItem[]
        if (Array.isArray(data)) {
            const items = data.map(toUserItem)
            return {
                items,
                total: items.length,
                page,
                page_size: size,
            }
        }

        // 2. Standard paginated object: { items: UserItem[], total, page, page_size }
        if (isRecord(data)) {
            const rawItems =
                data.items ??
                data.users ??
                data.results ??
                data.data

            const items: UserItem[] = Array.isArray(rawItems)
                ? rawItems.map(toUserItem)
                : []

            const rawTotal = data.total ?? data.total_count ?? data.count
            const total =
                typeof rawTotal === 'number' && Number.isFinite(rawTotal)
                    ? rawTotal
                    : items.length

            const rawPageSize = data.page_size ?? data.size
            const pageSize =
                typeof rawPageSize === 'number' && Number.isFinite(rawPageSize)
                    ? rawPageSize
                    : size

            const rawPage = data.page
            const currentPage =
                typeof rawPage === 'number' && Number.isFinite(rawPage)
                    ? rawPage
                    : page

            return {
                items,
                total,
                page: currentPage,
                page_size: pageSize,
            }
        }

        throw new Error('The users API returned an unexpected response format.')
    } catch (error: unknown) {
        if (axios.isAxiosError<ApiErrorResponse>(error)) {
            if (error.response) {
                const detailMessage = formatApiDetail(error.response.data?.detail)
                throw new Error(
                    detailMessage ??
                    error.response.data?.message ??
                    error.response.data?.error ??
                    `Failed to fetch users (${error.response.status}).`,
                )
            }

            if (error.code === 'ECONNABORTED') {
                throw new Error('Request timed out. Please try again.')
            }

            throw new Error('Unable to connect to the server.')
        }

        throw error instanceof Error ? error : new Error('Failed to fetch users.')
    }
}

/**
 * GET /api/v1/users/{id}
 * Finds a specific user by ID.
 */
export async function getUserByIdService(id: string): Promise<UserItem | undefined> {
    try {
        const response = await axiosInstance.get<unknown>(`/api/v1/users/${id}`)
        return toUserItem(response.data)
    } catch {
        // Fallback: search in user list
        const res = await getUsersService()
        return res.items.find((u) => u.id === id)
    }
}

/**
 * POST /api/v1/users/
 * Creates a new user record.
 */
export async function createUserService(
    payload: CreateUserRequest,
): Promise<CreateUserResponse> {
    try {
        const response = await axiosInstance.post<CreateUserResponse>(
            '/api/v1/users',
            payload,
        )
        return response.data
    } catch (error: unknown) {
        if (axios.isAxiosError<ApiErrorResponse>(error)) {
            if (error.response) {
                const detailMessage = formatApiDetail(error.response.data?.detail)
                throw new Error(
                    detailMessage ??
                    error.response.data?.message ??
                    error.response.data?.error ??
                    `User creation failed (${error.response.status}).`,
                )
            }
            if (error.code === 'ECONNABORTED') {
                throw new Error('User creation timed out. Please try again.')
            }
            throw new Error('Unable to connect to the server for user creation.')
        }
        throw error instanceof Error ? error : new Error('User creation failed.')
    }
}

