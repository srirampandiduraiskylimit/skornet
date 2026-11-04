export type WorkType =
    | 'Installation'
    | 'Repair'
    | 'Maintenance'
    | 'Service'
    | 'Inspection'
    | 'Other'

export type ApiWorkType =
    | 'installation'
    | 'repair'
    | 'maintenance'
    | 'gas_charging'
    | 'amc'
    | 'inspection'

export type WorkPriority = 'Normal' | 'High' | 'Urgent'

export type ApiWorkPriority = 'normal' | 'high' | 'urgent'

export interface WorkForm {
    customerName: string
    customerMobile: string
    customerAddress: string
    acBrandModel: string
    workType: WorkType
    remarks: string
    technicianId: string
    priority: WorkPriority
    scheduledDate: string
}

export interface CreateCustomerPayload {
    customer_name: string
    customer_mobile: string
    site_address: string
}

export interface CustomerResponse {
    id: number
    customer_name: string
    customer_mobile: string
    site_address?: string | null
}

export interface CreateJobPayload extends CreateCustomerPayload {
    ac_brand_model: string
    type_of_work: ApiWorkType
    work_priority: ApiWorkPriority
    technician_id: number | null
    scheduled_date: string
    remarks: string
    latitude?: number | null
    longitude?: number | null
}

export interface JobResponse {
    id: number
    job_number: string
    customer_id?: number
    customer_name: string
    customer_mobile: string
    site_address: string
    ac_brand_model: string
    type_of_work: ApiWorkType | string
    work_priority: ApiWorkPriority | string
    status: string
    scheduled_date: string | null
    technician_id: number | null
    technician_name?: string | null
    remarks?: string | null
    created_at?: string
    updated_at?: string
}

export interface Technician {
    id: number
    full_name: string
    is_available?: boolean
    is_active?: boolean
    verification_status?: 'pending' | 'approved' | 'rejected'
}

export interface ApiErrorResponse {
    detail?: string | Array<{
        msg?: string
        loc?: Array<string | number>
        type?: string
    }>
    message?: string
}

export interface GetJobsParams {
    search?: string
    status?: string
    priority?: string
    technician_id?: number
    scheduled_date?: string
    page?: number
    size?: number
}

export interface GetJobsResult {
    jobs: JobResponse[]
    total: number
    page: number
    size: number
}

export interface JobListResponse {
    items?: JobResponse[]
    jobs?: JobResponse[]
    total?: number
    total_count?: number
    count?: number
    page?: number
    size?: number
    data?: JobResponse[] | {
        items?: JobResponse[]
        jobs?: JobResponse[]
        total?: number
        total_count?: number
        count?: number
        page?: number
        size?: number
    }
}