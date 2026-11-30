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

export type WorkPriority = 'Normal' | 'High' | 'Urgent' | 'Low'

export type ApiWorkPriority = 'normal' | 'high' | 'urgent' | 'low'

export interface WorkForm {
    customerCode?: string
    customerName: string
    customerEmail?: string
    customerPhone: string
    customerAlternatePhone?: string
    customerAddress: string
    customerCity?: string
    customerState?: string
    customerPostalCode?: string
    jobNumber?: string
    serviceType: string
    problemDescription: string
    priority: string
    scheduledDate: string
    scheduledTime?: string
    estimatedAmount?: number | string
    technicianId?: string | number

    // Legacy fields for backward compatibility
    customerMobile?: string
    acBrandModel?: string
    workType?: WorkType
    remarks?: string
}

export interface CreateCustomerPayload {
    customer_name: string
    customer_mobile: string
    site_address: string
}

export interface CustomerResponse {
    id: number | string
    customer_name: string
    customer_mobile: string
    site_address?: string | null
}

/**
 * Exact payload required for POST /api/v1/jobs/
 */
export interface CreateJobPayload {
    customer_code?: string
    customer_name: string
    customer_email?: string
    customer_phone: string
    customer_alternate_phone?: string
    customer_address: string
    customer_city?: string
    customer_state?: string
    customer_postal_code?: string
    ac_name?: string
    ac_model?: string
    job_number?: string
    service_type: string
    problem_description: string
    priority: string
    scheduled_date: string
    scheduled_time?: string
    estimated_amount: number

    // Legacy fields for backward compatibility
    customer_mobile?: string
    site_address?: string
    ac_brand_model?: string
    type_of_work?: ApiWorkType | string
    work_priority?: ApiWorkPriority | string
    technician_id?: number | string | null
    remarks?: string
    latitude?: number | null
    longitude?: number | null
}

export interface UpdateJobPayload {
    customer_code?: string
    customer_name?: string
    customer_email?: string
    customer_phone?: string
    customer_alternate_phone?: string
    customer_address?: string
    customer_city?: string
    customer_state?: string
    customer_postal_code?: string
    ac_name?: string
    ac_model?: string
    job_number?: string
    service_type?: string
    problem_description?: string
    priority?: string
    scheduled_date?: string
    scheduled_time?: string
    estimated_amount?: number
    status?: string
    incentives?: JobIncentiveItem[]
    quantity?: number
    technician_id?: number | string | null
    remarks?: string
}

export interface TransferJobPayload {
    transfer_reason: string
}

export interface JobTransferResponsePayload {
    action: 'accepted' | 'rejected' | string
    rejection_reason?: string
}

export interface JobTransferRecord {
    id: string | number
    job_id: string | number
    job?: JobResponse
    transfer_reason?: string
    status: 'pending' | 'accepted' | 'rejected' | string
    from_owner_id?: string | number
    to_owner_id?: string | number
    from_owner_name?: string
    to_owner_name?: string
    created_at?: string
    updated_at?: string

    // Flattened fields
    job_number?: string
    customer_name?: string
    customer_phone?: string
    customer_email?: string
    customer_address?: string
    customer_city?: string
    customer_state?: string
    customer_postal_code?: string
    service_type?: string
    problem_description?: string
    priority?: string
    scheduled_date?: string | null
    scheduled_time?: string | null
    estimated_amount?: number | null
}

export interface JobIncentiveItem {
    id: string
    description: string
    qty_meter: string
    per_qty_price: number
    unit_incentive: number
    calculated_incentive: number
    amount: number
}

export interface JobIncentiveItem {
    id: string
    description: string
    qty_meter: string
    per_qty_price: number
    unit_incentive: number
    calculated_incentive: number
    amount: number
}

export interface JobResponse {
    id: string | number
    job_number: string
    customer_id?: string | number
    customer_code?: string
    customer_name: string
    customer_email?: string
    customer_phone?: string
    customer_alternate_phone?: string
    customer_address?: string
    customer_city?: string
    customer_state?: string
    customer_postal_code?: string
    ac_name?: string
    ac_model?: string
    service_type: string
    problem_description?: string
    priority: string
    scheduled_date: string | null
    scheduled_time?: string | null
    estimated_amount?: number | null
    status: string
    incentives?: JobIncentiveItem[]
    quantity?: number
    technician_id?: string | number | null
    technician_name?: string | null
    created_at?: string
    updated_at?: string

    // Legacy fields for backward compatibility
    customer_mobile?: string
    site_address?: string
    ac_brand_model?: string
    type_of_work?: ApiWorkType | string
    work_priority?: ApiWorkPriority | string
    remarks?: string | null
}

export interface Technician {
    id: number | string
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
    technician_id?: string | number
    scheduled_date?: string
    page?: number
    size?: number
    page_size?: number
}

export interface GetJobsResult {
    jobs: JobResponse[]
    items?: JobResponse[]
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
    page_size?: number
    total_pages?: number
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

/**
 * Bulk Import Job item conforming to /api/v1/jobs/bulk-import
 */
export interface BulkImportJobItem {
    customer_name: string
    customer_email?: string
    customer_phone: string
    customer_alternate_phone?: string
    customer_address: string
    customer_city?: string
    customer_state?: string
    customer_postal_code?: string
    ac_name?: string
    ac_model?: string
    service_type: string
    problem_description: string
    priority: string
    scheduled_date: string
    scheduled_time?: string
    estimated_amount: number
}

export interface BulkImportJobsPayload {
    jobs?: BulkImportJobItem[]
    items?: BulkImportJobItem[]
}

export interface BulkImportErrorItem {
    row?: number
    index?: number
    line?: number
    field?: string
    error?: string
    message?: string
    detail?: string
}

export interface BulkImportResponse {
    success?: boolean
    message?: string
    imported_count?: number
    total_count?: number
    failed_count?: number
    count?: number
    jobs?: JobResponse[]
    items?: JobResponse[]
    created?: JobResponse[]
    errors?: BulkImportErrorItem[] | string[]
    [key: string]: unknown
}

export interface JobIncentiveItem {
    id: string
    description: string
    qty_meter: string
    per_qty_price: number
    incentive_added: number
    amount: number
}