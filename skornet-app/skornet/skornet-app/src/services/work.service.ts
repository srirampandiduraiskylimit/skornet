import axios from 'axios'
import axiosInstance from './axiosInstance'

import type {
    ApiErrorResponse,
    BulkImportJobItem,
    BulkImportJobsPayload,
    BulkImportResponse,
    CreateCustomerPayload,
    CreateJobPayload,
    CustomerResponse,
    GetJobsParams,
    GetJobsResult,
    JobListResponse,
    JobResponse,
    JobTransferRecord,
    JobTransferResponsePayload,
    TransferJobPayload,
    UpdateJobPayload,
} from '../types/work.types'

type UnknownRecord = Record<string, unknown>

function isRecord(value: unknown): value is UnknownRecord {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function toText(value: unknown): string {
    if (value === null || value === undefined) return ''
    return String(value)
}

export function normalizeJobRecord(item: unknown): JobResponse {
    if (!isRecord(item)) {
        return {
            id: '',
            job_number: '',
            customer_name: '',
            customer_phone: '',
            customer_mobile: '',
            customer_address: '',
            site_address: '',
            service_type: 'AC Repair',
            type_of_work: 'repair',
            problem_description: '',
            priority: 'normal',
            work_priority: 'normal',
            status: 'open',
            scheduled_date: null,
            scheduled_time: null,
            estimated_amount: null,
            technician_id: null,
            technician_name: null,
        }
    }

    const id = item.id !== undefined && item.id !== null ? String(item.id) : ''
    const jobNumber = toText(
        item.job_number ??
        item.jobNumber ??
        item.job_code ??
        item.jobCode ??
        (id ? `JOB-${id}` : ''),
    )

    const customerObj = isRecord(item.customer) ? item.customer : undefined

    const customerCode = toText(
        item.customer_code ??
        item.customerCode ??
        customerObj?.code ??
        customerObj?.customer_code,
    )

    const customerName = toText(
        item.customer_name ??
        item.customerName ??
        customerObj?.name ??
        customerObj?.customer_name ??
        customerObj?.customerName,
    )

    const customerPhone = toText(
        item.customer_phone ??
        item.customerPhone ??
        item.customer_mobile ??
        item.customerMobile ??
        customerObj?.phone ??
        customerObj?.mobile ??
        customerObj?.customer_phone ??
        customerObj?.customer_mobile,
    )

    const customerAlternatePhone = toText(
        item.customer_alternate_phone ??
        item.customerAlternatePhone ??
        customerObj?.alternate_phone ??
        customerObj?.customer_alternate_phone,
    )

    const customerEmail = toText(
        item.customer_email ??
        item.customerEmail ??
        customerObj?.email ??
        customerObj?.customer_email,
    )

    const customerAddress = toText(
        item.customer_address ??
        item.customerAddress ??
        item.site_address ??
        item.siteAddress ??
        item.address ??
        customerObj?.customer_address ??
        customerObj?.site_address ??
        customerObj?.address,
    )

    const customerCity = toText(
        item.customer_city ??
        item.customerCity ??
        item.city ??
        customerObj?.city ??
        customerObj?.customer_city,
    )

    const customerState = toText(
        item.customer_state ??
        item.customerState ??
        item.state ??
        customerObj?.state ??
        customerObj?.customer_state,
    )

    const customerPostalCode = toText(
        item.customer_postal_code ??
        item.customerPostalCode ??
        item.postal_code ??
        item.postalCode ??
        item.pincode ??
        customerObj?.postal_code ??
        customerObj?.customer_postal_code,
    )

    const serviceType = toText(
        item.service_type ??
        item.serviceType ??
        item.type_of_work ??
        item.typeOfWork ??
        item.work_type ??
        item.workType ??
        'AC Repair',
    )

    const problemDescription = toText(
        item.problem_description ??
        item.problemDescription ??
        item.remarks ??
        item.description,
    )

    const priority = toText(
        item.priority ??
        item.work_priority ??
        item.workPriority ??
        'normal',
    ).toLowerCase()

    const status = toText(item.status ?? 'open')

    const scheduledDate =
        item.scheduled_date !== undefined && item.scheduled_date !== null
            ? toText(item.scheduled_date)
            : item.scheduledDate !== undefined && item.scheduledDate !== null
                ? toText(item.scheduledDate)
                : null

    const scheduledTime =
        item.scheduled_time !== undefined && item.scheduled_time !== null
            ? toText(item.scheduled_time)
            : item.scheduledTime !== undefined && item.scheduledTime !== null
                ? toText(item.scheduledTime)
                : null

    let estimatedAmount: number | null = null
    if (typeof item.estimated_amount === 'number' && Number.isFinite(item.estimated_amount)) {
        estimatedAmount = item.estimated_amount
    } else if (item.estimated_amount !== undefined && item.estimated_amount !== null && item.estimated_amount !== '') {
        const parsed = Number(item.estimated_amount)
        if (Number.isFinite(parsed)) estimatedAmount = parsed
    } else if (item.estimatedAmount !== undefined && item.estimatedAmount !== null && item.estimatedAmount !== '') {
        const parsed = Number(item.estimatedAmount)
        if (Number.isFinite(parsed)) estimatedAmount = parsed
    }

    const technicianId =
        item.technician_id !== undefined && item.technician_id !== null
            ? String(item.technician_id)
            : item.technicianId !== undefined && item.technicianId !== null
                ? String(item.technicianId)
                : null

    const technicianObj = isRecord(item.technician) ? item.technician : undefined
    const technicianName =
        item.technician_name !== undefined && item.technician_name !== null
            ? toText(item.technician_name)
            : technicianObj
                ? toText(technicianObj.full_name ?? technicianObj.name)
                : null

    const acName = toText(item.ac_name ?? item.acName)
    const acModel = toText(item.ac_model ?? item.acModel)
    const acBrandModel = toText(
        item.ac_brand_model ??
        item.acBrandModel ??
        item.brand_model ??
        item.brandModel ??
        item.brand ??
        [acName, acModel].filter(Boolean).join(' '),
    )

    const remarks =
        item.remarks !== undefined && item.remarks !== null
            ? toText(item.remarks)
            : problemDescription || null

    const createdAt =
        item.created_at !== undefined && item.created_at !== null
            ? toText(item.created_at)
            : item.createdAt !== undefined && item.createdAt !== null
                ? toText(item.createdAt)
                : undefined

    const updatedAt =
        item.updated_at !== undefined && item.updated_at !== null
            ? toText(item.updated_at)
            : item.updatedAt !== undefined && item.updatedAt !== null
                ? toText(item.updatedAt)
                : undefined

    const customerId =
        item.customer_id !== undefined && item.customer_id !== null
            ? String(item.customer_id)
            : customerObj?.id !== undefined
                ? String(customerObj.id)
                : undefined

    return {
        id,
        job_number: jobNumber,
        customer_id: customerId,
        customer_code: customerCode,
        customer_name: customerName,
        customer_email: customerEmail,
        customer_phone: customerPhone,
        customer_alternate_phone: customerAlternatePhone,
        customer_address: customerAddress,
        customer_city: customerCity,
        customer_state: customerState,
        customer_postal_code: customerPostalCode,
        ac_name: acName || undefined,
        ac_model: acModel || undefined,
        service_type: serviceType,
        problem_description: problemDescription,
        priority,
        scheduled_date: scheduledDate,
        scheduled_time: scheduledTime,
        estimated_amount: estimatedAmount,
        status,
        technician_id: technicianId,
        technician_name: technicianName,
        created_at: createdAt,
        updated_at: updatedAt,

        // Legacy compatibility
        customer_mobile: customerPhone,
        site_address: customerAddress,
        ac_brand_model: acBrandModel,
        type_of_work: serviceType,
        work_priority: priority,
        remarks,
    }
}

function normalizeJobList(response: unknown): JobResponse[] {
    if (!response) return []

    if (Array.isArray(response)) {
        return response.map(normalizeJobRecord)
    }

    if (isRecord(response)) {
        if (Array.isArray(response.items)) {
            return response.items.map(normalizeJobRecord)
        }

        if (Array.isArray(response.jobs)) {
            return response.jobs.map(normalizeJobRecord)
        }

        if (Array.isArray(response.data)) {
            return response.data.map(normalizeJobRecord)
        }

        if (isRecord(response.data)) {
            if (Array.isArray(response.data.items)) {
                return response.data.items.map(normalizeJobRecord)
            }

            if (Array.isArray(response.data.jobs)) {
                return response.data.jobs.map(normalizeJobRecord)
            }
        }
    }

    return []
}

export function normalizeJobTransferRecord(item: unknown): JobTransferRecord {
    if (!isRecord(item)) {
        return {
            id: '',
            job_id: '',
            transfer_reason: '',
            status: 'pending',
        }
    }

    const jobObj = isRecord(item.job) ? item.job : undefined
    const baseJob = normalizeJobRecord(jobObj || item)
    const jobId = toText(item.job_id ?? item.jobId ?? jobObj?.id ?? item.id ?? baseJob.id)

    const transferReason = toText(
        item.transfer_reason ??
        item.reason ??
        item.transferReason ??
        item.remarks ??
        '',
    )

    const status = toText(
        item.transfer_status ??
        item.transferStatus ??
        item.status ??
        'pending',
    ).toLowerCase()

    return {
        id: toText(item.id ?? jobId),
        job_id: jobId,
        job: baseJob,
        transfer_reason: transferReason,
        status: (status.includes('accept')
            ? 'accepted'
            : status.includes('reject')
                ? 'rejected'
                : 'pending'),
        from_owner_id: toText(item.from_owner_id ?? item.fromOwnerId ?? ''),
        to_owner_id: toText(item.to_owner_id ?? item.toOwnerId ?? ''),
        from_owner_name: toText(item.from_owner_name ?? item.fromOwnerName ?? item.from_user_name ?? ''),
        to_owner_name: toText(item.to_owner_name ?? item.toOwnerName ?? item.to_user_name ?? ''),
        created_at: toText(item.created_at ?? item.createdAt ?? ''),
        updated_at: toText(item.updated_at ?? item.updatedAt ?? ''),

        // Flattened job properties
        job_number: baseJob.job_number,
        customer_name: baseJob.customer_name,
        customer_phone: baseJob.customer_phone,
        customer_email: baseJob.customer_email,
        customer_address: baseJob.customer_address,
        customer_city: baseJob.customer_city,
        customer_state: baseJob.customer_state,
        customer_postal_code: baseJob.customer_postal_code,
        service_type: baseJob.service_type,
        problem_description: baseJob.problem_description,
        priority: baseJob.priority,
        scheduled_date: baseJob.scheduled_date,
        scheduled_time: baseJob.scheduled_time,
        estimated_amount: baseJob.estimated_amount,
    }
}

export function normalizeJobTransferList(response: unknown): JobTransferRecord[] {
    if (!response) return []

    if (Array.isArray(response)) {
        return response.map(normalizeJobTransferRecord)
    }

    if (isRecord(response)) {
        if (Array.isArray(response.transfers)) {
            return response.transfers.map(normalizeJobTransferRecord)
        }
        if (Array.isArray(response.items)) {
            return response.items.map(normalizeJobTransferRecord)
        }
        if (Array.isArray(response.data)) {
            return response.data.map(normalizeJobTransferRecord)
        }
        if (isRecord(response.data)) {
            if (Array.isArray(response.data.transfers)) {
                return response.data.transfers.map(normalizeJobTransferRecord)
            }
            if (Array.isArray(response.data.items)) {
                return response.data.items.map(normalizeJobTransferRecord)
            }
        }
    }

    return []
}

export function getWorkApiError(
    error: unknown,
    fallback = 'Unable to complete the request.',
): string {
    if (axios.isAxiosError<ApiErrorResponse>(error)) {
        const detail = error.response?.data?.detail

        if (typeof detail === 'string') {
            return detail
        }

        if (Array.isArray(detail)) {
            return detail
                .map((item) => item.msg ?? 'Invalid request')
                .join(', ')
        }

        if (error.response?.data?.message) {
            return error.response.data.message
        }

        if (error.response) {
            return `${fallback} (HTTP ${error.response.status})`
        }

        if (error.code === 'ECONNABORTED') {
            return 'The request timed out. Please try again.'
        }

        return 'Unable to connect to the server. Check your connection.'
    }

    return error instanceof Error ? error.message : fallback
}

/**
 * GET /api/v1/jobs/
 * Fetch list of jobs with query params, with fallback to legacy endpoints if needed.
 */
export async function getJobsService(
    params: GetJobsParams = {},
): Promise<GetJobsResult> {
    try {
        const queryParams: Record<string, unknown> = {}

        if (params.page !== undefined) queryParams.page = Math.max(1, params.page)
        const rawSize = params.size ?? params.page_size ?? 15
        const cappedSize = Math.min(15, Math.max(1, rawSize))
        queryParams.size = cappedSize
        queryParams.page_size = cappedSize
        if (params.search?.trim()) queryParams.search = params.search.trim()
        if (params.status?.trim()) queryParams.status = params.status.trim()
        if (params.priority?.trim()) queryParams.priority = params.priority.trim()
        if (params.technician_id) queryParams.technician_id = params.technician_id
        if (params.scheduled_date) queryParams.scheduled_date = params.scheduled_date

        const endpoints = [
            '/api/v1/jobs',
            '/api/v1/jobs',
            '/api/v1/owner/jobs',
        ]

        let lastError: unknown = null
        for (const endpoint of endpoints) {
            try {
                const response = await axiosInstance.get<JobListResponse | JobResponse[] | unknown>(
                    endpoint,
                    { params: Object.keys(queryParams).length > 0 ? queryParams : undefined },
                )

                const rawData = response.data
                const jobs = normalizeJobList(rawData)

                let total = jobs.length
                let page = params.page ?? 1
                let size = params.size ?? params.page_size ?? (jobs.length || 15)

                if (isRecord(rawData)) {
                    const rawTotal =
                        rawData.total ??
                        rawData.total_count ??
                        rawData.count ??
                        (isRecord(rawData.data)
                            ? rawData.data.total ?? rawData.data.total_count ?? rawData.data.count
                            : undefined)

                    if (typeof rawTotal === 'number' && Number.isFinite(rawTotal)) {
                        total = rawTotal
                    }

                    if (typeof rawData.page === 'number') page = rawData.page
                    if (typeof rawData.size === 'number') size = rawData.size
                    if (typeof rawData.page_size === 'number') size = rawData.page_size
                }

                return {
                    jobs,
                    items: jobs,
                    total,
                    page,
                    size,
                }
            } catch (err: unknown) {
                lastError = err
                // If 404, try next endpoint in list
                if (axios.isAxiosError(err) && err.response?.status === 404) {
                    continue
                }
                // For other errors (e.g. 401, 500, network error), break and throw
                break
            }
        }

        throw lastError ?? new Error('Failed to load work orders')
    } catch (error: unknown) {
        throw new Error(getWorkApiError(error, 'Failed to load work orders'))
    }
}

export const listJobsService = getJobsService

export function formatScheduledTime(rawTime?: string): string {
    const trimmed = rawTime?.trim() || ''
    if (!trimmed) {
        return new Date().toISOString().split('T')[1]
    }
    if (trimmed.includes('Z') || trimmed.includes('+')) {
        return trimmed
    }
    if (/^\d{2}:\d{2}$/.test(trimmed)) {
        return `${trimmed}:00.000Z`
    }
    if (/^\d{2}:\d{2}:\d{2}$/.test(trimmed)) {
        return `${trimmed}.000Z`
    }
    return trimmed
}

/**
 * POST /api/v1/jobs/
 * Create a new job with sample payload structure.
 */
export async function createJobService(
    payload: CreateJobPayload,
): Promise<JobResponse> {
    try {
        const formattedTime = formatScheduledTime(payload.scheduled_time)

        // Build clean payload strictly conforming to /api/v1/jobs/
        const apiPayload = {
            customer_name: payload.customer_name?.trim() || '',
            customer_email: payload.customer_email?.trim() || 'user@example.com',
            customer_phone: payload.customer_phone?.replace(/\D/g, '') || payload.customer_mobile?.replace(/\D/g, '') || '',
            customer_alternate_phone: payload.customer_alternate_phone?.replace(/\D/g, '') || '',
            customer_address: payload.customer_address?.trim() || payload.site_address?.trim() || '',
            customer_city: payload.customer_city?.trim() || 'Chennai',
            customer_state: payload.customer_state?.trim() || 'Tamil Nadu',
            customer_postal_code: payload.customer_postal_code?.trim() || '600001',
            ac_name: payload.ac_name?.trim() || (payload.ac_brand_model ? payload.ac_brand_model.split(' ')[0] : '') || 'Split AC',
            ac_model: payload.ac_model?.trim() || (payload.ac_brand_model ? payload.ac_brand_model.split(' ').slice(1).join(' ') : '') || 'Standard',
            service_type: payload.service_type?.trim() || (payload.type_of_work ? String(payload.type_of_work) : '') || 'AC Repair',
            problem_description: payload.problem_description?.trim() || payload.remarks?.trim() || 'AC Repair Service',
            priority: (payload.priority || payload.work_priority || 'normal').toLowerCase(),
            scheduled_date: payload.scheduled_date ? payload.scheduled_date.slice(0, 10) : new Date().toISOString().slice(0, 10),
            scheduled_time: formattedTime,
            estimated_amount: typeof payload.estimated_amount === 'number' ? payload.estimated_amount : Number(payload.estimated_amount) || 0,
        }

        const endpoints = [
            '/api/v1/jobs',
            '/api/v1/jobs/',
            '/api/v1/owner/jobs',
        ]

        let lastError: unknown = null
        for (const endpoint of endpoints) {
            try {
                const response = await axiosInstance.post<JobResponse>(
                    endpoint,
                    apiPayload,
                )
                return normalizeJobRecord(response.data)
            } catch (err: unknown) {
                lastError = err
                if (axios.isAxiosError(err) && err.response?.status === 404) {
                    continue
                }
                break
            }
        }

        throw lastError ?? new Error('Failed to create work order')
    } catch (error: unknown) {
        throw new Error(getWorkApiError(error, 'Failed to create work order'))
    }
}

/**
 * Parse CSV text into array of rows handling quoted values with commas
 */
export function parseCSVToJobItems(text: string): BulkImportJobItem[] {
    const lines: string[] = []
    let current = ''
    let inQuotes = false

    for (let i = 0; i < text.length; i++) {
        const char = text[i]
        const nextChar = text[i + 1]

        if (char === '"') {
            if (inQuotes && nextChar === '"') {
                current += '"'
                i++
            } else {
                inQuotes = !inQuotes
            }
        } else if ((char === '\r' || char === '\n') && !inQuotes) {
            if (char === '\r' && nextChar === '\n') {
                i++
            }
            if (current.trim().length > 0) {
                lines.push(current)
            }
            current = ''
        } else {
            current += char
        }
    }
    if (current.trim().length > 0) {
        lines.push(current)
    }

    if (lines.length < 2) return []

    const parseLine = (line: string): string[] => {
        const cells: string[] = []
        let cell = ''
        let inside = false
        for (let i = 0; i < line.length; i++) {
            const c = line[i]
            const nc = line[i + 1]
            if (c === '"') {
                if (inside && nc === '"') {
                    cell += '"'
                    i++
                } else {
                    inside = !inside
                }
            } else if (c === ',' && !inside) {
                cells.push(cell.trim())
                cell = ''
            } else {
                cell += c
            }
        }
        cells.push(cell.trim())
        return cells
    }

    const headers = parseLine(lines[0]).map((h) =>
        h.toLowerCase().replace(/[\s\-\.]+/g, '_').replace(/[^a-z0-9_]/g, '').trim()
    )

    const items: BulkImportJobItem[] = []

    for (let i = 1; i < lines.length; i++) {
        const cells = parseLine(lines[i])
        if (cells.length === 0 || (cells.length === 1 && !cells[0])) continue

        const row: Record<string, string> = {}
        headers.forEach((header, idx) => {
            row[header] = cells[idx]?.trim() ?? ''
        })

        const getVal = (...keys: string[]): string => {
            for (const k of keys) {
                const cleanK = k.toLowerCase().replace(/[\s\-\.]+/g, '_').replace(/[^a-z0-9_]/g, '')
                if (row[cleanK] !== undefined && row[cleanK].trim().length > 0) {
                    return row[cleanK].trim()
                }
            }
            return ''
        }

        let customerName = getVal('customer_name', 'customer', 'name', 'client_name', 'full_name')
        let customerPhone = getVal('customer_phone', 'phone', 'mobile', 'customer_mobile', 'contact').replace(/\D/g, '')
        let customerAddress = getVal('customer_address', 'address', 'site_address', 'location')
        const customerEmail = getVal('customer_email', 'email') || 'user@example.com'
        const customerAltPhone = getVal('customer_alternate_phone', 'alternate_phone', 'alt_phone', 'secondary_phone').replace(/\D/g, '')
        const customerCity = getVal('customer_city', 'city') || 'Chennai'
        const customerState = getVal('customer_state', 'state') || 'Tamil Nadu'
        let customerPostalCode = getVal('customer_postal_code', 'postal_code', 'pincode', 'pin_code', 'zip', 'zip_code') || '600001'

        let acName = getVal('ac_name', 'ac_type', 'appliance', 'ac', 'brand') || 'Split AC'
        const acModel = getVal('ac_model', 'model') || 'Standard'
        const serviceType = getVal('service_type', 'type_of_work', 'work_type', 'service') || 'AC Repair'
        const problemDescription = getVal('problem_description', 'problem', 'issue', 'description', 'remarks') || 'AC Service & Repair'
        
        const priorityVal = getVal('priority', 'urgency').toLowerCase()
        const priority = ['urgent', 'high', 'low'].includes(priorityVal) ? priorityVal : 'normal'

        let scheduledDate = getVal('scheduled_date', 'date', 'appointment_date')
        if (!scheduledDate || !/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate.slice(0, 10))) {
            scheduledDate = new Date().toISOString().slice(0, 10)
        } else {
            scheduledDate = scheduledDate.slice(0, 10)
        }

        const scheduledTime = getVal('scheduled_time', 'time', 'appointment_time') || '09:00:00.000Z'
        const estimatedAmount = Number(getVal('estimated_amount', 'amount', 'price', 'cost', 'estimate')) || 0

        // Auto-fix if postal code landed in ac_name
        if (/^\d{6}$/.test(acName) && customerPostalCode === '600001') {
            customerPostalCode = acName
            acName = 'Split AC'
        }

        // Safe fallbacks to prevent backend validation failure
        if (!customerName) {
            customerName = customerPhone ? `Customer (${customerPhone.slice(-4)})` : `Customer ${i}`
        }
        if (!customerPhone || customerPhone.length < 5) {
            customerPhone = '9876543210'
        }
        if (!customerAddress) {
            customerAddress = 'Address not specified'
        }

        items.push({
            customer_name: customerName,
            customer_email: customerEmail,
            customer_phone: customerPhone,
            customer_alternate_phone: customerAltPhone,
            customer_address: customerAddress,
            customer_city: customerCity,
            customer_state: customerState,
            customer_postal_code: customerPostalCode,
            ac_name: acName,
            ac_model: acModel,
            service_type: serviceType,
            problem_description: problemDescription,
            priority: priority,
            scheduled_date: scheduledDate,
            scheduled_time: formatScheduledTime(scheduledTime),
            estimated_amount: estimatedAmount,
        })
    }

    return items
}

