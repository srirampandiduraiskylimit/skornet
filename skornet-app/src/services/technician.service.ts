import axios from 'axios'
import axiosInstance from './axiosInstance'
import type {
    ApiErrorBody,
    CreateTechnicianPayload,
    Technician,
    ApiTechnician,
    ApiSpecialization,
    ApiGender,
    GetTechniciansParams,
    GetTechniciansResult,
} from '../types/Technician.types'
import type { Gender, Specialization } from '../pages/technicianShared'

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function toText(value: unknown): string {
    if (value === null || value === undefined) return ''
    return String(value)
}

function resolveAvailability(item: Record<string, unknown>): {
    availabilityStatus: string
    isAvailable: boolean
} {
    const rawStatus = toText(item.availability_status ?? item.availabilityStatus).trim()
    const normalizedStatus = rawStatus.toLowerCase()

    if (normalizedStatus) {
        return {
            availabilityStatus: normalizedStatus,
            isAvailable: normalizedStatus === 'available',
        }
    }

    const explicitBool = item.is_available ?? item.isAvailable
    if (typeof explicitBool === 'boolean') {
        return {
            availabilityStatus: explicitBool ? 'available' : 'unavailable',
            isAvailable: explicitBool,
        }
    }

    return {
        availabilityStatus: 'available',
        isAvailable: true,
    }
}

export function mapSpecializationToApi(spec: Specialization): ApiSpecialization {
    switch (spec) {
        case 'Installation':
            return 'installation'
        case 'Repair':
            return 'repair'
        case 'Maintenance':
            return 'maintenance'
        case 'Gas Charging':
            return 'gas_charging'
        case 'AMC':
            return 'amc'
        default:
            return (spec as string).toLowerCase().replace(/\s+/g, '_') as ApiSpecialization
    }
}

export function mapSpecializationFromApi(spec: string): Specialization {
    const s = String(spec || '').toLowerCase().replace(/[\s_-]+/g, '')
    switch (s) {
        case 'installation':
            return 'Installation'
        case 'repair':
            return 'Repair'
        case 'maintenance':
            return 'Maintenance'
        case 'gascharging':
            return 'Gas Charging'
        case 'amc':
            return 'AMC'
        default:
            return 'Repair'
    }
}

export function mapGenderToApi(gender: Gender | '' | undefined | null): ApiGender | null {
    if (!gender) return null
    const lower = gender.toLowerCase()
    if (lower === 'male' || lower === 'female' || lower === 'other') {
        return lower as ApiGender
    }
    return null
}

export function mapGenderFromApi(gender: unknown): Gender | null {
    if (!gender) return null
    const g = String(gender).toLowerCase()
    if (g === 'male') return 'Male'
    if (g === 'female') return 'Female'
    if (g === 'other') return 'Other'
    return null
}

