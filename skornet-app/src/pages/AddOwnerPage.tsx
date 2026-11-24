import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
    Building2,
    CheckCircle2,
    ChevronLeft,
    Clock,
    FileCheck,
    FileText,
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
    value: string
    placeholder: string
    error?: string
    required?: boolean
    type?: string
    icon?: ReactNode
    maxLength?: number
    onChange: (value: string) => void
}

function FormField({
    id,
    label,
    value,
    placeholder,
    error,
    required = false,
    type = 'text',
    icon,
    maxLength,
    onChange,
}: FieldProps) {
    const fieldId = String(id)

    return (
        <div id={`field-${fieldId}`} className="min-w-0">
            <label
                htmlFor={fieldId}
                className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
                {label}
                {required && <span className="ml-1 text-rose-600">*</span>}
            </label>

            <div className="relative">
                {icon && (
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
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
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? `${fieldId}-error` : undefined}
                    onChange={(event) => onChange(event.target.value)}
                    className={`w-full rounded-xl border bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:ring-4 ${icon ? 'pl-10' : ''
                        } ${error
                            ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                            : 'border-slate-200 focus:border-rose-500 focus:ring-rose-100'
                        }`}
                />
            </div>

            {error && (
                <p
                    id={`${fieldId}-error`}
                    className="mt-1.5 text-xs font-medium text-red-600"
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
    onChange,
}: {
    id: keyof OwnerForm
    label: string
    value: string
    placeholder: string
    error?: string
    required?: boolean
    onChange: (value: string) => void
}) {
    const fieldId = String(id)

    return (
        <div id={`field-${fieldId}`} className="min-w-0">
            <label
                htmlFor={fieldId}
                className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
                {label}
                {required && <span className="ml-1 text-rose-600">*</span>}
            </label>

            <textarea
                id={fieldId}
                name={fieldId}
                rows={3}
                value={value}
                placeholder={placeholder}
                required={required}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? `${fieldId}-error` : undefined}
                onChange={(event) => onChange(event.target.value)}
                className={`w-full resize-y rounded-xl border bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:ring-4 ${error
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                    : 'border-slate-200 focus:border-rose-500 focus:ring-rose-100'
                    }`}
            />

            {error && (
                <p
                    id={`${fieldId}-error`}
                    className="mt-1.5 text-xs font-medium text-red-600"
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
                if (!previous.contactPersonName || previous.contactPersonName === previous.ownerName) {
                    updated.contactPersonName = value
                    updated.contact_person_name = value
                }
            }
            if (key === 'mobileNo' || key === 'contactPhone' || key === 'contact_phone') {
                updated.mobileNo = value
                updated.phone = value
                if (!previous.contactPhone || previous.contactPhone === previous.mobileNo) {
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
                if (!previous.businessEmail || previous.businessEmail === previous.email) {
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

    // Single unified form submit handler (no double submit!)
    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()

        if (isSubmitting) return

        setSubmitError('')

        const companyName = (form.businessName || form.companyName || '').trim()
        const businessName = companyName
        const ownerName = (form.ownerName || form.fullName || '').trim()
        const email = form.email.trim().toLowerCase()
        const mobileNo = form.mobileNo.replace(/\D/g, '')
        const contactPersonName = (form.contactPersonName || form.contact_person_name || ownerName).trim()
        const contactPhone = (form.contactPhone || form.contact_phone || mobileNo).replace(/\D/g, '')
        const businessEmail = (form.businessEmail || form.business_email || email).trim().toLowerCase()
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
                // Public Self-Registration -> POST /api/v1/owners/register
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
                // Super Admin creation flow via onSave (OwnerDetails)
                await onSave(currentForm)
                showToast(
                    `Owner "${currentForm.companyName}" created successfully!`,
                    'success',
                    'Owner Created Successfully',
                )
            } else {
                // Direct creation fallback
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

                        <div className="mt-6 rounded-xl bg-blue-50/80 border border-blue-200 p-4 text-xs text-blue-800 text-left">
                            <p className="font-semibold">What happens next?</p>
                            <p className="mt-1 text-blue-700 leading-relaxed">
                                Our platform administration will verify your tax & compliance documents (PAN and GST). Once approved, you will receive activation confirmation and access to the platform.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => navigate('/login')}
                            className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700 focus:outline-none focus:ring-4 focus:ring-rose-100 cursor-pointer"
                        >
                            Return to Login
                        </button>
                    </div>
                </div>
            </main>
        )
    }

    return (
        <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-5xl">
                {/* Header with back navigation */}
                <header className="mb-6">
                    <button
                        type="button"
                        onClick={handleBack}
                        disabled={isSubmitting}
                        className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-rose-600 disabled:opacity-50 cursor-pointer"
                    >
                        <ChevronLeft size={18} />
                        {onBack ? 'Back to owners' : (isPublicRegistration ? 'Back to Login' : 'Back to owners')}
                    </button>

                    <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
                            <Building2 size={24} />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                                {isPublicRegistration ? 'Register as Business Owner' : 'Create Business Owner'}
                            </h1>
                            <p className="mt-1 text-xs text-slate-500">
                                {isPublicRegistration
                                    ? 'Complete the form below to register your business on the Skornet platform'
                                    : 'Register a new business owner profile and platform administrator account'}
                            </p>
                        </div>
                    </div>
                </header>

                {submitError && (
                    <div
                        role="alert"
                        className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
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

                {/* SINGLE UNIFIED FORM (No double submit) */}
                <form onSubmit={handleSubmit} noValidate className="space-y-6">
                    {/* SECTION 1: OWNER / PERSONAL INFORMATION */}
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-7">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                                <User size={20} />
                            </div>
                            <div>
                                <h2 className="font-bold text-slate-900">
                                    Owner Account Information
                                </h2>
                                <p className="mt-0.5 text-xs text-slate-500">
                                    Primary owner identification and login email
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-3 sm:p-7">
                            <div>
                                <FormField
                                    id="ownerName"
                                    label="Full Name"
                                    value={form.ownerName}
                                    placeholder="Enter full name"
                                    error={errors.ownerName}
                                    required
                                    icon={<User size={17} />}
                                    onChange={(value) => updateField('ownerName', value)}
                                />
                            </div>

                            <div>
                                <FormField
                                    id="email"
                                    label="Email Address"
                                    value={form.email}
                                    placeholder="user@example.com"
                                    error={errors.email}
                                    required
                                    type="email"
                                    icon={<Mail size={17} />}
                                    onChange={(value) => updateField('email', value)}
                                />
                            </div>

                            <div>
                                <FormField
                                    id="mobileNo"
                                    label="Mobile / Phone Number"
                                    value={form.mobileNo}
                                    placeholder="10-digit mobile number"
                                    error={errors.mobileNo}
                                    required
                                    type="tel"
                                    maxLength={10}
                                    icon={<Smartphone size={17} />}
                                    onChange={(value) => handlePhoneChange('mobileNo', value)}
                                />
                            </div>
                        </div>
                    </section>

                    {/* SECTION 2: BUSINESS DETAILS & TAX COMPLIANCE */}
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-7">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                                <Building2 size={20} />
                            </div>
                            <div>
                                <h2 className="font-bold text-slate-900">Business & Location Details</h2>
                                <p className="mt-0.5 text-xs text-slate-500">
                                    Company registration, address, PAN, and GST information
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-2 sm:p-7">
                            <div className="sm:col-span-2">
                                <FormField
                                    id="companyName"
                                    label="Business / Company Name"
                                    value={form.companyName}
                                    placeholder="Enter registered business name"
                                    error={errors.companyName}
                                    required
                                    icon={<Building2 size={17} />}
                                    onChange={(value) => updateField('companyName', value)}
                                />
                            </div>

                            <div className="sm:col-span-2">
                                <FormTextArea
                                    id="registeredAddress"
                                    label="Registered Address"
                                    value={form.registeredAddress}
                                    placeholder="Enter complete business address"
                                    error={errors.registeredAddress}
                                    required
                                    onChange={(value) => updateField('registeredAddress', value)}
                                />
                            </div>

                            <FormField
                                id="city"
                                label="City"
                                value={form.city || ''}
                                placeholder="e.g. Tiruchirappalli"
                                error={errors.city}
                                required
                                icon={<MapPin size={17} />}
                                onChange={(value) => updateField('city', value)}
                            />

                            <FormField
                                id="state"
                                label="State"
                                value={form.state || ''}
                                placeholder="e.g. Tamil Nadu"
                                error={errors.state}
                                required
                                icon={<MapPin size={17} />}
                                onChange={(value) => updateField('state', value)}
                            />

                            <div className="sm:col-span-2">
                                <FormField
                                    id="postalCode"
                                    label="Postal Code (PIN Code)"
                                    value={form.postalCode || ''}
                                    placeholder="6-digit PIN code (e.g. 620018)"
                                    error={errors.postalCode}
                                    required
                                    maxLength={6}
                                    icon={<MapPin size={17} />}
                                    onChange={(value) =>
                                        updateField('postalCode', value.replace(/\D/g, ''))
                                    }
                                />
                            </div>

                            <FormField
                                id="panNo"
                                label="PAN Number"
                                value={form.panNo}
                                placeholder="ABCDE1234F"
                                error={errors.panNo}
                                required
                                maxLength={10}
                                icon={<FileText size={17} />}
                                onChange={(value) =>
                                    updateField('panNo', value.toUpperCase())
                                }
                            />

                            <FormField
                                id="gstNo"
                                label="GST Number"
                                value={form.gstNo}
                                placeholder="15-character GSTIN"
                                error={errors.gstNo}
                                required
                                maxLength={15}
                                icon={<FileCheck size={17} />}
                                onChange={(value) =>
                                    updateField('gstNo', value.toUpperCase())
                                }
                            />
                        </div>
                    </section>

                    {/* SECTION 3: OWNER CONTACT PERSON & COMMUNICATION */}
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-7">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                                <UserCheck size={20} />
                            </div>
                            <div>
                                <h2 className="font-bold text-slate-900">
                                    Owner Contact Person
                                </h2>
                                <p className="mt-0.5 text-xs text-slate-500">
                                    Communication channels and secondary contact numbers
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-2 sm:p-7">
                            <div className="sm:col-span-2">
                                <FormField
                                    id="contactPersonName"
                                    label="Contact Person Name"
                                    value={form.contactPersonName || form.ownerName}
                                    placeholder="Enter contact person's name"
                                    error={errors.contactPersonName}
                                    required
                                    icon={<UserCheck size={17} />}
                                    onChange={(value) => updateField('contactPersonName', value)}
                                />
                            </div>

                            <FormField
                                id="contactPhone"
                                label="Contact Phone"
                                value={form.contactPhone || form.mobileNo}
                                placeholder="10-digit mobile number"
                                error={errors.contactPhone}
                                required
                                type="tel"
                                maxLength={10}
                                icon={<Smartphone size={17} />}
                                onChange={(value) => handlePhoneChange('contactPhone', value)}
                            />

                            <FormField
                                id="businessEmail"
                                label="Business Email"
                                value={form.businessEmail || form.email}
                                placeholder="contact@company.com"
                                error={errors.businessEmail}
                                required
                                type="email"
                                icon={<Mail size={17} />}
                                onChange={(value) => updateField('businessEmail', value)}
                            />

                            <FormField
                                id="businessPhone"
                                label="Business Phone (Landline/Office)"
                                value={form.businessPhone || form.telephoneNo}
                                placeholder="0431-2456789 (optional)"
                                error={errors.businessPhone}
                                type="tel"
                                maxLength={15}
                                icon={<Phone size={17} />}
                                onChange={(value) => handlePhoneChange('businessPhone', value)}
                            />

                            <FormField
                                id="alternativePhone"
                                label="Alternative Phone Number"
                                value={form.alternativePhone}
                                placeholder="Alternative phone (optional)"
                                error={errors.alternativePhone}
                                type="tel"
                                maxLength={15}
                                icon={<PhoneCall size={17} />}
                                onChange={(value) =>
                                    handlePhoneChange('alternativePhone', value)
                                }
                            />
                        </div>
                    </section>

                    {/* SINGLE ACTION FOOTER */}
                    <footer className="flex flex-col-reverse gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                        <p className="text-xs text-slate-500">
                            <span className="text-rose-600">*</span> Required fields
                        </p>

                        <div className="flex flex-col-reverse gap-3 sm:flex-row">
                            <button
                                type="button"
                                onClick={handleBack}
                                disabled={isSubmitting}
                                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                            >
                                {isPublicRegistration ? 'Back to Login' : 'Cancel'}
                            </button>

                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-7 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700 focus:outline-none focus:ring-4 focus:ring-rose-100 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                            >
                                {isSubmitting ? (
                                    <>
                                        <LoaderCircle size={17} className="animate-spin" />
                                        <span>
                                            {isPublicRegistration
                                                ? 'Submitting Registration...'
                                                : 'Creating Owner...'}
                                        </span>
                                    </>
                                ) : (
                                    <>
                                        <CheckCircle2 size={17} />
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
        </main>
    )
}
