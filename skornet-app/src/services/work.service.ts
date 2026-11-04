import axios from 'axios'
import axiosInstance from './axiosInstance'

import type {
    ApiErrorResponse,
    CreateCustomerPayload,
    CreateJobPayload,
    CustomerResponse,
    GetJobsParams,
    GetJobsResult,
    JobListResponse,
    JobResponse,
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
            id: 0,
            job_number: '',
            customer_name: '',
            customer_mobile: '',
            site_address: '',
            ac_brand_model: '',
            type_of_work: 'repair',
            work_priority: 'normal',
            status: 'open',
            scheduled_date: null,
            technician_id: null,
        }
    }

    const id = Number(item.id ?? 0)
    const jobNumber = toText(
        item.job_number ??
            item.jobNumber ??
            item.job_code ??
            item.jobCode ??
            (id ? `JOB-${id}` : ''),
    )

    const customerObj = isRecord(item.customer) ? item.customer : undefined

    const customerName = toText(
        item.customer_name ??
            item.customerName ??
            customerObj?.name ??
            customerObj?.customer_name ??
            customerObj?.customerName,
    )

    const customerMobile = toText(
        item.customer_mobile ??
            item.customerMobile ??
            customerObj?.mobile ??
            customerObj?.phone ??
            customerObj?.customer_mobile,
    )

    const siteAddress = toText(
        item.site_address ??
            item.siteAddress ??
            item.address ??
            customerObj?.site_address ??
            customerObj?.address,
    )

    const acBrandModel = toText(
        item.ac_brand_model ??
            item.acBrandModel ??
            item.brand_model ??
            item.brandModel ??
            item.brand,
    )

    const typeOfWork = toText(
        item.type_of_work ??
            item.typeOfWork ??
            item.work_type ??
            item.workType ??
            'repair',
    )

    const workPriority = toText(
        item.work_priority ??
            item.workPriority ??
            item.priority ??
            'normal',
    )

    const status = toText(item.status ?? 'open')

    const scheduledDate =
        item.scheduled_date !== undefined && item.scheduled_date !== null
            ? toText(item.scheduled_date)
            : item.scheduledDate !== undefined && item.scheduledDate !== null
                ? toText(item.scheduledDate)
                : null

    const technicianId =
        item.technician_id !== undefined && item.technician_id !== null
            ? Number(item.technician_id)
            : item.technicianId !== undefined && item.technicianId !== null
                ? Number(item.technicianId)
                : null

    const technicianObj = isRecord(item.technician) ? item.technician : undefined
    const technicianName =
        item.technician_name !== undefined && item.technician_name !== null
            ? toText(item.technician_name)
            : technicianObj
                ? toText(technicianObj.full_name ?? technicianObj.name)
                : null

    const remarks =
        item.remarks !== undefined && item.remarks !== null
            ? toText(item.remarks)
            : null

    const createdAt =
        item.created_at !== undefined && item.created_at !== null
            ? toText(item.created_at)
            : item.createdAt !== undefined && item.createdAt !== null
                ? toText(item.createdAt)
                : undefined

    const customerId =
        item.customer_id !== undefined && item.customer_id !== null
            ? Number(item.customer_id)
            : item.customerId !== undefined && item.customerId !== null
                ? Number(item.customerId)
                : customerObj?.id !== undefined
                    ? Number(customerObj.id)
                    : undefined

    return {
        id,
        job_number: jobNumber,
        customer_id: customerId,
        customer_name: customerName,
        customer_mobile: customerMobile,
        site_address: siteAddress,
        ac_brand_model: acBrandModel,
        type_of_work: typeOfWork,
        work_priority: workPriority,
        status,
        scheduled_date: scheduledDate,
        technician_id: technicianId,
        technician_name: technicianName,
        remarks,
        created_at: createdAt,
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
 * GET /api/v1/owner/jobs
 * List work orders for the authenticated business owner with optional filters.
 */
export async function getJobsService(
    params: GetJobsParams = {},
): Promise<GetJobsResult> {
    try {
        const queryParams: Record<string, unknown> = {}

        if (params.page !== undefined) queryParams.page = params.page
        if (params.size !== undefined) queryParams.size = params.size
        if (params.search?.trim()) queryParams.search = params.search.trim()
        if (params.status?.trim()) queryParams.status = params.status.trim()
        if (params.priority?.trim()) queryParams.priority = params.priority.trim()
        if (params.technician_id) queryParams.technician_id = params.technician_id
        if (params.scheduled_date) queryParams.scheduled_date = params.scheduled_date

        const response = await axiosInstance.get<JobListResponse | JobResponse[] | unknown>(
            '/api/v1/owner/jobs',
            { params: Object.keys(queryParams).length > 0 ? queryParams : undefined },
        )

        const rawData = response.data
        const jobs = normalizeJobList(rawData)

        let total = jobs.length
        let page = params.page ?? 1
        let size = params.size ?? jobs.length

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
        }

        return {
            jobs,
            total,
            page,
            size,
        }
    } catch (error: unknown) {
        throw new Error(getWorkApiError(error, 'Failed to load work orders'))
    }
}

export const listJobsService = getJobsService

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

    async createJob(
        payload: CreateJobPayload,
    ): Promise<JobResponse> {
        try {
            const response = await axiosInstance.post<JobResponse>(
                '/api/v1/owner/jobs',
                payload,
            )

            return normalizeJobRecord(response.data)
        } catch (error: unknown) {
            throw new Error(
                getWorkApiError(error, 'Failed to create work order'),
            )
        }
    },

    async getJobs(params?: GetJobsParams): Promise<JobResponse[]> {
        const result = await getJobsService(params)
        return result.jobs
    },

    getJobsService,
}