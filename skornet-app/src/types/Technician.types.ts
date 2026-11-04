/** Values the backend accepts (lowercase / snake_case). Adjust to your API enum list. */
export type ApiGender = 'male' | 'female' | 'other'

export type ApiSpecialization =
    | 'installation'
    | 'repair'
    | 'maintenance'
    | 'gas_charging'
    | 'amc'

/** POST /technicians request body */
export interface CreateTechnicianPayload {
    full_name: string
    mobile_number: string
    date_of_birth?: string | null // YYYY-MM-DD
    gender?: ApiGender | null
    residential_address?: string | null
    city: string
    specialization: ApiSpecialization[]
    years_of_experience?: number | null
    aadhaar_number?: string | null
    preferred_working_area?: string | null
    email_address?: string | null
}

/** Response shape from backend */
export interface ApiTechnician extends CreateTechnicianPayload {
    id: number
    owner_id?: number
    ownerId?: number
    username?: string
    is_active?: boolean
    isActive?: boolean
    is_available?: boolean
    isAvailable?: boolean
    verification_status?: string
    verificationStatus?: string
    status?: string
    verified_at?: string | null
    verifiedAt?: string | null
    rejection_reason?: string | null
    rejectionReason?: string | null
    created_at?: string
    createdAt?: string
    updated_at?: string
    updatedAt?: string
    documents?: unknown[]
    [key: string]: unknown
}

/** Alias for backward compatibility */
export type Technician = ApiTechnician

/** Query parameters for GET /api/v1/owner/technicians */
export interface GetTechniciansParams {
    page?: number
    size?: number
    search?: string
    is_active?: boolean
    status?: string
    specialization?: string
}

/** Response structure for GET /api/v1/owner/technicians */
export interface GetTechniciansResult<T = ApiTechnician> {
    technicians: T[]
    total: number
    page: number
    size: number
}

/** FastAPI-style validation error item */
export interface ApiValidationDetail {
    loc: (string | number)[]
    msg: string
    type?: string
}

export interface ApiErrorBody {
    detail?: string | ApiValidationDetail[]
    message?: string
}