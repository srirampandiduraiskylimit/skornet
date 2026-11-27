/** Values the backend accepts (lowercase / snake_case). Adjust to your API enum list. */
export type ApiGender = 'male' | 'female' | 'other'

export type ApiSpecialization =
    | 'installation'
    | 'repair'
    | 'maintenance'
    | 'gas_charging'
    | 'amc'

export interface TechnicianLanguage {
    name: string
    proficiency: string
}

export interface TechnicianSkillItem {
    skill_id: string
    sub_skills: string[]
}

export interface TechnicianSkillGroup {
    category_id: string
    skills: TechnicianSkillItem[]
}

/** POST /api/v1/technicians request body */
export interface CreateTechnicianPayload {
    user_id: string
    employee_code?: string
    father_name?: string
    mother_name?: string
    marital_status?: string
    date_of_birth?: string | null // YYYY-MM-DD
    address?: string
    city?: string
    state?: string
    postal_code?: string
    employment_type?: string
    joining_date?: string | null // YYYY-MM-DD
    contract_start_date?: string | null // YYYY-MM-DD
    contract_end_date?: string | null // YYYY-MM-DD
    current_salary?: number | null
    previous_salary?: number | null
    expected_salary?: number | null
    contract_amount?: number | null
    payment_type?: string
    previous_company_name?: string
    previous_company_contact_no?: string
    reason_for_exit?: string
    experience_years?: number | null
    skills?: TechnicianSkillGroup[] | unknown[]
    languages?: TechnicianLanguage[] | unknown[]
    availability_status?: string
}

/** Response shape from GET /api/v1/technicians/ */
export interface ApiTechnician {
    id: string | number
    user_id?: string
    owner_id?: string | number
    ownerId?: string | number
    owner_name?: string | null
    ownerName?: string | null
    owner_email?: string | null
    ownerEmail?: string | null
    owner_phone?: string | null
    ownerPhone?: string | null
    employee_code?: string
    employeeCode?: string
    full_name: string
    fullName?: string
    name?: string
    email?: string | null
    email_address?: string | null
    phone?: string
    mobile_number?: string
    father_name?: string | null
    mother_name?: string | null
    marital_status?: string | null
    date_of_birth?: string | null
    address?: string | null
    residential_address?: string | null
    city?: string | null
    state?: string | null
    postal_code?: string | null
    pincode?: string | null
    employment_type?: string | null
    joining_date?: string | null
    contract_start_date?: string | null
    contract_end_date?: string | null
    current_salary?: number | null
    previous_salary?: number | null
    expected_salary?: number | null
    contract_amount?: number | null
    payment_type?: string | null
    previous_company_name?: string | null
    previous_company_contact_no?: string | null
    reason_for_exit?: string | null
    experience_years?: number | null
    years_of_experience?: number | null
    skills?: TechnicianSkillGroup[] | unknown[]
    specialization?: ApiSpecialization[]
    languages?: TechnicianLanguage[]
    availability_status?: string
    is_available?: boolean
    isAvailable?: boolean
    is_active?: boolean
    isActive?: boolean
    verification_status?: string
    verificationStatus?: string
    status?: string
    verified_at?: string | null
    verifiedAt?: string | null
    rejection_reason?: string | null
    rejectionReason?: string | null
    deleted_at?: string | null
    deleted_by?: string | null
    created_at?: string
    createdAt?: string
    updated_at?: string
    updatedAt?: string
    documents?: unknown[]
    username?: string
    [key: string]: unknown
}

/** Alias for backward compatibility */
export type Technician = ApiTechnician

/** Query parameters for GET /api/v1/technicians/ */
export interface GetTechniciansParams {
    page?: number
    size?: number
    page_size?: number
    search?: string
    is_active?: boolean
    status?: string
    specialization?: string
    owner_id?: string
}

/** Response structure for GET /api/v1/technicians/ */
export interface GetTechniciansResult<T = ApiTechnician> {
    items: T[]
    technicians: T[]
    total: number
    page: number
    size: number
    page_size?: number
    total_pages?: number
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
