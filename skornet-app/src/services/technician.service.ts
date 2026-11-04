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

    return {
        ...item,
        id: Number(item.id ?? 0),
        full_name: toText(item.full_name ?? item.fullName ?? item.name),
        mobile_number: toText(item.mobile_number ?? item.mobileNo ?? item.phone),
        email_address: (item.email_address ?? item.email ?? item.email_id ?? null) as string | null,
        date_of_birth: (item.date_of_birth ?? item.dateOfBirth ?? null) as string | null,
        gender: mapGenderToApi(item.gender as Gender),
        residential_address: toText(item.residential_address ?? item.residentialAddress ?? item.addressLine ?? item.address),
        city: toText(item.city),
        specialization: specializationList,
        years_of_experience: item.years_of_experience !== undefined && item.years_of_experience !== null
            ? Number(item.years_of_experience)
            : item.experienceYears !== undefined && item.experienceYears !== null
                ? Number(item.experienceYears)
                : null,
        aadhaar_number: (item.aadhaar_number ?? item.aadhaarNumber ?? null) as string | null,
        preferred_working_area: (item.preferred_working_area ?? item.preferredWorkingArea ?? null) as string | null,
        is_active: Boolean(item.is_active ?? item.isActive ?? true),
        is_available: Boolean(item.is_available ?? item.isAvailable ?? true),
        verification_status: toText(item.verification_status ?? item.verificationStatus ?? item.status ?? 'pending'),
        verified_at: (item.verified_at ?? item.verifiedAt ?? null) as string | null,
        rejection_reason: (item.rejection_reason ?? item.rejectionReason ?? null) as string | null,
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

    const fullName = toText(item.full_name ?? item.fullName ?? item.name)
    const phone = toText(item.mobile_number ?? item.phone ?? item.mobileNo)
    const email = item.email_address ?? item.email ?? item.email_id ?? null
    const address = toText(item.residential_address ?? item.residentialAddress ?? item.addressLine ?? item.address)
    const status = toText(item.verification_status ?? item.verificationStatus ?? item.status ?? 'pending').toLowerCase()
    const validStatus = ['pending', 'approved', 'rejected'].includes(status) ? (status as 'pending' | 'approved' | 'rejected') : 'pending'

    return {
        id: Number(item.id ?? 0),
        ownerId: Number(item.owner_id ?? item.ownerId ?? 0),
        username: toText(item.username ?? (email ? String(email).split('@')[0] : fullName.toLowerCase().replace(/\s+/g, '.'))),
        fullName,
        phone,
        email: email ? String(email) : null,
        dateOfBirth: (item.date_of_birth ?? item.dateOfBirth ?? null) as string | null,
        gender: mapGenderFromApi(item.gender),
        residentialAddress: address || null,
        addressLine: address || null,
        city: (item.city ?? null) as string | null,
        state: (item.state ?? null) as string | null,
        pincode: (item.pincode ?? item.pin_code ?? null) as string | null,
        specializations: specializations.length > 0 ? specializations : (['Repair'] as Specialization[]),
        experienceYears: item.years_of_experience !== undefined && item.years_of_experience !== null
            ? Number(item.years_of_experience)
            : item.experienceYears !== undefined && item.experienceYears !== null
                ? Number(item.experienceYears)
                : null,
        aadhaarNumber: (item.aadhaar_number ?? item.aadhaarNumber ?? null) as string | null,
        preferredWorkingArea: (item.preferred_working_area ?? item.preferredWorkingArea ?? null) as string | null,
        isActive: Boolean(item.is_active ?? item.isActive ?? true),
        verificationStatus: validStatus,
        verifiedAt: (item.verified_at ?? item.verifiedAt ?? null) as string | null,
        rejectionReason: (item.rejection_reason ?? item.rejectionReason ?? null) as string | null,
        isAvailable: Boolean(item.is_available ?? item.isAvailable ?? true),
        lastLatitude: item.last_latitude !== undefined ? Number(item.last_latitude) : (item.lastLatitude ?? null),
        lastLongitude: item.last_longitude !== undefined ? Number(item.last_longitude) : (item.lastLongitude ?? null),
        lastLocationAt: (item.last_location_at ?? item.lastLocationAt ?? null) as string | null,
        createdAt: toText(item.created_at ?? item.createdAt ?? new Date().toISOString()),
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
 * GET /api/v1/owner/technicians
 * List technicians for the authenticated business owner.
 */
export async function getTechniciansService(
    params: GetTechniciansParams = {},
): Promise<GetTechniciansResult> {
    const page = Math.max(1, params.page ?? 1)
    const size = Math.min(100, Math.max(1, params.size ?? 20))

    try {
        const queryParams: Record<string, unknown> = {
            page,
            size,
            ...(params.search?.trim() ? { search: params.search.trim() } : {}),
            ...(params.is_active !== undefined ? { is_active: params.is_active } : {}),
            ...(params.status?.trim() ? { status: params.status.trim() } : {}),
            ...(params.specialization?.trim()
                ? { specialization: params.specialization.trim() }
                : {}),
        }

        const response = await axiosInstance.get<unknown>(
            '/api/v1/owner/technicians',
            { params: queryParams },
        )

        const data = response.data

        // 1. Direct array response
        if (Array.isArray(data)) {
            const technicians = data.filter(isRecord).map(toApiTechnician)
            return {
                technicians,
                total: technicians.length,
                page,
                size,
            }
        }

        if (!isRecord(data)) {
            throw new Error('The technicians API returned an unexpected response.')
        }

        // 2. Paginated object response
        const rawList =
            data.technicians ??
            data.items ??
            data.results ??
            data.data

        if (!Array.isArray(rawList)) {
            throw new Error('Could not find technicians list in the API response.')
        }

        const technicians = rawList.filter(isRecord).map(toApiTechnician)
        const rawTotal = data.total ?? data.total_count ?? data.count

        return {
            technicians,
            total:
                typeof rawTotal === 'number' && Number.isFinite(rawTotal)
                    ? rawTotal
                    : technicians.length,
            page: typeof data.page === 'number' ? data.page : page,
            size: typeof data.size === 'number' ? data.size : size,
        }
    } catch (error: unknown) {
        throw new Error(getApiErrorMessage(error, 'Failed to fetch technicians'))
    }
}

/** Alias for getTechniciansService */
export const listTechniciansService = getTechniciansService

/**
 * GET /api/v1/owner/technicians/:id
 * Retrieve a specific technician by ID.
 */
export async function getTechnicianByIdService(
    id: number | string,
): Promise<ApiTechnician> {
    try {
        const response = await axiosInstance.get<unknown>(
            `/api/v1/owner/technicians/${id}`,
        )

        if (!isRecord(response.data)) {
            throw new Error('Invalid technician data returned from API.')
        }

        return toApiTechnician(response.data)
    } catch (error: unknown) {
        throw new Error(getApiErrorMessage(error, `Failed to fetch technician #${id}`))
    }
}

/**
 * POST /api/v1/owner/technicians
 */
export async function createTechnicianService(
    payload: CreateTechnicianPayload,
): Promise<Technician> {
    try {
        const response = await axiosInstance.post<Technician>(
            '/api/v1/owner/technicians',
            payload,
        )
        return response.data
    } catch (error: unknown) {
        throw new Error(getApiErrorMessage(error, 'Technician creation failed'))
    }
}