export function toApiTechnician(item: Record<string, unknown>): ApiTechnician {
    const rawSpecialization = item.specialization ?? item.specializations
    let specializationList: ApiSpecialization[] = []
    if (Array.isArray(rawSpecialization)) {
        specializationList = rawSpecialization.map((s) => mapSpecializationToApi(String(s) as Specialization))
    } else if (typeof rawSpecialization === 'string') {
        specializationList = [mapSpecializationToApi(rawSpecialization as Specialization)]
    }

    const id = toText(item.id ?? item._id ?? '')
    const ownerId = toText(item.owner_id ?? item.ownerId ?? '')
    const rawOwner = item.owner && typeof item.owner === 'object' ? (item.owner as Record<string, unknown>) : null
    const ownerName = toText(
        item.owner_name ??
        item.ownerName ??
        rawOwner?.business_name ??
        rawOwner?.company_name ??
        rawOwner?.full_name ??
        item.business_name ??
        item.company_name ??
        ''
    )
    const ownerEmail = toText(item.owner_email ?? item.ownerEmail ?? rawOwner?.email ?? '')
    const ownerPhone = toText(item.owner_phone ?? item.ownerPhone ?? rawOwner?.phone ?? '')
    const userId = toText(item.user_id ?? item.userId ?? '')
    const fullName = toText(item.full_name ?? item.fullName ?? item.name)
    const phone = toText(item.phone ?? item.mobile_number ?? item.mobileNo)
    const email = (item.email ?? item.email_address ?? item.email_id ?? null) as string | null
    const address = toText(item.address ?? item.residential_address ?? item.residentialAddress ?? item.addressLine)
    const employeeCode = toText(item.employee_code ?? item.employeeCode)
    const { availabilityStatus, isAvailable } = resolveAvailability(item)
    const verificationStatus = toText(
        item.verification_status ??
        item.verificationStatus ??
        item.registration_status ??
        item.registrationStatus ??
        item.status ??
        (item.is_active ? 'approved' : 'pending'),
    )

    return {
        ...item,
        id,
        user_id: userId,
        owner_id: ownerId,
        ownerId,
        owner_name: ownerName || null,
        ownerName: ownerName || null,
        owner_email: ownerEmail || null,
        ownerEmail: ownerEmail || null,
        owner_phone: ownerPhone || null,
        ownerPhone: ownerPhone || null,
        employee_code: employeeCode,
        employeeCode,
        full_name: fullName,
        fullName,
        mobile_number: phone,
        phone,
        email_address: email,
        email,
        father_name: (item.father_name ?? null) as string | null,
        mother_name: (item.mother_name ?? null) as string | null,
        marital_status: (item.marital_status ?? null) as string | null,
        date_of_birth: (item.date_of_birth ?? item.dateOfBirth ?? null) as string | null,
        gender: mapGenderToApi(item.gender as Gender),
        address,
        residential_address: address,
        city: toText(item.city),
        state: toText(item.state),
        postal_code: toText(item.postal_code ?? item.pincode),
        pincode: toText(item.postal_code ?? item.pincode),
        employment_type: (item.employment_type ?? null) as string | null,
        joining_date: (item.joining_date ?? null) as string | null,
        current_salary: typeof item.current_salary === 'number' ? item.current_salary : null,
        previous_salary: typeof item.previous_salary === 'number' ? item.previous_salary : null,
        expected_salary: typeof item.expected_salary === 'number' ? item.expected_salary : null,
        contract_amount: typeof item.contract_amount === 'number' ? item.contract_amount : null,
        payment_type: (item.payment_type ?? null) as string | null,
        previous_company_name: (item.previous_company_name ?? null) as string | null,
        previous_company_contact_no: (item.previous_company_contact_no ?? null) as string | null,
        reason_for_exit: (item.reason_for_exit ?? null) as string | null,
        experience_years: typeof item.experience_years === 'number'
            ? item.experience_years
            : typeof item.years_of_experience === 'number'
                ? item.years_of_experience
                : null,
        years_of_experience: typeof item.experience_years === 'number'
            ? item.experience_years
            : typeof item.years_of_experience === 'number'
                ? item.years_of_experience
                : null,
        skills: Array.isArray(item.skills) ? item.skills : [],
        specialization: specializationList,
        languages: Array.isArray(item.languages) ? item.languages : [],
        is_active: Boolean(item.is_active ?? item.isActive ?? true),
        isActive: Boolean(item.is_active ?? item.isActive ?? true),
        is_available: isAvailable,
        isAvailable,
        availability_status: availabilityStatus,
        verification_status: verificationStatus,
        verificationStatus,
        created_at: toText(item.created_at ?? item.createdAt),
        updated_at: toText(item.updated_at ?? item.updatedAt),
    }
}