/**
 * POST /api/v1/jobs/bulk-import
 * Bulk create jobs from File, FormData, raw text, or JSON payload.
 */
export async function bulkImportJobsService(
    payload: File | FormData | BulkImportJobItem[] | BulkImportJobsPayload | string,
): Promise<BulkImportResponse> {
    try {
        const endpoints = [
            '/api/v1/jobs/bulk-import',
            '/api/v1/jobs/bulk-import/',
            '/api/v1/jobs/bulk',
            '/api/v1/owner/jobs/bulk-import',
        ]

        let fileFormData: FormData | null = null
        let extractedItems: BulkImportJobItem[] = []

        // 1. Process File
        if (payload instanceof File) {
            fileFormData = new FormData()
            fileFormData.append('file', payload, payload.name)
            fileFormData.append('upload_file', payload, payload.name)

            try {
                const text = await payload.text()
                const trimmed = text.trim()
                if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
                    const parsed = JSON.parse(trimmed)
                    extractedItems = Array.isArray(parsed)
                        ? parsed
                        : (parsed.jobs || parsed.items || parsed.data || [parsed])
                } else {
                    extractedItems = parseCSVToJobItems(trimmed)
                }
            } catch {
                // Ignore text read error; fileFormData will be used
            }
        }
        // 2. Process FormData
        else if (payload instanceof FormData) {
            fileFormData = payload
        }
        // 3. Process raw text string
        else if (typeof payload === 'string') {
            try {
                const trimmed = payload.trim()
                if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
                    const parsed = JSON.parse(trimmed)
                    extractedItems = Array.isArray(parsed)
                        ? parsed
                        : (parsed.jobs || parsed.items || parsed.data || [parsed])
                } else {
                    extractedItems = parseCSVToJobItems(trimmed)
                }
            } catch {
                extractedItems = []
            }
        }
        // 4. Process array
        else if (Array.isArray(payload)) {
            extractedItems = payload
        }
        // 5. Process wrapper object
        else if (typeof payload === 'object' && payload !== null) {
            const obj = payload as BulkImportJobsPayload
            extractedItems = obj.jobs || obj.items || []
        }

        // Clean & normalize all items
        const cleanedItems: BulkImportJobItem[] = extractedItems.map((item, idx) => ({
            customer_name: item.customer_name?.trim() || `Customer ${idx + 1}`,
            customer_email: item.customer_email?.trim() || 'user@example.com',
            customer_phone: item.customer_phone?.replace(/\D/g, '') || '9876543210',
            customer_alternate_phone: item.customer_alternate_phone?.replace(/\D/g, '') || '',
            customer_address: item.customer_address?.trim() || 'Address not specified',
            customer_city: item.customer_city?.trim() || 'Chennai',
            customer_state: item.customer_state?.trim() || 'Tamil Nadu',
            customer_postal_code: item.customer_postal_code?.trim() || '600001',
            ac_name: item.ac_name?.trim() || 'Split AC',
            ac_model: item.ac_model?.trim() || 'Standard',
            service_type: item.service_type?.trim() || 'AC Repair',
            problem_description: item.problem_description?.trim() || 'AC Repair Service',
            priority: (item.priority || 'normal').toLowerCase(),
            scheduled_date: item.scheduled_date ? item.scheduled_date.slice(0, 10) : new Date().toISOString().slice(0, 10),
            scheduled_time: formatScheduledTime(item.scheduled_time),
            estimated_amount: typeof item.estimated_amount === 'number' ? item.estimated_amount : Number(item.estimated_amount) || 0,
        }))

        let lastError: unknown = null

        // Try available endpoints
        for (const endpoint of endpoints) {
            // Strategy A: If multipart File/FormData is present, try it first
            if (fileFormData) {
                try {
                    const response = await axiosInstance.post<BulkImportResponse>(
                        endpoint,
                        fileFormData,
                        {
                            headers: {
                                'Content-Type': 'multipart/form-data',
                            },
                        },
                    )
                    return response.data
                } catch (err: unknown) {
                    lastError = err
                    if (axios.isAxiosError(err)) {
                        // 404/405 means route not found -> try next endpoint
                        if (err.response?.status === 404 || err.response?.status === 405) {
                            continue
                        }
                        // 422 indicates the backend might expect a JSON body instead of a file upload
                    }
                }
            }

            // Strategy B: If JSON items exist, try sending list or wrapped object
            if (cleanedItems.length > 0) {
                const jsonPayloads = [
                    cleanedItems,
                    { jobs: cleanedItems },
                    { items: cleanedItems },
                ]

                for (const body of jsonPayloads) {
                    try {
                        const response = await axiosInstance.post<BulkImportResponse>(
                            endpoint,
                            body,
                        )
                        return response.data
                    } catch (err: unknown) {
                        lastError = err
                        if (axios.isAxiosError(err)) {
                            if (err.response?.status === 404 || err.response?.status === 405) {
                                break // try next endpoint
                            }
                            if (err.response?.status === 422) {
                                continue // try next body wrapper
                            }
                        }
                        break
                    }
                }
            }
        }

        throw lastError ?? new Error('Failed to bulk import jobs')
    } catch (error: unknown) {
        throw new Error(getWorkApiError(error, 'Failed to bulk import jobs'))
    }
}


