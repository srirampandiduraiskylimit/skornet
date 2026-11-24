import axios from 'axios'
import axiosInstance from './axiosInstance'
import { createUserService } from './user.service'
import { getRolesService } from './role.service'
import type {
    ApiErrorResponse,
    Owner,
    OwnerApprovalPayload,
    OwnerCreatePayload,
    OwnerCreateRequest,
    OwnerCreateResponse,
    OwnerForm,
    OwnerRegisterPayload,
    OwnerUpdatePayload,
} from '../types/owner.types'

export interface GetOwnersParams {
    search?: string
    is_active?: boolean
    approval_status?: 'pending' | 'approved' | 'rejected' | string
    page?: number
    size?: number
    page_size?: number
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
    const fullName = toText(
        item.full_name ?? item.fullName ?? item.owner_name ?? item.ownerName,
    )
    const ownerName = fullName
    const email = toText(item.email ?? item.email_id ?? item.business_email)
    const businessEmail = toText(item.business_email ?? item.email ?? item.email_id)
    const mobileNo = toText(
        item.contact_phone ?? item.mobile_no ?? item.mobileNo ?? item.phone,
    )
    const phone = mobileNo
    const telephoneNo = toText(
        item.business_phone ?? item.telephone_no ?? item.telephoneNo,
    )
    const businessPhone = telephoneNo
    const alternativePhone = toText(
        item.alternative_phone ?? item.alternative_phone_no ?? item.alternativePhone,
    )
    const registeredAddress = toText(
        item.address ?? item.registered_address ?? item.registeredAddress,
    )
    const addressLine = toText(
        item.address ?? item.address_line ?? item.addressLine ?? registeredAddress,
    )
    const panNo = toText(item.pan_number ?? item.pan_no ?? item.panNo)
    const gstNo = toText(item.gst_number ?? item.gst_no ?? item.gstNo)
    const pincode = toText(
        item.postal_code ?? item.pincode ?? item.pin_code ?? item.postalCode,
    )
    const roleName = toText(item.role_name ?? item.roleName)

