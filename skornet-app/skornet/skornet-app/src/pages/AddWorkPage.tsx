import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
    AlertTriangle,
    ArrowLeft,
    Briefcase,
    CheckCircle2,
    Plus,
    RefreshCw,
    User,
    X,
} from 'lucide-react'

import type { CreateJobPayload, JobResponse, Technician, WorkForm } from '../types/work.types'
import { createJobService, getWorkApiError } from '../services/work.service'
import { getTechniciansService } from '../services/technician.service'

interface AddWorkPageProps {
    onCancel?: () => void
    onSave?: (job: JobResponse | WorkForm) => void
    asModal?: boolean
    onOpenBulkImport?: () => void
}

interface FormState {
    customerName: string
    customerEmail: string
    customerPhone: string
    customerAlternatePhone: string
    customerAddress: string
    customerCity: string
    customerState: string
    customerPostalCode: string
    acName: string
    acModel: string
    serviceType: string
    problemDescription: string
    priority: 'normal' | 'high' | 'urgent'
    scheduledDate: string
    scheduledTime: string
    estimatedAmount: string
    technicianId: string
}

type FormErrors = Partial<Record<keyof FormState, string>>

const SERVICE_TYPE_OPTIONS = [
    'AC Repair',
    'AC Installation',
    'General Service',
    'Gas Charging',
    'Maintenance',
    'Inspection / Audit',
]

const initialForm = (): FormState => ({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    customerAlternatePhone: '',
    customerAddress: '',
    customerCity: '',
    customerState: '',
    customerPostalCode: '',
    acName: '',
    acModel: '',
    serviceType: '',
    problemDescription: '',
    priority: 'normal',
    scheduledDate: '',
    scheduledTime: '',
    estimatedAmount: '',
    technicianId: '',
})