export function toUiTechnician(item: Record<string, unknown>) {
    const rawSpecializations = item.specialization ?? item.specializations ?? []
    const specializations: Specialization[] = (
        Array.isArray(rawSpecializations) ? rawSpecializations : [rawSpecializations]
    )
        .map((s) => mapSpecializationFromApi(String(s)))
        .filter(Boolean)

    const rawDocs = Array.isArray(item.documents) ? item.documents : []
    const documents = rawDocs.map((d: any, idx: number) => ({
        id: Number(d.id ?? idx + 1),
        documentType: (d.document_type ?? d.documentType ?? 'other'),
        documentNumber: d.document_number ?? d.documentNumber ?? null,
        status: (d.status ?? d.verification_status ?? 'pending'),
        remarks: d.remarks ?? null,
        uploadedAt: d.uploaded_at ?? d.uploadedAt ?? new Date().toISOString(),
        fileUrl: d.file_url ?? d.fileUrl ?? null,
    }))

    const id = toText(item.id ?? item._id ?? '')
    const ownerId = toText(item.owner_id ?? item.ownerId ?? '')
    const rawOwner = item.owner && typeof item.owner === 'object' ? (item.owner as Record<string, unknown>) : null
    const ownerName = toText(
        item.owner_name ??
        item.ownerName ??
        rawOwner?.business_name ??
        rawOwner?.company_name ??
        rawOwner?.full_name ??
        item.business_name ??
        item.company_name ??
        ''
    )
    const ownerEmail = toText(item.owner_email ?? item.ownerEmail ?? rawOwner?.email ?? '')
    const ownerPhone = toText(item.owner_phone ?? item.ownerPhone ?? rawOwner?.phone ?? '')
    const userId = toText(item.user_id ?? item.userId ?? '')
    const employeeCode = toText(item.employee_code ?? item.employeeCode ?? '')
    const fullName = toText(item.full_name ?? item.fullName ?? item.name)
    const phone = toText(item.phone ?? item.mobile_number ?? item.mobileNo)
    const email = item.email ? String(item.email) : item.email_address ? String(item.email_address) : null
    const address = toText(item.address ?? item.residential_address ?? item.residentialAddress ?? item.addressLine)
    const status = toText(
        item.verification_status ??
        item.verificationStatus ??
        item.registration_status ??
        item.registrationStatus ??
        item.status ??
        (item.is_active ? 'approved' : 'pending'),
    ).toLowerCase()
    const validStatus = ['pending', 'approved', 'rejected'].includes(status) ? (status as 'pending' | 'approved' | 'rejected') : 'approved'

    const { availabilityStatus, isAvailable } = resolveAvailability(item)

    return {
        id,
        ownerId,
        ownerName: ownerName || (ownerId ? `Owner #${ownerId}` : null),
        ownerEmail: ownerEmail || null,
        ownerPhone: ownerPhone || null,
        userId,
        employeeCode,
        username: toText(item.username ?? (email ? String(email).split('@')[0] : fullName.toLowerCase().replace(/\s+/g, '.'))),
        fullName,
        phone,
        email,
        fatherName: (item.father_name ?? null) as string | null,
        motherName: (item.mother_name ?? null) as string | null,
        maritalStatus: (item.marital_status ?? null) as string | null,
        dateOfBirth: (item.date_of_birth ?? item.dateOfBirth ?? null) as string | null,
        gender: mapGenderFromApi(item.gender),
        address,
        residentialAddress: address || null,
        addressLine: address || null,
        city: (item.city ?? null) as string | null,
        state: (item.state ?? null) as string | null,
        pincode: (item.postal_code ?? item.pincode ?? item.pin_code ?? null) as string | null,
        postalCode: (item.postal_code ?? item.pincode ?? item.pin_code ?? null) as string | null,
        employmentType: (item.employment_type ?? null) as string | null,
        joiningDate: (item.joining_date ?? null) as string | null,
        currentSalary: typeof item.current_salary === 'number' ? item.current_salary : null,
        previousSalary: typeof item.previous_salary === 'number' ? item.previous_salary : null,
        expectedSalary: typeof item.expected_salary === 'number' ? item.expected_salary : null,
        paymentType: (item.payment_type ?? null) as string | null,
        previousCompanyName: (item.previous_company_name ?? null) as string | null,
        previousCompanyContactNo: (item.previous_company_contact_no ?? null) as string | null,
        reasonForExit: (item.reason_for_exit ?? null) as string | null,
        specializations: specializations.length > 0 ? specializations : (['Repair'] as Specialization[]),
        experienceYears: typeof item.experience_years === 'number'
            ? item.experience_years
            : typeof item.years_of_experience === 'number'
                ? item.years_of_experience
                : (item.experienceYears !== undefined && item.experienceYears !== null ? Number(item.experienceYears) : null),
        skills: Array.isArray(item.skills) ? item.skills : [],
        languages: Array.isArray(item.languages) ? item.languages : [],
        aadhaarNumber: (item.aadhaar_number ?? item.aadhaarNumber ?? null) as string | null,
        preferredWorkingArea: (item.preferred_working_area ?? item.preferredWorkingArea ?? null) as string | null,
        isActive: Boolean(item.is_active ?? item.isActive ?? true),
        isAvailable,
        availabilityStatus,
        verificationStatus: validStatus,
        verifiedAt: (item.verified_at ?? item.verifiedAt ?? null) as string | null,
        rejectionReason: (item.rejection_reason ?? item.rejectionReason ?? null) as string | null,
        lastLatitude: item.last_latitude !== undefined ? Number(item.last_latitude) : (item.lastLatitude ?? null),
        lastLongitude: item.last_longitude !== undefined ? Number(item.last_longitude) : (item.lastLongitude ?? null),
        lastLocationAt: (item.last_location_at ?? item.lastLocationAt ?? null) as string | null,
        createdAt: toText(item.created_at ?? item.createdAt ?? new Date().toISOString()),
        updatedAt: toText(item.updated_at ?? item.updatedAt ?? ''),
        documents,
    }
}

