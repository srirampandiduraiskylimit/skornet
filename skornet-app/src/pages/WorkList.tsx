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
import { getTechniciansService } from '../services/technician.service'
import { useAuth } from '../context/AuthContext'
import type { JobIncentiveItem, JobResponse, Technician, UpdateJobPayload } from '../types/work.types'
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

function toApiWorkStatus(uiStatus: string | null | undefined): string {
    const s = normalizeWorkStatus(uiStatus)
    if (s === 'open') return 'assigned'
    return s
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

function formatShortJobCode(code: string | null | undefined, fallbackId: string | number): string {
    const raw = (code || `JOB-${fallbackId}`).trim()
    const stripped = raw.replace(/^JOB-/i, '')
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(stripped) || stripped.length > 14) {
        return `JOB-${stripped.slice(0, 6).toUpperCase()}`
    }
    return raw
}

export default function WorkList() {
    const { user, isAdmin, isSuperAdmin } = useAuth()
    const roleName = (user?.role_name || user?.role || '').toLowerCase()

    const canTransfer =
        (isAdmin || roleName === 'admin') &&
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

    // Edit Modal state (PUT /api/v1/jobs/{job_id} + Owner Incentive Configuration)
    const [editJob, setEditJob] = useState<JobResponse | null>(null)
    const [editForm, setEditForm] = useState<UpdateJobPayload>({})
    const [editIncentives, setEditIncentives] = useState<JobIncentiveItem[]>([])
    const [isUpdating, setIsUpdating] = useState(false)
    const [updateError, setUpdateError] = useState('')

    // Delete Modal state (DELETE /api/v1/jobs/{job_id})
    const [deleteJob, setDeleteJob] = useState<JobResponse | null>(null)
    const [isDeleting, setIsDeleting] = useState(false)
    const [deleteError, setDeleteError] = useState('')

    // Transfer Modal state (POST /api/v1/jobs/{job_id}/transfer)
    const [transferJob, setTransferJob] = useState<JobResponse | null>(null)
    const [transferReason, setTransferReason] = useState('')
    const [isTransferring, setIsTransferring] = useState(false)
    const [transferError, setTransferError] = useState('')

    // Technicians for assignment/editing
    const [technicians, setTechnicians] = useState<Technician[]>([])

    useEffect(() => {
        let isMounted = true
        const fetchTechs = async () => {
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
                console.warn('Could not load technicians:', err)
            }
        }
        void fetchTechs()
        return () => {
            isMounted = false
        }
    }, [])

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

    // --- Work Order Edit & Per-Order Incentive Handlers ---
    const handleOpenEdit = (job: JobResponse) => {
        setEditJob(job)
        setUpdateError('')

        const savedForJob =
            Array.isArray(job.incentives) && job.incentives.length > 0
                ? job.incentives
                : getStoredJobIncentives(job.id)
        setEditIncentives(savedForJob)

        setEditForm({
            customer_name: job.customer_name || '',
            customer_phone: job.customer_phone || job.customer_mobile || '',
            customer_alternate_phone: job.customer_alternate_phone || '',
            customer_email: job.customer_email || '',
            customer_address: job.customer_address || job.site_address || '',
            customer_city: job.customer_city || '',
            customer_state: job.customer_state || '',
            customer_postal_code: job.customer_postal_code || '',
            service_type: job.service_type || job.type_of_work || 'AC Repair',
            problem_description: job.problem_description || job.remarks || '',
            priority: job.priority || job.work_priority || 'normal',
            scheduled_date: job.scheduled_date || '',
            scheduled_time: job.scheduled_time || '10:30:00',
            estimated_amount: typeof job.estimated_amount === 'number' ? job.estimated_amount : 0,
            status: normalizeWorkStatus(job.status),
            technician_id: job.technician_id ?? null,
        })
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
                const nextUnitInc =
                    field === 'unit_incentive'
                        ? Math.max(0, Number(rawValue) || 0)
                        : row.unit_incentive
                return computeIncentiveLine(row.id, nextDesc, nextQty, nextPrice, nextUnitInc)
            }),
        )
    }

    const handleSaveEdit = async (e: FormEvent) => {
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
                    r.description.trim() || editForm.service_type?.trim() || 'Service',
                    r.qty_meter.trim() || '1',
                    r.per_qty_price,
                    r.unit_incentive,
                ),
            )

        setIsUpdating(true)
        setUpdateError('')

        try {
            await updateJobService(editJob.id, {
                customer_name: editForm.customer_name?.trim(),
                customer_phone: (editForm.customer_phone || '').replace(/\D/g, ''),
                customer_alternate_phone:
                    editForm.customer_alternate_phone?.replace(/\D/g, '') || undefined,
                customer_email: editForm.customer_email?.trim() || undefined,
                customer_address: editForm.customer_address?.trim(),
                customer_city: editForm.customer_city?.trim(),
                customer_state: editForm.customer_state?.trim(),
                customer_postal_code: editForm.customer_postal_code?.trim(),
                service_type: editForm.service_type?.trim(),
                problem_description: editForm.problem_description?.trim(),
                priority: editForm.priority,
                scheduled_date: editForm.scheduled_date,
                scheduled_time: editForm.scheduled_time?.trim()
                    ? editForm.scheduled_time.trim().length === 5
                        ? `${editForm.scheduled_time.trim()}:00`
                        : editForm.scheduled_time.trim()
                    : '10:30:00',
                estimated_amount: Number(editForm.estimated_amount) || 0,
                status: toApiWorkStatus(editForm.status),
                technician_id: editForm.technician_id
                    ? Number(editForm.technician_id) || editForm.technician_id
                    : null,
            })

            // Save Owner's configured incentive items for this work order
            // (Remains hidden while Pending/Open, and displays automatically once status is Completed)
            saveStoredJobIncentives(editJob.id, cleanedIncentives)

            setNotice(`Work order ${editJob.job_number || editJob.id} updated successfully!`)
            setEditJob(null)
            await loadJobs()
        } catch (err: unknown) {
            setUpdateError(err instanceof Error ? err.message : 'Failed to update work order.')
        } finally {
            setIsUpdating(false)
        }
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
                        {row.technician_name && (
                            <div className="mt-1 flex items-center gap-1 text-[10px] text-primary font-semibold">
                                <User size={10} className="shrink-0" />
                                <span className="truncate">{row.technician_name}</span>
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
                    const amount = Number(row.estimated_amount ?? 0)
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
                                {amount > 0 ? (
                                    <span className="font-bold text-success">
                                        ₹{amount.toLocaleString('en-IN')}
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
                    const isComplete = s.includes('complete') || s === 'closed' || s === 'resolved'
                    const isOpen = s === 'open' || s === 'assigned'
                    const isCancelled = s.includes('cancel') || s === 'rejected'

                    const badgeStyle = isComplete
                        ? 'bg-success-light text-success ring-1 ring-success/20'
                        : isOpen
                          ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
                          : isCancelled
                            ? 'bg-neutral-light text-muted ring-1 ring-border'
                            : 'bg-warning-light text-warning-dark ring-1 ring-warning/30'

                    const dotColor = isComplete
                        ? 'bg-success'
                        : isOpen
                          ? 'bg-blue-500'
                          : isCancelled
                            ? 'bg-muted'
                            : 'bg-warning'

                    return (
                        <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeStyle}`}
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
                                    const openUpward = spaceBelow < 200

                                    setMenuAnchor({
                                        job: row,
                                        top: openUpward ? rect.top - 6 : rect.bottom + 6,
                                        left: Math.max(16, rect.right - 192),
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

            {/* KPI Metric Cards */}
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                <div className="rounded-2xl border border-border bg-surface p-4 shadow-card hover:border-primary/30 transition-all">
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
                </div>

                <div className="rounded-2xl border border-border bg-surface p-4 shadow-card hover:border-warning/30 transition-all">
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
                </div>

                <div className="rounded-2xl border border-border bg-surface p-4 shadow-card hover:border-blue-500/30 transition-all">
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
                </div>

                <div className="rounded-2xl border border-border bg-surface p-4 shadow-card hover:border-success/30 transition-all">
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
                </div>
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
            {menuAnchor && (
                <>
                    <div
                        className="fixed inset-0 z-40"
                        onClick={() => setMenuAnchor(null)}
                    />
                    <div
                        className="fixed z-50 w-48 overflow-hidden rounded-2xl border border-border bg-surface p-1 shadow-xl animate-in fade-in zoom-in-95"
                        style={{
                            top: menuAnchor.openUpward ? undefined : `${menuAnchor.top}px`,
                            bottom: menuAnchor.openUpward ? `${window.innerHeight - menuAnchor.top}px` : undefined,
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
                            <span>Edit Work Order</span>
                        </button>

                        {canTransfer && (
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
            )}

            {/* View Job Details Modal */}
            {selectedJob && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="job-details-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs animate-in fade-in duration-200"
                >
                    <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
                        <div className="flex items-center justify-between border-b border-border bg-neutral-light/30 px-5 py-4">
                            <div>
                                <h3 id="job-details-title" className="text-sm font-bold text-text">
                                    Work Order Details
                                </h3>
                                <p className="text-[11px] font-bold text-primary mt-0.5">
                                    {selectedJob.job_number || `JOB-${selectedJob.id}`}
                                    {selectedJob.customer_code && ` • Ref: ${selectedJob.customer_code}`}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedJob(null)}
                                className="rounded-lg p-1.5 text-muted hover:bg-neutral-light hover:text-text transition cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="max-h-[75vh] space-y-4 overflow-y-auto p-5 text-xs">
                            {/* 1. Customer & Location (Always visible) */}
                            <div className="rounded-xl border border-border/80 bg-neutral-light/20 p-3.5 space-y-2">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                    Customer & Location
                                </p>
                                <div className="space-y-1">
                                    <p className="text-sm font-bold text-text">
                                        {selectedJob.customer_name || 'Customer'}
                                    </p>
                                    {(selectedJob.customer_phone || selectedJob.customer_mobile) && (
                                        <p className="flex items-center gap-1.5 text-muted">
                                            <Phone size={12} /> +91{' '}
                                            {selectedJob.customer_phone || selectedJob.customer_mobile}
                                        </p>
                                    )}
                                    {selectedJob.customer_alternate_phone && (
                                        <p className="flex items-center gap-1.5 text-muted">
                                            <Phone size={12} /> Alt: +91 {selectedJob.customer_alternate_phone}
                                        </p>
                                    )}
                                    {selectedJob.customer_email && (
                                        <p className="flex items-center gap-1.5 text-muted">
                                            <Mail size={12} /> {selectedJob.customer_email}
                                        </p>
                                    )}
                                    {(selectedJob.customer_address || selectedJob.site_address) && (
                                        <p className="flex items-start gap-1.5 text-muted pt-1">
                                            <MapPin size={12} className="mt-0.5 shrink-0" />
                                            <span>
                                                {selectedJob.customer_address || selectedJob.site_address}
                                                {selectedJob.customer_city ? `, ${selectedJob.customer_city}` : ''}
                                                {selectedJob.customer_state ? `, ${selectedJob.customer_state}` : ''}
                                                {selectedJob.customer_postal_code
                                                    ? ` - ${selectedJob.customer_postal_code}`
                                                    : ''}
                                            </span>
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* 2. Service, Technician & Status Details (Always visible) */}
                            <div className="grid grid-cols-2 gap-3">
                                <div className="rounded-xl border border-border/80 p-3">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Service Type
                                    </p>
                                    <p className="mt-1 font-bold text-text">
                                        {selectedJob.service_type || selectedJob.type_of_work || 'AC Installation'}
                                    </p>
                                </div>

                                <div className="rounded-xl border border-border/80 p-3">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Priority
                                    </p>
                                    <div className="mt-1">
                                        <span
                                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${priorityBadgeClass(
                                                selectedJob.priority || selectedJob.work_priority || 'normal',
                                            )}`}
                                        >
                                            {formatLabel(selectedJob.priority || selectedJob.work_priority)}
                                        </span>
                                    </div>
                                </div>

                                <div className="rounded-xl border border-border/80 p-3">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Scheduled Date & Time
                                    </p>
                                    <p className="mt-1 font-bold text-text">
                                        {formatDate(selectedJob.scheduled_date)}
                                        {selectedJob.scheduled_time && ` at ${selectedJob.scheduled_time}`}
                                    </p>
                                </div>

                                <div className="rounded-xl border border-border/80 p-3">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Estimated Amount
                                    </p>
                                    <p className="mt-1 font-bold text-success">
                                        {selectedJob.estimated_amount !== null &&
                                        selectedJob.estimated_amount !== undefined
                                            ? `₹${Number(selectedJob.estimated_amount).toLocaleString('en-IN')}`
                                            : 'Not specified'}
                                    </p>
                                </div>

                                <div className="rounded-xl border border-border/80 p-3">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Assigned Technician
                                    </p>
                                    <p className="mt-1 font-bold text-text">
                                        {selectedJob.technician_name || 'Unassigned'}
                                    </p>
                                </div>

                                <div className="rounded-xl border border-border/80 p-3">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Current Status
                                    </p>
                                    <div className="mt-1">
                                        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold bg-neutral-light text-text ring-1 ring-border capitalize">
                                            {formatLabel(normalizeWorkStatus(selectedJob.status))}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* 3. Problem Description (Always visible if present) */}
                            {(selectedJob.problem_description || selectedJob.remarks) && (
                                <div className="rounded-xl border border-border/80 p-3.5 space-y-1">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Problem Description
                                    </p>
                                    <p className="text-text leading-relaxed">
                                        {selectedJob.problem_description || selectedJob.remarks}
                                    </p>
                                </div>
                            )}

                            {/* 4. Incentive Details — Visible ONLY when Work Status is Completed */}
                            {normalizeWorkStatus(selectedJob.status) === 'completed' &&
                                (() => {
                                    const jobIncentives = resolveCompletedJobIncentives(selectedJob)
                                    const totalCalculatedIncentive = jobIncentives.reduce(
                                        (sum, r) => sum + r.calculated_incentive,
                                        0,
                                    )
                                    const totalServiceAmount = jobIncentives.reduce(
                                        (sum, r) => sum + r.amount,
                                        0,
                                    )

                                    return (
                                        <div className="rounded-xl border border-primary/25 bg-primary-light/10 p-3.5 space-y-2.5">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div>
                                                    <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
                                                        Incentive Details & Calculation
                                                    </p>
                                                    <p className="text-[10px] text-muted">
                                                        Configured by Owner · Visible after completion
                                                    </p>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <span className="rounded-full bg-success-light px-2.5 py-0.5 text-[10px] font-bold text-success ring-1 ring-success/20">
                                                        Calculated Incentive: ₹
                                                        {totalCalculatedIncentive.toLocaleString('en-IN')}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const target = selectedJob
                                                            setSelectedJob(null)
                                                            handleOpenEdit(target)
                                                        }}
                                                        className="inline-flex items-center gap-1 rounded-lg border border-primary/30 bg-surface px-2 py-0.5 text-[10px] font-bold text-primary hover:bg-primary hover:text-white transition cursor-pointer"
                                                    >
                                                        <Edit2 size={10} />
                                                        <span>Edit Incentives</span>
                                                    </button>
                                                </div>
                                            </div>

                                            {jobIncentives.length === 0 ? (
                                                <div className="rounded-xl border border-border bg-surface px-4 py-4 text-center space-y-2">
                                                    <p className="text-xs font-semibold text-text">
                                                        No incentive details configured for this work order yet
                                                    </p>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const target = selectedJob
                                                            setSelectedJob(null)
                                                            handleOpenEdit(target)
                                                        }}
                                                        className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-bold text-white hover:bg-primary-hover transition cursor-pointer"
                                                    >
                                                        <Plus size={12} />
                                                        <span>Add Incentive Details</span>
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="overflow-x-auto rounded-xl border border-border bg-surface">
                                                    <table className="w-full border-collapse text-left text-xs">
                                                        <thead>
                                                            <tr className="border-b border-border bg-neutral-light/60 text-[10px] font-bold uppercase tracking-wider text-muted">
                                                                <th className="px-2.5 py-2">Description</th>
                                                                <th className="px-2 py-2 text-center">Qty/Meter</th>
                                                                <th className="px-2 py-2 text-right">Per-Unit Price</th>
                                                                <th className="px-2 py-2 text-right">
                                                                    Incentive / Unit
                                                                </th>
                                                                <th className="px-2 py-2 text-right">
                                                                    Calc. Incentive
                                                                </th>
                                                                <th className="px-2.5 py-2 text-right">Amount</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-border/70">
                                                            {jobIncentives.map((row) => (
                                                                <tr key={row.id}>
                                                                    <td className="px-2.5 py-2 font-semibold text-text">
                                                                        {row.description}
                                                                    </td>
                                                                    <td className="px-2 py-2 text-center text-muted">
                                                                        {row.qty_meter}
                                                                    </td>
                                                                    <td className="px-2 py-2 text-right text-text tabular-nums">
                                                                        ₹{row.per_qty_price.toLocaleString('en-IN')}
                                                                    </td>
                                                                    <td className="px-2 py-2 text-right text-muted tabular-nums">
                                                                        ₹{row.unit_incentive.toLocaleString('en-IN')}
                                                                    </td>
                                                                    <td className="px-2 py-2 text-right font-bold text-primary tabular-nums">
                                                                        ₹
                                                                        {row.calculated_incentive.toLocaleString(
                                                                            'en-IN',
                                                                        )}
                                                                    </td>
                                                                    <td className="px-2.5 py-2 text-right font-bold text-text tabular-nums">
                                                                        ₹{row.amount.toLocaleString('en-IN')}
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                        <tfoot>
                                                            <tr className="border-t border-border bg-neutral-light/40 font-bold">
                                                                <td
                                                                    colSpan={4}
                                                                    className="px-2.5 py-2 text-right text-muted"
                                                                >
                                                                    Total
                                                                </td>
                                                                <td className="px-2 py-2 text-right text-primary tabular-nums">
                                                                    ₹{totalCalculatedIncentive.toLocaleString('en-IN')}
                                                                </td>
                                                                <td className="px-2.5 py-2 text-right text-success tabular-nums">
                                                                    ₹{totalServiceAmount.toLocaleString('en-IN')}
                                                                </td>
                                                            </tr>
                                                        </tfoot>
                                                    </table>
                                                </div>
                                            )}
                                        </div>
                                    )
                                })()}

                            {selectedJob.created_at && (
                                <p className="text-[10px] text-muted text-right">
                                    Created: {new Date(selectedJob.created_at).toLocaleString('en-IN')}
                                </p>
                            )}
                        </div>

                        <div className="border-t border-border bg-neutral-light/30 px-5 py-3 text-right">
                            <button
                                type="button"
                                onClick={() => setSelectedJob(null)}
                                className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-hover shadow-xs transition cursor-pointer"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Edit Job Modal (PUT /api/v1/jobs/{job_id} + Owner Incentive Configuration) */}
            {editJob && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="edit-job-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs animate-in fade-in duration-200"
                >
                    <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
                        <div className="flex items-center justify-between border-b border-border bg-neutral-light/30 px-5 py-4">
                            <div>
                                <h3 id="edit-job-title" className="text-sm font-bold text-text flex items-center gap-1.5">
                                    <Edit2 size={15} className="text-primary" />
                                    Edit Work Order
                                </h3>
                                <p className="text-[11px] font-bold text-primary mt-0.5">
                                    {editJob.job_number || `JOB-${editJob.id}`}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEditJob(null)}
                                className="rounded-lg p-1.5 text-muted hover:bg-neutral-light hover:text-text transition cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {updateError && (
                            <div className="mx-5 mt-4 flex items-center gap-2 rounded-xl border border-danger/30 bg-danger-light p-3 text-xs text-danger">
                                <AlertTriangle size={15} className="shrink-0" />
                                <span>{updateError}</span>
                            </div>
                        )}

                        <form onSubmit={handleSaveEdit} className="max-h-[78vh] overflow-y-auto p-5 space-y-4 text-xs">
                            {/* Customer fields */}
                            <div className="rounded-xl border border-border/80 bg-neutral-light/20 p-3.5 space-y-3">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                    Customer Information
                                </p>
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className="block text-[11px] font-bold text-text">Customer Name</label>
                                        <input
                                            type="text"
                                            value={editForm.customer_name || ''}
                                            onChange={(e) =>
                                                setEditForm((prev) => ({ ...prev, customer_name: e.target.value }))
                                            }
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-text">Phone Number</label>
                                        <input
                                            type="tel"
                                            maxLength={10}
                                            value={editForm.customer_phone || ''}
                                            onChange={(e) =>
                                                setEditForm((prev) => ({ ...prev, customer_phone: e.target.value }))
                                            }
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-text">Alternate Phone</label>
                                        <input
                                            type="tel"
                                            maxLength={10}
                                            value={editForm.customer_alternate_phone || ''}
                                            onChange={(e) =>
                                                setEditForm((prev) => ({
                                                    ...prev,
                                                    customer_alternate_phone: e.target.value,
                                                }))
                                            }
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-text">Email Address</label>
                                        <input
                                            type="email"
                                            value={editForm.customer_email || ''}
                                            onChange={(e) =>
                                                setEditForm((prev) => ({ ...prev, customer_email: e.target.value }))
                                            }
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                        />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className="block text-[11px] font-bold text-text">Address</label>
                                        <input
                                            type="text"
                                            value={editForm.customer_address || ''}
                                            onChange={(e) =>
                                                setEditForm((prev) => ({
                                                    ...prev,
                                                    customer_address: e.target.value,
                                                }))
                                            }
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-text">City</label>
                                        <input
                                            type="text"
                                            value={editForm.customer_city || ''}
                                            onChange={(e) =>
                                                setEditForm((prev) => ({ ...prev, customer_city: e.target.value }))
                                            }
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-text">Postal Code</label>
                                        <input
                                            type="text"
                                            maxLength={6}
                                            value={editForm.customer_postal_code || ''}
                                            onChange={(e) =>
                                                setEditForm((prev) => ({
                                                    ...prev,
                                                    customer_postal_code: e.target.value,
                                                }))
                                            }
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Service Details */}
                            <div className="rounded-xl border border-border/80 p-3.5 space-y-3">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                    Service & Dispatch Details
                                </p>
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className="block text-[11px] font-bold text-text">Service Type</label>
                                        <input
                                            type="text"
                                            value={editForm.service_type || ''}
                                            onChange={(e) =>
                                                setEditForm((prev) => ({ ...prev, service_type: e.target.value }))
                                            }
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-text">Priority</label>
                                        <select
                                            value={editForm.priority || 'normal'}
                                            onChange={(e) =>
                                                setEditForm((prev) => ({ ...prev, priority: e.target.value }))
                                            }
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                        >
                                            <option value="normal">Normal</option>
                                            <option value="high">High</option>
                                            <option value="urgent">Urgent</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-text">Scheduled Date</label>
                                        <input
                                            type="date"
                                            value={editForm.scheduled_date || ''}
                                            onChange={(e) =>
                                                setEditForm((prev) => ({ ...prev, scheduled_date: e.target.value }))
                                            }
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-text">Scheduled Time</label>
                                        <input
                                            type="time"
                                            step="1"
                                            value={editForm.scheduled_time || '10:30:00'}
                                            onChange={(e) =>
                                                setEditForm((prev) => ({ ...prev, scheduled_time: e.target.value }))
                                            }
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-text">
                                            Estimated Amount (₹)
                                        </label>
                                        <input
                                            type="number"
                                            min="0"
                                            value={editForm.estimated_amount ?? 0}
                                            onChange={(e) =>
                                                setEditForm((prev) => ({
                                                    ...prev,
                                                    estimated_amount: Number(e.target.value),
                                                }))
                                            }
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-text">Status</label>
                                        <select
                                            value={normalizeWorkStatus(editForm.status)}
                                            onChange={(e) =>
                                                setEditForm((prev) => ({ ...prev, status: e.target.value }))
                                            }
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary capitalize"
                                        >
                                            <option value="pending">Pending</option>
                                            <option value="open">Open</option>
                                            <option value="completed">Completed</option>
                                            <option value="cancelled">Cancelled</option>
                                        </select>
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className="block text-[11px] font-bold text-text">
                                            Assign Technician
                                        </label>
                                        <select
                                            value={String(editForm.technician_id || '')}
                                            onChange={(e) =>
                                                setEditForm((prev) => ({
                                                    ...prev,
                                                    technician_id: e.target.value ? e.target.value : null,
                                                }))
                                            }
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                        >
                                            <option value="">-- Unassigned --</option>
                                            {technicians.map((t) => (
                                                <option key={t.id} value={String(t.id)}>
                                                    {t.full_name} {t.is_available === false ? '(Busy)' : '(Available)'}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className="block text-[11px] font-bold text-text">
                                            Problem Description
                                        </label>
                                        <textarea
                                            rows={2}
                                            value={editForm.problem_description || ''}
                                            onChange={(e) =>
                                                setEditForm((prev) => ({
                                                    ...prev,
                                                    problem_description: e.target.value,
                                                }))
                                            }
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                            required
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Owner Incentive Details Configuration for this Work Order */}
                            <div className="rounded-xl border border-primary/25 bg-primary-light/10 p-3.5 space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
                                            Owner Incentive Details (For This Work Order)
                                        </p>
                                        <p className="text-[10px] text-muted">
                                            Hidden while Pending/Open — automatically revealed in Details once status is Completed.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setEditIncentives((prev) => [
                                                ...prev,
                                                computeIncentiveLine(
                                                    `inc-${Date.now()}`,
                                                    editForm.service_type || 'AC Repair',
                                                    '1',
                                                    120,
                                                    20,
                                                ),
                                            ])
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-bold text-white hover:bg-primary-hover transition cursor-pointer"
                                    >
                                        <Plus size={12} />
                                        <span>Add Item</span>
                                    </button>
                                </div>

                                <div className="overflow-x-auto rounded-xl border border-border bg-surface">
                                    <table className="w-full border-collapse text-left text-xs">
                                        <thead>
                                            <tr className="border-b border-border bg-neutral-light/60 text-[10px] font-bold uppercase tracking-wider text-muted">
                                                <th className="px-2.5 py-2">Description</th>
                                                <th className="w-20 px-2 py-2">Qty/Meter</th>
                                                <th className="w-24 px-2 py-2">Unit Price</th>
                                                <th className="w-24 px-2 py-2">Incentive/Unit</th>
                                                <th className="w-24 px-2 py-2 text-right">Calc. Inc.</th>
                                                <th className="w-24 px-2.5 py-2 text-right">Amount</th>
                                                <th className="w-8 px-1.5 py-2" />
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border/70">
                                            {editIncentives.length === 0 ? (
                                                <tr>
                                                    <td colSpan={7} className="px-3 py-3 text-center text-[11px] text-muted">
                                                        No custom rows added. Click &ldquo;Add Item&rdquo; or a preset above to configure incentives.
                                                    </td>
                                                </tr>
                                            ) : (
                                                editIncentives.map((row) => (
                                                    <tr key={row.id}>
                                                        <td className="px-2 py-1.5">
                                                            <input
                                                                type="text"
                                                                value={row.description}
                                                                onChange={(e) =>
                                                                    handleUpdateEditIncentiveRow(
                                                                        row.id,
                                                                        'description',
                                                                        e.target.value,
                                                                    )
                                                                }
                                                                className="w-full rounded-lg border border-border bg-surface px-2 py-1 text-xs text-text outline-none focus:border-primary"
                                                            />
                                                        </td>
                                                        <td className="px-1.5 py-1.5">
                                                            <input
                                                                type="text"
                                                                value={row.qty_meter}
                                                                onChange={(e) =>
                                                                    handleUpdateEditIncentiveRow(
                                                                        row.id,
                                                                        'qty_meter',
                                                                        e.target.value,
                                                                    )
                                                                }
                                                                className="w-full rounded-lg border border-border bg-surface px-2 py-1 text-xs text-text outline-none focus:border-primary"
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
                                                                className="w-full rounded-lg border border-border bg-surface px-2 py-1 text-xs text-text tabular-nums outline-none focus:border-primary"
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
                                                                className="w-full rounded-lg border border-border bg-surface px-2 py-1 text-xs text-text tabular-nums outline-none focus:border-primary"
                                                            />
                                                        </td>
                                                        <td className="px-2 py-1.5 text-right font-bold text-primary tabular-nums">
                                                            ₹{row.calculated_incentive.toLocaleString('en-IN')}
                                                        </td>
                                                        <td className="px-2.5 py-1.5 text-right font-bold text-text tabular-nums">
                                                            ₹{row.amount.toLocaleString('en-IN')}
                                                        </td>
                                                        <td className="px-1.5 py-1.5 text-center">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setEditIncentives((prev) =>
                                                                        prev.filter((r) => r.id !== row.id),
                                                                    )
                                                                }
                                                                title="Remove row"
                                                                className="rounded p-1 text-muted hover:bg-danger-light hover:text-danger transition cursor-pointer"
                                                            >
                                                                <Trash2 size={12} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-2.5 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setEditJob(null)}
                                    disabled={isUpdating}
                                    className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text hover:bg-neutral-light transition cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isUpdating}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2 text-xs font-bold text-white hover:bg-primary-hover shadow-xs disabled:opacity-60 transition cursor-pointer"
                                >
                                    {isUpdating && <RefreshCw size={13} className="animate-spin" />}
                                    Save Changes
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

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
                                    Transfer Work Order
                                </h3>
                                <p className="text-[11px] font-bold text-primary mt-0.5">
                                    {transferJob.job_number || `JOB-${transferJob.id}`} • {transferJob.customer_name}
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
                                <p className="font-semibold">Admin Transfer Authorization</p>
                                <p className="mt-0.5 text-blue-600/80">
                                    Transferring this work order will re-route it to an authorized partner or
                                    business owner.
                                </p>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-text">
                                    Transfer Reason <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    rows={3}
                                    placeholder="Explain why this job is being transferred..."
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