export default function AddWorkPage({
    onCancel,
    onSave,
    asModal = false,
}: AddWorkPageProps) {
    const navigate = useNavigate()
    const [form, setForm] = useState<FormState>(initialForm)
    const [errors, setErrors] = useState<FormErrors>({})
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [apiError, setApiError] = useState('')
    const [successNotice, setSuccessNotice] = useState('')

    const [technicians, setTechnicians] = useState<Technician[]>([])
    const [isLoadingTechnicians, setIsLoadingTechnicians] = useState(false)

    // Load available technicians
    useEffect(() => {
        let isMounted = true
        const fetchTechs = async () => {
            setIsLoadingTechnicians(true)
            try {
                const response = await getTechniciansService()
                if (!isMounted) return

                const raw = response as unknown as {
                    technicians?: Technician[]
                    items?: Technician[]
                    data?: {
                        technicians?: Technician[]
                        items?: Technician[]
                    }
                }

                const list =
                    raw?.technicians ??
                    raw?.items ??
                    raw?.data?.technicians ??
                    raw?.data?.items ??
                    (Array.isArray(response) ? response : [])

                setTechnicians(list)
            } catch (err) {
                console.warn('Could not load technicians list:', err)
            } finally {
                if (isMounted) setIsLoadingTechnicians(false)
            }
        }

        void fetchTechs()
        return () => {
            isMounted = false
        }
    }, [])

    const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
        setForm((prev) => ({ ...prev, [key]: value }))
        if (errors[key]) {
            setErrors((prev) => {
                const updated = { ...prev }
                delete updated[key]
                return updated
            })
        }
        setApiError('')
    }

    const validate = (): boolean => {
        const nextErrors: FormErrors = {}

        if (!form.customerName.trim()) {
            nextErrors.customerName = 'Customer name is required.'
        } else if (form.customerName.trim().length < 2) {
            nextErrors.customerName = 'Enter at least 2 characters.'
        }

        const phone = form.customerPhone.replace(/\D/g, '')
        if (!phone) {
            nextErrors.customerPhone = 'Customer mobile number is required.'
        } else if (!/^[6-9]\d{9}$/.test(phone)) {
            nextErrors.customerPhone = 'Enter a valid 10-digit mobile number.'
        }

        if (form.customerAlternatePhone) {
            const alt = form.customerAlternatePhone.replace(/\D/g, '')
            if (alt && !/^[6-9]\d{9}$/.test(alt)) {
                nextErrors.customerAlternatePhone = 'Enter a valid 10-digit mobile number.'
            }
        }

        if (form.customerEmail.trim()) {
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.customerEmail.trim())) {
                nextErrors.customerEmail = 'Enter a valid email address.'
            }
        }

        if (!form.customerAddress.trim()) {
            nextErrors.customerAddress = 'Customer site address is required.'
        }

        if (!form.customerCity.trim()) {
            nextErrors.customerCity = 'City is required.'
        }

        if (!form.serviceType.trim()) {
            nextErrors.serviceType = 'Select or enter a service type.'
        }

        if (!form.problemDescription.trim()) {
            nextErrors.problemDescription = 'Problem description is required.'
        }

        if (!form.scheduledDate) {
            nextErrors.scheduledDate = 'Scheduled date is required.'
        }

        if (form.estimatedAmount && Number.isNaN(Number(form.estimatedAmount))) {
            nextErrors.estimatedAmount = 'Enter a valid number for amount.'
        }

        setErrors(nextErrors)
        return Object.keys(nextErrors).length === 0
    }

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        if (isSubmitting || !validate()) return

        setIsSubmitting(true)
        setApiError('')

        try {
            const rawTime = form.scheduledTime.trim()
            const formattedTime = rawTime
                ? rawTime.length === 5
                    ? `${rawTime}:00`
                    : rawTime
                : undefined

            const payload: CreateJobPayload = {
                customer_name: form.customerName.trim(),
                customer_email: form.customerEmail.trim() || undefined,
                customer_phone: form.customerPhone.replace(/\D/g, ''),
                customer_alternate_phone: form.customerAlternatePhone.replace(/\D/g, '') || undefined,
                customer_address: form.customerAddress.trim(),
                customer_city: form.customerCity.trim() || 'Chennai',
                customer_state: form.customerState.trim() || 'Tamil Nadu',
                customer_postal_code: form.customerPostalCode.trim() || '600001',
                ac_name: form.acName.trim() || 'Split AC',
                ac_model: form.acModel.trim() || 'Standard',
                service_type: form.serviceType.trim() || 'AC Repair',
                problem_description: form.problemDescription.trim(),
                priority: form.priority,
                scheduled_date: form.scheduledDate,
                scheduled_time: formattedTime,
                estimated_amount: Number(form.estimatedAmount) || 0,
                technician_id: form.technicianId ? Number(form.technicianId) || form.technicianId : null,
            }

            const createdJob = await createJobService(payload)
            setSuccessNotice(`Job ${createdJob.job_number || 'order'} created successfully!`)

            if (onSave) {
                onSave(createdJob)
            } else {
                setTimeout(() => navigate('/work'), 600)
            }
        } catch (err: unknown) {
            setApiError(getWorkApiError(err, 'Failed to create work order. Please check inputs.'))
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

    const isGeneralEquipment =
        form.serviceType.trim().length > 0 &&
        !form.serviceType.toLowerCase().includes('ac') &&
        !form.serviceType.toLowerCase().includes('gas')

    const inputClass = (hasError?: boolean) =>
        `mt-1.5 w-full rounded-xl border bg-surface px-3.5 py-2.5 text-xs font-medium text-text outline-none transition focus:ring-2 ${hasError
            ? 'border-red-500 focus:ring-red-500/20'
            : 'border-border focus:border-primary focus:ring-primary/20'
        }`

    const labelClass = 'block text-xs font-bold text-text'

    return (
        <div className={`mx-auto max-w-4xl space-y-5 ${asModal ? 'p-1' : 'pb-12'}`}>
            {/* Top Back Link (Title & Subtitle live in global Navbar) */}
            <div className="flex items-center justify-between">
                {!asModal ? (
                    <button
                        type="button"
                        onClick={handleCancel}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-primary transition cursor-pointer"
                    >
                        <ArrowLeft size={14} />
                        <span>Back to Work Orders</span>
                    </button>
                ) : (
                    <div className="flex w-full items-center justify-between">
                        <h2 className="text-base font-bold text-text">Create New Work Order</h2>
                        <button
                            type="button"
                            onClick={handleCancel}
                            aria-label="Close"
                            className="rounded-lg p-1.5 text-muted hover:bg-neutral-light transition cursor-pointer"
                        >
                            <X size={18} />
                        </button>
                    </div>
                )}
            </div>

            {/* Success toast */}
            {successNotice && (
                <div
                    role="status"
                    className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-700"
                >
                    <CheckCircle2 size={16} />
                    <span>{successNotice}</span>
                </div>
            )}

            {/* Error Banner */}
            {apiError && (
                <div
                    role="alert"
                    className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs font-medium text-red-700"
                >
                    <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                    <div className="flex-1">{apiError}</div>
                </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-5">
                {/* Section 1: Customer Details */}
                <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
                    <div className="flex items-center justify-between border-b border-border/80 pb-3">
                        <div className="flex items-center gap-2">
                            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <User size={15} />
                            </span>
                            <h2 className="text-sm font-bold text-text">Customer Information</h2>
                        </div>
                        <span className="text-[11px] text-muted font-medium">Customer details & site location</span>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
                        {/* Row 1: Customer Name, Primary Phone, Alternate Phone */}
                        <div className="lg:col-span-2">
                            <label className={labelClass}>
                                Customer Name <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text"
                                placeholder="e.g. Arun Kumar"
                                value={form.customerName}
                                onChange={(e) => setField('customerName', e.target.value)}
                                className={inputClass(Boolean(errors.customerName))}
                            />
                            {errors.customerName && (
                                <p className="mt-1 text-[11px] font-medium text-red-500">{errors.customerName}</p>
                            )}
                        </div>

                        <div className="lg:col-span-2">
                            <label className={labelClass}>
                                Primary Phone <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="tel"
                                placeholder="e.g. 9876543210"
                                maxLength={10}
                                value={form.customerPhone}
                                onChange={(e) => setField('customerPhone', e.target.value.replace(/\D/g, ''))}
                                className={inputClass(Boolean(errors.customerPhone))}
                            />
                            {errors.customerPhone && (
                                <p className="mt-1 text-[11px] font-medium text-red-500">{errors.customerPhone}</p>
                            )}
                        </div>

                        <div className="lg:col-span-2">
                            <label className={labelClass}>Alternate Phone</label>
                            <input
                                type="tel"
                                placeholder="e.g. 9876501234"
                                maxLength={10}
                                value={form.customerAlternatePhone}
                                onChange={(e) => setField('customerAlternatePhone', e.target.value.replace(/\D/g, ''))}
                                className={inputClass(Boolean(errors.customerAlternatePhone))}
                            />
                            {errors.customerAlternatePhone && (
                                <p className="mt-1 text-[11px] font-medium text-red-500">{errors.customerAlternatePhone}</p>
                            )}
                        </div>

                        {/* Row 2: Email Address & City */}
                        <div className="lg:col-span-3">
                            <label className={labelClass}>Email Address</label>
                            <input
                                type="email"
                                placeholder="e.g. arun@example.com"
                                value={form.customerEmail}
                                onChange={(e) => setField('customerEmail', e.target.value)}
                                className={inputClass(Boolean(errors.customerEmail))}
                            />
                            {errors.customerEmail && (
                                <p className="mt-1 text-[11px] font-medium text-red-500">{errors.customerEmail}</p>
                            )}
                        </div>

                        <div className="lg:col-span-3">
                            <label className={labelClass}>
                                City <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text"
                                placeholder="e.g. Chennai"
                                value={form.customerCity}
                                onChange={(e) => setField('customerCity', e.target.value)}
                                className={inputClass(Boolean(errors.customerCity))}
                            />
                            {errors.customerCity && (
                                <p className="mt-1 text-[11px] font-medium text-red-500">{errors.customerCity}</p>
                            )}
                        </div>

                        {/* Row 3: State & Postal Code / PIN */}
                        <div className="lg:col-span-3">
                            <label className={labelClass}>State</label>
                            <input
                                type="text"
                                placeholder="e.g. Tamil Nadu"
                                value={form.customerState}
                                onChange={(e) => setField('customerState', e.target.value)}
                                className={inputClass()}
                            />
                        </div>

                        <div className="lg:col-span-3">
                            <label className={labelClass}>Postal Code / PIN</label>
                            <input
                                type="text"
                                placeholder="e.g. 600001"
                                maxLength={6}
                                value={form.customerPostalCode}
                                onChange={(e) => setField('customerPostalCode', e.target.value.replace(/\D/g, ''))}
                                className={inputClass()}
                            />
                        </div>

                        {/* Row 4: Site Address */}
                        <div className="sm:col-span-2 lg:col-span-6">
                            <label className={labelClass}>
                                Site / Street Address <span className="text-red-500">*</span>
                            </label>
                            <textarea
                                rows={2}
                                placeholder="e.g. 12 Main Road, Thillai Nagar, Flat 4B"
                                value={form.customerAddress}
                                onChange={(e) => setField('customerAddress', e.target.value)}
                                className={inputClass(Boolean(errors.customerAddress))}
                            />
                            {errors.customerAddress && (
                                <p className="mt-1 text-[11px] font-medium text-red-500">{errors.customerAddress}</p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Section 2: Job & Service Details */}
                <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
                    <div className="flex items-center justify-between border-b border-border/80 pb-3">
                        <div className="flex items-center gap-2">
                            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <Briefcase size={15} />
                            </span>
                            <h2 className="text-sm font-bold text-text">Job & Service Details</h2>
                        </div>
                        <span className="text-[11px] text-muted font-medium">Service scope, schedule & pricing</span>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {/* Row 1: Service Type (Full Width so quick-select pills fit on one clean line) */}
                        <div className="sm:col-span-2 lg:col-span-3">
                            <label className={labelClass}>
                                Service Type <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text"
                                placeholder="e.g. AC Repair"
                                value={form.serviceType}
                                onChange={(e) => setField('serviceType', e.target.value)}
                                className={inputClass(Boolean(errors.serviceType))}
                            />
                            {errors.serviceType && (
                                <p className="mt-1 text-[11px] font-medium text-red-500">{errors.serviceType}</p>
                            )}
                            <div className="mt-2 flex flex-wrap gap-1.5">
                                {SERVICE_TYPE_OPTIONS.map((st) => (
                                    <button
                                        key={st}
                                        type="button"
                                        onClick={() => setField('serviceType', st)}
                                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${form.serviceType === st
                                            ? 'border-primary bg-primary text-white shadow-2xs'
                                            : 'border-border bg-neutral-light/40 text-muted hover:border-primary/40 hover:text-text'
                                            }`}
                                    >
                                        {st}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Row 2: Equipment Brand, Equipment Model, Priority */}
                        <div>
                            <label className={labelClass}>
                                {isGeneralEquipment ? 'Appliance / Equipment Brand' : 'AC Name / Brand'}
                            </label>
                            <input
                                type="text"
                                placeholder={isGeneralEquipment ? 'e.g. LG, Samsung, Bosch' : 'e.g. Daikin, Voltas, LG'}
                                value={form.acName}
                                onChange={(e) => setField('acName', e.target.value)}
                                className={inputClass()}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                {isGeneralEquipment ? 'Model / Capacity' : 'AC Model'}
                            </label>
                            <input
                                type="text"
                                placeholder={isGeneralEquipment ? 'e.g. Front Load / Commercial' : 'e.g. 1.5 Ton Split Inverter'}
                                value={form.acModel}
                                onChange={(e) => setField('acModel', e.target.value)}
                                className={inputClass()}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>Priority</label>
                            <div className="mt-1.5 flex gap-2">
                                {(
                                    [
                                        { key: 'normal', label: 'Normal' },
                                        { key: 'high', label: 'High' },
                                        { key: 'urgent', label: 'Urgent' },
                                    ] as const
                                ).map((p) => (
                                    <button
                                        key={p.key}
                                        type="button"
                                        onClick={() => setField('priority', p.key)}
                                        className={`flex-1 rounded-xl border py-2.5 text-xs font-bold capitalize transition cursor-pointer ${form.priority === p.key
                                            ? p.key === 'urgent'
                                                ? 'border-red-500 bg-red-500 text-white shadow-xs'
                                                : p.key === 'high'
                                                    ? 'border-amber-500 bg-amber-500 text-white shadow-xs'
                                                    : 'border-emerald-500 bg-emerald-500 text-white shadow-xs'
                                            : 'border-border bg-surface text-muted hover:border-text/40'
                                            }`}
                                    >
                                        {p.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Row 3: Scheduled Date, Scheduled Time, Estimated Amount */}
                        <div>
                            <label className={labelClass}>
                                Scheduled Date <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="date"
                                value={form.scheduledDate}
                                onChange={(e) => setField('scheduledDate', e.target.value)}
                                className={inputClass(Boolean(errors.scheduledDate))}
                            />
                            {errors.scheduledDate && (
                                <p className="mt-1 text-[11px] font-medium text-red-500">{errors.scheduledDate}</p>
                            )}
                        </div>

                        <div>
                            <label className={labelClass}>Scheduled Time</label>
                            <input
                                type="time"
                                step="60"
                                value={form.scheduledTime}
                                onChange={(e) => setField('scheduledTime', e.target.value)}
                                className={inputClass()}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>Estimated Amount (₹)</label>
                            <div className="relative">
                                <span className="pointer-events-none absolute left-3.5 top-4 text-xs font-bold text-muted">
                                    ₹
                                </span>
                                <input
                                    type="number"
                                    placeholder="e.g. 1500"
                                    min="0"
                                    step="50"
                                    value={form.estimatedAmount}
                                    onChange={(e) => setField('estimatedAmount', e.target.value)}
                                    className={`${inputClass(Boolean(errors.estimatedAmount))} pl-7`}
                                />
                            </div>
                            {errors.estimatedAmount && (
                                <p className="mt-1 text-[11px] font-medium text-red-500">{errors.estimatedAmount}</p>
                            )}
                        </div>

                        {/* Row 4: Assign Technician */}
                        <div className="sm:col-span-2 lg:col-span-3">
                            <label className={labelClass}>Assign Technician (Optional)</label>
                            <select
                                value={form.technicianId}
                                onChange={(e) => setField('technicianId', e.target.value)}
                                className={inputClass()}
                            >
                                <option value="">-- Leave Unassigned --</option>
                                {technicians.map((tech) => (
                                    <option key={tech.id} value={String(tech.id)}>
                                        {tech.full_name} {tech.is_available === false ? '(Busy)' : '(Available)'}
                                    </option>
                                ))}
                            </select>
                            {isLoadingTechnicians && (
                                <p className="mt-1 text-[11px] text-muted flex items-center gap-1">
                                    <RefreshCw size={11} className="animate-spin" /> Loading technicians...
                                </p>
                            )}
                        </div>

                        {/* Row 5: Problem Description */}
                        <div className="sm:col-span-2 lg:col-span-3">
                            <label className={labelClass}>
                                Problem Description <span className="text-red-500">*</span>
                            </label>
                            <textarea
                                rows={3}
                                placeholder="Describe the problem reported by customer (e.g. AC not cooling, fan making loud noise)..."
                                value={form.problemDescription}
                                onChange={(e) => setField('problemDescription', e.target.value)}
                                className={inputClass(Boolean(errors.problemDescription))}
                            />
                            {errors.problemDescription && (
                                <p className="mt-1 text-[11px] font-medium text-red-500">{errors.problemDescription}</p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Unified Form Footer Card */}
                <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface px-5 py-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs font-medium text-red-500">
                        * Required fields
                    </p>

                    <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center">
                        <button
                            type="button"
                            onClick={handleCancel}
                            disabled={isSubmitting}
                            className="rounded-xl border border-border bg-surface px-5 py-2.5 text-xs font-bold text-text hover:bg-neutral-light disabled:opacity-50 transition cursor-pointer"
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-xs font-bold text-white hover:bg-primary-hover shadow-xs disabled:opacity-60 transition cursor-pointer"
                        >
                            {isSubmitting ? (
                                <>
                                    <RefreshCw size={14} className="animate-spin" />
                                    Creating Work Order...
                                </>
                            ) : (
                                <>
                                    <Plus size={15} strokeWidth={2.5} />
                                    Create Work Order
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    )
}