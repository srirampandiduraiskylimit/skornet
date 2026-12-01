import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { FormEvent } from 'react'
import { PageHeader } from '../context/PageHeaderContext'
import {
    AlertTriangle,
    ArrowRightLeft,
    Briefcase,
    CalendarDays,
    Check,
    CheckCircle2,
    Clock,
    Copy,
    Edit2,
    Eye,
    Mail,
    MapPin,
    MoreHorizontal,
    Phone,
    Plus,
    RefreshCw,
    Trash2,
    UploadCloud,
    User,
    UserPlus,
    Wrench,
    X,
} from 'lucide-react'

import MuiReactTable, { type ColumnDef } from '../components/MuiReactTable'
import BulkImportJobsModal from '../components/BulkImportJobsModal'
import {
    deleteJobService,
    getJobsService,
    transferJobService,
    updateJobService,
} from '../services/work.service'
import { getSuperAdminTechniciansService,getTechniciansService } from '../services/technician.service'
import { useAuth } from '../context/AuthContext'
import type { JobIncentiveItem, JobResponse, Technician } from '../types/work.types'
import {
    computeIncentiveLine,
    getStoredJobIncentives,
    resolveCompletedJobIncentives,
    saveStoredJobIncentives,
} from '../utils/incentiveSetup.shared'
import AddWorkPage from './AddWorkPage'

type StatusFilter = 'all' | 'pending' | 'open' | 'completed' | 'cancelled'

function formatDate(date: string | null | undefined): string {
    if (!date) return 'Not scheduled'
    const dateOnly = date.slice(0, 10)
    const parts = dateOnly.split('-')
    if (parts.length !== 3) return date
    const [year, month, day] = parts
    if (!year || !month || !day) return date
    return `${day}/${month}/${year}`
}

function formatLabel(value: string | null | undefined): string {
    if (!value) return '—'
    return value
        .replaceAll('_', ' ')
        .replace(/\b\w/g, (char) => char.toUpperCase())
}

function normalizeWorkStatus(status: string | null | undefined): string {
    const s = (status || 'pending').toLowerCase().trim()
    if (['in_progress', 'ongoing', 'working', 'on_hold', 'pending'].includes(s)) {
        return 'pending'
    }
    if (['open', 'assigned', 'accepted'].includes(s)) {
        return 'open'
    }
    if (['completed', 'closed', 'resolved'].includes(s)) {
        return 'completed'
    }
    if (['cancelled', 'rejected'].includes(s)) {
        return 'cancelled'
    }
    return 'pending'
}

function priorityBadgeClass(priority: string): string {
    switch (priority.toLowerCase()) {
        case 'urgent':
            return 'bg-red-500/10 text-red-600 border border-red-500/20'
        case 'high':
            return 'bg-amber-500/10 text-amber-600 border border-amber-500/20'
        default:
            return 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
    }
}

function statusBadgeClass(normalizedStatus: string): string {
    if (normalizedStatus === 'completed') {
        return 'bg-success-light text-success ring-1 ring-success/20'
    }
    if (normalizedStatus === 'open') {
        return 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
    }
    if (normalizedStatus === 'cancelled') {
        return 'bg-neutral-light text-muted ring-1 ring-border'
    }
    return 'bg-warning-light text-warning-dark ring-1 ring-warning/30'
}

function formatShortJobCode(code: string | null | undefined, fallbackId: string | number): string {
    const raw = (code || `JOB-${fallbackId}`).trim()
    const stripped = raw.replace(/^JOB-/i, '')
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(stripped) || stripped.length > 14) {
        return `JOB-${stripped.slice(0, 6).toUpperCase()}`
    }
    return raw
}

