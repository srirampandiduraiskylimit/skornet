import axios from 'axios'
import axiosInstance from './axiosInstance'
import type {
    ApiErrorResponse,
    Owner,
    OwnerCreateRequest,
    OwnerCreateResponse,
} from '../types/owner.types'

export interface GetOwnersParams {
    search?: string
    is_active?: boolean
    page?: number
    size?: number
}

export interface GetOwnersResult {
    owners: Owner[]
    total: number
    page: number
    size: number
}

type UnknownRecord = Record<string, unknown>

function isRecord(value: unknown): value is UnknownRecord {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function toText(value: unknown): string {
    if (value === null || value === undefined) return ''
    return String(value)
}

function toOwner(item: UnknownRecord): Owner {
    const companyName = toText(item.company_name ?? item.companyName)
    const businessName = toText(
        item.business_name ?? item.businessName ?? companyName,
    )
    const ownerName = toText(item.owner_name ?? item.ownerName ?? item.full_name)
    const fullName = toText(item.full_name ?? item.fullName ?? ownerName)
    const email = toText(item.email_id ?? item.email)
    const mobileNo = toText(item.mobile_no ?? item.mobileNo ?? item.phone)
    const telephoneNo = toText(item.telephone_no ?? item.telephoneNo)
    const alternativePhone = toText(
        item.alternative_phone_no ?? item.alternativePhone,
    )
    const registeredAddress = toText(
        item.registered_address ?? item.registeredAddress,
    )
    const addressLine = toText(item.address_line ?? item.addressLine ?? registeredAddress)

    return {
        ...item,
        id: toText(item.id ?? item._id ?? item.user_id ?? item.userId),
        userId: toText(item.user_id ?? item.userId ?? item.id),
        username: toText(item.username ?? (email ? email.split('@')[0] : '')),
        fullName,
        ownerName,
        phone: toText(item.phone ?? mobileNo),
        mobileNo,
        email,
        isActive: Boolean(item.is_active ?? item.isActive ?? true),
        mustChangePassword: Boolean(
            item.must_change_password ?? item.mustChangePassword ?? false,
        ),
        credentialsSentAt: (item.credentials_sent_at ??
            item.credentialsSentAt ??
            null) as string | null,
        lastLoginAt: (item.last_login_at ?? item.lastLoginAt ?? null) as string | null,
        createdAt: toText(item.created_at ?? item.createdAt),
        businessName,
        companyName,
        businessPhone: toText(item.business_phone ?? item.businessPhone ?? telephoneNo),
        telephoneNo,
        alternativePhone,
        contactPersonName: toText(
            item.contact_person_name ?? item.contactPersonName,
        ),
        contactDetails: toText(item.contact_details ?? item.contactDetails),
        panNo: toText(item.pan_no ?? item.panNo),
        gstNo: toText(item.gst_no ?? item.gstNo),
        registeredAddress,
        addressLine,
        city: toText(item.city),
        state: toText(item.state),
        pincode: toText(item.pincode ?? item.pin_code),
        lastJobNumber: toText(item.last_job_number ?? item.lastJobNumber),
    } as Owner
}

function getApiErrorMessage(error: unknown, fallback: string): string {
    if (axios.isAxiosError<ApiErrorResponse>(error)) {
        const responseData = error.response?.data
        const detail = responseData?.detail

        const detailMessage = Array.isArray(detail)
            ? detail
                .map((item) => item.msg)
                .filter(Boolean)
                .join(', ')
            : detail

        if (error.response) {
            return (
                detailMessage ||
                responseData?.message ||
                responseData?.error ||
                `${fallback} (${error.response.status}).`
            )
        }

        if (error.code === 'ECONNABORTED') {
            return 'The request timed out. Please try again.'
        }

        return 'Unable to connect to the server. Check your backend and network.'
    }

    return error instanceof Error ? error.message : fallback
}

/**
 * GET /api/v1/admin/owners
 * Supports search, active status filter, and pagination.
 */
export async function getOwnersService(
    params: GetOwnersParams = {},
): Promise<GetOwnersResult> {
    const page = Math.max(1, params.page ?? 1)
    const size = Math.min(100, Math.max(1, params.size ?? 10))

    try {
        const response = await axiosInstance.get<unknown>(
            '/api/v1/admin/owners',
            {
                params: {
                    ...(params.search?.trim()
                        ? { search: params.search.trim() }
                        : {}),
                    ...(params.is_active !== undefined
                        ? { is_active: params.is_active }
                        : {}),
                    page,
                    size,
                },
            },
        )

        const data = response.data

        // Some APIs return the list directly as an array.
        if (Array.isArray(data)) {
            const owners = data.filter(isRecord).map(toOwner)

            return {
                owners,
                total: owners.length,
                page,
                size,
            }
        }

        if (!isRecord(data)) {
            throw new Error('The owners API returned an unexpected response.')
        }

        // Support common paginated response property names.
        const rawOwners =
            data.owners ??
            data.items ??
            data.results ??
            data.data

        if (!Array.isArray(rawOwners)) {
            throw new Error(
                'Could not find the owners list in the API response. Check the GET response schema.',
            )
        }

        const owners = rawOwners.filter(isRecord).map(toOwner)
        const rawTotal = data.total ?? data.total_count ?? data.count

        return {
            owners,
            total:
                typeof rawTotal === 'number' && Number.isFinite(rawTotal)
                    ? rawTotal
                    : owners.length,
            page:
                typeof data.page === 'number' ? data.page : page,
            size:
                typeof data.size === 'number' ? data.size : size,
        }
    } catch (error: unknown) {
        throw new Error(getApiErrorMessage(error, 'Failed to fetch owners'))
    }
}

export class ApiError extends Error {
    status?: number
    detail?: string | Array<{ loc?: Array<string | number>; msg?: string }>
    responseData?: unknown

    constructor(
        message: string,
        options?: {
            status?: number
            detail?: string | Array<{ loc?: Array<string | number>; msg?: string }>
            responseData?: unknown
        },
    ) {
        super(message)
        this.name = 'ApiError'
        this.status = options?.status
        this.detail = options?.detail
        this.responseData = options?.responseData
    }
}

/**
 * POST /api/v1/admin/owners
 */
export async function createOwnerService(
    payload: OwnerCreateRequest,
): Promise<OwnerCreateResponse> {
    try {
        const response = await axiosInstance.post<OwnerCreateResponse>(
            '/api/v1/admin/owners',
            payload,
        )

        return response.data
    } catch (error: unknown) {
        if (axios.isAxiosError<ApiErrorResponse>(error)) {
            const message = getApiErrorMessage(error, 'Owner registration failed')
            throw new ApiError(message, {
                status: error.response?.status,
                detail: error.response?.data?.detail,
                responseData: error.response?.data,
            })
        }
        throw error instanceof Error
            ? error
            : new Error('Owner registration failed')
    }
}