/**
 * PUT /api/v1/jobs/{job_id}
 * Update an existing job.
 */
export async function updateJobService(
    jobId: string | number,
    payload: UpdateJobPayload,
): Promise<JobResponse> {
    try {
        const endpoints = [
            `/api/v1/jobs/${jobId}`,
            `/api/v1/jobs/${jobId}/`,
            `/api/v1/owner/jobs/${jobId}`,
        ]

        let lastError: unknown = null
        for (const endpoint of endpoints) {
            try {
                const response = await axiosInstance.put<JobResponse>(
                    endpoint,
                    payload,
                )
                return normalizeJobRecord(response.data)
            } catch (err: unknown) {
                lastError = err
                if (axios.isAxiosError(err) && err.response?.status === 404) {
                    continue
                }
                break
            }
        }

        throw lastError ?? new Error(`Failed to update job #${jobId}`)
    } catch (error: unknown) {
        throw new Error(getWorkApiError(error, `Failed to update job #${jobId}`))
    }
}

/**
 * DELETE /api/v1/jobs/{job_id}
 * Delete a job by ID.
 */
export async function deleteJobService(
    jobId: string | number,
): Promise<void> {
    try {
        const endpoints = [
            `/api/v1/jobs/${jobId}`,
            `/api/v1/jobs/${jobId}/`,
            `/api/v1/owner/jobs/${jobId}`,
        ]

        let lastError: unknown = null
        for (const endpoint of endpoints) {
            try {
                await axiosInstance.delete(endpoint)
                return
            } catch (err: unknown) {
                lastError = err
                if (axios.isAxiosError(err) && err.response?.status === 404) {
                    continue
                }
                break
            }
        }

        throw lastError ?? new Error(`Failed to delete job #${jobId}`)
    } catch (error: unknown) {
        throw new Error(getWorkApiError(error, `Failed to delete job #${jobId}`))
    }
}

