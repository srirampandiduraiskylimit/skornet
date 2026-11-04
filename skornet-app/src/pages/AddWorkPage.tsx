import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
    AlertTriangle,
    ArrowLeft,
    Briefcase,
    Calendar,
    Check,
    ChevronDown,
    ChevronUp,
    FileText,
    MapPin,
    Phone,
    Plus,
    RefreshCw,
    Sparkles,
    User,
    Wrench,
    Zap,
} from 'lucide-react'

import {
    AC_BRANDS,
    WORK_PRIORITIES,
    WORK_TYPES,
    toApiPriority,
    toApiWorkType,
} from '../utils/work.shared'

import type {
    ApiWorkType,
    JobResponse,
    Technician,
    WorkForm,
    WorkPriority,
    WorkType,
} from '../types/work.types'

import {
    getJobsService,
    getWorkApiError,
    workService,
} from '../services/work.service'

// Update this import if getTechniciansService is exported from another file.
import { getTechniciansService } from '../services/technician.service'

interface AddWorkPageProps {
    onCancel?: () => void
    onSave?: (form: WorkForm) => void
}

type FormErrors = Partial<Record<keyof WorkForm, string>>

interface TechnicianListResponse {
    items?: Technician[]
    technicians?: Technician[]
    data?: {
        items?: Technician[]
        technicians?: Technician[]
    }
}

function getToday(): string {
    const date = new Date()
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')

    return `${year}-${month}-${day}`
}

const initialForm = (): WorkForm => ({
    customerName: '',
    customerMobile: '',
    customerAddress: '',
    acBrandModel: '',
    workType: 'Repair',
    remarks: '',
    technicianId: '',
    priority: 'Normal',
    scheduledDate: getToday(),
})

