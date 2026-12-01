import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { PageHeader } from '../context/PageHeaderContext'
import {
    ArrowLeft,
    BadgeCheck,
    Briefcase,
    Building2,
    Check,
    CheckCircle2,
    Clock,
    Eye,
    Loader2,
    MapPin,
    Plus,
    RefreshCw,
    RotateCcw,
    ShieldCheck,
    User,
    UserCheck,
    Users,
    Wrench,
    X,
    XCircle,
} from 'lucide-react'
import MuiReactTable, { type ColumnDef } from '../components/MuiReactTable'
import AddTechnicianPage from './AddTechnicianPage'
import type { DocDraft, TechnicianForm } from './AddTechnicianPage'
import type { DocumentType, Gender, OwnerSummary, Specialization } from './technicianShared'
import type { Technician as ApiTechnician } from '../types/Technician.types'
import {
    getTechniciansService,
    getSuperAdminTechniciansService,
    toUiTechnician,
    approveTechnicianService,
    rejectTechnicianService,
} from '../services/technician.service'

export type { OwnerSummary }

type VerificationStatus = 'pending' | 'approved' | 'rejected'

type TechnicianDocument = {
    id: number
    documentType: DocumentType
    documentNumber: string | null
    status: VerificationStatus
    remarks: string | null
    uploadedAt: string
    fileUrl: string | null
}

export type Technician = {
    id: string | number
    ownerId: string | number
    ownerName?: string | null
    ownerEmail?: string | null
    ownerPhone?: string | null
    userId?: string
    employeeCode?: string | null
    username: string
    fullName: string
    phone: string
    email: string | null
    fatherName?: string | null
    motherName?: string | null
    maritalStatus?: string | null
    dateOfBirth?: string | null
    gender?: Gender | string | null
    address?: string | null
    residentialAddress?: string | null
    city: string | null
    state: string | null
    pincode: string | null
    postalCode?: string | null
    employmentType?: string | null
    joiningDate?: string | null
    currentSalary?: number | null
    previousSalary?: number | null
    expectedSalary?: number | null
    paymentType?: string | null
    previousCompanyName?: string | null
    previousCompanyContactNo?: string | null
    reasonForExit?: string | null
    specializations: Specialization[]
    experienceYears: number | null
    skills?: unknown[]
    languages?: Array<{ name: string; proficiency: string }>
    aadhaarNumber?: string | null
    preferredWorkingArea?: string | null
    isActive: boolean
    verificationStatus: VerificationStatus
    verifiedAt: string | null
    rejectionReason: string | null
    addressLine: string | null
    isAvailable: boolean
    availabilityStatus?: string
    lastLatitude: number | null
    lastLongitude: number | null
    lastLocationAt: string | null
    createdAt: string
    updatedAt?: string
    documents: TechnicianDocument[]
}

/* ------------------------------------------------------------------ */
/* Dynamic Technician Store                                           */
/* ------------------------------------------------------------------ */

export const technicians: Technician[] = []

export const technicianCountFor = (ownerId: number | string, techList: Technician[] = technicians) =>
    techList.filter((t) => String(t.ownerId) === String(ownerId)).length

type Filter = 'all' | 'approved' | 'pending' | 'rejected'
type AvailabilityQuickFilter = 'all' | 'available' | 'on_job'

function NameStatusIcon({
    status,
    verifiedAt,
}: {
    status: VerificationStatus
    verifiedAt: string | null
}) {
    if (status === 'approved') {
        return (
            <span
                className="inline-flex text-primary"
                title={`Verified${verifiedAt ? ` on ${new Date(verifiedAt).toLocaleDateString('en-IN')}` : ''}`}
            >
                <BadgeCheck size={14} strokeWidth={2.4} />
            </span>
        )
    }
    if (status === 'pending') {
        return (
            <span className="inline-flex text-muted" title="Verification pending review">
                <Clock size={13} strokeWidth={2.4} />
            </span>
        )
    }
    return (
        <span className="inline-flex text-muted" title="Verification rejected">
            <XCircle size={13} strokeWidth={2.4} />
        </span>
    )
}

const specializationColor = (_spec: Specialization) => {
    return 'bg-neutral-light text-text ring-border'
}

function formatIndianPhone(raw: string | null | undefined): string {
    if (!raw) return ''
    const digits = raw.replace(/\D/g, '')
    const tenDigits = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
    return tenDigits ? `+91 ${tenDigits}` : raw
}

function normalizeLocationLabel(value: string | null | undefined): string {
    if (!value) return ''
    return value
        .trim()
        .replace(/\bdgl\b/gi, 'Dindigul')
        .replace(/\btamilnadu\b/gi, 'Tamil Nadu')
        .replace(/\b\w/g, (c) => c.toUpperCase())
}

function formatCleanValue(value: string | null | undefined, fallback = 'Not provided'): string {
    if (!value) return fallback
    const trimmed = value.trim()
    if (!trimmed) return fallback

    if (/^(.)\1{3,}$/i.test(trimmed)) return fallback

    if (/^(asdf|qwer|zxcv|wsasa|test|dummy|sample|none|null|nil|n\/a|na|abc|xyz)+$/i.test(trimmed)) {
        return fallback
    }

    return trimmed
}

function formatDisplayDate(dateStr: string | null | undefined): string {
    if (!dateStr) return 'Not provided'
    const parsed = new Date(dateStr)
    if (Number.isNaN(parsed.getTime())) return dateStr
    return parsed.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    })
}