function createEmptyIncentiveRow(defaultDescription = ''): JobIncentiveItem {
    return computeIncentiveLine(
        `inc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        defaultDescription,
        '1',
        0,
        0,
    )
}

export default function WorkList() {
    const { user, isOwner, isAdmin, isSuperAdmin } = useAuth()
    const roleName = (user?.role_name || user?.role || '').toLowerCase()

    const canTransfer =
        (isOwner || isAdmin || roleName === 'owner' || roleName === 'admin') &&
        !isSuperAdmin &&
        roleName !== 'super_admin' &&
        roleName !== 'superadmin'

    const [jobs, setJobs] = useState<JobResponse[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [isBulkImportOpen, setIsBulkImportOpen] = useState(false)
    const location = useLocation()
    const navigate = useNavigate()
    const isAddView = location.pathname.endsWith('/new')
    const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null)

    const handleCopyJobCode = (e: React.MouseEvent, id: string, fullCode: string) => {
        e.stopPropagation()
        void navigator.clipboard?.writeText(fullCode)
        setCopiedCodeId(id)
        setTimeout(() => setCopiedCodeId((prev) => (prev === id ? null : prev)), 1800)
    }

    // Status tab filter
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')

    // Floating action menu anchor
    const [menuAnchor, setMenuAnchor] = useState<{
        job: JobResponse
        top: number
        left: number
        openUpward: boolean
    } | null>(null)

    // View Details Modal state
    const [selectedJob, setSelectedJob] = useState<JobResponse | null>(null)

    // Assign Technician Modal state (Owner assigns available technician to Pending/Open jobs)
    const [assignJob, setAssignJob] = useState<JobResponse | null>(null)
    const [technicians, setTechnicians] = useState<Technician[]>([])
    const [isLoadingTechnicians, setIsLoadingTechnicians] = useState(false)
    const [selectedTechId, setSelectedTechId] = useState('')
    const [isAssigning, setIsAssigning] = useState(false)
    const [assignError, setAssignError] = useState('')

    // Owner Incentive Edit Modal state
    const [editJob, setEditJob] = useState<JobResponse | null>(null)
    const [editIncentives, setEditIncentives] = useState<JobIncentiveItem[]>([])

    // Delete Modal state
    const [deleteJob, setDeleteJob] = useState<JobResponse | null>(null)
    const [isDeleting, setIsDeleting] = useState(false)
    const [deleteError, setDeleteError] = useState('')

    // Transfer Modal state
    const [transferJob, setTransferJob] = useState<JobResponse | null>(null)
    const [transferReason, setTransferReason] = useState('')
    const [isTransferring, setIsTransferring] = useState(false)
    const [transferError, setTransferError] = useState('')

    const loadJobs = useCallback(async () => {
        setIsLoading(true)
        setError('')

        try {
            const result = await getJobsService({ page: 1, size: 15, page_size: 15 })
            setJobs(result.jobs)
        } catch (err: unknown) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Unable to load work orders from /api/v1/jobs/.',
            )
        } finally {
            setIsLoading(false)
        }
    }, [])

    useEffect(() => {
        void loadJobs()
    }, [loadJobs])

    useEffect(() => {
        if (!notice) return
        const timer = setTimeout(() => setNotice(''), 4500)
        return () => clearTimeout(timer)
    }, [notice])

    // Summary KPI stats
    const stats = useMemo(() => {
        const total = jobs.length
        const pending = jobs.filter((j) => normalizeWorkStatus(j.status) === 'pending').length
        const open = jobs.filter((j) =>
            ['open', 'assigned'].includes(normalizeWorkStatus(j.status)),
        ).length
        const completed = jobs.filter((j) =>
            ['completed', 'closed', 'resolved'].includes(normalizeWorkStatus(j.status)),
        ).length
        const cancelled = jobs.filter((j) =>
            ['cancelled', 'rejected'].includes(normalizeWorkStatus(j.status)),
        ).length

        return { total, pending, open, completed, cancelled }
    }, [jobs])

    // Filter jobs by status tab
    const tabFilteredJobs = useMemo(() => {
        if (statusFilter === 'all') return jobs
        return jobs.filter((job) => {
            const s = normalizeWorkStatus(job.status)
            if (statusFilter === 'pending') return s === 'pending'
            if (statusFilter === 'open') return ['open', 'assigned'].includes(s)
            if (statusFilter === 'completed') return ['completed', 'closed', 'resolved'].includes(s)
            if (statusFilter === 'cancelled') return ['cancelled', 'rejected'].includes(s)
            return true
        })
    }, [jobs, statusFilter])

   // --- Owner Assign Technician Handlers (Owner Team first, fallback to Skornet In-House if none available) ---
    const handleOpenAssignTechnician = async (job: JobResponse) => {
        const normalized = normalizeWorkStatus(job.status)
        if (normalized === 'completed' || normalized === 'cancelled') return

        setAssignJob(job)
        setSelectedTechId(job.technician_id ? String(job.technician_id) : '')
        setAssignError('')
        setIsLoadingTechnicians(true)

        try {
            const extractList = (res: unknown): Technician[] => {
                const raw = res as {
                    technicians?: Technician[]
                    items?: Technician[]
                    data?: {
                        technicians?: Technician[]
                        items?: Technician[]
                    }
                }
                return (
                    raw?.technicians ??
                    raw?.items ??
                    raw?.data?.technicians ??
                    raw?.data?.items ??
                    (Array.isArray(res) ? res : [])
                )
            }

            const ownerRes = await getTechniciansService()
            const ownerList = extractList(ownerRes).map((t) => ({
                ...t,
                _pool: (t as Technician & { owner_id?: unknown }).owner_id
                    ? 'Owner Team'
                    : 'Owner Team',
            }))

            const hasAvailableOwnerTech = ownerList.some(
                (t) => t.is_available !== false && t.is_active !== false,
            )

            let combinedList: Array<Technician & { _poolLabel?: string }> = ownerList.map((t) => ({
                ...t,
                _poolLabel: 'Owner Team',
            }))

            // If no owner technician is available, load Skornet in-house technicians
            if (!hasAvailableOwnerTech) {
                try {
                    const skornetRes = await getSuperAdminTechniciansService()
                    const skornetList = extractList(skornetRes).map((t) => ({
                        ...t,
                        _poolLabel: 'Skornet In-House',
                    }))

                    const seenIds = new Set(combinedList.map((t) => String(t.id)))
                    skornetList.forEach((st) => {
                        if (!seenIds.has(String(st.id))) {
                            seenIds.add(String(st.id))
                            combinedList.push(st)
                        }
                    })
                } catch {
                    // If super-admin endpoint is restricted for current role, keep ownerList as-is
                }
            }

            setTechnicians(combinedList)
        } catch (err: unknown) {
            setAssignError(
                err instanceof Error ? err.message : 'Unable to load available technicians.',
            )
        } finally {
            setIsLoadingTechnicians(false)
        }
    }

    const handleConfirmAssignTechnician = async (e: FormEvent) => {
        e.preventDefault()
        if (!assignJob) return

        if (!selectedTechId) {
            setAssignError('Please select a technician to assign.')
            return
        }

        setIsAssigning(true)
        setAssignError('')

        try {
            const chosenTech = technicians.find((t) => String(t.id) === String(selectedTechId))
            const parsedId = Number(selectedTechId) || selectedTechId

            await updateJobService(assignJob.id, {
                technician_id: parsedId,
            })

            setJobs((prev) =>
                prev.map((j) =>
                    String(j.id) === String(assignJob.id)
                        ? {
                              ...j,
                              technician_id: parsedId,
                              technician_name: chosenTech?.full_name || j.technician_name,
                          }
                        : j,
                ),
            )

            const shortCode = formatShortJobCode(assignJob.job_number, assignJob.id)
            setNotice(
                `${chosenTech?.full_name || 'Technician'} assigned to ${shortCode}!`,
            )
            setAssignJob(null)
            void loadJobs()
        } catch (err: unknown) {
            setAssignError(
                err instanceof Error ? err.message : 'Failed to assign technician.',
            )
        } finally {
            setIsAssigning(false)
        }
    }

    // --- Owner Incentive Edit Handlers ---
    const handleOpenEdit = (job: JobResponse) => {
        if (normalizeWorkStatus(job.status) !== 'completed') return
        setEditJob(job)
        const savedForJob =
            Array.isArray(job.incentives) && job.incentives.length > 0
                ? job.incentives
                : getStoredJobIncentives(job.id)
        setEditIncentives(
            savedForJob.length > 0
                ? savedForJob
                : [createEmptyIncentiveRow(job.service_type || job.type_of_work || '')],
        )
    }

    const handleUpdateEditIncentiveRow = (
        id: string,
        field: 'description' | 'qty_meter' | 'per_qty_price' | 'unit_incentive',
        rawValue: string,
    ) => {
        setEditIncentives((prev) =>
            prev.map((row) => {
                if (row.id !== id) return row
                const nextDesc = field === 'description' ? rawValue : row.description
                const nextQty = field === 'qty_meter' ? rawValue : row.qty_meter
                const nextPrice =
                    field === 'per_qty_price' ? Math.max(0, Number(rawValue) || 0) : row.per_qty_price
                const nextIncentive =
                    field === 'unit_incentive'
                        ? Math.max(0, Number(rawValue) || 0)
                        : row.unit_incentive
                return computeIncentiveLine(row.id, nextDesc, nextQty, nextPrice, nextIncentive)
            }),
        )
    }

    const handleSaveEdit = (e: FormEvent) => {
        e.preventDefault()
        if (!editJob) return

        const cleanedIncentives = editIncentives
            .filter(
                (r) =>
                    r.description.trim() !== '' ||
                    r.per_qty_price > 0 ||
                    r.unit_incentive > 0,
            )
            .map((r) =>
                computeIncentiveLine(
                    r.id,
                    r.description.trim() || editJob.service_type || 'Service',
                    r.qty_meter.trim() || '1',
                    r.per_qty_price,
                    r.unit_incentive,
                ),
            )

        saveStoredJobIncentives(editJob.id, cleanedIncentives)
        const updatedTotalAmount = cleanedIncentives.reduce((sum, item) => sum + item.amount, 0)

        setJobs((prev) =>
            prev.map((j) =>
                String(j.id) === String(editJob.id)
                    ? {
                          ...j,
                          incentives: cleanedIncentives,
                          estimated_amount:
                              cleanedIncentives.length > 0 ? updatedTotalAmount : j.estimated_amount,
                      }
                    : j,
            ),
        )

        const targetCode = formatShortJobCode(editJob.job_number, editJob.id)
        setNotice(`Incentive details saved for ${targetCode}!`)
        setEditJob(null)
    }

    const handleOpenDelete = (job: JobResponse) => {
        setDeleteJob(job)
        setDeleteError('')
    }

    const handleConfirmDelete = async () => {
        if (!deleteJob) return

        setIsDeleting(true)
        setDeleteError('')

        try {
            await deleteJobService(deleteJob.id)
            setNotice(`Work order ${deleteJob.job_number || deleteJob.id} deleted successfully!`)
            setDeleteJob(null)
            void loadJobs()
        } catch (err: unknown) {
            setDeleteError(err instanceof Error ? err.message : 'Failed to delete work order.')
        } finally {
            setIsDeleting(false)
        }
    }

    const handleOpenTransfer = (job: JobResponse) => {
        setTransferJob(job)
        setTransferReason('')
        setTransferError('')
    }

    const handleConfirmTransfer = async (e: FormEvent) => {
        e.preventDefault()
        if (!transferJob) return

        if (!transferReason.trim()) {
            setTransferError('Please provide a transfer reason.')
            return
        }

        setIsTransferring(true)
        setTransferError('')

        try {
            await transferJobService(transferJob.id, {
                transfer_reason: transferReason.trim(),
            })

            setNotice(
                `Work order ${transferJob.job_number || transferJob.id} transferred successfully!`,
            )
            setTransferJob(null)
            setTransferReason('')
            void loadJobs()
        } catch (err: unknown) {
            setTransferError(err instanceof Error ? err.message : 'Failed to transfer work order.')
        } finally {
            setIsTransferring(false)
        }
    }

    // --- Columns Definition for MuiReactTable ---
    const columns = useMemo<ColumnDef<JobResponse>[]>(() => {
        return [
            {
                id: 'job_number',
                header: 'Job / Service Code',
                accessorFn: (j) => `${j.job_number} ${j.customer_code ?? ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                filterFn: (j, val) =>
                    (j.job_number || '').toLowerCase().includes(val.toLowerCase()) ||
                    Boolean(j.customer_code?.toLowerCase().includes(val.toLowerCase())),
                cell: ({ row }) => {
                    const fullCode = row.job_number || `JOB-${row.id}`
                    const shortCode = formatShortJobCode(row.job_number, row.id)
                    const rowKey = String(row.id)
                    const isCopied = copiedCodeId === rowKey

                    return (
                        <div className="min-w-0">
                            <div className="flex items-center gap-1">
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        setSelectedJob(row)
                                    }}
                                    className="font-mono text-xs font-bold text-primary hover:underline focus-visible:outline-none cursor-pointer"
                                    title={`Full ID: ${fullCode} (Click to view details)`}
                                >
                                    {shortCode}
                                </button>
                                <button
                                    type="button"
                                    onClick={(e) => handleCopyJobCode(e, rowKey, fullCode)}
                                    title={isCopied ? 'Copied!' : `Copy full ID (${fullCode})`}
                                    className="rounded p-0.5 text-muted hover:bg-neutral-light hover:text-text transition cursor-pointer"
                                >
                                    {isCopied ? (
                                        <Check size={11} className="text-success" />
                                    ) : (
                                        <Copy size={11} />
                                    )}
                                </button>
                            </div>
                            <p className="truncate text-[10px] text-muted">
                                {row.customer_code ? `Ref: ${row.customer_code}` : 'Standard Job'}
                            </p>
                        </div>
                    )
                },
            },
            {
                id: 'customer',
                header: 'Customer & Contact',
                accessorFn: (j) =>
                    `${j.customer_name} ${j.customer_phone ?? j.customer_mobile ?? ''} ${j.customer_email ?? ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                filterFn: (j, val) =>
                    (j.customer_name || '').toLowerCase().includes(val.toLowerCase()) ||
                    (j.customer_phone || j.customer_mobile || '').includes(val) ||
                    Boolean(j.customer_email?.toLowerCase().includes(val.toLowerCase())),
                cell: ({ row }) => (
                    <div className="max-w-[160px] min-w-0 text-xs">
                        <p className="font-bold text-text truncate" title={row.customer_name || 'Customer'}>
                            {row.customer_name || 'Customer'}
                        </p>
                        {(row.customer_phone || row.customer_mobile) && (
                            <p className="flex items-center gap-1.5 text-[11px] text-muted tabular-nums mt-0.5">
                                <Phone size={11} className="text-muted/80 shrink-0" />
                                <span>+91 {row.customer_phone || row.customer_mobile}</span>
                            </p>
                        )}
                        {row.customer_email && (
                            <p className="flex items-center gap-1.5 text-[11px] text-muted mt-0.5">
                                <Mail size={11} className="text-muted/80 shrink-0" />
                                <span className="truncate max-w-[150px]">{row.customer_email}</span>
                            </p>
                        )}
                    </div>
                ),
            },
            {
                id: 'service',
                header: 'Service & Issue',
                accessorFn: (j) =>
                    `${j.service_type ?? j.type_of_work ?? ''} ${j.problem_description ?? j.remarks ?? ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                filterFn: (j, val) =>
                    (j.service_type || j.type_of_work || '').toLowerCase().includes(val.toLowerCase()) ||
                    Boolean(
                        (j.problem_description || j.remarks || '')
                            .toLowerCase()
                            .includes(val.toLowerCase()),
                    ),
                cell: ({ row }) => (
                    <div className="max-w-[160px] text-xs">
                        <p className="font-bold text-text truncate">
                            {row.service_type || row.type_of_work || 'AC Repair'}
                        </p>
                        <p
                            className="text-[11px] text-muted truncate mt-0.5"
                            title={row.problem_description || row.remarks || ''}
                        >
                            {row.problem_description || row.remarks || 'No detailed issue noted'}
                        </p>
                        {row.technician_name ? (
                            <div className="mt-1 flex items-center gap-1 text-[10px] text-primary font-semibold">
                                <User size={10} className="shrink-0" />
                                <span className="truncate">{row.technician_name}</span>
                            </div>
                        ) : (
                            <div className="mt-1 text-[10px] font-medium text-amber-600">
                                Unassigned
                            </div>
                        )}
                    </div>
                ),
            },
            {
                id: 'location',
                header: 'City & Location',
                accessorFn: (j) =>
                    `${j.customer_city ?? ''} ${j.customer_state ?? ''} ${j.customer_postal_code ?? ''} ${j.customer_address ?? j.site_address ?? ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                filterFn: (j, val) =>
                    Boolean(j.customer_city?.toLowerCase().includes(val.toLowerCase())) ||
                    Boolean(j.customer_state?.toLowerCase().includes(val.toLowerCase())) ||
                    Boolean(
                        (j.customer_address || j.site_address || '')
                            .toLowerCase()
                            .includes(val.toLowerCase()),
                    ),
                cell: ({ row }) => {
                    const cityState = [row.customer_city, row.customer_state].filter(Boolean).join(', ')
                    const pin = row.customer_postal_code
                    const address = row.customer_address || row.site_address

                    if (!cityState && !pin && !address) {
                        return <span className="text-xs text-muted">—</span>
                    }

                    return (
                        <div className="max-w-[160px] text-xs">
                            {cityState || pin ? (
                                <>
                                    <p className="flex items-center gap-1 font-semibold text-text">
                                        <MapPin size={12} className="text-muted shrink-0" />
                                        <span className="truncate">{cityState}</span>
                                        {pin && <span className="text-muted font-normal">({pin})</span>}
                                    </p>
                                    {address && (
                                        <p className="truncate text-[11px] text-muted mt-0.5" title={address}>
                                            {address}
                                        </p>
                                    )}
                                </>
                            ) : (
                                <p
                                    className="flex items-start gap-1 text-[11px] font-medium text-text"
                                    title={address || ''}
                                >
                                    <MapPin size={12} className="text-muted shrink-0 mt-0.5" />
                                    <span className="line-clamp-2">{address}</span>
                                </p>
                            )}
                        </div>
                    )
                },
            },
            {
                id: 'schedule_amount',
                header: 'Schedule & Amount',
                accessorFn: (j) => `${j.scheduled_date ?? ''} ${j.estimated_amount ?? ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                cell: ({ row }) => {
                    const isCompleted = normalizeWorkStatus(row.status) === 'completed'
                    const completedIncentives = isCompleted
                        ? resolveCompletedJobIncentives(row)
                        : []
                    const finalIncentiveTotal = completedIncentives.reduce(
                        (sum, item) => sum + item.amount,
                        0,
                    )
                    const estimatedAmount = Number(row.estimated_amount ?? 0)
                    const displayAmount =
                        isCompleted && completedIncentives.length > 0
                            ? finalIncentiveTotal
                            : estimatedAmount

                    return (
                        <div className="text-xs">
                            <div className="flex items-center gap-1.5 text-text font-medium text-[11px]">
                                <CalendarDays size={12} className="text-muted shrink-0" />
                                <span>{formatDate(row.scheduled_date)}</span>
                                {row.scheduled_time && (
                                    <span className="text-[10px] text-muted">
                                        · {row.scheduled_time.slice(0, 5)}
                                    </span>
                                )}
                            </div>
                            <div className="mt-1 text-xs">
                                {displayAmount > 0 ? (
                                    <span className="font-bold text-success">
                                        ₹{displayAmount.toLocaleString('en-IN')}
                                    </span>
                                ) : (
                                    <span className="font-medium text-muted">Unquoted</span>
                                )}
                            </div>
                        </div>
                    )
                },
            },
            {
                id: 'priority',
                header: 'Priority',
                accessorFn: (j) => j.priority || j.work_priority || 'normal',
                enableSorting: true,
                enableFiltering: true,
                filterType: 'select',
                filterOptions: [
                    { label: 'Normal', value: 'normal' },
                    { label: 'High', value: 'high' },
                    { label: 'Urgent', value: 'urgent' },
                ],
                cell: ({ row }) => (
                    <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${priorityBadgeClass(
                            row.priority || row.work_priority || 'normal',
                        )}`}
                    >
                        {formatLabel(row.priority || row.work_priority)}
                    </span>
                ),
            },
            {
                id: 'status',
                header: 'Status',
                accessorFn: (j) => normalizeWorkStatus(j.status),
                enableSorting: true,
                enableFiltering: true,
                filterType: 'select',
                filterOptions: [
                    { label: 'Pending', value: 'pending' },
                    { label: 'Open', value: 'open' },
                    { label: 'Completed', value: 'completed' },
                    { label: 'Cancelled', value: 'cancelled' },
                ],
                cell: ({ row }) => {
                    const s = normalizeWorkStatus(row.status)
                    const dotColor =
                        s === 'completed'
                            ? 'bg-success'
                            : s === 'open'
                              ? 'bg-blue-500'
                              : s === 'cancelled'
                                ? 'bg-muted'
                                : 'bg-warning'

                    return (
                        <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(s)}`}
                        >
                            <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
                            {formatLabel(s)}
                        </span>
                    )
                },
            },
            {
                id: 'actions',
                header: 'Action',
                align: 'right',
                enableSorting: false,
                enableFiltering: false,
                enableHiding: false,
                cell: ({ row }) => {
                    const isMenuOpen = menuAnchor?.job.id === row.id

                    return (
                        <div className="inline-flex items-center justify-end gap-1">
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation()
                                    setSelectedJob(row)
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2 py-1 text-xs font-semibold text-text shadow-2xs transition hover:bg-neutral-light hover:text-primary cursor-pointer"
                                title="View Details"
                            >
                                <Eye size={12} />
                                <span>View</span>
                            </button>

                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation()
                                    if (menuAnchor?.job.id === row.id) {
                                        setMenuAnchor(null)
                                        return
                                    }

                                    const rect = e.currentTarget.getBoundingClientRect()
                                    const spaceBelow = window.innerHeight - rect.bottom
                                    const openUpward = spaceBelow < 220

                                    setMenuAnchor({
                                        job: row,
                                        top: openUpward ? rect.top - 6 : rect.bottom + 6,
                                        left: Math.max(16, rect.right - 204),
                                        openUpward,
                                    })
                                }}
                                title="More actions"
                                aria-label="Open work order actions menu"
                                className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition cursor-pointer ${
                                    isMenuOpen
                                        ? 'border-primary bg-primary/10 text-primary shadow-xs ring-2 ring-primary/25'
                                        : 'border-border bg-surface text-muted hover:border-text/30 hover:bg-neutral-light hover:text-text'
                                }`}
                            >
                                <MoreHorizontal size={14} />
                            </button>
                        </div>
                    )
                },
            },
        ]
    }, [menuAnchor, canTransfer, copiedCodeId])

    const headerActions = useMemo(
        () => (
            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={() => void loadJobs()}
                    disabled={isLoading}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-text hover:bg-neutral-light disabled:opacity-50 transition shadow-2xs cursor-pointer"
                >
                    <RefreshCw
                        size={14}
                        className={isLoading ? 'animate-spin text-primary' : ''}
                    />
                    <span className="hidden xl:inline">Refresh</span>
                </button>

                <button
                    type="button"
                    onClick={() => setIsBulkImportOpen(true)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2 text-xs font-bold text-primary shadow-2xs transition hover:bg-primary/15 active:scale-[0.98] cursor-pointer"
                >
                    <UploadCloud size={15} strokeWidth={2.5} />
                    <span className="hidden sm:inline">Bulk Import</span>
                </button>

                <button
                    type="button"
                    onClick={() => navigate('/work/new')}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-primary-hover active:scale-[0.98] cursor-pointer"
                >
                    <Plus size={15} strokeWidth={2.5} />
                    <span>Add Work Order</span>
                </button>
            </div>
        ),
        [isLoading, loadJobs, navigate],
    )

    if (isAddView) {
        return (
            <>
                <PageHeader
                    title="Create New Work Order"
                    subtitle="Create and schedule a new customer service request or field dispatch."
                />
                <AddWorkPage
                    onCancel={() => navigate('/work')}
                    onSave={() => {
                        navigate('/work')
                        setNotice('Work order created successfully!')
                        void loadJobs()
                    }}
                    onOpenBulkImport={() => {
                        navigate('/work')
                        setIsBulkImportOpen(true)
                    }}
                />
            </>
        )
    }

    return (
        <main className="w-full space-y-4 sm:space-y-5 pb-12">
            <PageHeader
                title="Work Orders"
                subtitle="Live service requests, dispatch status, scheduling, and technician assignments."
                actions={headerActions}
            />

            {/* Notification / Toast */}
            {notice && (
                <div
                    role="status"
                    className="flex items-center justify-between rounded-xl border border-success/30 bg-success-light px-4 py-3 text-xs font-semibold text-success shadow-xs animate-in fade-in"
                >
                    <div className="flex items-center gap-2">
                        <CheckCircle2 size={16} />
                        <span>{notice}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setNotice('')}
                        className="text-success hover:opacity-75 cursor-pointer"
                    >
                        <X size={14} />
                    </button>
                </div>
            )}

            {/* Error Banner */}
            {error && (
                <div
                    role="alert"
                    className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger-light p-4 text-xs font-semibold text-danger shadow-xs"
                >
                    <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                    <div className="flex-1">
                        <p className="font-bold">Error loading jobs</p>
                        <p className="mt-0.5">{error}</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => void loadJobs()}
                        className="font-bold underline hover:no-underline cursor-pointer"
                    >
                        Retry
                    </button>
                </div>
            )}

            {/* Clickable KPI Metric Cards */}
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                <button
                    type="button"
                    onClick={() => setStatusFilter('all')}
                    className={`rounded-2xl border bg-surface p-4 text-left shadow-card transition-all cursor-pointer ${
                        statusFilter === 'all'
                            ? 'border-primary ring-2 ring-primary/15'
                            : 'border-border hover:border-primary/30'
                    }`}
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-muted">Total Registered Orders</p>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-text">
                                {isLoading ? '...' : stats.total}
                            </p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-light text-primary ring-1 ring-primary/20">
                            <Briefcase size={22} />
                        </div>
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() => setStatusFilter('pending')}
                    className={`rounded-2xl border bg-surface p-4 text-left shadow-card transition-all cursor-pointer ${
                        statusFilter === 'pending'
                            ? 'border-warning ring-2 ring-warning/20'
                            : 'border-border hover:border-warning/30'
                    }`}
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-warning-dark">Pending</p>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-warning-dark">
                                {isLoading ? '...' : stats.pending}
                            </p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-warning-light text-warning ring-1 ring-warning/20">
                            <Clock size={22} />
                        </div>
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() => setStatusFilter('open')}
                    className={`rounded-2xl border bg-surface p-4 text-left shadow-card transition-all cursor-pointer ${
                        statusFilter === 'open'
                            ? 'border-blue-500 ring-2 ring-blue-500/20'
                            : 'border-border hover:border-blue-500/30'
                    }`}
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-blue-600">Open</p>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-blue-600">
                                {isLoading ? '...' : stats.open}
                            </p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-200">
                            <Wrench size={22} />
                        </div>
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() => setStatusFilter('completed')}
                    className={`rounded-2xl border bg-surface p-4 text-left shadow-card transition-all cursor-pointer ${
                        statusFilter === 'completed'
                            ? 'border-success ring-2 ring-success/20'
                            : 'border-border hover:border-success/30'
                    }`}
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-success">Completed</p>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-success">
                                {isLoading ? '...' : stats.completed}
                            </p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-success-light text-success ring-1 ring-success/20">
                            <CheckCircle2 size={22} />
                        </div>
                    </div>
                </button>
            </section>

            {/* MuiReactTable */}
            {isLoading ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-surface p-16 shadow-card">
                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-light border-t-primary" />
                    <p className="mt-4 text-xs font-semibold text-muted">Loading work orders </p>
                </div>
            ) : (
                <MuiReactTable<JobResponse>
                    data={tabFilteredJobs}
                    columns={columns}
                    getRowId={(j) => String(j.id || j.job_number)}
                    onRowClick={(j) => setSelectedJob(j)}
                    exportFileName="work-orders"
                    initialPageSize={10}
                    pageSizeOptions={[5, 10, 20, 50]}
                    enableGlobalFilter={true}
                    enableColumnFilters={true}
                    enablePagination={true}
                    enableColumnVisibility={true}
                    enableDensityToggle={true}
                    topToolbarSlot={
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="inline-flex rounded-lg bg-neutral-light p-0.5" role="tablist">
                                {[
                                    { key: 'all' as StatusFilter, label: 'All Orders', count: jobs.length },
                                    { key: 'pending' as StatusFilter, label: 'Pending', count: stats.pending },
                                    { key: 'open' as StatusFilter, label: 'Open', count: stats.open },
                                    { key: 'completed' as StatusFilter, label: 'Completed', count: stats.completed },
                                    { key: 'cancelled' as StatusFilter, label: 'Cancelled', count: stats.cancelled },
                                ].map((t) => (
                                    <button
                                        key={t.key}
                                        type="button"
                                        role="tab"
                                        aria-selected={statusFilter === t.key}
                                        onClick={() => setStatusFilter(t.key)}
                                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                                            statusFilter === t.key
                                                ? 'bg-surface text-text shadow-2xs font-bold'
                                                : 'text-muted hover:text-text'
                                        }`}
                                    >
                                        {t.label}{' '}
                                        <span className="tabular-nums text-muted font-normal ml-0.5">
                                            ({t.count})
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    }
                    emptyMessage={
                        statusFilter !== 'all'
                            ? `No ${statusFilter.replace('_', ' ')} work orders found.`
                            : 'No work orders created yet.'
                    }
                    emptySubMessage="Try adjusting your search criteria, column filters, or create a new work order."
                />
            )}

            {/* Floating Action Menu */}
            {menuAnchor && (() => {
                const menuStatus = normalizeWorkStatus(menuAnchor.job.status)
                const isMenuCompleted = menuStatus === 'completed'
                const canAssignThisJob =
                    menuStatus !== 'completed' && menuStatus !== 'cancelled'
                const canTransferThisJob =
                    canTransfer && menuStatus !== 'completed' && menuStatus !== 'cancelled'

                return (
                    <>
                        <div
                            className="fixed inset-0 z-40"
                            onClick={() => setMenuAnchor(null)}
                        />
                        <div
                            className="fixed z-50 w-52 overflow-hidden rounded-2xl border border-border bg-surface p-1 shadow-xl animate-in fade-in zoom-in-95"
                            style={{
                                top: menuAnchor.openUpward ? undefined : `${menuAnchor.top}px`,
                                bottom: menuAnchor.openUpward
                                    ? `${window.innerHeight - menuAnchor.top}px`
                                    : undefined,
                                left: `${menuAnchor.left}px`,
                            }}
                        >
                            <button
                                type="button"
                                onClick={() => {
                                    const target = menuAnchor.job
                                    setMenuAnchor(null)
                                    setSelectedJob(target)
                                }}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-text transition hover:bg-neutral-light cursor-pointer"
                            >
                                <Eye size={14} className="text-muted" />
                                <span>View Details</span>
                            </button>

                            {canAssignThisJob && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const target = menuAnchor.job
                                        setMenuAnchor(null)
                                        void handleOpenAssignTechnician(target)
                                    }}
                                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-primary transition hover:bg-primary-light/50 cursor-pointer"
                                >
                                    <UserPlus size={14} />
                                    <span>
                                        {menuAnchor.job.technician_name
                                            ? 'Reassign Technician'
                                            : 'Assign Technician'}
                                    </span>
                                </button>
                            )}

                            {isMenuCompleted && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const target = menuAnchor.job
                                        setMenuAnchor(null)
                                        handleOpenEdit(target)
                                    }}
                                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-text transition hover:bg-neutral-light cursor-pointer"
                                >
                                    <Edit2 size={14} className="text-muted" />
                                    <span>Edit Incentives</span>
                                </button>
                            )}

                            {canTransferThisJob && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const target = menuAnchor.job
                                        setMenuAnchor(null)
                                        handleOpenTransfer(target)
                                    }}
                                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-blue-600 transition hover:bg-blue-50 cursor-pointer"
                                >
                                    <ArrowRightLeft size={14} className="text-blue-500" />
                                    <span>Transfer Job</span>
                                </button>
                            )}

                            <div className="my-1 border-t border-border" />

                            <button
                                type="button"
                                onClick={() => {
                                    const target = menuAnchor.job
                                    setMenuAnchor(null)
                                    handleOpenDelete(target)
                                }}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-danger transition hover:bg-danger-light cursor-pointer"
                            >
                                <Trash2 size={14} />
                                <span>Delete Work Order</span>
                            </button>
                        </div>
                    </>
                )
            })()}

            {/* Clean, No-Scroll View Job Details Modal */}
            {selectedJob && (() => {
                const normalizedStatus = normalizeWorkStatus(selectedJob.status)
                const isCompleted = normalizedStatus === 'completed'
                const canAssignSelected =
                    normalizedStatus !== 'completed' && normalizedStatus !== 'cancelled'
                const canTransferSelected =
                    canTransfer && normalizedStatus !== 'completed' && normalizedStatus !== 'cancelled'
                const jobIncentives = isCompleted ? resolveCompletedJobIncentives(selectedJob) : []
                const totalIncentive = jobIncentives.reduce((sum, r) => sum + r.unit_incentive, 0)
                const totalAmount = jobIncentives.reduce((sum, r) => sum + r.amount, 0)
                const applianceInfo =
                    selectedJob.ac_brand_model ||
                    [selectedJob.ac_name, selectedJob.ac_model].filter(Boolean).join(' ')
                const fullAddress = [
                    selectedJob.customer_address || selectedJob.site_address,
                    selectedJob.customer_city,
                    selectedJob.customer_state,
                    selectedJob.customer_postal_code,
                ]
                    .filter(Boolean)
                    .join(', ')

                return (
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="job-details-title"
                        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs animate-in fade-in duration-200"
                    >
                        <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
                            {/* Modal Header */}
                            <div className="flex items-center justify-between border-b border-border bg-neutral-light/30 px-5 py-3.5">
                                <div className="flex items-center gap-2.5">
                                    <div>
                                        <h3 id="job-details-title" className="text-sm font-bold text-text">
                                            Work Order Details
                                        </h3>
                                        <p className="font-mono text-[11px] font-bold text-primary">
                                            {formatShortJobCode(selectedJob.job_number, selectedJob.id)}
                                            {selectedJob.customer_code ? ` • Ref: ${selectedJob.customer_code}` : ''}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span
                                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(normalizedStatus)}`}
                                    >
                                        {formatLabel(normalizedStatus)}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedJob(null)}
                                        className="rounded-lg p-1 text-muted hover:bg-neutral-light hover:text-text transition cursor-pointer"
                                    >
                                        <X size={18} />
                                    </button>
                                </div>
                            </div>

                            {/* Clean Aligned Service & Customer Info */}
                            <div className="space-y-3.5 p-5 text-xs">
                                {isCompleted && !selectedJob.technician_name && (
                                    <div className="flex items-center gap-2 rounded-xl border border-warning/40 bg-warning-light/60 px-3.5 py-2 text-[11px] font-semibold text-warning-dark">
                                        <AlertTriangle size={14} className="shrink-0" />
                                        <span>
                                            No technician linked to this completed work order. Verify technician assignment before settling incentives.
                                        </span>
                                    </div>
                                )}

                                <div className="rounded-xl border border-border/80 bg-neutral-light/20 p-4">
                                    <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
                                        <div>
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                                Customer
                                            </p>
                                            <p className="mt-0.5 font-bold text-text">
                                                {selectedJob.customer_name || '—'}
                                            </p>
                                            {(selectedJob.customer_phone || selectedJob.customer_mobile) && (
                                                <p className="text-[11px] text-muted tabular-nums">
                                                    +91 {selectedJob.customer_phone || selectedJob.customer_mobile}
                                                </p>
                                            )}
                                        </div>

                                        <div>
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                                Service Type
                                            </p>
                                            <p className="mt-0.5 font-bold text-text">
                                                {selectedJob.service_type || selectedJob.type_of_work || 'AC Installation'}
                                            </p>
                                            {applianceInfo && (
                                                <p className="text-[11px] text-muted truncate">
                                                    {applianceInfo}
                                                </p>
                                            )}
                                        </div>

                                        <div>
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                                Assigned Technician
                                            </p>
                                            <p className="mt-0.5 font-bold text-text">
                                                {selectedJob.technician_name || 'Unassigned'}
                                            </p>
                                        </div>

                                        <div>
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                                Scheduled Date & Time
                                            </p>
                                            <p className="mt-0.5 font-semibold text-text">
                                                {formatDate(selectedJob.scheduled_date)}
                                                {selectedJob.scheduled_time
                                                    ? ` · ${selectedJob.scheduled_time.slice(0, 5)}`
                                                    : ''}
                                            </p>
                                        </div>

                                        <div>
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                                {isCompleted && jobIncentives.length > 0
                                                    ? 'Final Amount'
                                                    : 'Estimated Amount'}
                                            </p>
                                            <p className="mt-0.5 font-bold text-success tabular-nums">
                                                {(() => {
                                                    const shownAmount =
                                                        isCompleted && jobIncentives.length > 0
                                                            ? totalAmount
                                                            : Number(selectedJob.estimated_amount ?? 0)
                                                    return shownAmount > 0
                                                        ? `₹${shownAmount.toLocaleString('en-IN')}`
                                                        : 'Unquoted'
                                                })()}
                                            </p>
                                        </div>

                                        <div>
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                                Priority
                                            </p>
                                            <div className="mt-0.5">
                                                <span
                                                    className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${priorityBadgeClass(
                                                        selectedJob.priority || selectedJob.work_priority || 'normal',
                                                    )}`}
                                                >
                                                    {formatLabel(selectedJob.priority || selectedJob.work_priority)}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {(fullAddress || selectedJob.problem_description || selectedJob.remarks) && (
                                        <div className="mt-3 grid grid-cols-1 gap-2 border-t border-border/60 pt-2.5 sm:grid-cols-2">
                                            {fullAddress && (
                                                <div>
                                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                                        Location
                                                    </p>
                                                    <p className="mt-0.5 text-[11px] text-text">{fullAddress}</p>
                                                </div>
                                            )}
                                            {(selectedJob.problem_description || selectedJob.remarks) && (
                                                <div>
                                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                                        Issue / Description
                                                    </p>
                                                    <p className="mt-0.5 text-[11px] text-text">
                                                        {selectedJob.problem_description || selectedJob.remarks}
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Incentive Details — Visible ONLY when Work Status is Completed */}
                                {isCompleted && (
                                    <div className="rounded-xl border border-primary/25 bg-primary-light/10 p-3.5 space-y-2.5">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
                                                    Incentive Details
                                                </p>
                                                <p className="text-[10px] text-muted">
                                                    Amount = (Qty/Meter × Unit Price) + Incentive
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const target = selectedJob
                                                    setSelectedJob(null)
                                                    handleOpenEdit(target)
                                                }}
                                                className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-bold text-white hover:bg-primary-hover transition cursor-pointer"
                                            >
                                                {jobIncentives.length === 0 ? (
                                                    <>
                                                        <Plus size={12} />
                                                        <span>Add Incentives</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Edit2 size={11} />
                                                        <span>Edit Incentives</span>
                                                    </>
                                                )}
                                            </button>
                                        </div>

                                        {jobIncentives.length === 0 ? (
                                            <div className="rounded-xl border border-border bg-surface px-4 py-3 text-center">
                                                <p className="text-xs font-semibold text-text">
                                                    No incentive details added yet
                                                </p>
                                                <p className="mt-0.5 text-[11px] text-muted">
                                                    Click &ldquo;Add Incentives&rdquo; above to enter service incentive details.
                                                </p>
                                            </div>
                                        ) : (
                                            <div className="max-h-48 overflow-y-auto rounded-xl border border-border bg-surface">
                                                <table className="w-full border-collapse text-left text-xs">
                                                    <thead className="sticky top-0 bg-neutral-light">
                                                        <tr className="border-b border-border text-[10px] font-bold uppercase tracking-wider text-muted">
                                                            <th className="px-3 py-2">Description</th>
                                                            <th className="px-2.5 py-2 text-center">Qty/Meter</th>
                                                            <th className="px-2.5 py-2 text-right">Unit Price</th>
                                                            <th className="px-2.5 py-2 text-right">Incentive</th>
                                                            <th className="px-3 py-2 text-right">Amount</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-border/70">
                                                        {jobIncentives.map((row) => (
                                                            <tr key={row.id}>
                                                                <td className="px-3 py-2 font-semibold text-text">
                                                                    {row.description}
                                                                </td>
                                                                <td className="px-2.5 py-2 text-center text-muted">
                                                                    {row.qty_meter}
                                                                </td>
                                                                <td className="px-2.5 py-2 text-right text-text tabular-nums">
                                                                    ₹{row.per_qty_price.toLocaleString('en-IN')}
                                                                </td>
                                                                <td className="px-2.5 py-2 text-right font-semibold text-primary tabular-nums">
                                                                    ₹{row.unit_incentive.toLocaleString('en-IN')}
                                                                </td>
                                                                <td className="px-3 py-2 text-right font-bold text-text tabular-nums">
                                                                    ₹{row.amount.toLocaleString('en-IN')}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                    <tfoot>
                                                        <tr className="border-t border-border bg-neutral-light/50 font-bold">
                                                            <td
                                                                colSpan={3}
                                                                className="px-3 py-2 text-right text-muted"
                                                            >
                                                                Total
                                                            </td>
                                                            <td className="px-2.5 py-2 text-right text-primary tabular-nums">
                                                                ₹{totalIncentive.toLocaleString('en-IN')}
                                                            </td>
                                                            <td className="px-3 py-2 text-right text-success tabular-nums">
                                                                ₹{totalAmount.toLocaleString('en-IN')}
                                                            </td>
                                                        </tr>
                                                    </tfoot>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Modal Footer */}
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-neutral-light/30 px-5 py-3">
                                <div className="flex flex-wrap items-center gap-2">
                                    {canAssignSelected && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const target = selectedJob
                                                setSelectedJob(null)
                                                void handleOpenAssignTechnician(target)
                                            }}
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary-light/40 px-3.5 py-1.5 text-xs font-bold text-primary hover:bg-primary-light transition cursor-pointer"
                                        >
                                            <UserPlus size={13} />
                                            <span>
                                                {selectedJob.technician_name
                                                    ? 'Reassign Technician'
                                                    : 'Assign Technician'}
                                            </span>
                                        </button>
                                    )}

                                    {canTransferSelected && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const target = selectedJob
                                                setSelectedJob(null)
                                                handleOpenTransfer(target)
                                            }}
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-bold text-blue-600 hover:bg-blue-100 transition cursor-pointer"
                                        >
                                            <ArrowRightLeft size={13} />
                                            <span>Transfer Job</span>
                                        </button>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setSelectedJob(null)}
                                    className="rounded-xl bg-primary px-4 py-1.5 text-xs font-bold text-white hover:bg-primary-hover shadow-xs transition cursor-pointer"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                )
            })()}

            {/* Owner Assign Technician Modal */}
            {assignJob && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="assign-tech-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs animate-in fade-in duration-200"
                >
                    <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
                        <div className="flex items-center justify-between border-b border-border bg-neutral-light/30 px-5 py-4">
                            <div>
                                <h3
                                    id="assign-tech-title"
                                    className="flex items-center gap-2 text-sm font-bold text-text"
                                >
                                    <UserPlus size={16} className="text-primary" />
                                    {assignJob.technician_name ? 'Reassign Technician' : 'Assign Technician'}
                                </h3>
                                <p className="mt-0.5 text-[11px] font-bold text-primary">
                                    {formatShortJobCode(assignJob.job_number, assignJob.id)} • {assignJob.customer_name}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setAssignJob(null)}
                                className="rounded-lg p-1.5 text-muted hover:bg-neutral-light hover:text-text transition cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {assignError && (
                            <div className="mx-5 mt-4 flex items-center gap-2 rounded-xl border border-danger/30 bg-danger-light p-3 text-xs text-danger">
                                <AlertTriangle size={15} className="shrink-0" />
                                <span>{assignError}</span>
                            </div>
                        )}

                        <form onSubmit={handleConfirmAssignTechnician} className="p-5 space-y-4 text-xs">
                            <div className="rounded-xl border border-border/80 bg-neutral-light/30 p-3 text-[11px] text-muted">
                                Once assigned, this work order will be dispatched directly to the selected technician&apos;s mobile app.
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-text">
                                    Select Field Technician <span className="text-red-500">*</span>
                                </label>
                                <select
                                    value={selectedTechId}
                                    onChange={(e) => setSelectedTechId(e.target.value)}
                                    disabled={isLoadingTechnicians}
                                    className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-xs font-medium text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                                    required
                                >
                                    <option value="">-- Choose Technician --</option>
                                    {technicians.map((tech) => {
                                        const poolTag =
                                            (tech as Technician & { _poolLabel?: string })._poolLabel ||
                                            'Owner Team'
                                        const availTag =
                                            tech.is_available === false ? 'Busy' : 'Available'
                                        return (
                                            <option key={tech.id} value={String(tech.id)}>
                                                {tech.full_name} • {poolTag} ({availTag})
                                            </option>
                                        )
                                    })}
                                </select>
                                {isLoadingTechnicians && (
                                    <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted">
                                        <RefreshCw size={11} className="animate-spin" />
                                        Loading technicians...
                                    </p>
                                )}
                            </div>

                            <div className="flex items-center justify-end gap-2.5 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setAssignJob(null)}
                                    disabled={isAssigning}
                                    className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text hover:bg-neutral-light transition cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isAssigning || isLoadingTechnicians || !selectedTechId}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2 text-xs font-bold text-white hover:bg-primary-hover shadow-xs disabled:opacity-60 transition cursor-pointer"
                                >
                                    {isAssigning && <RefreshCw size={13} className="animate-spin" />}
                                    Assign Technician
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Owner Incentive Edit Modal */}
            {editJob && (() => {
                const editTotalIncentive = editIncentives.reduce(
                    (sum, r) => sum + r.unit_incentive,
                    0,
                )
                const editTotalAmount = editIncentives.reduce((sum, r) => sum + r.amount, 0)

                return (
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="edit-job-title"
                        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs animate-in fade-in duration-200"
                    >
                        <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
                            <div className="flex items-center justify-between border-b border-border bg-neutral-light/30 px-5 py-3.5">
                                <div>
                                    <h3
                                        id="edit-job-title"
                                        className="flex items-center gap-1.5 text-sm font-bold text-text"
                                    >
                                        <Edit2 size={15} className="text-primary" />
                                        Owner Incentive Details
                                    </h3>
                                    <p className="mt-0.5 text-[11px] text-muted">
                                        <span className="font-mono font-bold text-primary">
                                            {formatShortJobCode(editJob.job_number, editJob.id)}
                                        </span>
                                        {' • '}
                                        <span className="font-semibold text-text">
                                            {editJob.customer_name || 'Customer'}
                                        </span>
                                        {' • '}
                                        <span>{editJob.service_type || editJob.type_of_work || 'Service'}</span>
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setEditJob(null)}
                                    className="rounded-lg p-1 text-muted hover:bg-neutral-light hover:text-text transition cursor-pointer"
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            <form onSubmit={handleSaveEdit} className="p-5 space-y-3.5 text-xs">
                                <div className="text-[11px] text-muted">
                                    Calculation:{' '}
                                    <strong className="text-text">(Qty/Meter × Unit Price) + Incentive</strong>
                                </div>

                                <div className="max-h-72 overflow-y-auto rounded-xl border border-border bg-surface">
                                    <table className="w-full border-collapse text-left text-xs">
                                        <thead className="sticky top-0 z-10 bg-neutral-light">
                                            <tr className="border-b border-border text-[10px] font-bold uppercase tracking-wider text-muted">
                                                <th className="px-3 py-2">Description</th>
                                                <th className="w-24 px-2 py-2">Qty/Meter</th>
                                                <th className="w-28 px-2 py-2">Unit Price</th>
                                                <th className="w-28 px-2 py-2">Incentive</th>
                                                <th className="w-24 px-2.5 py-2 text-right">Amount</th>
                                                <th className="w-20 px-2 py-2 text-center">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border/70">
                                            {editIncentives.length === 0 ? (
                                                <tr>
                                                    <td colSpan={6} className="px-4 py-5 text-center">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setEditIncentives([
                                                                    createEmptyIncentiveRow(
                                                                        editJob.service_type || '',
                                                                    ),
                                                                ])
                                                            }
                                                            className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-white hover:bg-primary-hover transition cursor-pointer"
                                                        >
                                                            <Plus size={13} />
                                                            <span>Add Item</span>
                                                        </button>
                                                    </td>
                                                </tr>
                                            ) : (
                                                editIncentives.map((row) => (
                                                    <tr key={row.id}>
                                                        <td className="px-2.5 py-1.5">
                                                            <input
                                                                type="text"
                                                                placeholder="Service / Item"
                                                                value={row.description}
                                                                onChange={(e) =>
                                                                    handleUpdateEditIncentiveRow(
                                                                        row.id,
                                                                        'description',
                                                                        e.target.value,
                                                                    )
                                                                }
                                                                className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-text outline-none focus:border-primary"
                                                            />
                                                        </td>
                                                        <td className="px-1.5 py-1.5">
                                                            <input
                                                                type="text"
                                                                placeholder="1 or 2M"
                                                                value={row.qty_meter}
                                                                onChange={(e) =>
                                                                    handleUpdateEditIncentiveRow(
                                                                        row.id,
                                                                        'qty_meter',
                                                                        e.target.value,
                                                                    )
                                                                }
                                                                className="w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-xs text-text outline-none focus:border-primary"
                                                            />
                                                        </td>
                                                        <td className="px-1.5 py-1.5">
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                value={row.per_qty_price}
                                                                onChange={(e) =>
                                                                    handleUpdateEditIncentiveRow(
                                                                        row.id,
                                                                        'per_qty_price',
                                                                        e.target.value,
                                                                    )
                                                                }
                                                                className="w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-xs text-text tabular-nums outline-none focus:border-primary"
                                                            />
                                                        </td>
                                                        <td className="px-1.5 py-1.5">
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                value={row.unit_incentive}
                                                                onChange={(e) =>
                                                                    handleUpdateEditIncentiveRow(
                                                                        row.id,
                                                                        'unit_incentive',
                                                                        e.target.value,
                                                                    )
                                                                }
                                                                className="w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-xs text-text tabular-nums outline-none focus:border-primary"
                                                            />
                                                        </td>
                                                        <td className="px-2.5 py-1.5 text-right font-bold text-text tabular-nums">
                                                            ₹{row.amount.toLocaleString('en-IN')}
                                                        </td>
                                                        <td className="px-2 py-1.5 text-center">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setEditIncentives((prev) =>
                                                                        prev.filter((r) => r.id !== row.id),
                                                                    )
                                                                }
                                                                title="Delete item"
                                                                className="rounded p-1 text-muted hover:bg-danger-light hover:text-danger transition cursor-pointer"
                                                            >
                                                                <Trash2 size={13} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                        {editIncentives.length > 0 && (
                                            <tfoot>
                                                <tr className="border-t border-border bg-neutral-light/50 font-bold">
                                                    <td colSpan={2} className="px-2.5 py-2">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setEditIncentives((prev) => [
                                                                    ...prev,
                                                                    createEmptyIncentiveRow(),
                                                                ])
                                                            }
                                                            className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-bold text-white shadow-2xs hover:bg-primary-hover transition cursor-pointer"
                                                        >
                                                            <Plus size={12} strokeWidth={2.5} />
                                                            <span>Add Item</span>
                                                        </button>
                                                    </td>
                                                    <td className="px-2 py-2 text-right text-muted">
                                                        Total
                                                    </td>
                                                    <td className="px-2 py-2 text-primary tabular-nums">
                                                        ₹{editTotalIncentive.toLocaleString('en-IN')}
                                                    </td>
                                                    <td className="px-2.5 py-2 text-right text-success tabular-nums">
                                                        ₹{editTotalAmount.toLocaleString('en-IN')}
                                                    </td>
                                                    <td />
                                                </tr>
                                            </tfoot>
                                        )}
                                    </table>
                                </div>

                                <div className="flex items-center justify-end gap-2.5 pt-1">
                                    <button
                                        type="button"
                                        onClick={() => setEditJob(null)}
                                        className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text hover:bg-neutral-light transition cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        className="rounded-xl bg-primary px-5 py-2 text-xs font-bold text-white hover:bg-primary-hover shadow-xs transition cursor-pointer"
                                    >
                                        Save Incentives
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            })()}

            {/* Transfer Job Modal */}
            {transferJob && canTransfer && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="transfer-job-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs animate-in fade-in duration-200"
                >
                    <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
                        <div className="flex items-center justify-between border-b border-border bg-neutral-light/30 px-5 py-4">
                            <div>
                                <h3
                                    id="transfer-job-title"
                                    className="text-sm font-bold text-text flex items-center gap-2 text-blue-600"
                                >
                                    <ArrowRightLeft size={16} />
                                    Transfer Work Order to Skornet
                                </h3>
                                <p className="text-[11px] font-bold text-primary mt-0.5">
                                    {formatShortJobCode(transferJob.job_number, transferJob.id)} • {transferJob.customer_name}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setTransferJob(null)}
                                className="rounded-lg p-1.5 text-muted hover:bg-neutral-light hover:text-text transition cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {transferError && (
                            <div className="mx-5 mt-4 flex items-center gap-2 rounded-xl border border-danger/30 bg-danger-light p-3 text-xs text-danger">
                                <AlertTriangle size={15} className="shrink-0" />
                                <span>{transferError}</span>
                            </div>
                        )}

                        <form onSubmit={handleConfirmTransfer} className="p-5 space-y-4 text-xs">
                            <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-3 text-[11px] text-blue-700">
                                <p className="font-semibold">Work Transfer Request</p>
                                <p className="mt-0.5 text-blue-600/80">
                                    If your technicians are unavailable, transferring this work order will route it to Skornet for dispatch.
                                </p>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-text">
                                    Transfer Reason <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    rows={3}
                                    placeholder="e.g., All field technicians are occupied on scheduled jobs..."
                                    value={transferReason}
                                    onChange={(e) => setTransferReason(e.target.value)}
                                    className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-xs text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                                    required
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2.5 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setTransferJob(null)}
                                    disabled={isTransferring}
                                    className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text hover:bg-neutral-light transition cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isTransferring || !transferReason.trim()}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700 shadow-xs disabled:opacity-60 transition cursor-pointer"
                                >
                                    {isTransferring && <RefreshCw size={13} className="animate-spin" />}
                                    Confirm Transfer
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteJob && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="delete-job-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs animate-in fade-in duration-200"
                >
                    <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
                        <div className="p-5 text-center">
                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-danger-light text-danger">
                                <Trash2 size={24} />
                            </div>
                            <h3 id="delete-job-title" className="mt-3 text-base font-bold text-text">
                                Delete Work Order?
                            </h3>
                            <p className="mt-1 text-xs text-muted">
                                Are you sure you want to delete{' '}
                                <span className="font-bold text-text">
                                    {deleteJob.job_number || `JOB-${deleteJob.id}`}
                                </span>{' '}
                                for{' '}
                                <span className="font-bold text-text">{deleteJob.customer_name}</span>?
                            </p>

                            {deleteError && (
                                <div className="mt-3 flex items-center gap-2 rounded-xl border border-danger/30 bg-danger-light p-2.5 text-xs text-danger text-left">
                                    <AlertTriangle size={15} className="shrink-0" />
                                    <span>{deleteError}</span>
                                </div>
                            )}

                            <div className="mt-5 flex items-center justify-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => setDeleteJob(null)}
                                    disabled={isDeleting}
                                    className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text hover:bg-neutral-light transition cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={handleConfirmDelete}
                                    disabled={isDeleting}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-danger px-5 py-2 text-xs font-bold text-white hover:bg-danger/90 shadow-xs disabled:opacity-60 transition cursor-pointer"
                                >
                                    {isDeleting && <RefreshCw size={13} className="animate-spin" />}
                                    Yes, Delete Order
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Bulk Import Modal */}
            <BulkImportJobsModal
                isOpen={isBulkImportOpen}
                onClose={() => setIsBulkImportOpen(false)}
                onSuccess={(count) => {
                    setNotice(
                        `Bulk import successful! Created ${count} work order${count === 1 ? '' : 's'}.`,
                    )
                    void loadJobs()
                }}
            />
        </main>
    )
}