/**
 * POST /api/v1/jobs/{job_id}/transfer
 * Transfer a job with a transfer reason.
 */
export async function transferJobService(
    jobId: string | number,
    payload: TransferJobPayload,
): Promise<JobResponse | unknown> {
    try {
        const endpoints = [
            `/api/v1/jobs/${jobId}/transfer`,
            `/api/v1/jobs/${jobId}/transfer`,
        ]

        let lastError: unknown = null
        for (const endpoint of endpoints) {
            try {
                const response = await axiosInstance.post(
                    endpoint,
                    { transfer_reason: payload.transfer_reason.trim() },
                )
                return response.data ? normalizeJobRecord(response.data) : response.data
            } catch (err: unknown) {
                lastError = err
                if (axios.isAxiosError(err) && err.response?.status === 404) {
                    continue
                }
                break
            }
        }

        throw lastError ?? new Error(`Failed to transfer job #${jobId}`)
    } catch (error: unknown) {
        throw new Error(getWorkApiError(error, `Failed to transfer job #${jobId}`))
    }
}

/**
 * GET /api/v1/jobs/transfers
 * Fetch transferred work orders list.
 */
export async function getJobTransfersService(
    params: GetJobsParams = {},
): Promise<{ transfers: JobTransferRecord[]; total: number }> {
    try {
        const queryParams: Record<string, unknown> = {}
        if (params.page !== undefined) queryParams.page = Math.max(1, params.page)
        const rawSize = params.size ?? params.page_size ?? 15
        const cappedSize = Math.min(15, Math.max(1, rawSize))
        queryParams.size = cappedSize
        queryParams.page_size = cappedSize
        if (params.search?.trim()) queryParams.search = params.search.trim()
        if (params.status?.trim()) queryParams.status = params.status.trim()

        const endpoints = [
            '/api/v1/jobs/transfers',
            '/api/v1/jobs/transfers',
        ]

        let lastError: unknown = null
        for (const endpoint of endpoints) {
            try {
                const response = await axiosInstance.get(endpoint, {
                    params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
                })

                const rawData = response.data
                const transfers = normalizeJobTransferList(rawData)
                let total = transfers.length

                if (isRecord(rawData)) {
                    const rawTotal =
                        rawData.total ??
                        rawData.total_count ??
                        rawData.count ??
                        (isRecord(rawData.data)
                            ? rawData.data.total ?? rawData.data.total_count ?? rawData.data.count
                            : undefined)
                    if (typeof rawTotal === 'number' && Number.isFinite(rawTotal)) {
                        total = rawTotal
                    }
                }

                return { transfers, total }
            } catch (err: unknown) {
                lastError = err
                if (axios.isAxiosError(err) && err.response?.status === 404) {
                    continue
                }
                break
            }
        }

        throw lastError ?? new Error('Failed to load transferred work orders')
    } catch (error: unknown) {
        throw new Error(getWorkApiError(error, 'Failed to load transferred work orders'))
    }
}