export default function AddWorkPage({
    onCancel,
    onSave,
}: AddWorkPageProps) {
    const navigate = useNavigate()
    const [form, setForm] = useState<WorkForm>(initialForm)
    const [errors, setErrors] = useState<FormErrors>({})
    const [selectedBrand, setSelectedBrand] = useState('')
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [apiError, setApiError] = useState('')

    const [existingTechnicians, setExistingTechnicians] = useState<Technician[]>([])
    const [isLoadingTechnicians, setIsLoadingTechnicians] = useState(false)
    const [technicianError, setTechnicianError] = useState('')

    // GET /api/v1/owner/jobs integration:
    const [recentJobs, setRecentJobs] = useState<JobResponse[]>([])
    const [isLoadingJobs, setIsLoadingJobs] = useState(false)
    const [jobsError, setJobsError] = useState('')
    const [totalJobsCount, setTotalJobsCount] = useState<number | null>(null)
    const [showRecentOrders, setShowRecentOrders] = useState(false)
    const [customerMatch, setCustomerMatch] = useState<JobResponse | null>(null)

    // Load technicians when the page opens.
    useEffect(() => {
        let cancelled = false

        const loadTechnicians = async () => {
            setIsLoadingTechnicians(true)
            setTechnicianError('')

            try {
                const response = await getTechniciansService()

                // Supports response bodies and Axios response.data bodies.
                const result = response as TechnicianListResponse

                const technicians =
                    result.items ??
                    result.technicians ??
                    result.data?.items ??
                    result.data?.technicians ??
                    []

                if (!cancelled) {
                    setExistingTechnicians(technicians)
                }
            } catch (error) {
                console.error('Failed to load technicians:', error)

                if (!cancelled) {
                    setTechnicianError(
                        'Unable to load technicians. Please refresh or try again.',
                    )
                }
            } finally {
                if (!cancelled) {
                    setIsLoadingTechnicians(false)
                }
            }
        }

        void loadTechnicians()

        return () => {
            cancelled = true
        }
    }, [])

    // Load existing jobs via GET /api/v1/owner/jobs
    const loadOwnerJobs = async () => {
        setIsLoadingJobs(true)
        setJobsError('')

        try {
            const res = await getJobsService({ size: 25 })
            setRecentJobs(res.jobs)
            setTotalJobsCount(res.total)
        } catch (error) {
            console.warn('Failed to load owner jobs via GET /api/v1/owner/jobs:', error)
            setJobsError('Unable to load recent work orders.')
        } finally {
            setIsLoadingJobs(false)
        }
    }

    useEffect(() => {
        void loadOwnerJobs()
    }, [])

    // Returning customer auto-matcher: When user types 10-digit mobile, detect if they had a previous job
    useEffect(() => {
        const cleanMobile = form.customerMobile.replace(/\D/g, '')
        if (cleanMobile.length === 10 && recentJobs.length > 0) {
            const match = recentJobs.find((j) => {
                const jobMobile = (j.customer_mobile || '').replace(/\D/g, '')
                return jobMobile === cleanMobile
            })
            setCustomerMatch(match ?? null)
        } else {
            setCustomerMatch(null)
        }
    }, [form.customerMobile, recentJobs])

    const handleApplyCustomerMatch = () => {
        if (!customerMatch) return

        if (customerMatch.customer_name && !form.customerName) {
            set('customerName', customerMatch.customer_name)
        }
        if (customerMatch.site_address && !form.customerAddress) {
            set('customerAddress', customerMatch.site_address)
        }
        if (customerMatch.ac_brand_model && !form.acBrandModel) {
            set('acBrandModel', customerMatch.ac_brand_model)
        }
    }

    const set = <K extends keyof WorkForm>(
        key: K,
        value: WorkForm[K],
    ) => {
        setForm((previous) => ({ ...previous, [key]: value }))

        setErrors((previous) => {
            if (!previous[key]) return previous

            const next = { ...previous }
            delete next[key]
            return next
        })

        setApiError('')
    }

    const handleBrandChipClick = (brand: string) => {
        setSelectedBrand(brand)

        if (
            !form.acBrandModel ||
            !form.acBrandModel.toLowerCase().includes(brand.toLowerCase())
        ) {
            set('acBrandModel', `${brand} 1.5 Ton Split AC`)
        }
    }

    const validate = (): boolean => {
        const next: FormErrors = {}

        if (!form.customerName.trim()) {
            next.customerName = 'Customer name is required.'
        } else if (form.customerName.trim().length < 2) {
            next.customerName = 'Enter at least 2 characters.'
        }

        const mobile = form.customerMobile.replace(/\D/g, '')

        if (!mobile) {
            next.customerMobile = 'Customer mobile number is required.'
        } else if (!/^[6-9]\d{9}$/.test(mobile)) {
            next.customerMobile =
                'Enter a valid 10-digit Indian mobile number.'
        }

        if (!form.customerAddress.trim()) {
            next.customerAddress = 'Site address is required.'
        } else if (form.customerAddress.trim().length < 5) {
            next.customerAddress = 'Enter a complete site address.'
        }

        if (!form.acBrandModel.trim()) {
            next.acBrandModel = 'AC brand/model is required.'
        }

        if (!form.workType) {
            next.workType = 'Select a work type.'
        }

        if (!form.scheduledDate) {
            next.scheduledDate = 'Select a scheduled date.'
        }

        setErrors(next)
        return Object.keys(next).length === 0
    }

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()

        if (isSubmitting || !validate()) return

        setIsSubmitting(true)
        setApiError('')

        try {
            const customerPayload = {
                customer_name: form.customerName.trim(),
                customer_mobile: form.customerMobile.replace(/\D/g, ''),
                site_address: form.customerAddress.trim(),
            }

            // 1. Create the customer.
            await workService.createCustomer(customerPayload)

            // 2. Validate the selected technician.
            const technicianId = form.technicianId
                ? Number(form.technicianId)
                : null

            if (
                technicianId !== null &&
                (!Number.isSafeInteger(technicianId) || technicianId <= 0)
            ) {
                throw new Error('Please select a valid technician.')
            }

            // 3. Create the work order.
            const jobPayload = {
                ...customerPayload,
                ac_brand_model: form.acBrandModel.trim(),
                type_of_work: toApiWorkType(form.workType) as ApiWorkType,
                technician_id: technicianId,
                work_priority: toApiPriority(form.priority),
                scheduled_date: form.scheduledDate,
                remarks: form.remarks.trim(),
            }

            await workService.createJob(jobPayload)

            // Refresh owner jobs from GET /api/v1/owner/jobs
            void loadOwnerJobs()

            if (onSave) {
                onSave(form)
            } else {
                navigate('/work')
            }
        } catch (error: unknown) {
            setApiError(getWorkApiError(error))
        } finally {
            setIsSubmitting(false)
        }
    }

    const handleCancel = () => {
        if (onCancel) {
            onCancel()
        } else {
            navigate('/work')
        }
    }

    const inputClass = (hasError?: boolean) =>
        `mt-1.5 w-full rounded-xl border bg-surface px-3.5 py-2.5 text-xs font-medium text-text outline-none transition focus:ring-2 ${hasError
            ? 'border-red-500 focus:ring-red-500/20'
            : 'border-border focus:border-primary focus:ring-primary/20'
        }`

    const labelClass = 'block text-xs font-bold text-text'

    return (
        <div className="mx-auto max-w-4xl space-y-5 pb-12">
            {/* Header */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <button
                        type="button"
                        onClick={handleCancel}
                        className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-primary transition"
                    >
                        <ArrowLeft size={14} />
                        Back to Work Orders
                    </button>

                    <div className="flex items-center gap-2.5">
                        <h1 className="text-xl font-extrabold tracking-tight text-text sm:text-2xl">
                            Add New Work Order
                        </h1>
                        {totalJobsCount !== null && (
                            <span className="rounded-full border border-border bg-neutral-light/60 px-2.5 py-0.5 text-[11px] font-semibold text-muted">
                                {totalJobsCount} {totalJobsCount === 1 ? 'order' : 'orders'} total
                            </span>
                        )}
                    </div>

                    <p className="mt-1 text-xs text-muted">
                        Register customer details, AC equipment, and service requirements.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setShowRecentOrders((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text hover:bg-neutral-light transition"
                    >
                        <Briefcase size={14} className="text-primary" />
                        <span>Recent Orders</span>
                        <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                            {isLoadingJobs ? '...' : recentJobs.length}
                        </span>
                        {showRecentOrders ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>

                    <button
                        type="button"
                        onClick={handleCancel}
                        disabled={isSubmitting}
                        className="rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-text hover:bg-neutral-light disabled:opacity-50"
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        form="add-work-order-form"
                        disabled={isSubmitting}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2 text-xs font-bold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        <Plus size={15} />
                        {isSubmitting ? 'Creating...' : 'Create Work Order'}
                    </button>
                </div>
            </div>

            {/* Collapsible Recent Orders Preview (from GET /api/v1/owner/jobs) */}
            {showRecentOrders && (
                <section className="overflow-hidden rounded-2xl border border-border bg-surface p-4 shadow-xs animate-in fade-in duration-200">
                    <div className="flex items-center justify-between pb-3 border-b border-border">
                        <div className="flex items-center gap-2">
                            <Briefcase size={15} className="text-primary" />
                            <h3 className="text-xs font-bold text-text">
                                Recent Work Orders ({recentJobs.length})
                            </h3>
                            {isLoadingJobs && (
                                <RefreshCw size={12} className="animate-spin text-muted" />
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={() => void loadOwnerJobs()}
                            className="text-[11px] font-semibold text-primary hover:underline inline-flex items-center gap-1"
                        >
                            <RefreshCw size={11} /> Refresh
                        </button>
                    </div>

                    {jobsError && (
                        <p className="mt-3 text-xs text-red-500">{jobsError}</p>
                    )}

                    {recentJobs.length === 0 && !isLoadingJobs ? (
                        <p className="py-4 text-center text-xs text-muted">
                            No previous work orders found.
                        </p>
                    ) : (
                        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                            {recentJobs.slice(0, 6).map((job) => (
                                <div
                                    key={job.id}
                                    className="rounded-xl border border-border/70 bg-neutral-light/20 p-3 text-xs"
                                >
                                    <div className="flex items-center justify-between font-bold">
                                        <span className="text-primary">{job.job_number}</span>
                                        <span className="rounded-full bg-neutral-light px-2 py-0.5 text-[10px] text-muted capitalize">
                                            {job.status}
                                        </span>
                                    </div>
                                    <p className="mt-1 font-semibold text-text truncate">
                                        {job.customer_name || 'Customer'}
                                    </p>
                                    <p className="text-[11px] text-muted truncate">
                                        {job.ac_brand_model || 'AC Unit'} • {job.type_of_work}
                                    </p>
                                    <div className="mt-2 flex items-center justify-between text-[10px] text-muted">
                                        <span>Tech: {job.technician_name || 'Unassigned'}</span>
                                        <span>{job.scheduled_date ? job.scheduled_date.slice(0, 10) : 'Not set'}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            )}

            {/* API error */}
            {apiError && (
                <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs font-medium text-red-600"
                >
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                    <span>{apiError}</span>
                </div>
            )}

            {/* Validation error */}
            {Object.keys(errors).length > 0 && (
                <div
                    role="alert"
                    className="flex items-center gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600"
                >
                    <AlertTriangle size={16} />
                    Please correct the highlighted fields.
                </div>
            )}

            <form
                id="add-work-order-form"
                onSubmit={handleSubmit}
                noValidate
                className="space-y-5"
            >
                {/* Customer and site details */}
                <section className="overflow-hidden rounded-2xl border border-border/80 bg-surface shadow-xs">
                    <div className="border-b border-border/70 bg-neutral-light/30 px-5 py-3.5">
                        <div className="flex items-center gap-2">
                            <User size={16} className="text-primary" />
                            <h2 className="text-sm font-bold text-text">
                                Customer & Site Details
                            </h2>
                        </div>
                        <p className="mt-1 text-[11px] text-muted">
                            Customer contact information and service location.
                        </p>
                    </div>

                    <div className="space-y-4 p-5 sm:p-6">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <label htmlFor="customerName" className={labelClass}>
                                    Customer Name <span className="text-primary">*</span>
                                </label>
                                <input
                                    id="customerName"
                                    value={form.customerName}
                                    onChange={(event) =>
                                        set('customerName', event.target.value)
                                    }
                                    placeholder="e.g. Rajesh Kannan"
                                    maxLength={100}
                                    className={inputClass(!!errors.customerName)}
                                />
                                {errors.customerName && (
                                    <p className="mt-1 text-[11px] text-red-500">
                                        {errors.customerName}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label htmlFor="customerMobile" className={labelClass}>
                                    Customer Mobile <span className="text-primary">*</span>
                                </label>

                                <div
                                    className={`mt-1.5 flex rounded-xl border bg-surface focus-within:ring-2 focus-within:ring-primary/20 ${errors.customerMobile
                                            ? 'border-red-500'
                                            : 'border-border focus-within:border-primary'
                                        }`}
                                >
                                    <span className="inline-flex items-center gap-1.5 rounded-l-xl border-r border-border bg-neutral-light/50 px-3 text-xs font-bold text-muted">
                                        <Phone size={12} />
                                        +91
                                    </span>

                                    <input
                                        id="customerMobile"
                                        type="tel"
                                        inputMode="numeric"
                                        value={form.customerMobile}
                                        onChange={(event) =>
                                            set(
                                                'customerMobile',
                                                event.target.value
                                                    .replace(/\D/g, '')
                                                    .slice(0, 10),
                                            )
                                        }
                                        placeholder="9843012345"
                                        maxLength={10}
                                        className="w-full rounded-r-xl bg-transparent px-3.5 py-2.5 text-xs text-text outline-none"
                                    />
                                </div>

                                {customerMatch && (!form.customerName || !form.customerAddress) && (
                                    <div className="mt-2 flex items-center justify-between rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
                                        <div className="flex items-center gap-1.5 text-primary">
                                            <Sparkles size={13} className="shrink-0" />
                                            <span>
                                                Previous customer found: <strong>{customerMatch.customer_name}</strong>
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleApplyCustomerMatch}
                                            className="rounded-lg bg-primary px-2 py-0.5 text-[11px] font-bold text-white hover:bg-primary-hover shadow-xs"
                                        >
                                            Auto-fill
                                        </button>
                                    </div>
                                )}

                                {errors.customerMobile && (
                                    <p className="mt-1 text-[11px] text-red-500">
                                        {errors.customerMobile}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div>
                            <label htmlFor="customerAddress" className={labelClass}>
                                Customer / Site Address{' '}
                                <span className="text-primary">*</span>
                            </label>

                            <div className="relative mt-1.5">
                                <MapPin
                                    size={15}
                                    className="pointer-events-none absolute left-3.5 top-3 text-muted"
                                />
                                <textarea
                                    id="customerAddress"
                                    rows={3}
                                    value={form.customerAddress}
                                    onChange={(event) =>
                                        set('customerAddress', event.target.value)
                                    }
                                    placeholder="Door no., building, street, landmark, area and PIN code"
                                    maxLength={300}
                                    className={`${inputClass(!!errors.customerAddress)} pl-10`}
                                />
                            </div>

                            {errors.customerAddress && (
                                <p className="mt-1 text-[11px] text-red-500">
                                    {errors.customerAddress}
                                </p>
                            )}
                        </div>
                    </div>
                </section>

                {/* AC equipment and work type */}
                <section className="overflow-hidden rounded-2xl border border-border/80 bg-surface shadow-xs">
                    <div className="border-b border-border/70 bg-neutral-light/30 px-5 py-3.5">
                        <div className="flex items-center gap-2">
                            <Wrench size={16} className="text-primary" />
                            <h2 className="text-sm font-bold text-text">
                                AC Equipment & Type of Work
                            </h2>
                        </div>
                        <p className="mt-1 text-[11px] text-muted">
                            Specify the equipment and requested service.
                        </p>
                    </div>

                    <div className="space-y-5 p-5 sm:p-6">
                        <div>
                            <label htmlFor="acBrandModel" className={labelClass}>
                                AC Brand / Model <span className="text-primary">*</span>
                            </label>

                            <div className="mt-2 flex flex-wrap gap-1.5">
                                {AC_BRANDS.map((brand) => (
                                    <button
                                        key={brand}
                                        type="button"
                                        onClick={() => handleBrandChipClick(brand)}
                                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${selectedBrand === brand
                                                ? 'bg-primary text-white'
                                                : 'border border-border bg-neutral-light/40 text-muted hover:border-primary/40 hover:text-text'
                                            }`}
                                    >
                                        {brand}
                                    </button>
                                ))}
                            </div>

                            <input
                                id="acBrandModel"
                                value={form.acBrandModel}
                                onChange={(event) => {
                                    set('acBrandModel', event.target.value)
                                    setSelectedBrand('')
                                }}
                                placeholder="e.g. Daikin 1.5 Ton Inverter Split AC"
                                maxLength={120}
                                className={inputClass(!!errors.acBrandModel)}
                            />

                            {errors.acBrandModel && (
                                <p className="mt-1 text-[11px] text-red-500">
                                    {errors.acBrandModel}
                                </p>
                            )}
                        </div>

                        <div>
                            <label className={labelClass}>
                                Type of Work <span className="text-primary">*</span>
                            </label>
                            <p className="mt-1 text-[11px] text-muted">
                                Select the main service requested by the customer.
                            </p>

                            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                                {WORK_TYPES.map(({ type, description }) => {
                                    const selected = form.workType === type

                                    return (
                                        <button
                                            key={type}
                                            type="button"
                                            aria-pressed={selected}
                                            onClick={() => set('workType', type as WorkType)}
                                            className={`flex flex-col rounded-xl border p-3 text-left transition ${selected
                                                    ? 'border-primary bg-primary-light/40 ring-1 ring-primary/30'
                                                    : 'border-border bg-surface hover:bg-neutral-light/30'
                                                }`}
                                        >
                                            <div className="flex items-center justify-between">
                                                <span
                                                    className={`text-xs font-bold ${selected ? 'text-primary' : 'text-text'
                                                        }`}
                                                >
                                                    {type}
                                                </span>
                                                <span
                                                    className={`flex h-4 w-4 items-center justify-center rounded-full ${selected
                                                            ? 'bg-primary text-white'
                                                            : 'border border-neutral'
                                                        }`}
                                                >
                                                    {selected && <Check size={11} />}
                                                </span>
                                            </div>
                                            <p className="mt-1 text-[11px] leading-relaxed text-muted">
                                                {description}
                                            </p>
                                        </button>
                                    )
                                })}
                            </div>

                            {errors.workType && (
                                <p className="mt-1 text-[11px] text-red-500">
                                    {errors.workType}
                                </p>
                            )}
                        </div>
                    </div>
                </section>

                {/* Assignment and scheduling */}
                <section className="overflow-hidden rounded-2xl border border-border/80 bg-surface shadow-xs">
                    <div className="border-b border-border/70 bg-neutral-light/30 px-5 py-3.5">
                        <div className="flex items-center gap-2">
                            <Zap size={16} className="text-primary" />
                            <h2 className="text-sm font-bold text-text">
                                Dispatch & Scheduling
                            </h2>
                        </div>
                        <p className="mt-1 text-[11px] text-muted">
                            Assign a technician and set the work priority and date.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3 sm:p-6">
                        <div>
                            <label htmlFor="technicianId" className={labelClass}>
                                Assign Technician
                            </label>

                            <select
                                id="technicianId"
                                value={form.technicianId}
                                onChange={(event) =>
                                    set('technicianId', event.target.value)
                                }
                                disabled={isLoadingTechnicians}
                                className={inputClass()}
                            >
                                <option value="">
                                    {isLoadingTechnicians
                                        ? 'Loading technicians...'
                                        : 'Unassigned (Assign Later)'}
                                </option>

                                {existingTechnicians.map((technician) => (
                                    <option
                                        key={technician.id}
                                        value={String(technician.id)}
                                    >
                                        {technician.full_name} (
                                        {technician.is_available
                                            ? 'Available'
                                            : 'On job'}
                                        )
                                    </option>
                                ))}
                            </select>

                            {technicianError && (
                                <p role="alert" className="mt-1 text-[11px] text-red-500">
                                    {technicianError}
                                </p>
                            )}

                            <p className="mt-1 text-[10px] text-muted">
                                Technician assignment is optional.
                            </p>
                        </div>

                        <div>
                            <label className={labelClass}>Work Priority</label>
                            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                                {WORK_PRIORITIES.map((priority) => (
                                    <button
                                        key={priority}
                                        type="button"
                                        aria-pressed={form.priority === priority}
                                        onClick={() => set('priority', priority as WorkPriority)}
                                        className={`rounded-xl border py-2 text-xs font-bold transition ${form.priority === priority
                                                ? 'border-primary bg-primary text-white'
                                                : 'border-border bg-surface text-muted hover:bg-neutral-light'
                                            }`}
                                    >
                                        {priority}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <label htmlFor="scheduledDate" className={labelClass}>
                                Scheduled Date
                            </label>
                            <div className="relative mt-1.5">
                                <Calendar
                                    size={15}
                                    className="pointer-events-none absolute left-3.5 top-2.5 text-muted"
                                />
                                <input
                                    id="scheduledDate"
                                    type="date"
                                    min={getToday()}
                                    value={form.scheduledDate}
                                    onChange={(event) =>
                                        set('scheduledDate', event.target.value)
                                    }
                                    className={`${inputClass(!!errors.scheduledDate)} pl-10`}
                                />
                            </div>
                            {errors.scheduledDate && (
                                <p className="mt-1 text-[11px] text-red-500">
                                    {errors.scheduledDate}
                                </p>
                            )}
                        </div>
                    </div>
                </section>

                {/* Remarks */}
                <section className="overflow-hidden rounded-2xl border border-border/80 bg-surface shadow-xs">
                    <div className="border-b border-border/70 bg-neutral-light/30 px-5 py-3.5">
                        <div className="flex items-center gap-2">
                            <FileText size={16} className="text-primary" />
                            <h2 className="text-sm font-bold text-text">
                                Remarks & Customer Instructions
                            </h2>
                        </div>
                        <p className="mt-1 text-[11px] text-muted">
                            Add diagnostic notes or special instructions.
                        </p>
                    </div>

                    <div className="p-5 sm:p-6">
                        <textarea
                            id="remarks"
                            rows={3}
                            value={form.remarks}
                            onChange={(event) => set('remarks', event.target.value)}
                            placeholder="e.g. Check indoor unit water leakage. Customer prefers a visit around 3:30 PM."
                            maxLength={500}
                            className={inputClass()}
                        />

                        <div className="mt-1 flex justify-between text-[11px] text-muted">
                            <span>Optional technician instructions</span>
                            <span>{form.remarks.length}/500</span>
                        </div>
                    </div>
                </section>

                {/* Bottom actions */}
                <div className="flex flex-col-reverse items-center justify-between gap-3 rounded-2xl border border-border/80 bg-surface px-5 py-4 shadow-xs sm:flex-row sm:px-6">
                    <button
                        type="button"
                        onClick={handleCancel}
                        disabled={isSubmitting}
                        className="w-full rounded-xl border border-border px-4 py-2.5 text-xs font-bold text-text hover:bg-neutral-light disabled:opacity-50 sm:w-auto"
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-xs font-bold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                    >
                        <Plus size={16} />
                        {isSubmitting
                            ? 'Creating Work Order...'
                            : 'Create & Dispatch Work Order'}
                    </button>
                </div>
            </form>
        </div>
    )
}