function getApiErrorMessage(error: unknown, fallback: string): string {
    if (axios.isAxiosError<ApiErrorBody>(error)) {
        const responseData = error.response?.data
        const detail = responseData?.detail

        const detailMessage = Array.isArray(detail)
            ? detail
                .map((item) => (typeof item === 'object' && item?.msg ? item.msg : String(item)))
                .filter(Boolean)
                .join(', ')
            : detail

        if (error.response) {
            return (
                detailMessage ||
                responseData?.message ||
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
 * GET /api/v1/technicians/
 * List technicians with support for pagination, search, status, and owner filtering.
 */
export async function getTechniciansService(
    params: GetTechniciansParams = {},
): Promise<GetTechniciansResult> {
    const page = Math.max(1, params.page ?? 1)
    const size = Math.min(15, Math.max(1, params.page_size ?? params.size ?? 15))

    try {
        const queryParams: Record<string, unknown> = {
            page,
            size,
            page_size: size,
            ...(params.search?.trim() ? { search: params.search.trim() } : {}),
            ...(params.is_active !== undefined ? { is_active: params.is_active } : {}),
            ...(params.owner_id ? { owner_id: params.owner_id } : {}),
            ...(params.status?.trim() ? { status: params.status.trim() } : {}),
            ...(params.specialization?.trim()
                ? { specialization: params.specialization.trim() }
                : {}),
        }

        let response: { data: unknown }
        try {
            response = await axiosInstance.get<unknown>(
                '/api/v1/technicians',
                { params: queryParams },
            )
        } catch (err: unknown) {
            // Fallback without trailing slash if 404 or 307
            if (axios.isAxiosError(err) && (err.response?.status === 404 || err.response?.status === 307)) {
                try {
                    response = await axiosInstance.get<unknown>(
                        '/api/v1/technicians',
                        { params: queryParams },
                    )
                } catch {
                    // Try legacy route as last resort
                    response = await axiosInstance.get<unknown>(
                        '/api/v1/owner/technicians',
                        { params: queryParams },
                    )
                }
            } else {
                throw err
            }
        }

        const data = response.data

        // 1. Direct array response
        if (Array.isArray(data)) {
            const technicians = data.filter(isRecord).map(toApiTechnician)
            return {
                items: technicians,
                technicians,
                total: technicians.length,
                page,
                size,
                page_size: size,
            }
        }

        if (!isRecord(data)) {
            throw new Error('The technicians API returned an unexpected response.')
        }

        // 2. Paginated object response (supports { items: [...] } or { technicians: [...] })
        const rawList =
            data.items ??
            data.technicians ??
            data.results ??
            data.data

        if (!Array.isArray(rawList)) {
            throw new Error('Could not find technicians list in the API response.')
        }

        const technicians = rawList.filter(isRecord).map(toApiTechnician)
        const rawTotal = data.total ?? data.total_count ?? data.count
        const rawPageSize = data.page_size ?? data.size
        const rawPage = data.page

        return {
            items: technicians,
            technicians,
            total:
                typeof rawTotal === 'number' && Number.isFinite(rawTotal)
                    ? rawTotal
                    : technicians.length,
            page: typeof rawPage === 'number' ? rawPage : page,
            size: typeof rawPageSize === 'number' ? rawPageSize : size,
            page_size: typeof rawPageSize === 'number' ? rawPageSize : size,
            total_pages: typeof data.total_pages === 'number' ? data.total_pages : Math.ceil(technicians.length / size),
        }
    } catch (error: unknown) {
        throw new Error(getApiErrorMessage(error, 'Failed to fetch technicians'))
    }
}

/** Alias for getTechniciansService */
export const listTechniciansService = getTechniciansService

/**
 * GET /api/v1/technicians/super-admin
 * List technicians across all owners specifically for super admin.
 */
export async function getSuperAdminTechniciansService(
    params: GetTechniciansParams = {},
): Promise<GetTechniciansResult> {
    const page = Math.max(1, params.page ?? 1)
    const size = Math.min(100, Math.max(1, params.page_size ?? params.size ?? 15))

    try {
        const queryParams: Record<string, unknown> = {
            page,
            size,
            page_size: size,
            ...(params.search?.trim() ? { search: params.search.trim() } : {}),
            ...(params.is_active !== undefined ? { is_active: params.is_active } : {}),
            ...(params.owner_id ? { owner_id: params.owner_id } : {}),
            ...(params.status?.trim() ? { status: params.status.trim() } : {}),
            ...(params.specialization?.trim()
                ? { specialization: params.specialization.trim() }
                : {}),
        }

        let response: { data: unknown }
        try {
            response = await axiosInstance.get<unknown>(
                '/api/v1/technicians/superadmin',
                { params: queryParams },
            )
        } catch (err: unknown) {
            // Fallback with trailing slash if 404 or 307
            if (axios.isAxiosError(err) && (err.response?.status === 404 || err.response?.status === 307)) {
                try {
                    response = await axiosInstance.get<unknown>(
                        '/api/v1/technicians/superadmin',
                        { params: queryParams },
                    )
                } catch {
                    // Fallback to standard technicians endpoint
                    response = await axiosInstance.get<unknown>(
                        '/api/v1/technicians',
                        { params: queryParams },
                    )
                }
            } else {
                throw err
            }
        }

        const data = response.data

        // 1. Direct array response
        if (Array.isArray(data)) {
            const technicians = data.filter(isRecord).map(toApiTechnician)
            return {
                items: technicians,
                technicians,
                total: technicians.length,
                page,
                size,
                page_size: size,
            }
        }

        if (!isRecord(data)) {
            throw new Error('The super-admin technicians API returned an unexpected response.')
        }

        // 2. Paginated object response (supports { items: [...] } or { technicians: [...] })
        const rawList =
            data.items ??
            data.technicians ??
            data.results ??
            data.data

        if (!Array.isArray(rawList)) {
            throw new Error('Could not find technicians list in the API response.')
        }

        const technicians = rawList.filter(isRecord).map(toApiTechnician)
        const rawTotal = data.total ?? data.total_count ?? data.count
        const rawPageSize = data.page_size ?? data.size
        const rawPage = data.page

        return {
            items: technicians,
            technicians,
            total:
                typeof rawTotal === 'number' && Number.isFinite(rawTotal)
                    ? rawTotal
                    : technicians.length,
            page: typeof rawPage === 'number' ? rawPage : page,
            size: typeof rawPageSize === 'number' ? rawPageSize : size,
            page_size: typeof rawPageSize === 'number' ? rawPageSize : size,
            total_pages: typeof data.total_pages === 'number' ? data.total_pages : Math.ceil(technicians.length / size),
        }
    } catch (error: unknown) {
        throw new Error(getApiErrorMessage(error, 'Failed to fetch super admin technicians'))
    }
}

/**
 * GET /api/v1/technicians/{id}
 * Retrieve a specific technician by ID.
 */
export async function getTechnicianByIdService(
    id: number | string,
): Promise<ApiTechnician> {
    try {
        let response
        try {
            response = await axiosInstance.get<unknown>(`/api/v1/technicians/${id}`)
        } catch (err: unknown) {
            if (axios.isAxiosError(err) && (err.response?.status === 404 || err.response?.status === 307)) {
                response = await axiosInstance.get<unknown>(`/api/v1/owner/technicians/${id}`)
            } else {
                throw err
            }
        }

        if (!isRecord(response.data)) {
            throw new Error('Invalid technician data returned from API.')
        }

        return toApiTechnician(response.data)
    } catch (error: unknown) {
        throw new Error(getApiErrorMessage(error, `Failed to fetch technician #${id}`))
    }
}


/**
 * POST /api/v1/technicians
 * Create technician profile (normal flow)
 */
export async function createTechnicianService(
    payload: CreateTechnicianPayload,
): Promise<Technician> {
    try {
        let response
        try {
            response = await axiosInstance.post<unknown>(
                '/api/v1/technicians',
                payload,
            )
        } catch (err: unknown) {
            if (axios.isAxiosError(err) && (err.response?.status === 404 || err.response?.status === 307)) {
                response = await axiosInstance.post<unknown>(
                    '/api/v1/owner/technicians',
                    payload,
                )
            } else {
                throw err
            }
        }

        const data = response.data
        if (isRecord(data)) {
            return toApiTechnician(data) as unknown as Technician
        }
        return data as Technician
    } catch (error: unknown) {
        throw new Error(getApiErrorMessage(error, 'Failed to create technician'))
    }
}

/**
 * Public endpoint that registers a technician.
 * POST /api/v1/technicians/public-register
 */
export async function registerPublicTechnician(
    payload: CreateTechnicianPayload,
): Promise<Technician> {
    try {
        let response
        try {
            response = await axiosInstance.post<Technician>(
                '/api/v1/technicians/public-register',
                payload,
            )
        } catch (err: unknown) {
            if (axios.isAxiosError(err) && (err.response?.status === 404 || err.response?.status === 307)) {
                // fallback to legacy owner route if needed
                response = await axiosInstance.post<Technician>(
                    '/api/v1/owner/technicians/public-register',
                    payload,
                )
            } else {
                throw err
            }
        }
        return response.data
    } catch (error: unknown) {
        throw new Error(getApiErrorMessage(error, 'Public technician registration failed'))
    }
}

/**
 * PATCH or POST /api/v1/technicians/{technician_id}/approve
 * Approve technician registration
 */
export async function approveTechnicianService(
    technicianId: string | number,
): Promise<unknown> {
    const endpoints = [
        `/api/v1/technicians/${technicianId}/approve`,
        `/api/v1/technicians/${technicianId}/approve/`,
        `/api/v1/owner/technicians/${technicianId}/approve`,
    ]

    let lastError: unknown = null
    for (const endpoint of endpoints) {
        // Try PATCH first
        try {
            const res = await axiosInstance.patch(endpoint)
            return res.data
        } catch (err: unknown) {
            lastError = err
            if (axios.isAxiosError(err) && err.response?.status === 405) {
                // If 405 Method Not Allowed, try POST
                try {
                    const postRes = await axiosInstance.post(endpoint)
                    return postRes.data
                } catch (postErr) {
                    lastError = postErr
                }
            }
        }
    }

    // Fallback: try generic approval endpoint /api/v1/technicians/{id}/approval
    try {
        const fallback = await axiosInstance.patch(`/api/v1/technicians/${technicianId}/approval`, {
            approval_status: 'approved',
            verification_status: 'approved',
        })
        return fallback.data
    } catch {
        // ignore
    }

    throw new Error(getApiErrorMessage(lastError, 'Failed to approve technician'))
}

/**
 * PATCH or POST /api/v1/technicians/{technician_id}/reject
 * Reject technician registration with rejection reason
 */
export async function rejectTechnicianService(
    technicianId: string | number,
    rejectionReason?: string,
): Promise<unknown> {
    const body = {
        rejection_reason: rejectionReason?.trim() || 'Registration rejected by administrator',
    }

    const endpoints = [
        `/api/v1/technicians/${technicianId}/reject`,
        `/api/v1/technicians/${technicianId}/reject/`,
        `/api/v1/owner/technicians/${technicianId}/reject`,
    ]

    let lastError: unknown = null
    for (const endpoint of endpoints) {
        // Try PATCH first
        try {
            const res = await axiosInstance.patch(endpoint, body)
            return res.data
        } catch (err: unknown) {
            lastError = err
            if (axios.isAxiosError(err) && err.response?.status === 405) {
                // If 405 Method Not Allowed, try POST
                try {
                    const postRes = await axiosInstance.post(endpoint, body)
                    return postRes.data
                } catch (postErr) {
                    lastError = postErr
                }
            }
        }
    }

    // Fallback: try generic approval endpoint
    try {
        const fallback = await axiosInstance.patch(`/api/v1/technicians/${technicianId}/approval`, {
            approval_status: 'rejected',
            verification_status: 'rejected',
            rejection_reason: body.rejection_reason,
        })
        return fallback.data
    } catch {
        // ignore
    }

    throw new Error(getApiErrorMessage(lastError, 'Failed to reject technician'))
}

/**
 * GET /api/v1/technicians/available
 * Fetch available technicians (e.g. for work order assignment).
 */
export async function getAvailableTechniciansService(
    params: GetTechniciansParams = {},
): Promise<GetTechniciansResult> {
    const page = Math.max(1, params.page ?? 1)
    const size = Math.min(100, Math.max(1, params.page_size ?? params.size ?? 15))

    try {
        const queryParams: Record<string, unknown> = {
            page,
            size,
            page_size: size,
            ...(params.search?.trim() ? { search: params.search.trim() } : {}),
            ...(params.owner_id ? { owner_id: params.owner_id } : {}),
            ...(params.specialization?.trim() ? { specialization: params.specialization.trim() } : {}),
        }

        let response: { data: unknown }
        try {
            response = await axiosInstance.get<unknown>('/api/v1/technicians/available', {
                params: queryParams,
            })
        } catch (err: unknown) {
            if (axios.isAxiosError(err) && (err.response?.status === 404 || err.response?.status === 307)) {
                try {
                    response = await axiosInstance.get<unknown>('/api/v1/technicians/available/', {
                        params: queryParams,
                    })
                } catch {
                    // Fallback to legacy owner route or query param
                    response = await axiosInstance.get<unknown>('/api/v1/owner/technicians/available', {
                        params: queryParams,
                    })
                }
            } else {
                throw err
            }
        }

        const data = response.data

        if (Array.isArray(data)) {
            const technicians = data.filter(isRecord).map(toApiTechnician)
            return {
                items: technicians,
                technicians,
                total: technicians.length,
                page,
                size,
                page_size: size,
            }
        }

        if (!isRecord(data)) {
            throw new Error('The available technicians API returned an unexpected response.')
        }

        const rawList = data.items ?? data.technicians ?? data.results ?? data.data
        if (!Array.isArray(rawList)) {
            throw new Error('Could not find technicians list in the API response.')
        }

        const technicians = rawList.filter(isRecord).map(toApiTechnician)
        const rawTotal = data.total ?? data.total_count ?? data.count
        const rawPageSize = data.page_size ?? data.size
        const rawPage = data.page

        return {
            items: technicians,
            technicians,
            total:
                typeof rawTotal === 'number' && Number.isFinite(rawTotal)
                    ? rawTotal
                    : technicians.length,
            page: typeof rawPage === 'number' ? rawPage : page,
            size: typeof rawPageSize === 'number' ? rawPageSize : size,
            page_size: typeof rawPageSize === 'number' ? rawPageSize : size,
            total_pages: typeof data.total_pages === 'number' ? data.total_pages : Math.ceil(technicians.length / size),
        }
    } catch (error: unknown) {
        throw new Error(getApiErrorMessage(error, 'Failed to fetch available technicians'))
    }
}

/**
 * GET /api/v1/technicians/unavailable
 * Fetch unavailable technicians (e.g. on-job, on-leave, or inactive).
 */
export async function getUnavailableTechniciansService(
    params: GetTechniciansParams = {},
): Promise<GetTechniciansResult> {
    const page = Math.max(1, params.page ?? 1)
    const size = Math.min(100, Math.max(1, params.page_size ?? params.size ?? 15))

    try {
        const queryParams: Record<string, unknown> = {
            page,
            size,
            page_size: size,
            ...(params.search?.trim() ? { search: params.search.trim() } : {}),
            ...(params.owner_id ? { owner_id: params.owner_id } : {}),
            ...(params.specialization?.trim() ? { specialization: params.specialization.trim() } : {}),
        }

        let response: { data: unknown }
        try {
            response = await axiosInstance.get<unknown>('/api/v1/technicians/unavailable', {
                params: queryParams,
            })
        } catch (err: unknown) {
            if (axios.isAxiosError(err) && (err.response?.status === 404 || err.response?.status === 307)) {
                try {
                    response = await axiosInstance.get<unknown>('/api/v1/technicians/unavailable/', {
                        params: queryParams,
                    })
                } catch {
                    // Fallback to legacy owner route
                    response = await axiosInstance.get<unknown>('/api/v1/owner/technicians/unavailable', {
                        params: queryParams,
                    })
                }
            } else {
                throw err
            }
        }

        const data = response.data

        if (Array.isArray(data)) {
            const technicians = data.filter(isRecord).map(toApiTechnician)
            return {
                items: technicians,
                technicians,
                total: technicians.length,
                page,
                size,
                page_size: size,
            }
        }

        if (!isRecord(data)) {
            throw new Error('The unavailable technicians API returned an unexpected response.')
        }

        const rawList = data.items ?? data.technicians ?? data.results ?? data.data
        if (!Array.isArray(rawList)) {
            throw new Error('Could not find technicians list in the API response.')
        }

        const technicians = rawList.filter(isRecord).map(toApiTechnician)
        const rawTotal = data.total ?? data.total_count ?? data.count
        const rawPageSize = data.page_size ?? data.size
        const rawPage = data.page

        return {
            items: technicians,
            technicians,
            total:
                typeof rawTotal === 'number' && Number.isFinite(rawTotal)
                    ? rawTotal
                    : technicians.length,
            page: typeof rawPage === 'number' ? rawPage : page,
            size: typeof rawPageSize === 'number' ? rawPageSize : size,
            page_size: typeof rawPageSize === 'number' ? rawPageSize : size,
            total_pages: typeof data.total_pages === 'number' ? data.total_pages : Math.ceil(technicians.length / size),
        }
    } catch (error: unknown) {
        throw new Error(getApiErrorMessage(error, 'Failed to fetch unavailable technicians'))
    }
}




