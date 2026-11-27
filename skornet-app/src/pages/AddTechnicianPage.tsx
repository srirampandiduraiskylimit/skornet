import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
    AlertCircle,
    ArrowLeft,
    Award,
    Briefcase,
    Building2,
    Check,
    CheckCircle2,
    Languages,
    LoaderCircle,
    Mail,
    MapPin,
    Phone,
    Plus,
    User,
    Wrench,
    X,
} from 'lucide-react'
import type { DocumentType, Gender, Specialization } from './technicianShared'
import { createUserService } from '../services/user.service'
import { resolveTechnicianRoleId } from '../services/role.service'
import {
    loadAllSkillsUnified,
    getSubSkillsService,
    type Skill,
    type SubSkill,
} from '../services/skill.service'
import Toast, { type ToastType } from '../components/Toast'
import type {
    CreateTechnicianPayload,
    Technician as ApiTechnician,
    TechnicianLanguage,
    TechnicianSkillGroup,
} from '../types/Technician.types'
import { createTechnicianService, registerPublicTechnician } from '../services/technician.service'

/* ------------------------------------------------------------------ */
/* Types                                                              */
/* ------------------------------------------------------------------ */

export type TechnicianForm = {
    // Step 1: User Account Details
    fullName: string
    email: string
    phone: string
    userId?: string

    // Step 2: Professional & Employment Details
    employeeCode: string
    employmentType: string // permanent | contract | part_time | freelance
    joiningDate: string
    contractStartDate: string
    contractEndDate: string
    currentSalary: string
    previousSalary: string
    expectedSalary: string
    contractAmount: string
    paymentType: string // monthly | weekly | hourly | per_job
    availabilityStatus: string // available | on_job | unavailable | inactive

    // Personal & Family Details
    fatherName: string
    motherName: string
    maritalStatus: string // single | married | divorced | widowed
    dateOfBirth: string
    gender: Gender | string

    // Address & Location Details
    address: string
    city: string
    state: string
    postalCode: string

    // Experience
    experienceYears: string
    previousCompanyName: string
    previousCompanyContactNo: string
    reasonForExit: string

    // Skills & Languages
    skills: TechnicianSkillGroup[]
    languages: TechnicianLanguage[]
    specializations: Specialization[]

    // System
    ownerId?: string
    username: string
    isActive: boolean
    isAvailable: boolean
    addressLine?: string
    remarks?: string
    pincode?: string
}

export type DocDraft = {
    key: string
    documentType: DocumentType
    documentNumber: string
    file: File | null
}

const COMMON_LANGUAGES = ['Tamil', 'English', 'Hindi', 'Telugu', 'Malayalam', 'Kannada']
const PROFICIENCY_OPTIONS = [
    { value: 'native', label: 'Native' },
    { value: 'fluent', label: 'Fluent' },
    { value: 'intermediate', label: 'Intermediate' },
    { value: 'basic', label: 'Basic' },
]

