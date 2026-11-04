import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
    AlertTriangle,
    Briefcase,
    Check,
    LoaderCircle,
    Plus,
    User,
    Wrench,
    X,
} from 'lucide-react'
import type { DocumentType, Gender, OwnerSummary, Specialization } from './technicianShared'
import { GENDER_OPTIONS, SPECIALIZATIONS } from './technicianShared'
import { useAuth } from '../context/AuthContext'
import { createTechnicianService, mapGenderToApi, mapSpecializationToApi } from '../services/technician.service'
import type { CreateTechnicianPayload, Technician as ApiTechnician } from '../types/Technician.types'

/* ------------------------------------------------------------------ */
/* Form types and helpers                                             */
/* ------------------------------------------------------------------ */

export type TechnicianForm = {
    // 1. Personal Details
    fullName: string
    email: string
    phone: string // Mobile Number
    dateOfBirth: string // Date of Birth (YYYY-MM-DD)
    gender: Gender | ''
    residentialAddress: string
    city: string

    // 2. Professional Details
    specializations: Specialization[] // Installation, Repair, Maintenance, Gas Charging, AMC
    experienceYears: string
    aadhaarNumber: string
    preferredWorkingArea: string

    // 3. System / Access
    ownerId: string
    username: string
    password: string
    isActive: boolean
    mustChangePassword: boolean
    sendCredentials: boolean
    isAvailable: boolean
    addressLine?: string
    remarks?: string
    state?: string
    pincode?: string
}

type FormErrors = Partial<Record<keyof TechnicianForm, string>>

export type DocDraft = {
    key: string
    documentType: DocumentType
    documentNumber: string
    file: File | null
}

const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
    const bytes = crypto.getRandomValues(new Uint32Array(10))
    return Array.from(bytes, (b) => chars[b % chars.length]).join('')
}

const fieldInput = (hasError?: string) =>
    `w-full rounded-lg border bg-surface px-3 py-2 text-sm text-text placeholder:text-muted/70 outline-none transition focus:ring-2 ${hasError
        ? 'border-red-500 focus:ring-red-500/20'
        : 'border-border focus:border-primary focus:ring-primary/20'
    }`

function Field({
    label,
    error,
    hint,
    required,
    children,
}: {
    label: string
    error?: string
    hint?: string
    required?: boolean
    children: ReactNode
}) {
    return (
        <label className="block">
            <span className="mb-1 block text-xs font-semibold text-text">
                {label}
                {required && <span className="text-primary"> *</span>}
            </span>
            {children}
            {error ? (
                <span className="mt-1 block text-[11px] font-medium text-red-500">{error}</span>
            ) : hint ? (
                <span className="mt-1 block text-[11px] text-muted">{hint}</span>
            ) : null}
        </label>
    )
}

/* ------------------------------------------------------------------ */
/* Add technician (modal)                                             */
/* ------------------------------------------------------------------ */

