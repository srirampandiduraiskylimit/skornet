import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
    ArrowLeft,
    Building2,
    CheckCircle2,
    Clock,
    FileCheck,
    FileText,
    Info,
    LoaderCircle,
    Mail,
    MapPin,
    Phone,
    PhoneCall,
    Smartphone,
    User,
    UserCheck,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import {
    emptyForm,
    validate,
    parseOwnerApiErrors,
} from '../utils/owner.validation'
import { createOwnerService, registerOwnerService } from '../services/owner.service'
import Toast from '../components/Toast'
import type {
    FormErrors,
    Owner,
    OwnerForm,
    OwnerRegisterPayload,
} from '../types/owner.types'

interface AddOwnerPageProps {
    existing?: Owner[]
    onBack?: () => void
    onSave?: (form: OwnerForm) => void | Promise<void>
}

interface FieldProps {
    id: keyof OwnerForm
    label: string
    hint?: string
    value: string
    placeholder: string
    error?: string
    required?: boolean
    disabled?: boolean
    type?: string
    icon?: ReactNode
    maxLength?: number
    onChange: (value: string) => void
}

function FormField({
    id,
    label,
    hint,
    value,
    placeholder,
    error,
    required = false,
    disabled = false,
    type = 'text',
    icon,
    maxLength,
    onChange,
}: FieldProps) {
    const fieldId = String(id)

    return (
        <div id={`field-${fieldId}`} className="min-w-0">
            <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                    htmlFor={fieldId}
                    className="block text-xs font-bold text-text"
                >
                    {label}
                    {required && <span className="ml-1 text-red-500">*</span>}
                </label>
                {hint && (
                    <span className="text-[10px] font-semibold text-muted tabular-nums">
                        {hint}
                    </span>
                )}
            </div>

            <div className="relative">
                {icon && (
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">
                        {icon}
                    </span>
                )}

                <input
                    id={fieldId}
                    name={fieldId}
                    type={type}
                    value={value}
                    placeholder={placeholder}
                    maxLength={maxLength}
                    required={required}
                    disabled={disabled}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? `${fieldId}-error` : undefined}
                    onChange={(event) => onChange(event.target.value)}
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-xs font-medium text-text outline-none transition placeholder:text-muted/70 focus:ring-2 ${
                        icon ? 'pl-10' : ''
                    } ${
                        disabled
                            ? 'cursor-not-allowed border-border bg-neutral-light/50 text-muted'
                            : 'bg-surface'
                    } ${
                        error
                            ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20'
                            : 'border-border focus:border-primary focus:ring-primary/20'
                    }`}
                />
            </div>

            {error && (
                <p
                    id={`${fieldId}-error`}
                    className="mt-1 text-[11px] font-medium text-red-500"
                >
                    {error}
                </p>
            )}
        </div>
    )
}

function FormTextArea({
    id,
    label,
    value,
    placeholder,
    error,
    required = false,
    icon,
    onChange,
}: {
    id: keyof OwnerForm
    label: string
    value: string
    placeholder: string
    error?: string
    required?: boolean
    icon?: ReactNode
    onChange: (value: string) => void
}) {
    const fieldId = String(id)

    return (
        <div id={`field-${fieldId}`} className="min-w-0">
            <label
                htmlFor={fieldId}
                className="mb-1.5 block text-xs font-bold text-text"
            >
                {label}
                {required && <span className="ml-1 text-red-500">*</span>}
            </label>

            <div className="relative">
                {icon && (
                    <span className="pointer-events-none absolute left-3.5 top-3 text-muted">
                        {icon}
                    </span>
                )}

                <textarea
                    id={fieldId}
                    name={fieldId}
                    rows={2}
                    value={value}
                    placeholder={placeholder}
                    required={required}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? `${fieldId}-error` : undefined}
                    onChange={(event) => onChange(event.target.value)}
                    className={`w-full resize-y rounded-xl border bg-surface px-3.5 py-2.5 text-xs font-medium text-text outline-none transition placeholder:text-muted/70 focus:ring-2 ${
                        icon ? 'pl-10' : ''
                    } ${
                        error
                            ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20'
                            : 'border-border focus:border-primary focus:ring-primary/20'
                    }`}
                />
            </div>

            {error && (
                <p
                    id={`${fieldId}-error`}
                    className="mt-1 text-[11px] font-medium text-red-500"
                >
                    {error}
                </p>
            )}
        </div>
    )
}

export default function AddOwnerPage({
    existing = [],
    onBack,
    onSave,
}: AddOwnerPageProps) {
    const navigate = useNavigate()
    const isPublicRegistration = !onSave

    const [isRegisteredSuccess, setIsRegisteredSuccess] = useState(false)
    const [sameAsOwner, setSameAsOwner] = useState(true)
    const [form, setForm] = useState<OwnerForm>({ ...emptyForm })
    const [errors, setErrors] = useState<FormErrors>({})
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [submitError, setSubmitError] = useState('')
    const [toast, setToast] = useState<{
        message: string
        type?: 'success' | 'error' | 'info'
        title?: string
    } | null>(null)

    const showToast = (
        message: string,
        type: 'success' | 'error' | 'info' = 'success',
        title = 'Success',
    ) => {
        setToast({ message, type, title })
    }

    const handleToggleSameAsOwner = (checked: boolean) => {
        setSameAsOwner(checked)
        if (checked) {
            setForm((prev) => ({
                ...prev,
                contactPersonName: prev.ownerName,
                contact_person_name: prev.ownerName,
                contactPhone: prev.mobileNo,
                contact_phone: prev.mobileNo,
                businessEmail: prev.email,
                business_email: prev.email,
            }))
            setErrors((prev) => {
                const updated = { ...prev }
                delete updated.contactPersonName
                delete updated.contactPhone
                delete updated.businessEmail
                return updated
            })
        } else {
            setForm((prev) => ({
                ...prev,
                contactPersonName: prev.contactPersonName === prev.ownerName ? '' : prev.contactPersonName,
                contact_person_name: prev.contact_person_name === prev.ownerName ? '' : prev.contact_person_name,
                contactPhone: prev.contactPhone === prev.mobileNo ? '' : prev.contactPhone,
                contact_phone: prev.contact_phone === prev.mobileNo ? '' : prev.contact_phone,
                businessEmail: prev.businessEmail === prev.email ? '' : prev.businessEmail,
                business_email: prev.business_email === prev.email ? '' : prev.business_email,
            }))
        }
    }

    const updateField = (key: keyof OwnerForm, value: string) => {
        setForm((previous) => {
            const updated: OwnerForm = { ...previous, [key]: value }

            if (key === 'companyName' || key === 'businessName') {
                updated.companyName = value
                updated.businessName = value
            }
            if (key === 'ownerName' || key === 'fullName') {
                updated.ownerName = value
                updated.fullName = value
                if (sameAsOwner) {
                    updated.contactPersonName = value
                    updated.contact_person_name = value
                }
            }
            if (key === 'mobileNo' || key === 'contactPhone' || key === 'contact_phone') {
                if (key === 'mobileNo') {
                    updated.mobileNo = value
                    updated.phone = value
                    if (sameAsOwner) {
                        updated.contactPhone = value
                        updated.contact_phone = value
                    }
                } else {
                    updated.contactPhone = value
                    updated.contact_phone = value
                }
            }
            if (key === 'businessEmail' || key === 'business_email') {
                updated.businessEmail = value
                updated.business_email = value
            }
            if (key === 'email') {
                updated.email = value
                if (sameAsOwner) {
                    updated.businessEmail = value
                    updated.business_email = value
                }
            }
            if (key === 'telephoneNo' || key === 'businessPhone' || key === 'business_phone') {
                updated.telephoneNo = value
                updated.businessPhone = value
                updated.business_phone = value
            }
            if (key === 'alternativePhone' || key === 'alternative_phone') {
                updated.alternativePhone = value
                updated.alternative_phone = value
            }
            if (key === 'registeredAddress' || key === 'address' || key === 'addressLine') {
                updated.registeredAddress = value
                updated.address = value
                updated.addressLine = value
            }
            if (key === 'postalCode' || key === 'postal_code') {
                updated.postalCode = value
                updated.postal_code = value
            }
            if (key === 'panNo' || key === 'pan_number') {
                updated.panNo = value
                updated.pan_number = value
            }
            if (key === 'gstNo' || key === 'gst_number') {
                updated.gstNo = value
                updated.gst_number = value
            }
            if (key === 'contactPersonName' || key === 'contact_person_name') {
                updated.contactPersonName = value
                updated.contact_person_name = value
            }

            if (key === 'email' && !previous.username?.trim()) {
                updated.username = value
                    .trim()
                    .split('@')[0]
                    .toLowerCase()
                    .replace(/[^a-z0-9.]/g, '')
            }

            return updated
        })

        setErrors((previous) => {
            const updated = { ...previous }
            delete updated[key]
            return updated
        })

        setSubmitError('')
    }

    const handleBack = () => {
        if (isSubmitting) return

        if (onBack) {
            onBack()
        } else {
            navigate(isPublicRegistration ? '/login' : '/owner')
        }
    }

    const handlePhoneChange = (
        key:
            | 'mobileNo'
            | 'telephoneNo'
            | 'alternativePhone'
            | 'contactPhone'
            | 'businessPhone',
        value: string,
    ) => {
        updateField(key, value.replace(/\D/g, ''))
    }

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()

        if (isSubmitting) return

        setSubmitError('')

        const companyName = (form.businessName || form.companyName || '').trim()
        const businessName = companyName
        const ownerName = (form.ownerName || form.fullName || '').trim()
        const email = form.email.trim().toLowerCase()
        const mobileNo = form.mobileNo.replace(/\D/g, '')
        const contactPersonName = (
            sameAsOwner ? ownerName : form.contactPersonName || form.contact_person_name || ownerName
        ).trim()
        const contactPhone = (
            sameAsOwner ? mobileNo : form.contactPhone || form.contact_phone || mobileNo
        ).replace(/\D/g, '')
        const businessEmail = (
            sameAsOwner ? email : form.businessEmail || form.business_email || email
        )
            .trim()
            .toLowerCase()
        const businessPhone = (form.businessPhone || form.business_phone || form.telephoneNo || '').replace(/\D/g, '')
        const alternativePhone = (form.alternativePhone || form.alternative_phone || '').replace(/\D/g, '')
        const registeredAddress = (form.address || form.registeredAddress || form.addressLine || '').trim()
        const address = registeredAddress
        const city = (form.city || '').trim()
        const state = (form.state || '').trim()
        const postalCode = (form.postalCode || form.postal_code || form.pincode || '').trim()
        const panNo = form.panNo.trim().toUpperCase()
        const gstNo = form.gstNo.trim().toUpperCase()

        const currentForm: OwnerForm = {
            ...form,
            companyName,
            businessName,
            ownerName,
            fullName: ownerName,
            email,
            mobileNo,
            phone: mobileNo,
            contactPersonName,
            contact_person_name: contactPersonName,
            contactPhone,
            contact_phone: contactPhone,
            businessEmail,
            business_email: businessEmail,
            businessPhone,
            business_phone: businessPhone,
            telephoneNo: businessPhone,
            alternativePhone,
            alternative_phone: alternativePhone,
            registeredAddress,
            addressLine: registeredAddress,
            address,
            city,
            state,
            postalCode,
            postal_code: postalCode,
            panNo,
            pan_number: panNo,
            gstNo,
            gst_number: gstNo,
        }

        const validationErrors = validate(currentForm, existing)
        setErrors(validationErrors)

        if (Object.keys(validationErrors).length > 0) {
            const firstErrorKey = Object.keys(validationErrors)[0]
            const field = document.getElementById(`field-${firstErrorKey}`)
            field?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            field?.querySelector<HTMLElement>('input, textarea, select')?.focus()
            return
        }

        setIsSubmitting(true)

        try {
            if (isPublicRegistration) {
                const registerPayload: OwnerRegisterPayload = {
                    full_name: ownerName,
                    email,
                    phone: mobileNo,
                    password: 'Owner@123456',
                    business_name: businessName,
                    pan_number: panNo,
                    gst_number: gstNo,
                    contact_person_name: contactPersonName,
                    contact_phone: contactPhone,
                    alternative_phone: alternativePhone,
                    business_phone: businessPhone,
                    business_email: businessEmail,
                    address,
                    city,
                    state,
                    postal_code: postalCode,
                }

                await registerOwnerService(registerPayload)
                setIsRegisteredSuccess(true)
                showToast(
                    'Your business registration has been submitted and is pending approval.',
                    'success',
                    'Registration Submitted',
                )
            } else if (onSave) {
                await onSave(currentForm)
                showToast(
                    `Owner "${currentForm.companyName}" created successfully!`,
                    'success',
                    'Owner Created Successfully',
                )
            } else {
                const response = await createOwnerService(currentForm)
                showToast(
                    response.message || `Owner "${currentForm.companyName}" created successfully!`,
                    'success',
                    'Owner Created Successfully',
                )
                window.setTimeout(() => navigate('/owner'), 1200)
            }
        } catch (error: unknown) {
            const { fieldErrors, generalMessage } = parseOwnerApiErrors(error)

            if (Object.keys(fieldErrors).length > 0) {
                setErrors((previous) => ({
                    ...previous,
                    ...fieldErrors,
                }))

                const firstErrorKey = Object.keys(fieldErrors)[0]
                const field = document.getElementById(`field-${firstErrorKey}`)
                field?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                field?.querySelector<HTMLElement>('input, textarea, select')?.focus()
            }

            setSubmitError(generalMessage)
        } finally {
            setIsSubmitting(false)
        }
    }

    // Success Screen for Public Registration
    if (isRegisteredSuccess) {
        return (
            <main className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6 lg:px-8">
                <div className="mx-auto max-w-xl">
                    <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white p-8 sm:p-10 shadow-lg text-center">
                        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
                            <CheckCircle2 size={36} />
                        </div>

                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                            Registration Submitted!
                        </h1>
                        <p className="mt-2 text-sm text-slate-600">
                            Thank you for registering your business with Skornet. Your application is currently pending Super Admin review.
                        </p>

                        <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-left space-y-3 text-xs">
                            <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                                <span className="font-semibold text-slate-500">Business Name</span>
                                <span className="font-bold text-slate-900">{form.businessName || form.companyName}</span>
                            </div>
                            <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                                <span className="font-semibold text-slate-500">Owner Name</span>
                                <span className="font-bold text-slate-900">{form.ownerName}</span>
                            </div>
                            <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                                <span className="font-semibold text-slate-500">Email</span>
                                <span className="font-mono text-slate-900">{form.email}</span>
                            </div>
                            <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                                <span className="font-semibold text-slate-500">Phone</span>
                                <span className="text-slate-900">+91 {form.mobileNo}</span>
                            </div>
                            <div className="flex items-center justify-between pt-1">
                                <span className="font-semibold text-slate-500">Approval Status</span>
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 border border-amber-200">
                                    <Clock size={13} />
                                    Pending Approval
                                </span>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => navigate('/login')}
                            className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-primary-hover cursor-pointer"
                        >
                            Return to Login
                        </button>
                    </div>
                </div>
            </main>
        )
    }

    const formContent = (
        <div className="mx-auto max-w-4xl space-y-5 pb-12">
            {/* Back Navigation */}
            <div>
                <button
                    type="button"
                    onClick={handleBack}
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-primary disabled:opacity-50 cursor-pointer"
                >
                    <ArrowLeft size={14} />
                    <span>{isPublicRegistration ? 'Back to Login' : 'Back to Owners'}</span>
                </button>

                {isPublicRegistration && (
                    <div className="mt-4 flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-light text-primary">
                            <Building2 size={24} />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight text-text">
                                Register as Business Owner
                            </h1>
                            <p className="mt-0.5 text-xs text-muted">
                                Complete the form below to register your business on the Skornet platform
                            </p>
                        </div>
                    </div>
                )}
            </div>

            {submitError && (
                <div
                    role="alert"
                    className="rounded-xl border border-danger/30 bg-danger-light p-4 text-xs font-medium text-danger"
                >
                    {submitError}
                </div>
            )}

            {toast && (
                <Toast
                    message={toast.message}
                    type={toast.type}
                    title={toast.title}
                    onClose={() => setToast(null)}
                />
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-5">
                {/* SECTION 1: OWNER ACCOUNT INFORMATION */}
                <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
                    <div className="flex flex-col gap-2 border-b border-border/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <User size={16} />
                            </div>
                            <div>
                                <h2 className="text-sm font-bold text-text">
                                    Owner Account Information
                                </h2>
                                <p className="text-[11px] text-muted">
                                    Primary owner identification and login credentials
                                </p>
                            </div>
                        </div>

                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-light/60 px-2.5 py-1 text-[11px] font-medium text-muted">
                            <Info size={12} className="text-primary shrink-0" />
                            Temporary login password generated on creation
                        </span>
                    </div>

                    <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
                        <FormField
                            id="ownerName"
                            label="Full Name"
                            value={form.ownerName}
                            placeholder="e.g. Karthik Subramanian"
                            error={errors.ownerName}
                            required
                            icon={<User size={15} />}
                            onChange={(value) => updateField('ownerName', value)}
                        />

                        <FormField
                            id="email"
                            label="Email Address"
                            value={form.email}
                            placeholder="e.g. owner@company.com"
                            error={errors.email}
                            required
                            type="email"
                            icon={<Mail size={15} />}
                            onChange={(value) => updateField('email', value)}
                        />

                        <FormField
                            id="mobileNo"
                            label="Mobile / Phone Number"
                            value={form.mobileNo}
                            placeholder="e.g. 9876543210"
                            error={errors.mobileNo}
                            required
                            type="tel"
                            maxLength={10}
                            icon={<Smartphone size={15} />}
                            onChange={(value) => handlePhoneChange('mobileNo', value)}
                        />
                    </div>
                </section>

                {/* SECTION 2: BUSINESS & LOCATION DETAILS */}
                <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
                    <div className="flex items-center justify-between border-b border-border/80 px-5 py-4">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <Building2 size={16} />
                            </div>
                            <div>
                                <h2 className="text-sm font-bold text-text">Business & Location Details</h2>
                                <p className="text-[11px] text-muted">
                                    Company registration, address, PAN, and GST information
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-6">
                        <div className="sm:col-span-6">
                            <FormField
                                id="companyName"
                                label="Business / Company Name"
                                value={form.companyName}
                                placeholder="e.g. Sri Technical Services"
                                error={errors.companyName}
                                required
                                icon={<Building2 size={15} />}
                                onChange={(value) => updateField('companyName', value)}
                            />
                        </div>

                        <div className="sm:col-span-6">
                            <FormTextArea
                                id="registeredAddress"
                                label="Registered Address"
                                value={form.registeredAddress}
                                placeholder="e.g. No. 12, Main Road, Anna Nagar"
                                error={errors.registeredAddress}
                                required
                                icon={<MapPin size={15} />}
                                onChange={(value) => updateField('registeredAddress', value)}
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <FormField
                                id="city"
                                label="City"
                                value={form.city || ''}
                                placeholder="e.g. Dindigul"
                                error={errors.city}
                                required
                                icon={<MapPin size={15} />}
                                onChange={(value) => updateField('city', value)}
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <FormField
                                id="state"
                                label="State"
                                value={form.state || ''}
                                placeholder="e.g. Tamil Nadu"
                                error={errors.state}
                                required
                                icon={<MapPin size={15} />}
                                onChange={(value) => updateField('state', value)}
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <FormField
                                id="postalCode"
                                label="Postal Code / PIN"
                                value={form.postalCode || ''}
                                placeholder="e.g. 624001"
                                error={errors.postalCode}
                                required
                                maxLength={6}
                                icon={<MapPin size={15} />}
                                onChange={(value) =>
                                    updateField('postalCode', value.replace(/\D/g, ''))
                                }
                            />
                        </div>

                        <div className="sm:col-span-3">
                            <FormField
                                id="panNo"
                                label="PAN Number"
                                hint={`${form.panNo.length}/10`}
                                value={form.panNo}
                                placeholder="e.g. ABCDE1234F"
                                error={errors.panNo}
                                required
                                maxLength={10}
                                icon={<FileText size={15} />}
                                onChange={(value) =>
                                    updateField('panNo', value.toUpperCase())
                                }
                            />
                        </div>

                        <div className="sm:col-span-3">
                            <FormField
                                id="gstNo"
                                label="GST Number (15-character GSTIN)"
                                hint={`${form.gstNo.length}/15`}
                                value={form.gstNo}
                                placeholder="e.g. 33ABCDE1234F1Z5"
                                error={errors.gstNo}
                                required
                                maxLength={15}
                                icon={<FileCheck size={15} />}
                                onChange={(value) =>
                                    updateField('gstNo', value.toUpperCase())
                                }
                            />
                        </div>
                    </div>
                </section>

                {/* SECTION 3: OWNER CONTACT PERSON */}
                <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
                    <div className="flex flex-col gap-2 border-b border-border/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <UserCheck size={16} />
                            </div>
                            <div>
                                <h2 className="text-sm font-bold text-text">
                                    Owner Contact Person
                                </h2>
                                <p className="text-[11px] text-muted">
                                    Communication channels and secondary contact numbers
                                </p>
                            </div>
                        </div>

                        <label className="inline-flex items-center gap-2 rounded-lg border border-border bg-neutral-light/40 px-3 py-1.5 text-xs font-semibold text-text cursor-pointer select-none hover:bg-neutral-light transition">
                            <input
                                type="checkbox"
                                checked={sameAsOwner}
                                onChange={(e) => handleToggleSameAsOwner(e.target.checked)}
                                className="h-3.5 w-3.5 rounded border-border text-primary focus:ring-primary/20"
                            />
                            <span>Same as Owner Account Info</span>
                        </label>
                    </div>

                    <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
                        {sameAsOwner ? (
                            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/20 bg-primary-light/15 px-4 py-3 text-xs">
                                <div className="flex items-center gap-2 font-semibold text-text">
                                    <CheckCircle2 size={15} className="text-primary shrink-0" />
                                    <span>Primary contact synced with Owner Account Info:</span>
                                </div>
                                <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-muted">
                                    <span className="font-bold text-text">
                                        {form.ownerName.trim() || 'Name not entered yet'}
                                    </span>
                                    <span>•</span>
                                    <span className="tabular-nums">
                                        {form.mobileNo ? `+91 ${form.mobileNo}` : 'Phone not entered'}
                                    </span>
                                    <span>•</span>
                                    <span>{form.email.trim() || 'Email not entered'}</span>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div className="sm:col-span-2">
                                    <FormField
                                        id="contactPersonName"
                                        label="Contact Person Name"
                                        value={form.contactPersonName}
                                        placeholder="Enter contact person's name"
                                        error={errors.contactPersonName}
                                        required
                                        icon={<UserCheck size={15} />}
                                        onChange={(value) => updateField('contactPersonName', value)}
                                    />
                                </div>

                                <FormField
                                    id="contactPhone"
                                    label="Contact Phone"
                                    value={form.contactPhone ?? ''}
                                    placeholder="e.g. 9876543210"
                                    error={errors.contactPhone}
                                    required
                                    type="tel"
                                    maxLength={10}
                                    icon={<Smartphone size={15} />}
                                    onChange={(value) => handlePhoneChange('contactPhone', value)}
                                />

                                <FormField
                                    id="businessEmail"
                                    label="Business Email"
                                    value={form.businessEmail ?? ''}
                                    placeholder="e.g. contact@company.com"
                                    error={errors.businessEmail}
                                    required
                                    type="email"
                                    icon={<Mail size={15} />}
                                    onChange={(value) => updateField('businessEmail', value)}
                                />
                            </>
                        )}

                        <FormField
                            id="businessPhone"
                            label="Business Phone (Landline / Office)"
                            value={form.businessPhone || form.telephoneNo}
                            placeholder="e.g. 0431-2456789"
                            error={errors.businessPhone}
                            type="tel"
                            maxLength={15}
                            icon={<Phone size={15} />}
                            onChange={(value) => handlePhoneChange('businessPhone', value)}
                        />

                        <FormField
                            id="alternativePhone"
                            label="Alternative Phone Number"
                            value={form.alternativePhone}
                            placeholder="e.g. 9845671230"
                            error={errors.alternativePhone}
                            type="tel"
                            maxLength={15}
                            icon={<PhoneCall size={15} />}
                            onChange={(value) =>
                                handlePhoneChange('alternativePhone', value)
                            }
                        />
                    </div>
                </section>

                {/* UNIFIED ACTION FOOTER */}
                <footer className="flex flex-col-reverse gap-3 rounded-2xl border border-border bg-surface px-5 py-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs font-medium text-red-500">
                        * Required fields
                    </p>

                    <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
                        <button
                            type="button"
                            onClick={handleBack}
                            disabled={isSubmitting}
                            className="rounded-xl border border-border bg-surface px-5 py-2.5 text-xs font-bold text-text transition hover:bg-neutral-light disabled:opacity-50 cursor-pointer"
                        >
                            {isPublicRegistration ? 'Back to Login' : 'Cancel'}
                        </button>

                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                        >
                            {isSubmitting ? (
                                <>
                                    <LoaderCircle size={15} className="animate-spin" />
                                    <span>
                                        {isPublicRegistration
                                            ? 'Submitting Registration...'
                                            : 'Creating Owner...'}
                                    </span>
                                </>
                            ) : (
                                <>
                                    <CheckCircle2 size={15} />
                                    <span>
                                        {isPublicRegistration
                                            ? 'Submit Registration'
                                            : 'Create Owner'}
                                    </span>
                                </>
                            )}
                        </button>
                    </div>
                </footer>
            </form>
        </div>
    )

    if (isPublicRegistration) {
        return (
            <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
                {formContent}
            </main>
        )
    }

    return formContent
}