import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
    Building2,
    CheckCircle2,
    ChevronLeft,
    FileCheck,
    FileText,
    LoaderCircle,
    Mail,
    Phone,
    PhoneCall,
    Smartphone,
    User,
    UserCheck,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { emptyForm, validate, parseOwnerApiErrors } from '../utils/owner.validation'
import { createOwnerService } from '../services/owner.service'
import type {
    FormErrors,
    Owner,
    OwnerForm,
    OwnerCreateRequest,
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

    const [form, setForm] = useState<OwnerForm>({ ...emptyForm })
    const [errors, setErrors] = useState<FormErrors>({})
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [submitError, setSubmitError] = useState('')
    const [successMessage, setSuccessMessage] = useState('')

    const updateField = (key: keyof OwnerForm, value: string) => {
        setForm((previous) => {
            const updated: OwnerForm = { ...previous, [key]: value }

            if (key === 'companyName') updated.businessName = value
            if (key === 'ownerName') updated.fullName = value
            if (key === 'mobileNo') updated.phone = value
            if (key === 'telephoneNo') updated.businessPhone = value
            if (key === 'registeredAddress') updated.addressLine = value

            if (key === 'email' && !previous.username.trim()) {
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
        setSuccessMessage('')
    }

    const handleBack = () => {
        if (isSubmitting) return

        if (onBack) {
            onBack()
        } else {
            navigate('/login')
        }
    }

    const handlePhoneChange = (
        key: 'mobileNo' | 'telephoneNo' | 'alternativePhone',
        value: string,
    ) => {
        updateField(key, value.replace(/\D/g, ''))
    }

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()

        if (isSubmitting) return

        setSubmitError('')
        setSuccessMessage('')

        const validationErrors = validate(form, existing)
        setErrors(validationErrors)

        if (Object.keys(validationErrors).length > 0) {
            const firstErrorKey = Object.keys(validationErrors)[0]
            const field = document.getElementById(`field-${firstErrorKey}`)

            field?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            field?.querySelector<HTMLElement>('input, textarea, select')?.focus()
            return
        }

        const companyName = form.companyName.trim()
        const ownerName = form.ownerName.trim()
        const email = form.email.trim()
        const mobileNo = form.mobileNo.trim()
        const telephoneNo = form.telephoneNo.trim()
        const registeredAddress = form.registeredAddress.trim()

        const username =
            form.username.trim() ||
            email
                .split('@')[0]
                .toLowerCase()
                .replace(/[^a-z0-9.]/g, '') ||
            ownerName.toLowerCase().replace(/\s+/g, '.')

        const finalizedForm: OwnerForm = {
            ...form,
            companyName,
            businessName: companyName,
            registeredAddress,
            addressLine: registeredAddress,
            panNo: form.panNo.trim().toUpperCase(),
            gstNo: form.gstNo.trim().toUpperCase(),
            ownerName,
            fullName: ownerName,
            contactPersonName: form.contactPersonName.trim(),
            contactDetails: form.contactDetails.trim(),
            email,
            username,
            mobileNo,
            phone: mobileNo,
            telephoneNo,
            businessPhone: telephoneNo,
            alternativePhone: form.alternativePhone.trim(),
        }

        setIsSubmitting(true)

        try {
            if (onSave) {
                await onSave(finalizedForm)
            } else {
                const payload: OwnerCreateRequest = {
                    company_name: finalizedForm.companyName.trim(),
                    registered_address: finalizedForm.registeredAddress.trim(),
                    pan_no: finalizedForm.panNo.trim().toUpperCase(),
                    gst_no: finalizedForm.gstNo.trim().toUpperCase(),
                    owner_name: finalizedForm.ownerName.trim(),
                    contact_person_name: finalizedForm.contactPersonName.trim(),
                    contact_details: finalizedForm.contactDetails.trim(),
                    mobile_no: finalizedForm.mobileNo.trim(),
                    telephone_no: finalizedForm.telephoneNo.trim(),
                    alternative_phone_no: finalizedForm.alternativePhone.trim(),
                    email_id: finalizedForm.email.trim(),
                }

                const response = await createOwnerService(payload)
                setSuccessMessage(
                    response.message ||
                    `Owner ${finalizedForm.companyName} registered successfully.`,
                )
                window.setTimeout(() => navigate('/login'), 2000)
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

    return (
        <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-5xl">
                <header className="mb-6">
                    <button
                        type="button"
                        onClick={handleBack}
                        disabled={isSubmitting}
                        className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-rose-600 disabled:opacity-50"
                    >
                        <ChevronLeft size={18} />
                        Back to owners
                    </button>

                    <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
                            <Building2 size={24} />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                                Add Owner
                            </h1>
                            <p className="mt-1 text-sm text-slate-500">
                                Enter the company, owner, and contact information.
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

                {successMessage && (
                    <div
                        role="status"
                        className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
                    >
                        <CheckCircle2 size={18} />
                        {successMessage}
                    </div>
                )}

                <form onSubmit={handleSubmit} noValidate className="space-y-6">
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-7">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                                <Building2 size={20} />
                            </div>
                            <div>
                                <h2 className="font-bold text-slate-900">Business Details</h2>
                                <p className="mt-0.5 text-xs text-slate-500">
                                    Company registration and tax information
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-2 sm:p-7">
                            <div className="sm:col-span-2">
                                <FormField
                                    id="companyName"
                                    label="Company Name"
                                    value={form.companyName}
                                    placeholder="Enter company name"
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
                                    placeholder="Enter complete registered address"
                                    error={errors.registeredAddress}
                                    required
                                    onChange={(value) => updateField('registeredAddress', value)}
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

                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-7">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                                <UserCheck size={20} />
                            </div>
                            <div>
                                <h2 className="font-bold text-slate-900">
                                    Owner & Contact Details
                                </h2>
                                <p className="mt-0.5 text-xs text-slate-500">
                                    Primary owner and communication information
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-2 sm:p-7">
                            <FormField
                                id="ownerName"
                                label="Owner Name"
                                value={form.ownerName}
                                placeholder="Enter owner's full name"
                                error={errors.ownerName}
                                required
                                icon={<User size={17} />}
                                onChange={(value) => updateField('ownerName', value)}
                            />

                            <FormField
                                id="contactPersonName"
                                label="Contact Person Name"
                                value={form.contactPersonName}
                                placeholder="Enter contact person's name"
                                error={errors.contactPersonName}
                                required
                                icon={<UserCheck size={17} />}
                                onChange={(value) => updateField('contactPersonName', value)}
                            />

                            <FormField
                                id="email"
                                label="Email Address"
                                value={form.email}
                                placeholder="name@company.com"
                                error={errors.email}
                                required
                                type="email"
                                icon={<Mail size={17} />}
                                onChange={(value) => updateField('email', value)}
                            />

                            <FormField
                                id="mobileNo"
                                label="Mobile Number"
                                value={form.mobileNo}
                                placeholder="10-digit mobile number"
                                error={errors.mobileNo}
                                required
                                type="tel"
                                maxLength={10}
                                icon={<Smartphone size={17} />}
                                onChange={(value) => handlePhoneChange('mobileNo', value)}
                            />

                            <FormField
                                id="telephoneNo"
                                label="Telephone Number"
                                value={form.telephoneNo}
                                placeholder="Business telephone number"
                                error={errors.telephoneNo}
                                type="tel"
                                maxLength={15}
                                icon={<Phone size={17} />}
                                onChange={(value) => handlePhoneChange('telephoneNo', value)}
                            />

                            <FormField
                                id="alternativePhone"
                                label="Alternative Phone Number"
                                value={form.alternativePhone}
                                placeholder="Alternative phone number"
                                error={errors.alternativePhone}
                                type="tel"
                                maxLength={15}
                                icon={<PhoneCall size={17} />}
                                onChange={(value) =>
                                    handlePhoneChange('alternativePhone', value)
                                }
                            />

                            <div className="sm:col-span-2">
                                <FormTextArea
                                    id="contactDetails"
                                    label="Additional Contact Details"
                                    value={form.contactDetails}
                                    placeholder="Enter additional contact information (optional)"
                                    error={errors.contactDetails}
                                    onChange={(value) => updateField('contactDetails', value)}
                                />
                            </div>
                        </div>
                    </section>

                    <footer className="flex flex-col-reverse gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                        <p className="text-xs text-slate-500">
                            <span className="text-rose-600">*</span> Required fields
                        </p>

                        <div className="flex flex-col-reverse gap-3 sm:flex-row">
                            <button
                                type="button"
                                onClick={handleBack}
                                disabled={isSubmitting}
                                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700 focus:outline-none focus:ring-4 focus:ring-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {isSubmitting ? (
                                    <>
                                        <LoaderCircle size={17} className="animate-spin" />
                                        Registering...
                                    </>
                                ) : (
                                    <>
                                        <CheckCircle2 size={17} />
                                        Register Owner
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