    return {
        ...item,
        id: toText(item.id ?? item._id ?? item.user_id ?? item.userId),
        userId: toText(item.user_id ?? item.userId ?? item.id),
        user_id: toText(item.user_id ?? item.userId ?? item.id),
        username: toText(item.username ?? (email ? email.split('@')[0] : '')),
        fullName,
        full_name: fullName,
        ownerName,
        phone,
        mobileNo,
        contact_phone: mobileNo,
        email,
        businessEmail,
        business_email: businessEmail,
        isActive: Boolean(item.is_active ?? item.isActive ?? true),
        is_active: Boolean(item.is_active ?? item.isActive ?? true),
        mustChangePassword: Boolean(
            item.must_change_password ?? item.mustChangePassword ?? false,
        ),
        credentialsSentAt: (item.credentials_sent_at ??
            item.credentialsSentAt ??
            null) as string | null,
        lastLoginAt: (item.last_login_at ?? item.lastLoginAt ?? null) as string | null,
        createdAt: toText(item.created_at ?? item.createdAt),
        businessName,
        business_name: businessName,
        companyName: businessName,
        company_name: businessName,
        businessPhone,
        business_phone: businessPhone,
        telephoneNo,
        alternativePhone,
        alternative_phone: alternativePhone,
        contactPersonName: toText(
            item.contact_person_name ?? item.contactPersonName,
        ),
        contact_person_name: toText(
            item.contact_person_name ?? item.contactPersonName,
        ),
        contactDetails: toText(item.contact_details ?? item.contactDetails),
        panNo,
        pan_number: panNo,
        gstNo,
        gst_number: gstNo,
        registeredAddress,
        addressLine,
        address: registeredAddress,
        city: toText(item.city),
        state: toText(item.state),
        pincode,
        postal_code: pincode,
        roleName,
        role_name: roleName,
        lastJobNumber: toText(item.last_job_number ?? item.lastJobNumber),
        approval_status: toText(item.approval_status ?? item.approvalStatus ?? item.registration_status ?? item.status ?? 'pending').toLowerCase(),
        approvalStatus: toText(item.approval_status ?? item.approvalStatus ?? item.registration_status ?? item.status ?? 'pending').toLowerCase(),
        rejection_reason: toText(item.rejection_reason ?? item.rejectionReason) || null,
        rejectionReason: toText(item.rejection_reason ?? item.rejectionReason) || null,
        reviewed_by: toText(item.reviewed_by ?? item.reviewedBy) || null,
        reviewed_at: toText(item.reviewed_at ?? item.reviewedAt) || null,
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
    const size = Math.min(15, Math.max(1, params.size ?? params.page_size ?? 15))

    try {
        const response = await axiosInstance.get<unknown>(
            '/api/v1/owners',
            {
                params: {
                    ...(params.search?.trim()
                        ? { search: params.search.trim() }
                        : {}),
                    ...(params.is_active !== undefined
                        ? { is_active: params.is_active }
                        : {}),
                    ...(params.approval_status && params.approval_status !== 'all'
                        ? { approval_status: params.approval_status }
                        : {}),
                    page,
                    size,
                    page_size: size,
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
        const rawPageSize = data.page_size ?? data.size

        return {
            owners,
            total:
                typeof rawTotal === 'number' && Number.isFinite(rawTotal)
                    ? rawTotal
                    : owners.length,
            page:
                typeof data.page === 'number' ? data.page : page,
            size:
                typeof rawPageSize === 'number' ? rawPageSize : size,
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

export const ADMIN_ROLE_ID = '0030fe08-4d01-4d3b-90c3-168fb783f726'

/**
 * Resolves the admin role ID dynamically from GET /api/v1/roles/
 * with fallback to the known default admin role ID.
 */
export async function resolveAdminRoleId(): Promise<string> {
    try {
        const response = await getRolesService()
        const adminRole = response.items.find(
            (r) => r.name.toLowerCase() === 'admin',
        )
        if (adminRole?.id) return adminRole.id
    } catch {
        // Fall back if role lookup is unavailable
    }
    return ADMIN_ROLE_ID
}

/**
 * Registers an owner via the required 2-step flow:
 * 1. Creates a user account with admin role on POST /api/v1/users/ (if user_id not already provided).
 * 2. Creates the owner profile linked to the returned user_id on POST /api/v1/owners/.
 */
export async function createOwnerService(
    input: OwnerForm | OwnerCreatePayload | OwnerCreateRequest | Record<string, unknown>,
): Promise<OwnerCreateResponse> {
    const raw = input as Record<string, unknown>

    const business_name = toText(
        raw.business_name ?? raw.businessName ?? raw.company_name ?? raw.companyName,
    )
    const pan_number = toText(
        raw.pan_number ?? raw.panNo ?? raw.pan_no,
    ).toUpperCase()
    const gst_number = toText(
        raw.gst_number ?? raw.gstNo ?? raw.gst_no,
    ).toUpperCase()
    const contact_person_name = toText(
        raw.contact_person_name ?? raw.contactPersonName,
    )
    const contact_phone = toText(
        raw.contact_phone ?? raw.contactPhone ?? raw.mobileNo ?? raw.mobile_no ?? raw.phone,
    )
    const alternative_phone = toText(
        raw.alternative_phone ?? raw.alternativePhone ?? raw.alternative_phone_no,
    )
    const business_phone = toText(
        raw.business_phone ?? raw.businessPhone ?? raw.telephoneNo ?? raw.telephone_no,
    )
    const business_email = toText(
        raw.business_email ?? raw.businessEmail ?? raw.email ?? raw.email_id,
    )
    const address = toText(
        raw.address ?? raw.registeredAddress ?? raw.registered_address ?? raw.addressLine,
    )
    const city = toText(raw.city)
    const state = toText(raw.state)
    const postal_code = toText(
        raw.postal_code ?? raw.postalCode ?? raw.pincode ?? raw.pin_code,
    )

    let userId = toText(raw.user_id ?? raw.userId)

    // Step 1: If user_id is not already provided, create the user account with the admin role first
    if (!userId) {
        const fullName = toText(
            raw.full_name ??
            raw.fullName ??
            raw.ownerName ??
            raw.owner_name ??
            contact_person_name ??
            business_name,
        )
        const email = business_email
        const phone = contact_phone
        const adminRoleId = await resolveAdminRoleId()

        try {
            const userResponse = await createUserService({
                full_name: fullName,
                email,
                phone,
                role_id: adminRoleId,
            })

            userId = toText(
                userResponse.id ??
                (userResponse as Record<string, unknown>).user_id ??
                ((userResponse as Record<string, unknown>).user as Record<string, unknown>)?.id ??
                ((userResponse as Record<string, unknown>).data as Record<string, unknown>)?.id,
            )

            if (!userId) {
                throw new Error('User creation succeeded but returned no user ID.')
            }
        } catch (userErr: unknown) {
            const message = userErr instanceof Error ? userErr.message : 'User account creation failed'
            throw new ApiError(`User creation failed: ${message}`, {
                responseData: (userErr as any)?.response?.data,
            })
        }
    }

    // Step 2: Create the owner profile on POST /api/v1/owners/ linked to user_id
    const payload: OwnerCreatePayload = {
        user_id: userId,
        business_name,
        pan_number,
        gst_number,
        contact_person_name,
        contact_phone,
        alternative_phone: alternative_phone || '',
        business_phone: business_phone || '',
        business_email,
        address,
        city,
        state,
        postal_code,
    }

    try {
        const response = await axiosInstance.post<OwnerCreateResponse>(
            '/api/v1/owners',
            payload,
        )

        return {
            ...response.data,
            user_id: userId,
            business_name,
        }
    } catch (error: unknown) {
        if (axios.isAxiosError<ApiErrorResponse>(error)) {
            const message = getApiErrorMessage(error, 'Owner profile creation failed')
            throw new ApiError(message, {
                status: error.response?.status,
                detail: error.response?.data?.detail,
                responseData: error.response?.data,
            })
        }
        throw error instanceof Error
            ? error
            : new Error('Owner profile creation failed')
    }
}

/**
 * PUT /api/v1/owners/{owner_id}
 * Updates an existing owner profile.
 */
export async function updateOwnerService(
    ownerId: string | number,
    payload: OwnerUpdatePayload | Record<string, unknown>,
): Promise<unknown> {
    try {
        const response = await axiosInstance.put(
            `/api/v1/owners/${ownerId}`,
            payload,
        )
        return response.data
    } catch (error: unknown) {
        if (axios.isAxiosError<ApiErrorResponse>(error)) {
            const message = getApiErrorMessage(error, 'Failed to update owner')
            throw new ApiError(message, {
                status: error.response?.status,
                detail: error.response?.data?.detail,
                responseData: error.response?.data,
            })
        }
        throw error instanceof Error
            ? error
            : new Error('Failed to update owner')
    }
}

/**
 * DELETE /api/v1/owners/{owner_id}
 * Deletes an owner record by ID.
 */
export async function deleteOwnerService(
    ownerId: string | number,
): Promise<unknown> {
    try {
        const response = await axiosInstance.delete(`/api/v1/owners/${ownerId}`)
        return response.data
    } catch (error: unknown) {
        if (axios.isAxiosError(error) && (error.response?.status === 404 || error.response?.status === 307 || error.response?.status === 405)) {
            try {
                const retry = await axiosInstance.delete(`/api/v1/owners/${ownerId}/`)
                return retry.data
            } catch {
                // fall through
            }
        }
        if (axios.isAxiosError<ApiErrorResponse>(error)) {
            const message = getApiErrorMessage(error, 'Failed to delete owner')
            throw new ApiError(message, {
                status: error.response?.status,
                detail: error.response?.data?.detail,
                responseData: error.response?.data,
            })
        }
        throw error instanceof Error
            ? error
            : new Error('Failed to delete owner')
    }
}

/**
 * POST /api/v1/owners/{owner_id}/activate (with fallback to PATCH)
 * Activates an owner profile.
 */
export async function activateOwnerService(
    ownerId: string | number,
): Promise<unknown> {
    try {
        const response = await axiosInstance.post(
            `/api/v1/owners/${ownerId}/activate`,
        )
        return response.data
    } catch (error: unknown) {
        if (axios.isAxiosError(error) && error.response?.status === 405) {
            try {
                const fallback = await axiosInstance.patch(
                    `/api/v1/owners/${ownerId}/activate`,
                )
                return fallback.data
            } catch (fallbackErr) {
                const message = getApiErrorMessage(fallbackErr, 'Failed to activate owner')
                throw new Error(message)
            }
        }
        const message = getApiErrorMessage(error, 'Failed to activate owner')
        throw new Error(message)
    }
}

/**
 * POST /api/v1/owners/{owner_id}/deactivate (with fallback to PATCH)
 * Deactivates an owner profile.
 */
export async function deactivateOwnerService(
    ownerId: string | number,
): Promise<unknown> {
    try {
        const response = await axiosInstance.post(
            `/api/v1/owners/${ownerId}/deactivate`,
        )
        return response.data
    } catch (error: unknown) {
        if (axios.isAxiosError(error) && error.response?.status === 405) {
            try {
                const fallback = await axiosInstance.patch(
                    `/api/v1/owners/${ownerId}/deactivate`,
                )
                return fallback.data
            } catch (fallbackErr) {
                const message = getApiErrorMessage(fallbackErr, 'Failed to deactivate owner')
                throw new Error(message)
            }
        }
        const message = getApiErrorMessage(error, 'Failed to deactivate owner')
        throw new Error(message)
    }
}

/**
 * POST /api/v1/owners/register
 * Public Self-registration for new business owners (pending approval).
 */
export async function registerOwnerService(
    payload: OwnerRegisterPayload,
): Promise<{ message?: string; id?: string | number; [key: string]: unknown }> {
    const apiPayload = {
        full_name: payload.full_name?.trim() || '',
        email: payload.email?.trim().toLowerCase() || '',
        phone: payload.phone?.replace(/\D/g, '') || '',
        password: payload.password?.trim() || 'Owner@123456',
        business_name: payload.business_name?.trim() || '',
        pan_number: payload.pan_number?.trim().toUpperCase() || '',
        gst_number: payload.gst_number?.trim().toUpperCase() || '',
        contact_person_name: payload.contact_person_name?.trim() || '',
        contact_phone: payload.contact_phone?.replace(/\D/g, '') || '',
        alternative_phone: payload.alternative_phone?.replace(/\D/g, '') || '',
        business_phone: payload.business_phone?.replace(/\D/g, '') || '',
        business_email: payload.business_email?.trim().toLowerCase() || '',
        address: payload.address?.trim() || '',
        city: payload.city?.trim() || '',
        state: payload.state?.trim() || '',
        postal_code: payload.postal_code?.trim() || '',
    }

    const endpoints = [
        '/api/v1/owners/register',
        '/api/v1/owners/register/',
        '/api/v1/owner/register',
    ]

    let lastError: unknown = null
    for (const endpoint of endpoints) {
        try {
            const response = await axiosInstance.post(endpoint, apiPayload)
            return response.data
        } catch (err: unknown) {
            lastError = err
            if (axios.isAxiosError(err) && (err.response?.status === 404 || err.response?.status === 405)) {
                continue
            }
            break
        }
    }

    if (axios.isAxiosError<ApiErrorResponse>(lastError)) {
        const message = getApiErrorMessage(lastError, 'Owner registration failed')
        throw new ApiError(message, {
            status: lastError.response?.status,
            detail: lastError.response?.data?.detail,
            responseData: lastError.response?.data,
        })
    }

    throw lastError instanceof Error
        ? lastError
        : new Error('Owner registration failed')
}

/**
 * PATCH /api/v1/owners/{owner_id}/approve
 * Super Admin: Approve owner registration and activate account.
 */
export async function approveOwnerService(
    ownerId: string | number,
): Promise<unknown> {
    try {
        const response = await axiosInstance.patch(`/api/v1/owners/${ownerId}/approve`)
        return response.data
    } catch (error: unknown) {
        if (axios.isAxiosError(error) && (error.response?.status === 404 || error.response?.status === 405)) {
            try {
                const fallback = await axiosInstance.patch(`/api/v1/owners/${ownerId}/approval`, {
                    approval_status: 'approved',
                })
                return fallback.data
            } catch (fallbackErr) {
                const message = getApiErrorMessage(fallbackErr, 'Failed to approve owner registration')
                throw new Error(message)
            }
        }
        const message = getApiErrorMessage(error, 'Failed to approve owner registration')
        throw new Error(message)
    }
}

/**
 * PATCH /api/v1/owners/{owner_id}/reject
 * Super Admin: Reject owner registration with rejection_reason.
 */
export async function rejectOwnerService(
    ownerId: string | number,
    rejectionReason?: string,
): Promise<unknown> {
    const body = {
        rejection_reason: rejectionReason?.trim() || 'Registration rejected by Super Admin',
    }

    try {
        const response = await axiosInstance.patch(`/api/v1/owners/${ownerId}/reject`, body)
        return response.data
    } catch (error: unknown) {
        if (axios.isAxiosError(error) && (error.response?.status === 404 || error.response?.status === 405)) {
            try {
                const fallback = await axiosInstance.patch(`/api/v1/owners/${ownerId}/approval`, {
                    approval_status: 'rejected',
                    rejection_reason: body.rejection_reason,
                })
                return fallback.data
            } catch (fallbackErr) {
                const message = getApiErrorMessage(fallbackErr, 'Failed to reject owner registration')
                throw new Error(message)
            }
        }
        const message = getApiErrorMessage(error, 'Failed to reject owner registration')
        throw new Error(message)
    }
}

/**
 * PATCH /api/v1/owners/{owner_id}/approval
 * Super Admin: Generic approval endpoint accepting { "approval_status": "approved" | "rejected", "rejection_reason": "..." }.
 */
export async function updateOwnerApprovalService(
    ownerId: string | number,
    payload: OwnerApprovalPayload,
): Promise<unknown> {
    try {
        const response = await axiosInstance.patch(`/api/v1/owners/${ownerId}/approval`, payload)
        return response.data
    } catch (error: unknown) {
        if (payload.approval_status === 'approved') {
            return approveOwnerService(ownerId)
        } else {
            return rejectOwnerService(ownerId, payload.rejection_reason)
        }
    }
}