function formatAddressLine(parts: Array<string | null | undefined>): string {
    const joined = parts
        .map((p) => normalizeLocationLabel(p))
        .filter(Boolean)
        .join(', ')
    if (!joined) return 'Not provided'
    return joined.replace(/,\s*/g, ', ')
}

export default function TechnicianList({
    owner: _owner,
    owners: _owners,
    onBack,
    isSuperAdminView,
}: {
    owner?: OwnerSummary
    owners?: OwnerSummary[]
    onBack?: () => void
    isSuperAdminView?: boolean
} = {}) {
    const location = useLocation()
    const navigate = useNavigate()
    const isSuperAdmin = isSuperAdminView ?? location.pathname.includes('super-admin')
    const baseRoute = isSuperAdmin ? '/super-admin/technicians' : '/technician'
    const isAddView = location.pathname.endsWith('/new')
    const [filter, setFilter] = useState<Filter>('all')
    const [availabilityFilter, setAvailabilityFilter] = useState<AvailabilityQuickFilter>('all')
    const [notice, setNotice] = useState<string | null>(null)
    const [inspectTech, setInspectTech] = useState<Technician | null>(null)
    const [version, setVersion] = useState(0)
    const [apiTechnicians, setApiTechnicians] = useState<Technician[]>([])
    const [loadingTechnicians, setLoadingTechnicians] = useState(false)
    const [actionLoadingId, setActionLoadingId] = useState<string | null>(null)
    const [rejectModalTech, setRejectModalTech] = useState<Technician | null>(null)
    const [rejectionReason, setRejectionReason] = useState('')
    const [isRejecting, setIsRejecting] = useState(false)

    const handleApprove = async (tech: Technician) => {
        setActionLoadingId(String(tech.id))
        try {
            await approveTechnicianService(tech.id)
            setNotice(`Technician "${tech.fullName}" has been approved successfully.`)
            setApiTechnicians((prev) =>
                prev.map((t) =>
                    t.id === tech.id
                        ? { ...t, verificationStatus: 'approved', verifiedAt: new Date().toISOString() }
                        : t,
                ),
            )
            if (inspectTech && inspectTech.id === tech.id) {
                setInspectTech((prev) =>
                    prev
                        ? { ...prev, verificationStatus: 'approved', verifiedAt: new Date().toISOString() }
                        : null,
                )
            }
            setVersion((v) => v + 1)
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Failed to approve technician'
            alert(msg)
        } finally {
            setActionLoadingId(null)
        }
    }

    const handleOpenReject = (tech: Technician) => {
        setRejectModalTech(tech)
        setRejectionReason('')
    }

    const handleConfirmReject = async () => {
        if (!rejectModalTech) return
        setIsRejecting(true)
        try {
            await rejectTechnicianService(rejectModalTech.id, rejectionReason)
            setNotice(`Technician "${rejectModalTech.fullName}" has been rejected.`)
            setApiTechnicians((prev) =>
                prev.map((t) =>
                    t.id === rejectModalTech.id
                        ? {
                              ...t,
                              verificationStatus: 'rejected',
                              rejectionReason: rejectionReason || 'Registration rejected by administrator',
                          }
                        : t,
                ),
            )
            if (inspectTech && inspectTech.id === rejectModalTech.id) {
                setInspectTech((prev) =>
                    prev
                        ? {
                              ...prev,
                              verificationStatus: 'rejected',
                              rejectionReason: rejectionReason || 'Registration rejected by administrator',
                          }
                        : null,
                )
            }
            setRejectModalTech(null)
            setRejectionReason('')
            setVersion((v) => v + 1)
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Failed to reject technician'
            alert(msg)
        } finally {
            setIsRejecting(false)
        }
    }

    const loadTechnicians = useCallback(async () => {
        setLoadingTechnicians(true)
        try {
            const res = isSuperAdmin
                ? await getSuperAdminTechniciansService()
                : await getTechniciansService()
            const rawList = res.items ?? res.technicians ?? []
            const mapped = rawList.map((t) =>
                toUiTechnician(t as unknown as Record<string, unknown>) as Technician,
            )
            setApiTechnicians(mapped)
        } catch (err: unknown) {
            console.warn('Could not fetch technicians from API:', err)
            setApiTechnicians([])
        } finally {
            setLoadingTechnicians(false)
        }
    }, [isSuperAdmin])

    useEffect(() => {
        void loadTechnicians()
    }, [version, loadTechnicians])

    useEffect(() => {
        if (!notice) return
        const t = setTimeout(() => setNotice(null), 4000)
        return () => clearTimeout(t)
    }, [notice])

    const canAdd = true

    const addTechnician = (f: TechnicianForm, drafts: DocDraft[], createdFromApi?: ApiTechnician) => {
        const now = new Date().toISOString()
        const nextId = createdFromApi?.id ?? `tech_${Date.now()}`
        const created: Technician = {
            id: nextId,
            ownerId: createdFromApi?.owner_id ? String(createdFromApi.owner_id) : '',
            ownerName: createdFromApi?.owner_name || createdFromApi?.ownerName || null,
            ownerEmail: createdFromApi?.owner_email || createdFromApi?.ownerEmail || null,
            ownerPhone: createdFromApi?.owner_phone || createdFromApi?.ownerPhone || null,
            username:
                f.username ||
                (f.email ? f.email.split('@')[0] : f.fullName.toLowerCase().replace(/\s+/g, '.')),
            fullName: createdFromApi?.full_name ?? f.fullName.trim(),
            phone: createdFromApi?.mobile_number ?? createdFromApi?.phone ?? f.phone,
            email: f.email || null,
            employeeCode: createdFromApi?.employee_code ?? f.employeeCode ?? null,
            fatherName: createdFromApi?.father_name ?? f.fatherName ?? null,
            motherName: createdFromApi?.mother_name ?? f.motherName ?? null,
            maritalStatus: createdFromApi?.marital_status ?? f.maritalStatus ?? null,
            dateOfBirth: createdFromApi?.date_of_birth ?? (f.dateOfBirth || null),
            gender: f.gender || null,
            address: createdFromApi?.address ?? (f.address || null),
            residentialAddress: createdFromApi?.address ?? (f.address || null),
            city: createdFromApi?.city ?? (f.city || null),
            state: createdFromApi?.state ?? (f.state || null),
            postalCode: createdFromApi?.postal_code ?? (f.postalCode || null),
            employmentType: createdFromApi?.employment_type ?? (f.employmentType || null),
            joiningDate: createdFromApi?.joining_date ?? (f.joiningDate || null),
            currentSalary:
                typeof createdFromApi?.current_salary === 'number'
                    ? createdFromApi.current_salary
                    : Number(f.currentSalary) || null,
            skills: createdFromApi?.skills ?? f.skills ?? [],
            specializations: f.specializations?.length ? f.specializations : [],
            experienceYears: f.experienceYears === '' ? null : Number(f.experienceYears),
            languages: createdFromApi?.languages ?? f.languages ?? [],
            isActive: f.isActive ?? true,
            isAvailable: f.isAvailable ?? true,
            availabilityStatus:
                createdFromApi?.availability_status ?? f.availabilityStatus ?? 'available',
            verificationStatus: 'approved',
            verifiedAt: now,
            rejectionReason: null,
            addressLine: f.address || null,
            pincode: f.postalCode || null,
            lastLatitude: null,
            lastLongitude: null,
            lastLocationAt: null,
            createdAt: now,
            documents: (drafts ?? []).map((d, idx) => ({
                id: idx + 1,
                documentType: d.documentType,
                documentNumber: d.documentNumber.trim() || null,
                status: 'pending' as const,
                remarks: null,
                uploadedAt: now,
                fileUrl: d.file ? URL.createObjectURL(d.file) : null,
            })),
        }
        setApiTechnicians((prev) => [created, ...prev])
        technicians.unshift(created)
        setVersion((v) => v + 1)
        navigate(baseRoute)
        setFilter('all')
        setNotice(
            `${created.fullName} was added successfully with employee code: ${created.employeeCode || 'TECH'}.`,
        )
    }

    const allTechs = useMemo(() => apiTechnicians, [apiTechnicians])

    const counts = useMemo(
        () => ({
            all: allTechs.length,
            approved: allTechs.filter((t) => t.verificationStatus === 'approved').length,
            pending: allTechs.filter((t) => t.verificationStatus === 'pending').length,
            rejected: allTechs.filter((t) => t.verificationStatus === 'rejected').length,
            available: allTechs.filter((t) => t.isActive && t.isAvailable).length,
            onJob: allTechs.filter((t) => t.isActive && !t.isAvailable).length,
        }),
        [allTechs],
    )

    const tabFilteredList = useMemo(() => {
        return allTechs.filter((t) => {
            if (filter !== 'all' && t.verificationStatus !== filter) return false
            if (availabilityFilter === 'available' && !(t.isActive && t.isAvailable)) return false
            if (availabilityFilter === 'on_job' && !(t.isActive && !t.isAvailable)) return false
            return true
        })
    }, [allTechs, filter, availabilityFilter])

    const tabs: { key: Filter; label: string }[] = [
        { key: 'all', label: 'All' },
        { key: 'approved', label: 'Approved' },
        { key: 'pending', label: 'Pending' },
        { key: 'rejected', label: 'Rejected' },
    ]

    const columns = useMemo<ColumnDef<Technician>[]>(() => {
        const cols: ColumnDef<Technician>[] = [
            {
                id: 'technician',
                header: 'Technician',
                accessorFn: (t) => `${t.fullName} ${t.username} ${t.phone} ${t.employeeCode ?? ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                filterFn: (t, val) =>
                    t.fullName.toLowerCase().includes(val.toLowerCase()) ||
                    t.username.toLowerCase().includes(val.toLowerCase()) ||
                    t.phone.includes(val) ||
                    Boolean(t.employeeCode?.toLowerCase().includes(val.toLowerCase())),
                cell: ({ row }) => (
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation()
                                    setInspectTech(row)
                                }}
                                className="truncate text-left font-bold text-text underline-offset-2 hover:text-primary hover:underline focus-visible:outline-none cursor-pointer"
                                title="Click to view complete technician profile"
                            >
                                {row.fullName}
                            </button>
                            {row.employeeCode && (
                                <span className="rounded bg-neutral-light px-1.5 py-0.2 text-[10px] font-mono font-bold text-muted">
                                    {row.employeeCode}
                                </span>
                            )}
                            <NameStatusIcon status={row.verificationStatus} verifiedAt={row.verifiedAt} />
                            {!row.isActive && (
                                <span className="rounded bg-neutral-light px-1.5 py-0.5 text-[10px] font-semibold text-muted">
                                    Inactive
                                </span>
                            )}
                        </div>
                        <p className="truncate text-[11px] tabular-nums text-muted">
                            @{row.username} · {formatIndianPhone(row.phone)}
                        </p>
                    </div>
                ),
            },
            {
                id: 'owner',
                header: isSuperAdmin ? 'Pool / Organization' : 'Owner',
                accessorFn: (t) =>
                    `${t.ownerName || 'Skornet In-House'} ${t.ownerEmail ?? ''} ${t.ownerPhone ?? ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text' as const,
                filterFn: (t, val) => {
                    const s = `${t.ownerName || 'Skornet In-House'} ${t.ownerEmail ?? ''} ${t.ownerPhone ?? ''}`.toLowerCase()
                    return s.includes(val.toLowerCase())
                },
                cell: ({ row }) => {
                    const contactLine = [
                        formatIndianPhone(row.ownerPhone),
                        row.ownerEmail,
                    ]
                        .filter(Boolean)
                        .join(' · ')

                    if (!row.ownerName) {
                        return (
                            <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary-light/60 px-2.5 py-1 text-[11px] font-bold text-primary ring-1 ring-primary/20">
                                <ShieldCheck size={12} />
                                Skornet In-House
                            </span>
                        )
                    }

                    return (
                        <div className="max-w-[190px]">
                            <div className="flex items-center gap-1.5">
                                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary-light text-primary ring-1 ring-primary/20">
                                    <Building2 size={12} />
                                </div>
                                <span
                                    className="truncate text-xs font-bold text-text"
                                    title={row.ownerName}
                                >
                                    {row.ownerName}
                                </span>
                            </div>
                            {contactLine && (
                                <p
                                    className="mt-0.5 truncate text-[10px] font-medium tabular-nums text-muted"
                                    title={contactLine}
                                >
                                    {contactLine}
                                </p>
                            )}
                        </div>
                    )
                },
            },
            {
                id: 'specializations',
                header: 'Specialization',
                accessorFn: (t) => t.specializations.join(', '),
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                filterFn: (t, val) =>
                    t.specializations.some((s) => s.toLowerCase().includes(val.toLowerCase())),
                cell: ({ row }) => (
                    <div className="flex flex-wrap gap-1 max-w-[220px]">
                        {row.specializations && row.specializations.length > 0 ? (
                            row.specializations.map((spec) => (
                                <span
                                    key={spec}
                                    className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold ring-1 ${specializationColor(
                                        spec,
                                    )}`}
                                >
                                    {spec}
                                </span>
                            ))
                        ) : (
                            <span className="text-xs text-muted">General Service</span>
                        )}
                    </div>
                ),
            },
            {
                id: 'experience',
                header: 'Experience',
                accessorFn: (t) =>
                    t.experienceYears === null
                        ? 'Not provided'
                        : t.experienceYears === 0
                          ? 'Fresher'
                          : `${t.experienceYears} yr${t.experienceYears > 1 ? 's' : ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                filterFn: (t, val) => {
                    const exp =
                        t.experienceYears === null
                            ? 'not provided'
                            : t.experienceYears === 0
                              ? 'fresher'
                              : `${t.experienceYears} yr`
                    return exp.toLowerCase().includes(val.toLowerCase())
                },
                cell: ({ row }) => (
                    <div>
                        <span className="text-xs tabular-nums text-text font-semibold">
                            {row.experienceYears === null ? (
                                <span className="text-muted">Not provided</span>
                            ) : row.experienceYears === 0 ? (
                                'Fresher'
                            ) : (
                                `${row.experienceYears} yr${row.experienceYears > 1 ? 's' : ''}`
                            )}
                        </span>
                        {row.employmentType && (
                            <p className="text-[10px] text-muted capitalize">
                                {row.employmentType}
                            </p>
                        )}
                    </div>
                ),
            },
            {
                id: 'location',
                header: 'City & Working Area',
                accessorFn: (t) => `${t.city ?? ''} ${t.preferredWorkingArea ?? ''} ${t.state ?? ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                filterFn: (t, val) =>
                    [t.city, t.preferredWorkingArea, t.state]
                        .filter(Boolean)
                        .join(' ')
                        .toLowerCase()
                        .includes(val.toLowerCase()),
                cell: ({ row }) => (
                    <div className="max-w-[200px]">
                        <p className="flex items-center gap-1 text-xs font-semibold text-text">
                            <MapPin size={12} className="text-muted shrink-0" />
                            <span>
                                {[normalizeLocationLabel(row.city), normalizeLocationLabel(row.state)]
                                    .filter(Boolean)
                                    .join(', ') || '—'}
                            </span>
                        </p>
                        {(row.preferredWorkingArea || row.residentialAddress) && (
                            <p
                                className="truncate text-[11px] text-muted"
                                title={row.preferredWorkingArea || row.residentialAddress || ''}
                            >
                                {row.preferredWorkingArea || row.residentialAddress}
                            </p>
                        )}
                    </div>
                ),
            },
            {
                id: 'availability',
                header: 'Availability',
                accessorFn: (t) =>
                    !t.isActive
                        ? 'Inactive'
                        : t.isAvailable
                          ? 'Available'
                          : 'On a job',
                enableSorting: true,
                enableFiltering: true,
                filterType: 'select',
                filterOptions: [
                    { label: 'Available', value: 'Available' },
                    { label: 'On a job', value: 'On a job' },
                    { label: 'Inactive', value: 'Inactive' },
                ],
                cell: ({ row }) => {
                    if (!row.isActive) {
                        return <span className="text-xs text-muted">Inactive</span>
                    }
                    return row.isAvailable ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text">
                            <span className="h-2 w-2 rounded-full bg-success" />
                            Available
                        </span>
                    ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
                            <span className="h-2 w-2 rounded-full bg-neutral" />
                            On a job
                        </span>
                    )
                },
            },
            {
                id: 'actions',
                header: 'Actions',
                align: 'center',
                enableSorting: false,
                enableFiltering: false,
                enableHiding: false,
                cell: ({ row }) => {
                    const isLoading = actionLoadingId === String(row.id)
                    const isPending = row.verificationStatus === 'pending'

                    return (
                        <div className="inline-flex items-center justify-center gap-1.5">
                            {isPending && (
                                <>
                                    <button
                                        type="button"
                                        disabled={isLoading}
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            void handleApprove(row)
                                        }}
                                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 hover:text-emerald-700 transition cursor-pointer disabled:opacity-50"
                                        title="Approve Technician"
                                    >
                                        {isLoading ? (
                                            <Loader2 size={12} className="animate-spin text-emerald-600" />
                                        ) : (
                                            <Check size={13} strokeWidth={2.5} />
                                        )}
                                    </button>
                                    <button
                                        type="button"
                                        disabled={isLoading}
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            handleOpenReject(row)
                                        }}
                                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 hover:text-rose-700 transition cursor-pointer disabled:opacity-50"
                                        title="Reject Technician"
                                    >
                                        <X size={13} strokeWidth={2.5} />
                                    </button>
                                </>
                            )}
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation()
                                    setInspectTech(row)
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2 py-1 text-xs font-semibold text-text shadow-2xs transition hover:bg-primary-light hover:text-primary hover:ring-1 hover:ring-primary/30 cursor-pointer"
                                title="View Technician Profile"
                            >
                                <Eye size={12} />
                                <span>View</span>
                            </button>
                        </div>
                    )
                },
            },
        ]

        return cols
    }, [isSuperAdmin, actionLoadingId])

    const headerBadge = useMemo(
        () =>
            isSuperAdmin ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary ring-1 ring-primary/20">
                    <ShieldCheck size={12} />
                    Skornet In-House Pool
                </span>
            ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-neutral-light px-2.5 py-0.5 text-[11px] font-bold text-muted ring-1 ring-border">
                    <Building2 size={12} />
                    Owner Workforce
                </span>
            ),
        [isSuperAdmin],
    )

    const headerActions = useMemo(
        () => (
            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={() => void loadTechnicians()}
                    disabled={loadingTechnicians}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-text hover:bg-neutral-light disabled:opacity-50 transition shadow-2xs cursor-pointer"
                >
                    <RefreshCw
                        size={14}
                        className={loadingTechnicians ? 'animate-spin text-primary' : ''}
                    />
                    <span className="hidden sm:inline">Refresh</span>
                </button>

                {canAdd && (
                    <button
                        type="button"
                        onClick={() => navigate(`${baseRoute}/new`)}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-primary-hover active:scale-[0.98] cursor-pointer"
                    >
                        <Plus size={15} strokeWidth={2.5} />
                        <span>Add Technician</span>
                    </button>
                )}
            </div>
        ),
        [canAdd, navigate, baseRoute, loadTechnicians, loadingTechnicians],
    )

    if (isAddView) {
        return (
            <>
                <PageHeader
                    title={
                        isSuperAdmin
                            ? 'Register Skornet In-House Technician'
                            : 'Register Field Technician'
                    }
                    subtitle="Complete user account credentials, employment details, trade skills, and service coverage."
                />
                <AddTechnicianPage
                    existingUsernames={allTechs.map((t) => t.username)}
                    onCancel={() => navigate(baseRoute)}
                    onSave={addTechnician}
                />
            </>
        )
    }

    return (
        <div className="w-full space-y-4 sm:space-y-5">
            <PageHeader
                title={isSuperAdmin ? 'Super Admin Technicians' : 'Technicians'}
                subtitle={
                    isSuperAdmin
                        ? "Skornet's own registered in-house technicians available for direct & transferred work dispatches."
                        : 'Field service technicians registered under business owners, trade skills, and live availability.'
                }
                badge={headerBadge}
                actions={headerActions}
            />

            {onBack && (
                <nav className="flex items-center gap-1.5 text-xs text-muted" aria-label="Breadcrumb">
                    <button
                        type="button"
                        onClick={onBack}
                        className="inline-flex items-center gap-1 rounded-md font-semibold text-muted transition hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 cursor-pointer"
                    >
                        <ArrowLeft size={13} />
                        Back
                    </button>
                </nav>
            )}

            {notice && (
                <div
                    role="status"
                    className="flex items-center gap-2.5 rounded-xl border border-primary/25 bg-primary-light/40 px-4 py-3 text-xs font-bold text-text shadow-xs"
                >
                    <CheckCircle2 size={16} className="text-primary shrink-0" />
                    <span>{notice}</span>
                </div>
            )}

            {/* 4 Clickable KPI Summary Cards */}
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                <button
                    type="button"
                    onClick={() => {
                        setFilter('all')
                        setAvailabilityFilter('all')
                    }}
                    className={`rounded-2xl border bg-surface p-4 text-left shadow-card transition-all cursor-pointer ${
                        filter === 'all' && availabilityFilter === 'all'
                            ? 'border-primary ring-2 ring-primary/15'
                            : 'border-border hover:border-primary/30'
                    }`}
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-muted">Total Technicians</p>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-text">
                                {counts.all}
                            </p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-light text-primary ring-1 ring-primary/20">
                            <Users size={22} />
                        </div>
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() =>
                        setAvailabilityFilter((prev) =>
                            prev === 'available' ? 'all' : 'available',
                        )
                    }
                    className={`rounded-2xl border bg-surface p-4 text-left shadow-card transition-all cursor-pointer ${
                        availabilityFilter === 'available'
                            ? 'border-success ring-2 ring-success/20'
                            : 'border-border hover:border-success/30'
                    }`}
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-muted">Available</p>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-success">
                                {counts.available}
                            </p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-success-light text-success ring-1 ring-success/20">
                            <UserCheck size={22} />
                        </div>
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() =>
                        setAvailabilityFilter((prev) => (prev === 'on_job' ? 'all' : 'on_job'))
                    }
                    className={`rounded-2xl border bg-surface p-4 text-left shadow-card transition-all cursor-pointer ${
                        availabilityFilter === 'on_job'
                            ? 'border-blue-500 ring-2 ring-blue-500/20'
                            : 'border-border hover:border-blue-300'
                    }`}
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-muted">On a Job</p>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-blue-600">
                                {counts.onJob}
                            </p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-200">
                            <Wrench size={22} />
                        </div>
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() => setFilter((prev) => (prev === 'pending' ? 'all' : 'pending'))}
                    className={`rounded-2xl border bg-surface p-4 text-left shadow-card transition-all cursor-pointer ${
                        filter === 'pending'
                            ? 'border-amber-400 ring-2 ring-amber-400/25'
                            : 'border-border hover:border-amber-300'
                    }`}
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-muted">Pending Review</p>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-amber-600">
                                {counts.pending}
                            </p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200">
                            <Clock size={22} />
                        </div>
                    </div>
                </button>
            </section>

            {/* MuiReactTable Implementation */}
            <MuiReactTable<Technician>
                data={tabFilteredList}
                columns={columns}
                getRowId={(t) => t.id}
                onRowClick={(t) => setInspectTech(t)}
                exportFileName={isSuperAdmin ? 'skornet-inhouse-technicians' : 'owner-technicians'}
                initialPageSize={10}
                pageSizeOptions={[5, 10, 20, 50]}
                topToolbarSlot={
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex rounded-lg bg-neutral-light p-0.5" role="tablist">
                            {tabs.map((t) => (
                                <button
                                    key={t.key}
                                    type="button"
                                    role="tab"
                                    aria-selected={filter === t.key}
                                    onClick={() => setFilter(t.key)}
                                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                                        filter === t.key
                                            ? 'bg-surface text-text shadow-2xs font-bold'
                                            : 'text-muted hover:text-text'
                                    }`}
                                >
                                    {t.label}{' '}
                                    <span className="tabular-nums text-muted">
                                        {t.key === 'all' ? counts.all : counts[t.key]}
                                    </span>
                                </button>
                            ))}
                        </div>

                        {availabilityFilter !== 'all' && (
                            <button
                                type="button"
                                onClick={() => setAvailabilityFilter('all')}
                                className="inline-flex items-center gap-1 rounded-lg border border-primary/25 bg-primary-light/40 px-2.5 py-1.5 text-xs font-bold text-primary hover:bg-primary-light transition cursor-pointer"
                            >
                                <span>
                                    {availabilityFilter === 'available'
                                        ? 'Filter: Available'
                                        : 'Filter: On a Job'}
                                </span>
                                <RotateCcw size={12} />
                            </button>
                        )}
                    </div>
                }
                emptyMessage={
                    allTechs.length === 0
                        ? isSuperAdmin
                            ? 'No Skornet in-house technicians registered yet'
                            : 'No owner technicians found'
                        : 'No technicians match your search or filters'
                }
                emptySubMessage={
                    allTechs.length === 0
                        ? isSuperAdmin
                            ? 'Register Skornet technicians here to handle transferred work orders.'
                            : 'Technicians registered under business owners will appear here.'
                        : 'Try clearing your search or switching the verification tab.'
                }
            />

            {/* Technician Profile Modal */}
            {inspectTech && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
                    <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-xl sm:p-7">
                        <div className="flex items-start justify-between border-b border-border/70 pb-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-light text-primary ring-1 ring-primary/20 font-bold text-base">
                                    {inspectTech.fullName.slice(0, 2).toUpperCase()}
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-lg font-extrabold text-text">
                                            {inspectTech.fullName}
                                        </h3>
                                        <NameStatusIcon
                                            status={inspectTech.verificationStatus}
                                            verifiedAt={inspectTech.verifiedAt}
                                        />
                                    </div>
                                    <p className="text-xs text-muted">
                                        Technician ID #{inspectTech.id} • @{inspectTech.username}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                {inspectTech.verificationStatus === 'pending' && (
                                    <>
                                        <button
                                            type="button"
                                            disabled={actionLoadingId === String(inspectTech.id)}
                                            onClick={() => void handleApprove(inspectTech)}
                                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
                                        >
                                            {actionLoadingId === String(inspectTech.id) ? (
                                                <Loader2 size={13} className="animate-spin" />
                                            ) : (
                                                <Check size={13} strokeWidth={2.5} />
                                            )}
                                            Approve
                                        </button>
                                        <button
                                            type="button"
                                            disabled={actionLoadingId === String(inspectTech.id)}
                                            onClick={() => handleOpenReject(inspectTech)}
                                            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-rose-700 transition cursor-pointer disabled:opacity-50"
                                        >
                                            <X size={13} strokeWidth={2.5} />
                                            Reject
                                        </button>
                                    </>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setInspectTech(null)}
                                    className="rounded-lg border border-border p-1.5 text-muted hover:bg-neutral-light hover:text-text ml-2 cursor-pointer"
                                >
                                    <X size={18} />
                                </button>
                            </div>
                        </div>

                        {inspectTech.verificationStatus === 'pending' && (
                            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2">
                                    <Clock size={16} className="text-amber-600 shrink-0" />
                                    <div>
                                        <p className="font-bold text-amber-900">Verification Pending Review</p>
                                        <p className="text-amber-700 text-[11px]">
                                            This technician&apos;s registration is pending administrator review and approval.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {inspectTech.verificationStatus === 'rejected' && (
                            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs">
                                <p className="font-bold text-rose-900">Registration Rejected</p>
                                {inspectTech.rejectionReason && (
                                    <p className="text-rose-700 mt-0.5">{inspectTech.rejectionReason}</p>
                                )}
                            </div>
                        )}

                        <div className="mt-5 space-y-5">
                            <div>
                                <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                                    <User size={14} className="text-primary" /> Personal Details
                                </h4>
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                        <span className="text-[11px] font-bold uppercase text-muted">Full Name</span>
                                        <p className="mt-0.5 font-bold text-text">{inspectTech.fullName}</p>
                                    </div>

                                    <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                        <span className="text-[11px] font-bold uppercase text-muted">Email Address</span>
                                        <p className="mt-0.5 font-semibold text-text truncate">
                                            {inspectTech.email || 'Not provided'}
                                        </p>
                                    </div>

                                    <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                        <span className="text-[11px] font-bold uppercase text-muted">Mobile Number</span>
                                        <p className="mt-0.5 font-bold tabular-nums text-text">
                                            {formatIndianPhone(inspectTech.phone) || 'Not provided'}
                                        </p>
                                    </div>

                                    <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                        <span className="text-[11px] font-bold uppercase text-muted">Date of Birth & Gender</span>
                                        <p className="mt-0.5 font-semibold text-text">
                                            {inspectTech.dateOfBirth ? formatDisplayDate(inspectTech.dateOfBirth) : 'Not provided'}
                                            {inspectTech.gender ? ` · ${inspectTech.gender}` : ''}
                                        </p>
                                    </div>

                                    {inspectTech.fatherName && (
                                        <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                            <span className="text-[11px] font-bold uppercase text-muted">Father&apos;s Name</span>
                                            <p className="mt-0.5 font-semibold text-text">
                                                {formatCleanValue(inspectTech.fatherName)}
                                            </p>
                                        </div>
                                    )}

                                    {inspectTech.motherName && (
                                        <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                            <span className="text-[11px] font-bold uppercase text-muted">Mother&apos;s Name</span>
                                            <p className="mt-0.5 font-semibold text-text">
                                                {formatCleanValue(inspectTech.motherName)}
                                            </p>
                                        </div>
                                    )}

                                    {inspectTech.maritalStatus && (
                                        <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                            <span className="text-[11px] font-bold uppercase text-muted">Marital Status</span>
                                            <p className="mt-0.5 font-semibold text-text capitalize">
                                                {formatCleanValue(inspectTech.maritalStatus)}
                                            </p>
                                        </div>
                                    )}

                                    <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3 sm:col-span-2">
                                        <span className="text-[11px] font-bold uppercase text-muted">Address & Location</span>
                                        <p className="mt-0.5 text-xs font-semibold text-text">
                                            {formatAddressLine([
                                                inspectTech.residentialAddress || inspectTech.addressLine,
                                                inspectTech.city,
                                                inspectTech.state,
                                                inspectTech.pincode || inspectTech.postalCode,
                                            ])}
                                        </p>
                                    </div>

                                    <div className="rounded-xl border border-primary/25 bg-primary-light/25 p-3.5 sm:col-span-2">
                                        <span className="text-[11px] font-bold uppercase text-primary flex items-center gap-1.5">
                                            <Building2 size={13} /> Organization / Pool
                                        </span>
                                        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                                            <p className="text-xs font-bold text-text">
                                                {inspectTech.ownerName ||
                                                    (inspectTech.ownerId
                                                        ? `Owner #${inspectTech.ownerId}`
                                                        : 'Skornet In-House Technician Pool')}
                                            </p>
                                            {(inspectTech.ownerPhone || inspectTech.ownerEmail) && (
                                                <p className="text-xs text-muted font-medium tabular-nums">
                                                    {[
                                                        formatIndianPhone(inspectTech.ownerPhone),
                                                        inspectTech.ownerEmail,
                                                    ]
                                                        .filter(Boolean)
                                                        .join(' · ')}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div>
                                <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                                    <Briefcase size={14} className="text-primary" /> Employment & Experience
                                </h4>
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    {inspectTech.employeeCode && (
                                        <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                            <span className="text-[11px] font-bold uppercase text-muted">Employee Code</span>
                                            <p className="mt-0.5 font-mono font-bold uppercase text-primary">
                                                {inspectTech.employeeCode}
                                            </p>
                                        </div>
                                    )}

                                    <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                        <span className="text-[11px] font-bold uppercase text-muted">Employment Type</span>
                                        <p className="mt-0.5 font-semibold text-text capitalize">
                                            {(inspectTech.employmentType || 'Permanent').replaceAll('_', ' ')}
                                        </p>
                                    </div>

                                    {inspectTech.joiningDate && (
                                        <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                            <span className="text-[11px] font-bold uppercase text-muted">Joining Date</span>
                                            <p className="mt-0.5 font-semibold text-text">
                                                {formatDisplayDate(inspectTech.joiningDate)}
                                            </p>
                                        </div>
                                    )}

                                    {typeof inspectTech.currentSalary === 'number' && (
                                        <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                            <span className="text-[11px] font-bold uppercase text-muted">Current Salary</span>
                                            <p className="mt-0.5 font-bold text-text capitalize tabular-nums">
                                                ₹{inspectTech.currentSalary.toLocaleString('en-IN')}
                                                {inspectTech.paymentType ? ` / ${inspectTech.paymentType.replaceAll('_', ' ')}` : ''}
                                            </p>
                                        </div>
                                    )}

                                    <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                        <span className="text-[11px] font-bold uppercase text-muted">Years of Experience</span>
                                        <p className="mt-0.5 font-bold text-text">
                                            {inspectTech.experienceYears === null
                                                ? 'Not provided'
                                                : inspectTech.experienceYears === 0
                                                  ? 'Fresher'
                                                  : `${inspectTech.experienceYears} ${inspectTech.experienceYears === 1 ? 'Year' : 'Years'}`}
                                        </p>
                                    </div>

                                    {inspectTech.previousCompanyName && (
                                        <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                            <span className="text-[11px] font-bold uppercase text-muted">Previous Company</span>
                                            <p className="mt-0.5 font-semibold text-text">
                                                {formatCleanValue(inspectTech.previousCompanyName)}
                                            </p>
                                        </div>
                                    )}

                                    {inspectTech.languages && inspectTech.languages.length > 0 && (
                                        <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3 sm:col-span-2">
                                            <span className="text-[11px] font-bold uppercase text-muted">Languages Known</span>
                                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                                                {inspectTech.languages.map((l) => (
                                                    <span
                                                        key={l.name}
                                                        className="inline-flex rounded-md bg-neutral-light px-2.5 py-0.5 text-xs font-semibold text-text"
                                                    >
                                                        {l.name}{' '}
                                                        <span className="ml-1 font-normal capitalize text-muted">
                                                            ({l.proficiency})
                                                        </span>
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div>
                                <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                                    <BadgeCheck size={14} className="text-primary" /> Skills & Specializations
                                </h4>

                                <div className="space-y-3">
                                    <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                        <span className="text-[11px] font-bold uppercase text-muted">Specializations</span>
                                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                                            {inspectTech.specializations.map((spec) => (
                                                <span
                                                    key={spec}
                                                    className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs font-bold ring-1 ${specializationColor(
                                                        spec,
                                                    )}`}
                                                >
                                                    {spec}
                                                </span>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                        <span className="text-[11px] font-bold uppercase text-muted">Preferred Working Area</span>
                                        <p className="mt-0.5 text-xs font-semibold text-text">
                                            {inspectTech.preferredWorkingArea || `${inspectTech.city ?? 'Municipal'} coverage`}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="mt-6 flex justify-end border-t border-border/70 pt-4">
                            <button
                                type="button"
                                onClick={() => setInspectTech(null)}
                                className="rounded-xl border border-border px-5 py-2 text-xs font-bold text-text hover:bg-neutral-light cursor-pointer"
                            >
                                Close Profile
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Reject Technician Confirmation Modal */}
            {rejectModalTech && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget && !isRejecting) {
                            setRejectModalTech(null)
                        }
                    }}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="reject-tech-title"
                        className="w-full max-w-md overflow-hidden rounded-2xl bg-surface p-6 shadow-2xl border border-border animate-in fade-in zoom-in-95"
                    >
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-danger-light text-danger">
                                <XCircle size={20} />
                            </div>
                            <div>
                                <h2 id="reject-tech-title" className="text-base font-bold text-text">
                                    Reject Technician Registration
                                </h2>
                                <p className="text-xs text-muted truncate max-w-[280px]">
                                    {rejectModalTech.fullName} • @{rejectModalTech.username}
                                </p>
                            </div>
                        </div>

                        <p className="mt-4 text-xs text-text leading-relaxed">
                            Please specify the reason for rejecting this technician&apos;s registration. The technician&apos;s verification status will be updated to rejected.
                        </p>

                        <div className="mt-3">
                            <label htmlFor="techRejectionReason" className="block text-xs font-semibold text-text mb-1.5">
                                Rejection Reason
                            </label>
                            <textarea
                                id="techRejectionReason"
                                rows={3}
                                value={rejectionReason}
                                onChange={(e) => setRejectionReason(e.target.value)}
                                placeholder="e.g. Incomplete address verification or invalid certification details..."
                                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text placeholder:text-muted outline-none focus:border-danger focus:ring-2 focus:ring-danger/20"
                            />
                        </div>

                        <div className="mt-5 flex items-center justify-end gap-2.5">
                            <button
                                type="button"
                                disabled={isRejecting}
                                onClick={() => setRejectModalTech(null)}
                                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text hover:bg-neutral-light transition cursor-pointer disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isRejecting}
                                onClick={handleConfirmReject}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-danger px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-danger-hover transition cursor-pointer disabled:opacity-50"
                            >
                                {isRejecting ? (
                                    <>
                                        <Loader2 size={13} className="animate-spin" />
                                        Rejecting...
                                    </>
                                ) : (
                                    <>
                                        <XCircle size={14} />
                                        Confirm Rejection
                                    </>
                                )}
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </div>
    )
}