export default function AddTechnicianPage({
    existingUsernames: _existingUsernames = [],
    asModal = false,
    onCancel,
    onSave,
    isPublicRegistration = false,
}: {
    owner?: unknown
    owners?: unknown[]
    existingUsernames?: string[]
    asModal?: boolean
    onCancel?: () => void
    onSave?: (form: TechnicianForm, documents: DocDraft[], created?: ApiTechnician) => void | Promise<void>
    isPublicRegistration?: boolean
}) {
    const navigate = useNavigate()
    const location = useLocation()
    const isPublic = isPublicRegistration || location.pathname.includes('register-technician') || location.pathname.includes('register/technician')

    const handleCancel = () => {
        if (onCancel) {
            onCancel()
        } else {
            navigate('/login')
        }
    }

    const [createdUserId, setCreatedUserId] = useState<string>('')
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [generalError, setGeneralError] = useState<string | null>(null)
    const [toast, setToast] = useState<{ message: string; type?: ToastType; title?: string } | null>(null)

    // Form state
    const [form, setForm] = useState<TechnicianForm>(() => {
        return {
            fullName: '',
            email: '',
            phone: '',
            userId: '',

            employeeCode: '',
            employmentType: 'permanent',
            joiningDate: '',
            contractStartDate: '',
            contractEndDate: '',
            currentSalary: '',
            previousSalary: '',
            expectedSalary: '',
            contractAmount: '',
            paymentType: 'monthly',
            availabilityStatus: 'available',

            fatherName: '',
            motherName: '',
            maritalStatus: 'single',
            dateOfBirth: '',
            gender: 'Male',

            address: '',
            city: '',
            state: '',
            postalCode: '',

            experienceYears: '',
            previousCompanyName: '',
            previousCompanyContactNo: '',
            reasonForExit: '',

            skills: [],
            languages: [],
            specializations: [],

            ownerId: '',
            username: '',
            isActive: true,
            isAvailable: true,
        }
    })

    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

    // Skills & Sub-skills state
    // "ui wise dont show workcategies side of things otherwise skkills and subskills show"
    const [availableSkills, setAvailableSkills] = useState<Skill[]>([])
    const [loadingSkills, setLoadingSkills] = useState(false)
    const [selectedSkillIds, setSelectedSkillIds] = useState<Set<string>>(new Set())
    const [subSkillsMap, setSubSkillsMap] = useState<Record<string, SubSkill[]>>({})
    const [loadingSubSkills, setLoadingSubSkills] = useState<Record<string, boolean>>({})
    const [selectedSubSkillIds, setSelectedSubSkillIds] = useState<Record<string, Set<string>>>({})

    // Custom language input
    const [customLanguage, setCustomLanguage] = useState('')
    const [customProficiency, setCustomProficiency] = useState('fluent')

    const topRef = useRef<HTMLDivElement>(null)

    // Load available skills on mount without showing categories
    useEffect(() => {
        let mounted = true
        setLoadingSkills(true)
        loadAllSkillsUnified()
            .then((skills) => {
                if (mounted && skills.length > 0) {
                    setAvailableSkills(skills)
                }
            })
            .finally(() => {
                if (mounted) setLoadingSkills(false)
            })
        return () => {
            mounted = false
        }
    }, [])

    const showToast = (message: string, type: ToastType = 'success', title = 'Success') => {
        setToast({ message, type, title })
    }

    const updateField = (key: keyof TechnicianForm, val: any) => {
        setForm((prev) => ({ ...prev, [key]: val }))
        if (fieldErrors[key]) {
            setFieldErrors((prev) => {
                const next = { ...prev }
                delete next[key]
                return next
            })
        }
        setGeneralError(null)
    }

    // Toggle skill selection and fetch its sub-skills
    const handleToggleSkill = async (skill: Skill) => {
        const nextSet = new Set(selectedSkillIds)
        if (nextSet.has(skill.id)) {
            nextSet.delete(skill.id)
            setSelectedSkillIds(nextSet)
        } else {
            nextSet.add(skill.id)
            setSelectedSkillIds(nextSet)

            // If sub-skills not yet fetched for this skill, fetch them
            if (!subSkillsMap[skill.id] && !loadingSubSkills[skill.id]) {
                setLoadingSubSkills((prev) => ({ ...prev, [skill.id]: true }))
                try {
                    const subs = await getSubSkillsService(skill.id)
                    setSubSkillsMap((prev) => ({ ...prev, [skill.id]: subs }))
                    // Leave sub-skills unselected so the user can check desired options
                    if (subs.length > 0) {
                        setSelectedSubSkillIds((prev) => ({
                            ...prev,
                            [skill.id]: new Set(),
                        }))
                    }
                } finally {
                    setLoadingSubSkills((prev) => ({ ...prev, [skill.id]: false }))
                }
            }
        }
    }

    // Toggle sub-skill selection
    const handleToggleSubSkill = (skillId: string, subSkillId: string) => {
        setSelectedSubSkillIds((prev) => {
            const currentSubSet = new Set(prev[skillId] ?? [])
            if (currentSubSet.has(subSkillId)) {
                currentSubSet.delete(subSkillId)
            } else {
                currentSubSet.add(subSkillId)
            }
            return { ...prev, [skillId]: currentSubSet }
        })
    }

    // Select/deselect all sub-skills for a skill
    const handleToggleAllSubSkills = (skillId: string) => {
        const subs = subSkillsMap[skillId] ?? []
        const currentSelected = selectedSubSkillIds[skillId] ?? new Set()
        const allSelected = subs.length > 0 && currentSelected.size === subs.length

        setSelectedSubSkillIds((prev) => ({
            ...prev,
            [skillId]: allSelected ? new Set() : new Set(subs.map((s) => s.id)),
        }))
    }

    // Languages handlers
    const handleAddLanguage = (name: string, proficiency: string) => {
        const trimmed = name.trim()
        if (!trimmed) return
        if (form.languages.some((l) => l.name.toLowerCase() === trimmed.toLowerCase())) {
            return
        }
        setForm((prev) => ({
            ...prev,
            languages: [...prev.languages, { name: trimmed, proficiency }],
        }))
    }

    const handleRemoveLanguage = (name: string) => {
        setForm((prev) => ({
            ...prev,
            languages: prev.languages.filter((l) => l.name.toLowerCase() !== name.toLowerCase()),
        }))
    }

    const handleUpdateLanguageProficiency = (name: string, proficiency: string) => {
        setForm((prev) => ({
            ...prev,
            languages: prev.languages.map((l) =>
                l.name.toLowerCase() === name.toLowerCase() ? { ...l, proficiency } : l,
            ),
        }))
    }

    /* ------------------------------------------------------------------ */
    /* Form Validation                                                    */
    /* ------------------------------------------------------------------ */
    const validate = (): Record<string, string> => {
        const errors: Record<string, string> = {}
        if (!form.fullName.trim()) errors.fullName = 'Full Name is required'

        const cleanPhone = form.phone.replace(/\D/g, '')
        if (!cleanPhone) {
            errors.phone = 'Mobile Number is required'
        } else if (cleanPhone.length !== 10) {
            errors.phone = 'Enter a valid 10-digit mobile number'
        }

        if (!form.email.trim()) {
            errors.email = 'Email address is required'
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
            errors.email = 'Enter a valid email address'
        }

        if (!form.dateOfBirth) errors.dateOfBirth = 'Date of birth is required'
        if (!form.address.trim()) errors.address = 'Street Address is required'
        if (!form.city.trim()) errors.city = 'City is required'
        if (!form.postalCode.trim()) errors.postalCode = 'Postal code is required'

        return errors
    }

    /* ------------------------------------------------------------------ */
    /* Single Form Submit Method (Creates User + Technician)             */
    /* ------------------------------------------------------------------ */
    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault()
        if (isSubmitting) return

        const errors = validate()
        setFieldErrors(errors)
        if (Object.keys(errors).length > 0) {
            topRef.current?.scrollIntoView({ behavior: 'smooth' })
            return
        }

        setFieldErrors({})
        setIsSubmitting(true)
        setGeneralError(null)

        try {
            // Step 1: Create User Account (if not already created in an earlier attempt)
            let userId = createdUserId || form.userId
            if (!userId) {
                const cleanPhone = form.phone.replace(/\D/g, '')
                const technicianRoleId = await resolveTechnicianRoleId()
                const userResponse = await createUserService({
                    full_name: form.fullName.trim(),
                    email: form.email.trim(),
                    phone: cleanPhone,
                    role_id: technicianRoleId,
                })

                userId = String(
                    userResponse.id ??
                    (userResponse as Record<string, unknown>).user_id ??
                    ((userResponse as Record<string, unknown>).user as Record<string, unknown>)?.id ??
                    '',
                )

                if (!userId) {
                    throw new Error('User creation succeeded but no User ID was returned.')
                }

                setCreatedUserId(userId)
                setForm((prev) => ({
                    ...prev,
                    userId,
                    username: prev.email.split('@')[0].toLowerCase().replace(/[^a-z0-9.]/g, ''),
                }))
            }

            // Step 2: Format selected skills into category_id -> skills -> sub_skills groups
            const skillGroupMap = new Map<string, Array<{ skill_id: string; sub_skills: string[] }>>()
            selectedSkillIds.forEach((skillId) => {
                const skillObj = availableSkills.find((s) => s.id === skillId)
                const catId = skillObj?.category_id || 'category_general'
                if (!skillGroupMap.has(catId)) {
                    skillGroupMap.set(catId, [])
                }
                const chosenSubs = Array.from(selectedSubSkillIds[skillId] ?? [])
                skillGroupMap.get(catId)!.push({
                    skill_id: skillId,
                    sub_skills: chosenSubs,
                })
            })

            const formattedSkills: TechnicianSkillGroup[] = Array.from(skillGroupMap.entries()).map(
                ([category_id, skills]) => ({
                    category_id,
                    skills,
                }),
            )

            // Step 3: Build CreateTechnicianPayload
            const payload: CreateTechnicianPayload = {
                user_id: userId,
                employee_code: form.employeeCode.trim() || undefined,
                father_name: form.fatherName.trim() || undefined,
                mother_name: form.motherName.trim() || undefined,
                marital_status: form.maritalStatus || 'single',
                date_of_birth: form.dateOfBirth || null,
                address: form.address.trim() || undefined,
                city: form.city.trim() || undefined,
                state: form.state.trim() || undefined,
                postal_code: form.postalCode.trim() || undefined,
                employment_type: form.employmentType || 'permanent',
                joining_date: form.joiningDate || new Date().toISOString().split('T')[0],
                contract_start_date: form.employmentType === 'contract' && form.contractStartDate ? form.contractStartDate : null,
                contract_end_date: form.employmentType === 'contract' && form.contractEndDate ? form.contractEndDate : null,
                current_salary: form.currentSalary !== '' ? Number(form.currentSalary) : 0,
                previous_salary: form.previousSalary !== '' ? Number(form.previousSalary) : 0,
                expected_salary: form.expectedSalary !== '' ? Number(form.expectedSalary) : 0,
                contract_amount: form.contractAmount !== '' ? Number(form.contractAmount) : 0,
                payment_type: form.paymentType || 'monthly',
                previous_company_name: form.previousCompanyName.trim() || undefined,
                previous_company_contact_no: form.previousCompanyContactNo.trim() || undefined,
                reason_for_exit: form.reasonForExit.trim() || undefined,
                experience_years: form.experienceYears !== '' ? Number(form.experienceYears) : 0,
                skills: formattedSkills,
                languages: form.languages,
                availability_status: form.availabilityStatus || 'available',
            }

            // Step 4: Create Technician Profile
            const created = isPublic
                ? await registerPublicTechnician(payload)
                : await createTechnicianService(payload)
            showToast(`Technician "${form.fullName}" registered successfully!`, 'success', 'Technician Registered')

            if (onSave) {
                await onSave(
                    {
                        ...form,
                        userId,
                        username: form.email.split('@')[0].toLowerCase().replace(/[^a-z0-9.]/g, ''),
                    },
                    [],
                    created,
                )
            } else {
                navigate('/login')
            }
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Failed to register technician'
            setGeneralError(msg)
            const lowerMsg = msg.toLowerCase()
            if (lowerMsg.includes('email')) {
                setFieldErrors((prev) => ({ ...prev, email: msg }))
            } else if (lowerMsg.includes('phone') || lowerMsg.includes('mobile')) {
                setFieldErrors((prev) => ({ ...prev, phone: msg }))
            }
            topRef.current?.scrollIntoView({ behavior: 'smooth' })
        } finally {
            setIsSubmitting(false)
        }
    }

    const content = (
        <div className="w-full space-y-6">
            {toast && (
                <Toast
                    message={toast.message}
                    type={toast.type}
                    title={toast.title}
                    onClose={() => setToast(null)}
                />
            )}

            <div ref={topRef} />

            {/* Top Back Link (Title & Subtitle live in global Navbar when inside MainLayout) */}
            <div className="flex items-center justify-between">
                <button
                    type="button"
                    onClick={handleCancel}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-primary cursor-pointer"
                >
                    <ArrowLeft size={14} />
                    <span>{isPublic ? 'Back to Login' : 'Back to Technicians'}</span>
                </button>
            </div>

            {isPublic && (
                <div className="border-b border-border/70 pb-4">
                    <h1 className="text-xl font-extrabold tracking-tight text-text sm:text-2xl">
                        Register Field Technician
                    </h1>
                    <p className="mt-0.5 text-xs text-muted">
                        Complete user account credentials, employment details, trade skills, and service coverage in one form.
                    </p>
                </div>
            )}

            {/* Error Banner */}
            {generalError && (
                <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs font-semibold text-rose-800">
                    <AlertCircle size={16} className="text-rose-600 shrink-0" />
                    <span>{generalError}</span>
                </div>
            )}

            {/* Unified Single Form */}
            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
                {/* ============================================================= */}
                {/* SECTION 1: USER ACCOUNT DETAILS                               */}
                {/* ============================================================= */}
                <div className="rounded-2xl border border-border bg-surface p-5 sm:p-7 shadow-xs">
                    <div className="flex items-center gap-2.5 border-b border-border/70 pb-3 mb-5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-light text-primary">
                            <User size={16} />
                        </div>
                        <div>
                            <h2 className="text-sm font-bold text-text">Technician User Account</h2>
                            <p className="text-[11px] text-muted">
                                A user account will be created under the Technician role for app login and job dispatch.
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        {/* Full Name */}
                        <div className="sm:col-span-2">
                            <label className="block text-xs font-semibold text-text mb-1">
                                Full Name <span className="text-primary">*</span>
                            </label>
                            <div className="relative">
                                <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                                <input
                                    type="text"
                                    required
                                    value={form.fullName}
                                    onChange={(e) => updateField('fullName', e.target.value)}
                                    placeholder="e.g. Ramesh Kumar"
                                    className={`w-full rounded-xl border bg-surface pl-9 pr-3.5 py-2.5 text-xs font-semibold text-text outline-none transition focus:ring-2 ${fieldErrors.fullName
                                        ? 'border-rose-400 focus:ring-rose-200'
                                        : 'border-border focus:border-primary focus:ring-primary/20'
                                        }`}
                                />
                            </div>
                            {fieldErrors.fullName && (
                                <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.fullName}</p>
                            )}
                        </div>

                        {/* Email */}
                        <div>
                            <label className="block text-xs font-semibold text-text mb-1">
                                Email Address <span className="text-primary">*</span>
                            </label>
                            <div className="relative">
                                <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                                <input
                                    type="email"
                                    required
                                    value={form.email}
                                    onChange={(e) => updateField('email', e.target.value)}
                                    placeholder="e.g. ramesh.kumar@example.com"
                                    className={`w-full rounded-xl border bg-surface pl-9 pr-3.5 py-2.5 text-xs font-semibold text-text outline-none transition focus:ring-2 ${fieldErrors.email
                                        ? 'border-rose-400 focus:ring-rose-200'
                                        : 'border-border focus:border-primary focus:ring-primary/20'
                                        }`}
                                />
                            </div>
                            {fieldErrors.email && (
                                <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.email}</p>
                            )}
                        </div>

                        {/* Mobile Phone */}
                        <div>
                            <label className="block text-xs font-semibold text-text mb-1">
                                Mobile Number (10 digits) <span className="text-primary">*</span>
                            </label>
                            <div className="relative">
                                <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                                <input
                                    type="tel"
                                    required
                                    maxLength={10}
                                    value={form.phone}
                                    onChange={(e) => updateField('phone', e.target.value.replace(/\D/g, '').slice(0, 10))}
                                    placeholder="e.g. 9876543210"
                                    className={`w-full rounded-xl border bg-surface pl-9 pr-3.5 py-2.5 text-xs font-semibold text-text outline-none transition focus:ring-2 ${fieldErrors.phone
                                        ? 'border-rose-400 focus:ring-rose-200'
                                        : 'border-border focus:border-primary focus:ring-primary/20'
                                        }`}
                                />
                            </div>
                            {fieldErrors.phone && (
                                <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.phone}</p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Section 2: Employment & Compensation */}
                <div className="rounded-2xl border border-border bg-surface p-5 sm:p-7 shadow-xs space-y-4">
                    <div className="flex items-center gap-2 border-b border-border/70 pb-3">
                        <Briefcase size={16} className="text-primary" />
                        <h2 className="text-sm font-bold text-text">Employment & Compensation</h2>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        {/* Employee Code */}
                        <div>
                            <label className="block text-xs font-semibold text-text mb-1">Employee Code</label>
                            <input
                                type="text"
                                value={form.employeeCode}
                                onChange={(e) => updateField('employeeCode', e.target.value)}
                                placeholder="e.g. TECH001"
                                className="w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-text outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
                            />
                        </div>

                        {/* Employment Type */}
                        <div>
                            <label className="block text-xs font-semibold text-text mb-1">Employment Type</label>
                            <select
                                value={form.employmentType}
                                onChange={(e) => updateField('employmentType', e.target.value)}
                                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
                            >
                                <option value="permanent">Permanent</option>
                                <option value="contract">Contract</option>
                                <option value="part_time">Part Time</option>
                                <option value="freelance">Freelance</option>
                            </select>
                        </div>

                        {/* Joining Date */}
                        <div>
                            <label className="block text-xs font-semibold text-text mb-1">Joining Date</label>
                            <input
                                type="date"
                                value={form.joiningDate}
                                onChange={(e) => updateField('joiningDate', e.target.value)}
                                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
                            />
                        </div>

                        {/* Contract dates if contract type */}
                        {form.employmentType === 'contract' && (
                            <>
                                <div>
                                    <label className="block text-xs font-semibold text-text mb-1">Contract Start</label>
                                    <input
                                        type="date"
                                        value={form.contractStartDate}
                                        onChange={(e) => updateField('contractStartDate', e.target.value)}
                                        className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-text mb-1">Contract End</label>
                                    <input
                                        type="date"
                                        value={form.contractEndDate}
                                        onChange={(e) => updateField('contractEndDate', e.target.value)}
                                        className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-text mb-1">Contract Amount (₹)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        value={form.contractAmount}
                                        onChange={(e) => updateField('contractAmount', e.target.value)}
                                        placeholder="e.g. 150000"
                                        className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
                                    />
                                </div>
                            </>
                        )}

                        {/* Current Salary */}
                        <div>
                            <label className="block text-xs font-semibold text-text mb-1">Current Salary (₹)</label>
                            <input
                                type="number"
                                min={0}
                                value={form.currentSalary}
                                onChange={(e) => updateField('currentSalary', e.target.value)}
                                placeholder="e.g. 25000"
                                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
                            />
                        </div>

                        {/* Expected Salary */}
                        <div>
                            <label className="block text-xs font-semibold text-text mb-1">Expected Salary (₹)</label>
                            <input
                                type="number"
                                min={0}
                                value={form.expectedSalary}
                                onChange={(e) => updateField('expectedSalary', e.target.value)}
                                placeholder="e.g. 30000"
                                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
                            />
                        </div>

                        {/* Payment Type */}
                        <div>
                            <label className="block text-xs font-semibold text-text mb-1">Payment Schedule</label>
                            <select
                                value={form.paymentType}
                                onChange={(e) => updateField('paymentType', e.target.value)}
                                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
                            >
                                <option value="monthly">Monthly</option>
                                <option value="weekly">Weekly</option>
                                <option value="hourly">Hourly</option>
                                <option value="per_job">Per Job</option>
                            </select>
                        </div>

                        {/* Availability Status */}
                        <div>
                            <label className="block text-xs font-semibold text-text mb-1">Initial Availability</label>
                            <select
                                value={form.availabilityStatus}
                                onChange={(e) => updateField('availabilityStatus', e.target.value)}
                                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
                            >
                                <option value="available">Available for Dispatch</option>
                                <option value="on_job">On a Job</option>
                                <option value="unavailable">Unavailable</option>
                                <option value="inactive">Inactive</option>
                            </select>
                        </div>

                        {/* Experience Years */}
                        <div>
                            <label className="block text-xs font-semibold text-text mb-1">Years of Experience</label>
                            <input
                                type="number"
                                min={0}
                                max={50}
                                value={form.experienceYears}
                                onChange={(e) => updateField('experienceYears', e.target.value)}
                                placeholder="e.g. 3"
                                className="w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-text outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
                            />
                        </div>
                    </div>
                </div>

                {/* Section 2: Skills & Sub-skills (NO Work Categories shown in UI) */}
                <div className="rounded-2xl border border-border bg-surface p-5 sm:p-7 shadow-xs space-y-4">
                    <div className="flex items-center justify-between border-b border-border/70 pb-3">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <Award size={16} />
                            </div>
                            <div>
                                <h2 className="text-sm font-bold text-text">Skills & Sub-skills</h2>
                                <p className="text-[11px] text-muted">
                                    Select professional trade skills and granular sub-skills for technician certification.
                                </p>
                            </div>
                        </div>
                        <span className="rounded-full bg-primary-light px-2.5 py-0.5 text-xs font-bold text-primary">
                            {selectedSkillIds.size} Skill{selectedSkillIds.size === 1 ? '' : 's'} Selected
                        </span>
                    </div>

                    {loadingSkills ? (
                        <div className="flex items-center justify-center py-8 text-xs text-muted gap-2">
                            <LoaderCircle size={16} className="animate-spin text-primary" />
                            <span>Loading skills catalog...</span>
                        </div>
                    ) : availableSkills.length > 0 ? (
                        <div className="space-y-4">
                            {/* Grid of skills */}
                            <div className="flex flex-wrap gap-2">
                                {availableSkills.map((skill) => {
                                    const isSelected = selectedSkillIds.has(skill.id)
                                    return (
                                        <button
                                            key={skill.id}
                                            type="button"
                                            onClick={() => handleToggleSkill(skill)}
                                            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                                                isSelected
                                                    ? 'bg-primary text-white shadow-xs ring-2 ring-primary/30'
                                                    : 'border border-border bg-neutral-light/50 text-text hover:border-primary/40 hover:bg-neutral-light'
                                            }`}
                                        >
                                            {isSelected ? (
                                                <Check size={13} strokeWidth={2.8} />
                                            ) : (
                                                <Plus size={13} className="text-muted" />
                                            )}
                                            <span>{skill.name}</span>
                                        </button>
                                    )
                                })}
                            </div>

                            {/* Granular sub-skills for each selected skill */}
                            {Array.from(selectedSkillIds).map((skillId) => {
                                const skillObj = availableSkills.find((s) => s.id === skillId)
                                if (!skillObj) return null
                                const subs = subSkillsMap[skillId] ?? []
                                const loadingSubs = loadingSubSkills[skillId]
                                const selectedSubs = selectedSubSkillIds[skillId] ?? new Set()

                                return (
                                    <div
                                        key={skillId}
                                        className="rounded-xl border border-primary/20 bg-primary-light/10 p-3.5 space-y-2.5 transition"
                                    >
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <Wrench size={13} className="text-primary" />
                                                <span className="text-xs font-bold text-text">
                                                    Sub-skills for {skillObj.name}
                                                </span>
                                                <span className="rounded bg-primary-light px-2 py-0.5 text-[10px] font-bold text-primary">
                                                    {selectedSubs.size} / {subs.length} selected
                                                </span>
                                            </div>

                                            {subs.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleAllSubSkills(skillId)}
                                                    className="text-[11px] font-bold text-primary hover:underline cursor-pointer"
                                                >
                                                    {selectedSubs.size === subs.length ? 'Deselect All' : 'Select All'}
                                                </button>
                                            )}
                                        </div>

                                        {loadingSubs ? (
                                            <div className="flex items-center gap-2 text-xs text-muted py-1">
                                                <LoaderCircle size={13} className="animate-spin text-primary" />
                                                <span>Fetching sub-skills...</span>
                                            </div>
                                        ) : subs.length > 0 ? (
                                            <div className="flex flex-wrap gap-2 pt-1">
                                                {subs.map((sub) => {
                                                    const isSubSelected = selectedSubs.has(sub.id)
                                                    return (
                                                        <button
                                                            key={sub.id}
                                                            type="button"
                                                            onClick={() => handleToggleSubSkill(skillId, sub.id)}
                                                            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                                                                isSubSelected
                                                                    ? 'bg-primary text-white shadow-2xs'
                                                                    : 'border border-border bg-surface text-muted hover:text-text'
                                                            }`}
                                                        >
                                                            <input
                                                                type="checkbox"
                                                                checked={isSubSelected}
                                                                readOnly
                                                                className="h-3 w-3 rounded text-primary pointer-events-none"
                                                            />
                                                            <span>{sub.name}</span>
                                                        </button>
                                                    )
                                                })}
                                            </div>
                                        ) : (
                                            <p className="text-[11px] text-muted italic">
                                                No granular sub-skills registered under this skill. Base specialization applies.
                                            </p>
                                        )}
                                    </div>
                                )
                            })}
                        </div>
                    ) : (
                        <div className="rounded-xl border border-dashed border-border p-4 text-center">
                            <p className="text-xs text-muted mb-2">No skills returned from API yet.</p>
                            <span className="text-[11px] text-muted">
                                Default general service capabilities will be assigned.
                            </span>
                        </div>
                    )}
                </div>

                {/* Section 3: Languages Known */}
                <div className="rounded-2xl border border-border bg-surface p-5 sm:p-7 shadow-xs space-y-4">
                    <div className="flex items-center justify-between border-b border-border/70 pb-3">
                        <div className="flex items-center gap-2">
                            <Languages size={16} className="text-primary" />
                            <h2 className="text-sm font-bold text-text">Languages & Proficiency</h2>
                        </div>
                    </div>

                    {/* Current selected languages */}
                    {form.languages.length > 0 ? (
                        <div className="space-y-2">
                            {form.languages.map((lang) => (
                                <div
                                    key={lang.name}
                                    className="flex items-center justify-between rounded-xl border border-border bg-neutral-light/30 px-3.5 py-2"
                                >
                                    <span className="text-xs font-bold text-text">{lang.name}</span>
                                    <div className="flex items-center gap-2">
                                        <select
                                            value={lang.proficiency}
                                            onChange={(e) => handleUpdateLanguageProficiency(lang.name, e.target.value)}
                                            className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-text outline-none"
                                        >
                                            {PROFICIENCY_OPTIONS.map((opt) => (
                                                <option key={opt.value} value={opt.value}>
                                                    {opt.label}
                                                </option>
                                            ))}
                                        </select>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveLanguage(lang.name)}
                                            className="text-muted hover:text-rose-600 transition"
                                            title="Remove language"
                                        >
                                            <X size={14} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-xs text-muted italic">No languages added yet. Click a language below to add.</p>
                    )}

                    {/* Quick add common languages */}
                    <div>
                        <span className="block text-[11px] font-bold text-muted uppercase tracking-wider mb-2">
                            Quick Add Common Languages
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                            {COMMON_LANGUAGES.map((name) => {
                                const exists = form.languages.some((l) => l.name.toLowerCase() === name.toLowerCase())
                                if (exists) return null
                                return (
                                    <button
                                        key={name}
                                        type="button"
                                        onClick={() => handleAddLanguage(name, 'intermediate')}
                                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-text hover:bg-neutral-light transition"
                                    >
                                        <Plus size={12} />
                                        <span>{name}</span>
                                    </button>
                                )
                            })}
                        </div>
                    </div>

                    {/* Custom language input */}
                    <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center">
                        <input
                            type="text"
                            value={customLanguage}
                            onChange={(e) => setCustomLanguage(e.target.value)}
                            placeholder="Other language name..."
                            className="h-10 flex-1 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                        />
                        <select
                            value={customProficiency}
                            onChange={(e) => setCustomProficiency(e.target.value)}
                            aria-label="Language proficiency"
                            className="h-10 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                        >
                            {PROFICIENCY_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                </option>
                            ))}
                        </select>
                        <button
                            type="button"
                            onClick={() => {
                                if (customLanguage.trim()) {
                                    handleAddLanguage(customLanguage, customProficiency)
                                    setCustomLanguage('')
                                }
                            }}
                            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-primary/30 bg-primary-light/60 px-4 text-xs font-bold text-primary hover:bg-primary hover:text-white transition cursor-pointer"
                        >
                            <Plus size={14} />
                            <span>Add</span>
                        </button>
                    </div>
                </div>

                {/* Section 4: Personal, Family & Address */}
                <div className="rounded-2xl border border-border bg-surface p-5 sm:p-7 shadow-xs space-y-4">
                    <div className="flex items-center gap-2 border-b border-border/70 pb-3">
                        <MapPin size={16} className="text-primary" />
                        <h2 className="text-sm font-bold text-text">Personal & Address Details</h2>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {/* Father's Name */}
                        <div>
                            <label className="block text-xs font-semibold text-text mb-1">Father's Name</label>
                            <input
                                type="text"
                                value={form.fatherName}
                                onChange={(e) => updateField('fatherName', e.target.value)}
                                placeholder="e.g. Ramesh Kumar"
                                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text outline-none focus:border-primary"
                            />
                        </div>

                        {/* Mother's Name */}
                        <div>
                            <label className="block text-xs font-semibold text-text mb-1">Mother's Name</label>
                            <input
                                type="text"
                                value={form.motherName}
                                onChange={(e) => updateField('motherName', e.target.value)}
                                placeholder="e.g. Lakshmi"
                                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text outline-none focus:border-primary"
                            />
                        </div>

                        {/* Marital Status */}
                        <div>
                            <label className="block text-xs font-semibold text-text mb-1">Marital Status</label>
                            <select
                                value={form.maritalStatus}
                                onChange={(e) => updateField('maritalStatus', e.target.value)}
                                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text outline-none focus:border-primary"
                            >
                                <option value="single">Single</option>
                                <option value="married">Married</option>
                                <option value="divorced">Divorced</option>
                                <option value="widowed">Widowed</option>
                            </select>
                        </div>

                        {/* Date of Birth */}
                        <div>
                            <label className="block text-xs font-semibold text-text mb-1">
                                Date of Birth <span className="text-primary">*</span>
                            </label>
                            <input
                                type="date"
                                required
                                value={form.dateOfBirth}
                                onChange={(e) => updateField('dateOfBirth', e.target.value)}
                                className={`w-full rounded-xl border bg-surface px-3 py-2 text-xs font-semibold text-text outline-none ${fieldErrors.dateOfBirth ? 'border-rose-400' : 'border-border focus:border-primary'
                                    }`}
                            />
                        </div>

                        {/* Address */}
                        <div className="sm:col-span-2">
                            <label className="block text-xs font-semibold text-text mb-1">
                                Street Address / Door No <span className="text-primary">*</span>
                            </label>
                            <textarea
                                rows={2}
                                required
                                value={form.address}
                                onChange={(e) => updateField('address', e.target.value)}
                                placeholder="e.g. 12, Gandhi Street, Thillai Nagar"
                                className={`w-full resize-y rounded-xl border bg-surface px-3.5 py-2.5 text-xs font-semibold text-text outline-none transition focus:ring-2 ${
                                    fieldErrors.address
                                        ? 'border-rose-400 focus:ring-rose-200'
                                        : 'border-border focus:border-primary focus:ring-primary/20'
                                }`}
                            />
                            {fieldErrors.address && (
                                <p className="mt-1 text-[11px] font-medium text-rose-600">
                                    {fieldErrors.address}
                                </p>
                            )}
                        </div>

                        {/* City */}
                        <div>
                            <label className="block text-xs font-semibold text-text mb-1">
                                City <span className="text-primary">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                value={form.city}
                                onChange={(e) => updateField('city', e.target.value)}
                                placeholder="e.g. Chennai"
                                className={`w-full rounded-xl border bg-surface px-3 py-2 text-xs font-semibold text-text outline-none ${fieldErrors.city ? 'border-rose-400' : 'border-border focus:border-primary'
                                    }`}
                            />
                        </div>

                        {/* State */}
                        <div>
                            <label className="block text-xs font-semibold text-text mb-1">State</label>
                            <input
                                type="text"
                                value={form.state}
                                onChange={(e) => updateField('state', e.target.value)}
                                placeholder="e.g. Tamil Nadu"
                                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text outline-none focus:border-primary"
                            />
                        </div>

                        {/* Postal Code */}
                        <div>
                            <label className="block text-xs font-semibold text-text mb-1">
                                Postal Code (Pincode) <span className="text-primary">*</span>
                            </label>
                            <input
                                type="text"
                                maxLength={6}
                                required
                                value={form.postalCode}
                                onChange={(e) => updateField('postalCode', e.target.value.replace(/\D/g, '').slice(0, 6))}
                                placeholder="e.g. 600001"
                                className={`w-full rounded-xl border bg-surface px-3 py-2 text-xs font-semibold text-text outline-none ${fieldErrors.postalCode ? 'border-rose-400' : 'border-border focus:border-primary'
                                    }`}
                            />
                        </div>

                    </div>
                </div>

                {/* Section 5: Previous Company Experience (Optional) */}
                <div className="rounded-2xl border border-border bg-surface p-5 sm:p-7 shadow-xs space-y-4">
                    <div className="flex items-center gap-2 border-b border-border/70 pb-3">
                        <Building2 size={16} className="text-primary" />
                        <h2 className="text-sm font-bold text-text">Previous Employment History (Optional)</h2>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div>
                            <label className="block text-xs font-semibold text-text mb-1">Previous Company</label>
                            <input
                                type="text"
                                value={form.previousCompanyName}
                                onChange={(e) => updateField('previousCompanyName', e.target.value)}
                                placeholder="e.g. ABC Services Pvt Ltd"
                                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text outline-none focus:border-primary"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-text mb-1">Previous Company Phone</label>
                            <input
                                type="tel"
                                value={form.previousCompanyContactNo}
                                onChange={(e) => updateField('previousCompanyContactNo', e.target.value)}
                                placeholder="e.g. 9876543210"
                                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text outline-none focus:border-primary"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-text mb-1">Reason for Exit</label>
                            <input
                                type="text"
                                value={form.reasonForExit}
                                onChange={(e) => updateField('reasonForExit', e.target.value)}
                                placeholder="e.g. Career growth / Better opportunity"
                                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text outline-none focus:border-primary"
                            />
                        </div>
                    </div>
                </div>

                {/* Unified Form Footer Card */}
                <div className="flex flex-col-reverse gap-3 rounded-2xl border border-border bg-surface px-5 py-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs font-medium text-red-500">
                        * Required fields
                    </p>

                    <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center">
                        <button
                            type="button"
                            onClick={handleCancel}
                            disabled={isSubmitting}
                            className="rounded-xl border border-border bg-surface px-5 py-2.5 text-xs font-bold text-text hover:bg-neutral-light transition cursor-pointer disabled:opacity-50"
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-primary-hover active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                        >
                            {isSubmitting ? (
                                <>
                                    <LoaderCircle size={15} className="animate-spin" />
                                    <span>Registering Technician...</span>
                                </>
                            ) : (
                                <>
                                    <CheckCircle2 size={15} />
                                    <span>Complete Technician Registration</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    )

    if (asModal) {
        return (
            <div
                className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-6 backdrop-blur-xs"
                onMouseDown={(e) => {
                    if (e.target === e.currentTarget) handleCancel()
                }}
            >
                <div className="relative my-auto w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl border border-border bg-surface p-5 sm:p-7 shadow-2xl">
                    {content}
                </div>
            </div>
        )
    }

    if (!onCancel) {
        return (
            <main className="min-h-screen w-full bg-slate-50/50 py-8 px-4 sm:px-6 lg:px-8">
                <div className="mx-auto max-w-5xl rounded-2xl border border-border bg-surface p-6 sm:p-8 shadow-card">
                    {content}
                </div>
            </main>
        )
    }

    return content
}