export default function AddTechnicianModal({
    owner,
    owners = [],
    existingUsernames,
    onCancel,
    onSave,
}: {
    owner?: OwnerSummary
    owners?: OwnerSummary[]
    existingUsernames: string[]
    onCancel: () => void
    onSave: (form: TechnicianForm, documents: DocDraft[], created?: ApiTechnician) => void | Promise<void>
}) {
    const { isOwner } = useAuth()

    if (!isOwner) {
        return null
    }

    const [form, setForm] = useState<TechnicianForm>(() => ({
        fullName: '',
        email: '',
        phone: '',
        dateOfBirth: '',
        gender: 'Male',
        residentialAddress: '',
        city: owner?.city ?? '',

        specializations: ['Repair'],
        experienceYears: '',
        aadhaarNumber: '',
        preferredWorkingArea: '',

        ownerId: owner ? String(owner.id) : owners.length > 0 ? String(owners[0].id) : '1',
        username: '',
        password: generatePassword(),
        isActive: true,
        mustChangePassword: true,
        sendCredentials: false,
        isAvailable: true,
        addressLine: '',
        remarks: '',
        state: 'Tamil Nadu',
        pincode: '',
    }))

    const [errors, setErrors] = useState<FormErrors>({})
    const [attempt, setAttempt] = useState(0)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [apiError, setApiError] = useState<string | null>(null)
    const topRef = useRef<HTMLDivElement>(null)

    // Close on Escape and lock background scroll
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onCancel()
        }
        document.addEventListener('keydown', onKey)
        const prevOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        return () => {
            document.removeEventListener('keydown', onKey)
            document.body.style.overflow = prevOverflow
        }
    }, [onCancel])

    const set = <K extends keyof TechnicianForm>(key: K, value: TechnicianForm[K]) => {
        setForm((f) => {
            const next = { ...f, [key]: value }

            // Auto-generate username from Full Name if not edited
            if (key === 'fullName' && (!f.username || f.username === f.fullName.toLowerCase().replace(/\s+/g, '.'))) {
                next.username = String(value).trim().toLowerCase().replace(/\s+/g, '.')
            }

            // Keep addressLine synced with residentialAddress
            if (key === 'residentialAddress') {
                next.addressLine = String(value)
            }

            return next
        })

        if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }))
    }

    const digitsOnly = (v: string, max: number) => v.replace(/\D/g, '').slice(0, max)

    const formatAadhaar = (val: string) => {
        const cleaned = val.replace(/\D/g, '').slice(0, 12)
        const parts = cleaned.match(/.{1,4}/g)
        return parts ? parts.join(' ') : cleaned
    }

    const toggleSpecialization = (spec: Specialization) => {
        setForm((f) => {
            const exists = f.specializations.includes(spec)
            const nextSpecs = exists
                ? f.specializations.filter((s) => s !== spec)
                : [...f.specializations, spec]
            return { ...f, specializations: nextSpecs }
        })
        if (errors.specializations) {
            setErrors((e) => ({ ...e, specializations: undefined }))
        }
    }

    const validate = (): FormErrors => {
        const e: FormErrors = {}

        // Personal details
        if (!form.fullName.trim()) {
            e.fullName = 'Full Name is required'
        }

        const cleanPhone = form.phone.replace(/\D/g, '')
        if (!cleanPhone) {
            e.phone = 'Mobile Number is required'
        } else if (cleanPhone.length !== 10) {
            e.phone = 'Enter a valid 10-digit mobile number'
        }

        if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
            e.email = 'Enter a valid email address'
        }

        if (!form.city.trim()) {
            e.city = 'City is required'
        }

        // Professional details
        if (form.specializations.length === 0) {
            e.specializations = 'Select at least one specialization'
        }

        if (form.experienceYears !== '') {
            const n = Number(form.experienceYears)
            if (!Number.isInteger(n) || n < 0 || n > 60) {
                e.experienceYears = 'Enter valid years of experience (0 to 60)'
            }
        }

        if (form.aadhaarNumber) {
            const cleanAadhaar = form.aadhaarNumber.replace(/\D/g, '')
            if (cleanAadhaar.length !== 12) {
                e.aadhaarNumber = 'Aadhaar must be 12 digits'
            }
        }

        // Account username
        const finalUsername = form.username.trim() || form.fullName.trim().toLowerCase().replace(/\s+/g, '.')
        if (finalUsername.length < 3) {
            e.username = 'At least 3 characters'
        } else if (existingUsernames.includes(finalUsername)) {
            e.username = 'Username is already taken'
        }

        return e
    }

    const errorCount = Object.values(errors).filter(Boolean).length

    // Bring error into view if failed submission
    useEffect(() => {
        if (attempt > 0 && errorCount > 0) {
            topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [attempt])

    const submit = async (ev: FormEvent) => {
        ev.preventDefault()
        if (isSubmitting) return

        const found = validate()
        setErrors(found)
        setAttempt((a) => a + 1)
        setApiError(null)

        if (Object.keys(found).length === 0) {
            const finalUsername =
                form.username.trim() ||
                form.fullName.trim().toLowerCase().replace(/\s+/g, '.') ||
                `tech_${Date.now()}`

            const submittedForm: TechnicianForm = {
                ...form,
                username: finalUsername,
                addressLine: form.residentialAddress.trim() || form.addressLine,
            }

            const payload: CreateTechnicianPayload = {
                full_name: form.fullName.trim(),
                mobile_number: form.phone.replace(/\D/g, ''),
                date_of_birth: form.dateOfBirth || null,
                gender: mapGenderToApi(form.gender),
                residential_address: form.residentialAddress.trim() || null,
                city: form.city.trim(),
                specialization: form.specializations.map(mapSpecializationToApi),
                years_of_experience: form.experienceYears !== '' ? Number(form.experienceYears) : null,
                aadhaar_number: form.aadhaarNumber ? form.aadhaarNumber.replace(/\D/g, '') : null,
                preferred_working_area: form.preferredWorkingArea.trim() || null,
                email_address: form.email.trim() || null,
            }

            setIsSubmitting(true)
            try {
                const createdTech = await createTechnicianService(payload)
                await onSave(submittedForm, [], createdTech)
            } catch (err: unknown) {
                const message = err instanceof Error ? err.message : 'Failed to create technician'
                const lower = message.toLowerCase()
                if (lower.includes('email')) {
                    setErrors((e) => ({ ...e, email: message }))
                } else if (lower.includes('mobile') || lower.includes('phone')) {
                    setErrors((e) => ({ ...e, phone: message }))
                } else if (lower.includes('aadhaar')) {
                    setErrors((e) => ({ ...e, aadhaarNumber: message }))
                }
                setApiError(message)
                topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            } finally {
                setIsSubmitting(false)
            }
        }
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onCancel()
            }}
        >
            <form
                onSubmit={submit}
                noValidate
                role="dialog"
                aria-modal="true"
                aria-labelledby="add-technician-title"
                className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-surface shadow-card sm:max-w-3xl sm:rounded-2xl"
            >
                {/* Header */}
                <div className="flex items-start justify-between gap-3 border-b border-border/80 bg-neutral-light/20 px-4 py-3 sm:px-6">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-light text-primary shadow-2xs ring-1 ring-primary/20">
                            <Wrench size={20} strokeWidth={2.4} />
                        </div>
                        <div>
                            <h1 id="add-technician-title" className="text-base font-extrabold tracking-tight text-text sm:text-lg">
                                Add Technician
                            </h1>
                            <p className="text-xs text-muted">
                                {owner ? (
                                    <>
                                        Registering for <strong className="text-text">{owner.businessName}</strong>.
                                    </>
                                ) : (
                                    'Register technician personal details and professional specializations.'
                                )}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onCancel}
                        aria-label="Close"
                        className="rounded-lg p-1.5 text-muted transition hover:bg-neutral-light hover:text-text"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Scrollable body */}
                <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 space-y-6">
                    <div ref={topRef} className="scroll-mt-2" />

                    {apiError && (
                        <div
                            role="alert"
                            className="flex flex-col gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs font-semibold text-red-600 sm:flex-row sm:items-center sm:justify-between"
                        >
                            <div className="flex items-center gap-2">
                                <AlertTriangle size={16} className="shrink-0" />
                                <span>{apiError}</span>
                            </div>
                            {apiError.toLowerCase().includes('temporary password') && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        window.dispatchEvent(
                                            new CustomEvent('require-password-change', {
                                                detail: apiError,
                                            }),
                                        )
                                    }}
                                    className="shrink-0 rounded-lg bg-red-600 px-3 py-1 text-[11px] font-bold text-white transition hover:bg-red-700"
                                >
                                    Change Password Now
                                </button>
                            )}
                        </div>
                    )}

                    {errorCount > 0 && (
                        <div
                            role="alert"
                            className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs font-semibold text-red-600"
                        >
                            <AlertTriangle size={16} className="shrink-0" />
                            <span>Please correct the {errorCount} highlighted {errorCount === 1 ? 'field' : 'fields'} below to proceed.</span>
                        </div>
                    )}

                    {/* SECTION 1: PERSONAL DETAILS */}
                    <div className="overflow-hidden rounded-xl border border-border/80 bg-surface shadow-2xs">
                        <div className="border-b border-border/60 bg-neutral-light/30 px-4 py-3">
                            <div className="flex items-center gap-2">
                                <User size={16} className="text-primary" />
                                <h2 className="text-xs font-bold uppercase tracking-wider text-text sm:text-sm">
                                    Personal Details
                                </h2>
                            </div>
                            <p className="mt-0.5 text-[11px] text-muted">
                                Technician identification, contact details, date of birth, and residence.
                            </p>
                        </div>

                        <div className="space-y-4 p-4 sm:p-5">
                            {/* Full Name & Email Address */}
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <Field label="Full Name" required error={errors.fullName}>
                                    <div className="relative">
                                        <input
                                            className={fieldInput(errors.fullName)}
                                            value={form.fullName}
                                            maxLength={120}
                                            onChange={(e) => set('fullName', e.target.value)}
                                            placeholder="e.g. Vignesh Selvam"
                                            autoFocus
                                        />
                                    </div>
                                </Field>

                                <Field label="Email Address" error={errors.email} hint="Used for app sign-in and job dispatch alerts.">
                                    <input
                                        type="email"
                                        className={fieldInput(errors.email)}
                                        value={form.email}
                                        maxLength={255}
                                        onChange={(e) => set('email', e.target.value.trim())}
                                        placeholder="vignesh.s@mail.com"
                                    />
                                </Field>
                            </div>

                            {/* Mobile Number & Date of Birth */}
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <Field label="Mobile Number" required error={errors.phone}>
                                    <div className="relative flex">
                                        <span className="inline-flex items-center rounded-l-lg border border-r-0 border-border bg-neutral-light/60 px-3 text-xs font-bold text-muted">
                                            +91
                                        </span>
                                        <input
                                            inputMode="numeric"
                                            className={`w-full rounded-r-lg border bg-surface px-3 py-2 text-sm text-text placeholder:text-muted/70 outline-none transition focus:ring-2 ${errors.phone
                                                    ? 'border-red-500 focus:ring-red-500/20'
                                                    : 'border-border focus:border-primary focus:ring-primary/20'
                                                }`}
                                            value={form.phone}
                                            onChange={(e) => set('phone', digitsOnly(e.target.value, 10))}
                                            placeholder="9786001122"
                                        />
                                    </div>
                                </Field>

                                <Field label="Date of Birth" error={errors.dateOfBirth}>
                                    <input
                                        type="date"
                                        className={fieldInput(errors.dateOfBirth)}
                                        value={form.dateOfBirth}
                                        onChange={(e) => set('dateOfBirth', e.target.value)}
                                        max={new Date().toISOString().split('T')[0]}
                                    />
                                </Field>
                            </div>

                            {/* Gender */}
                            <div>
                                <label className="block">
                                    <span className="mb-1.5 block text-xs font-semibold text-text">Gender</span>
                                    <div className="flex flex-wrap gap-2.5">
                                        {GENDER_OPTIONS.map((g) => (
                                            <button
                                                key={g}
                                                type="button"
                                                onClick={() => set('gender', g)}
                                                className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition active:scale-95 ${form.gender === g
                                                        ? 'bg-primary text-white shadow-2xs ring-1 ring-primary'
                                                        : 'border border-border bg-surface text-muted hover:bg-neutral-light hover:text-text'
                                                    }`}
                                            >
                                                {form.gender === g && <Check size={13} strokeWidth={3} />}
                                                <span>{g}</span>
                                            </button>
                                        ))}
                                    </div>
                                </label>
                            </div>

                            {/* Residential Address & City */}
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                <div className="sm:col-span-2">
                                    <Field label="Residential Address">
                                        <input
                                            className={fieldInput()}
                                            value={form.residentialAddress}
                                            maxLength={255}
                                            onChange={(e) => set('residentialAddress', e.target.value)}
                                            placeholder="Door No, Street Name, Area / Locality"
                                        />
                                    </Field>
                                </div>

                                <Field label="City" required error={errors.city}>
                                    <input
                                        className={fieldInput(errors.city)}
                                        value={form.city}
                                        maxLength={80}
                                        onChange={(e) => set('city', e.target.value)}
                                        placeholder="e.g. Madurai"
                                    />
                                </Field>
                            </div>
                        </div>
                    </div>

                    {/* SECTION 2: PROFESSIONAL DETAILS */}
                    <div className="overflow-hidden rounded-xl border border-border/80 bg-surface shadow-2xs">
                        <div className="border-b border-border/60 bg-neutral-light/30 px-4 py-3">
                            <div className="flex items-center gap-2">
                                <Briefcase size={16} className="text-primary" />
                                <h2 className="text-xs font-bold uppercase tracking-wider text-text sm:text-sm">
                                    Professional Details
                                </h2>
                            </div>
                            <p className="mt-0.5 text-[11px] text-muted">
                                Skill specializations, experience years, Aadhaar number, and preferred working areas.
                            </p>
                        </div>

                        <div className="space-y-4 p-4 sm:p-5">
                            {/* Specialization Checkbox Badges */}
                            <div>
                                <div className="mb-2 flex items-center justify-between">
                                    <span className="text-xs font-bold text-text">
                                        Specialization <span className="text-primary">*</span>
                                    </span>
                                    <span className="text-[11px] font-semibold text-muted">
                                        {form.specializations.length} selected
                                    </span>
                                </div>

                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
                                    {SPECIALIZATIONS.map((spec) => {
                                        const isSelected = form.specializations.includes(spec)
                                        return (
                                            <button
                                                key={spec}
                                                type="button"
                                                onClick={() => toggleSpecialization(spec)}
                                                className={`flex items-center justify-between rounded-xl border p-2.5 text-left transition active:scale-95 ${isSelected
                                                        ? 'border-primary bg-primary-light/50 text-primary shadow-2xs ring-1 ring-primary/30'
                                                        : 'border-border bg-surface text-text hover:border-neutral hover:bg-neutral-light/50'
                                                    }`}
                                            >
                                                <div className="min-w-0">
                                                    <span className="block text-xs font-bold truncate">
                                                        {spec}
                                                    </span>
                                                </div>
                                                <div
                                                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition ${isSelected ? 'bg-primary text-white' : 'border border-neutral'
                                                        }`}
                                                >
                                                    {isSelected && <Check size={11} strokeWidth={3} />}
                                                </div>
                                            </button>
                                        )
                                    })}
                                </div>
                                {errors.specializations && (
                                    <span className="mt-1.5 block text-xs font-medium text-red-500">
                                        {errors.specializations}
                                    </span>
                                )}
                            </div>

                            {/* Years of Experience & Aadhaar Number */}
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <Field
                                    label="Years of Experience"
                                    error={errors.experienceYears}
                                    hint="Enter number of years in field service (0 for fresher)."
                                >
                                    <input
                                        className={fieldInput(errors.experienceYears)}
                                        value={form.experienceYears}
                                        inputMode="numeric"
                                        onChange={(e) => set('experienceYears', digitsOnly(e.target.value, 2))}
                                        placeholder="e.g. 4"
                                    />
                                </Field>

                                <Field
                                    label="Aadhaar Number"
                                    error={errors.aadhaarNumber}
                                    hint="12-digit Government identification number."
                                >
                                    <div className="relative">
                                        <input
                                            className={`${fieldInput(errors.aadhaarNumber)} font-mono tracking-wider`}
                                            value={form.aadhaarNumber}
                                            maxLength={14}
                                            onChange={(e) => set('aadhaarNumber', formatAadhaar(e.target.value))}
                                            placeholder="4821 5509 3120"
                                        />
                                    </div>
                                </Field>
                            </div>

                            {/* Preferred Working Area */}
                            <div>
                                <Field
                                    label="Preferred Working Area"
                                    hint="Specific localities, zones, or pin codes where technician is available."
                                >
                                    <div className="relative">
                                        <input
                                            className={fieldInput()}
                                            value={form.preferredWorkingArea}
                                            maxLength={150}
                                            onChange={(e) => set('preferredWorkingArea', e.target.value)}
                                            placeholder="e.g. South Madurai, KK Nagar, Pasumalai, Thirunagar"
                                        />
                                    </div>
                                </Field>
                            </div>
                        </div>
                    </div>

                    {/* SECTION 3: SYSTEM USERNAME & DISPATCH AVAILABILITY */}
                    {/* <div className="overflow-hidden rounded-xl border border-border/80 bg-surface shadow-2xs">
                        <button
                            type="button"
                            onClick={() => setShowAccountDetails((s) => !s)}
                            className="flex w-full items-center justify-between border-b border-border/60 bg-neutral-light/20 px-4 py-2.5 text-left transition hover:bg-neutral-light/40"
                        >
                            <div className="flex items-center gap-2">
                                <Settings size={15} className="text-primary" />
                                <span className="text-xs font-bold text-text">
                                    Account Username & Field Status
                                </span>
                                <span className="rounded-full bg-neutral-light px-2 py-0.5 text-[10px] font-bold text-muted">
                                    @{form.username || 'auto'}
                                </span>
                            </div>
                            <div className="flex items-center gap-1 text-xs font-semibold text-muted">
                                <span>{showAccountDetails ? 'Hide' : 'Configure'}</span>
                                {showAccountDetails ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                            </div>
                        </button>

                        {showAccountDetails && (
                            <div className="space-y-4 p-4 sm:p-5">
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <Field
                                        label="Username"
                                        error={errors.username}
                                        hint="Lowercase username for logging into mobile app."
                                    >
                                        <input
                                            className={fieldInput(errors.username)}
                                            value={form.username}
                                            maxLength={50}
                                            onChange={(e) => set('username', e.target.value.toLowerCase().trim())}
                                            placeholder="vignesh.s"
                                            autoCapitalize="none"
                                        />
                                    </Field>

                                    <div className="flex items-center justify-between rounded-lg border border-border p-3">
                                        <div>
                                            <span className="block text-xs font-semibold text-text">Immediate Availability</span>
                                            <span className="block text-[11px] text-muted">Ready to accept jobs today</span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => set('isAvailable', !form.isAvailable)}
                                            className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition ${
                                                form.isAvailable ? 'bg-primary' : 'bg-neutral/40'
                                            }`}
                                        >
                                            <span
                                                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-all ${
                                                    form.isAvailable ? 'left-[18px]' : 'left-0.5'
                                                }`}
                                            />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div> */}
                </div>

                {/* Footer Actions */}
                <div className="flex flex-col-reverse gap-2 border-t border-border/80 bg-surface px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
                    <button
                        type="button"
                        onClick={onCancel}
                        className="rounded-xl border border-border px-4 py-2.5 text-xs font-bold text-text transition hover:bg-neutral-light active:scale-[0.98]"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-primary-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {isSubmitting ? (
                            <>
                                <LoaderCircle size={15} className="animate-spin" />
                                <span>Creating...</span>
                            </>
                        ) : (
                            <>
                                <Plus size={15} strokeWidth={2.5} />
                                <span>Create Technician</span>
                            </>
                        )}
                    </button>
                </div>
            </form>
        </div>
    )
}