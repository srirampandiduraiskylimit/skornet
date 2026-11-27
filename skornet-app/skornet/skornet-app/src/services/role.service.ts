import axios from 'axios'
import axiosInstance from './axiosInstance'
import type {
    Role,
    GetRolesParams,
    GetRolesResponse,
    ApiErrorResponse,
} from '../types/role.types'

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

function toRole(item: unknown): Role {
    if (!isRecord(item)) {
        return {
            id: '',
            name: '',
            description: '',
        }
    }

    return {
        id: String(item.id ?? ''),
        name: String(item.name ?? ''),
        description: String(item.description ?? ''),
    }
}

/**
 * GET /api/v1/roles/
 * Fetches available roles with optional pagination and search parameters.
 */
export async function getRolesService(
    params: GetRolesParams = {},
): Promise<GetRolesResponse> {
    const page = Math.max(1, params.page ?? 1)
    const size = Math.min(15, Math.max(1, params.page_size ?? params.size ?? 15))

    try {
        const response = await axiosInstance.get<unknown>(
            '/api/v1/roles',
            {
                params: {
                    ...(params.search?.trim() ? { search: params.search.trim() } : {}),
                    page,
                    page_size: size,
                    size,
                },
            },
        )

        const data = response.data

        // 1. Direct array response: Role[]
        if (Array.isArray(data)) {
            const items = data.map(toRole)
            return {
                items,
                total: items.length,
                page,
                page_size: size,
            }
        }

        // 2. Standard paginated object: { items: Role[], total, page, page_size }
        if (isRecord(data)) {
            const rawItems =
                data.items ??
                data.roles ??
                data.results ??
                data.data

            const items: Role[] = Array.isArray(rawItems)
                ? rawItems.map(toRole)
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

        throw new Error('The roles API returned an unexpected response format.')
    } catch (error: unknown) {
        if (axios.isAxiosError<ApiErrorResponse>(error)) {
            if (error.response) {
                const detailMessage = formatApiDetail(error.response.data?.detail)
                throw new Error(
                    detailMessage ??
                    error.response.data?.message ??
                    error.response.data?.error ??
                    `Failed to fetch roles (${error.response.status}).`,
                )
            }

            if (error.code === 'ECONNABORTED') {
                throw new Error('Request timed out. Please try again.')
            }

            throw new Error('Unable to connect to the server.')
        }

        throw error instanceof Error ? error : new Error('Failed to fetch roles.')
    }
}

/**
 * Finds a specific role by its unique system name (e.g. 'super_admin', 'admin', 'technician', 'customer')
 */
export async function getRoleByNameService(name: string): Promise<Role | undefined> {
    const response = await getRolesService()
    const target = name.trim().toLowerCase()
    return response.items.find(
        (role) => role.name.toLowerCase() === target,
    )
}

/**
 * Finds a specific role by its ID
 */
export async function getRoleByIdService(id: string): Promise<Role | undefined> {
    const response = await getRolesService()
    return response.items.find((role) => role.id === id)
}

/**
 * Resolves the technician role ID dynamically from GET /api/v1/roles/
 */
export async function resolveTechnicianRoleId(): Promise<string> {
    try {
        const response = await getRolesService({ page_size: 15 })
        const techRole = response.items.find(
            (r) =>
                r.name.toLowerCase() === 'technician' ||
                r.name.toLowerCase().includes('technician') ||
                r.name.toLowerCase().includes('tech'),
        )
        if (techRole?.id) return techRole.id
        return response.items[0]?.id ?? ''
    } catch {
        return ''
    }
}