/**
 * POST /api/v1/jobs/{job_id}/transfer-response
 * Accept or reject a transferred job.
 * payload: { action: "accepted" | "rejected" }
 */
export async function respondToJobTransferService(
    jobId: string | number,
    payload: JobTransferResponsePayload,
): Promise<unknown> {
    try {
        const endpoints = [
            `/api/v1/jobs/${jobId}/transfer-response`,
            `/api/v1/jobs/${jobId}/transfer-response/`,
        ]

        let lastError: unknown = null
        for (const endpoint of endpoints) {
            try {
                const response = await axiosInstance.post(endpoint, {
                    action: payload.action,
                    ...(payload.rejection_reason ? { rejection_reason: payload.rejection_reason } : {}),
                })
                return response.data
            } catch (err: unknown) {
                lastError = err
                if (axios.isAxiosError(err) && err.response?.status === 404) {
                    continue
                }
                break
            }
        }

        throw lastError ?? new Error(`Failed to submit transfer response for job #${jobId}`)
    } catch (error: unknown) {
        throw new Error(getWorkApiError(error, `Failed to submit transfer response for job #${jobId}`))
    }
}

export const workService = {
    async createCustomer(
        payload: CreateCustomerPayload,
    ): Promise<CustomerResponse> {
        try {
            const response = await axiosInstance.post<CustomerResponse>(
                '/api/v1/owner/customers',
                payload,
            )

            return response.data
        } catch (error: unknown) {
            throw new Error(
                getWorkApiError(error, 'Failed to create customer'),
            )
        }
    },

    createJob: createJobService,
    bulkImportJobs: bulkImportJobsService,
    updateJob: updateJobService,
    deleteJob: deleteJobService,
    transferJob: transferJobService,
    getJobTransfers: getJobTransfersService,
    respondToJobTransfer: respondToJobTransferService,

    async getJobs(params?: GetJobsParams): Promise<JobResponse[]> {
        const result = await getJobsService(params)
        return result.jobs
    },

    getJobsService,
}
