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
import type { JobResponse, Technician, UpdateJobPayload } from '../types/work.types'
import AddWorkPage from './AddWorkPage'

type StatusFilter = 'all' | 'open' | 'in_progress' | 'completed' | 'cancelled'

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
    // Shorten 36-char UUIDs (e.g. b6010408-1163-4187-9bc4-d2c05d4c8348 -> JOB-B60104)
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(stripped) || stripped.length > 14) {
        return `JOB-${stripped.slice(0, 6).toUpperCase()}`
    }
    return raw
}

export default function WorkList() {
    const { user, isAdmin, isSuperAdmin } = useAuth()
    const roleName = (user?.role_name || user?.role || '').toLowerCase()

    // Authorization rule: ONLY admin transfer job; superadmin remove the option job transfer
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

    // Modal states
    const [selectedJob, setSelectedJob] = useState<JobResponse | null>(null)

    // Edit Modal state (PUT /api/v1/jobs/{job_id})
    const [editJob, setEditJob] = useState<JobResponse | null>(null)
    const [editForm, setEditForm] = useState<UpdateJobPayload>({})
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

    // Load available technicians for assignment/editing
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

    // Load jobs via GET /api/v1/jobs/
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
        const open = jobs.filter((j) =>
            ['open', 'pending', 'assigned', 'on_hold'].includes((j.status || '').toLowerCase()),
        ).length
        const inProgress = jobs.filter((j) =>
            ['in_progress', 'ongoing', 'working'].includes((j.status || '').toLowerCase()),
        ).length
        const completed = jobs.filter((j) =>
            ['completed', 'closed', 'resolved'].includes((j.status || '').toLowerCase()),
        ).length

        return { total, open, inProgress, completed }
    }, [jobs])

    // Filter jobs by status tab
    const tabFilteredJobs = useMemo(() => {
        if (statusFilter === 'all') return jobs
        return jobs.filter((job) => {
            const s = (job.status || '').toLowerCase()
            if (statusFilter === 'open') return ['open', 'pending', 'assigned'].includes(s)
            if (statusFilter === 'in_progress') return ['in_progress', 'ongoing', 'working'].includes(s)
            if (statusFilter === 'completed') return ['completed', 'closed', 'resolved'].includes(s)
            if (statusFilter === 'cancelled') return ['cancelled', 'rejected'].includes(s)
            return true
        })
    }, [jobs, statusFilter])

    // --- Action Handlers ---

    const handleOpenEdit = (job: JobResponse) => {
        setEditJob(job)
        setUpdateError('')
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
            status: job.status || 'open',
            technician_id: job.technician_id ?? null,
        })
    }

    const handleSaveEdit = async (e: FormEvent) => {
        e.preventDefault()
        if (!editJob) return

        setIsUpdating(true)
        setUpdateError('')

        try {
            await updateJobService(editJob.id, {
                customer_name: editForm.customer_name?.trim(),
                customer_phone: (editForm.customer_phone || '').replace(/\D/g, ''),
                customer_alternate_phone: editForm.customer_alternate_phone?.replace(/\D/g, '') || undefined,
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
                status: editForm.status,
                technician_id: editForm.technician_id ? Number(editForm.technician_id) || editForm.technician_id : null,
            })

            setNotice(`Work order ${editJob.job_number || editJob.id} updated successfully!`)
            setEditJob(null)
            void loadJobs()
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

            setNotice(`Work order ${transferJob.job_number || transferJob.id} transferred successfully!`)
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
                accessorFn: (j) => `${j.customer_name} ${j.customer_phone ?? j.customer_mobile ?? ''} ${j.customer_email ?? ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                filterFn: (j, val) =>
                    (j.customer_name || '').toLowerCase().includes(val.toLowerCase()) ||
                    (j.customer_phone || j.customer_mobile || '').includes(val) ||
                    Boolean(j.customer_email?.toLowerCase().includes(val.toLowerCase())),
                cell: ({ row }) => (
                    <div className="min-w-0 text-xs">
                        <p className="font-bold text-text truncate">{row.customer_name || 'Customer'}</p>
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
                accessorFn: (j) => `${j.service_type ?? j.type_of_work ?? ''} ${j.problem_description ?? j.remarks ?? ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                filterFn: (j, val) =>
                    (j.service_type || j.type_of_work || '').toLowerCase().includes(val.toLowerCase()) ||
                    Boolean((j.problem_description || j.remarks || '').toLowerCase().includes(val.toLowerCase())),
                cell: ({ row }) => (
                    <div className="max-w-[210px] text-xs">
                        <p className="font-bold text-text truncate">
                            {row.service_type || row.type_of_work || 'AC Repair'}
                        </p>
                        <p className="text-[11px] text-muted truncate mt-0.5" title={row.problem_description || row.remarks || ''}>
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
                accessorFn: (j) => `${j.customer_city ?? ''} ${j.customer_state ?? ''} ${j.customer_postal_code ?? ''} ${j.customer_address ?? j.site_address ?? ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                filterFn: (j, val) =>
                    Boolean(j.customer_city?.toLowerCase().includes(val.toLowerCase())) ||
                    Boolean(j.customer_state?.toLowerCase().includes(val.toLowerCase())) ||
                    Boolean((j.customer_address || j.site_address || '').toLowerCase().includes(val.toLowerCase())),
                cell: ({ row }) => {
                    const cityState = [row.customer_city, row.customer_state].filter(Boolean).join(', ')
                    const pin = row.customer_postal_code
                    const address = row.customer_address || row.site_address

                    if (!cityState && !pin && !address) {
                        return <span className="text-xs text-muted">—</span>
                    }

                    return (
                        <div className="max-w-[200px] text-xs">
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
                                <p className="flex items-start gap-1 text-[11px] font-medium text-text" title={address || ''}>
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
                        <div className="text-xs whitespace-nowrap">
                            <div className="flex items-center gap-1.5 text-text font-medium text-[11px]">
                                <CalendarDays size={12} className="text-muted shrink-0" />
                                <span>{formatDate(row.scheduled_date)}</span>
                                {row.scheduled_time && (
                                    <span className="text-[10px] text-muted">
                                        • {row.scheduled_time.slice(0, 5)}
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
                accessorFn: (j) => j.status || 'open',
                enableSorting: true,
                enableFiltering: true,
                filterType: 'select',
                filterOptions: [
                    { label: 'Open', value: 'open' },
                    { label: 'In Progress', value: 'in_progress' },
                    { label: 'Completed', value: 'completed' },
                    { label: 'Cancelled', value: 'cancelled' },
                ],
                cell: ({ row }) => {
                    const s = (row.status || 'open').toLowerCase()
                    const isComplete = s.includes('complete') || s === 'closed' || s === 'resolved'
                    const isInProgress = s.includes('progress') || s === 'active' || s === 'in_progress'
                    const isCancelled = s.includes('cancel') || s === 'rejected'

                    const badgeStyle = isComplete
                        ? 'bg-success-light text-success ring-1 ring-success/20'
                        : isInProgress
                            ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
                            : isCancelled
                                ? 'bg-neutral-light text-muted ring-1 ring-border'
                                : 'bg-warning-light text-warning-dark ring-1 ring-warning/30'

                    const dotColor = isComplete
                        ? 'bg-success'
                        : isInProgress
                            ? 'bg-blue-500'
                            : isCancelled
                                ? 'bg-muted'
                                : 'bg-warning'

                    return (
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeStyle}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
                            {formatLabel(row.status)}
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
                                className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-text shadow-2xs transition hover:bg-neutral-light hover:text-primary cursor-pointer"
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
                                className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition cursor-pointer ${isMenuOpen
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
                            <p className="text-xs font-semibold text-warning-dark">Open / Pending</p>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-warning-dark">
                                {isLoading ? '...' : stats.open}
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
                            <p className="text-xs font-semibold text-blue-600">In Progress</p>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-blue-600">
                                {isLoading ? '...' : stats.inProgress}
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

            {/* MuiReactTable Implementation matching OwnerDetails and TechnicianList */}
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
                                    { key: 'open' as StatusFilter, label: 'Open', count: stats.open },
                                    { key: 'in_progress' as StatusFilter, label: 'In Progress', count: stats.inProgress },
                                    { key: 'completed' as StatusFilter, label: 'Completed', count: stats.completed },
                                ].map((t) => (
                                    <button
                                        key={t.key}
                                        type="button"
                                        role="tab"
                                        aria-selected={statusFilter === t.key}
                                        onClick={() => setStatusFilter(t.key)}
                                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${statusFilter === t.key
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

            {/* Floating Action Menu for row actions */}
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

                        {/* ONLY ADMIN CAN TRANSFER JOB; SUPERADMIN REMOVE OPTION */}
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
                    <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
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
                            {/* Customer information card */}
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
                                            <Phone size={12} /> +91 {selectedJob.customer_phone || selectedJob.customer_mobile}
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
                                                {selectedJob.customer_postal_code ? ` - ${selectedJob.customer_postal_code}` : ''}
                                            </span>
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Service details grid */}
                            <div className="grid grid-cols-2 gap-3">
                                <div className="rounded-xl border border-border/80 p-3">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Service Type
                                    </p>
                                    <p className="mt-1 font-bold text-text">
                                        {selectedJob.service_type || selectedJob.type_of_work || 'AC Repair'}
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
                                        {selectedJob.estimated_amount !== null && selectedJob.estimated_amount !== undefined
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
                                            {formatLabel(selectedJob.status)}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Problem description */}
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

            {/* Edit Job Modal (PUT /api/v1/jobs/{job_id}) */}
            {editJob && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="edit-job-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs animate-in fade-in duration-200"
                >
                    <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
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

                        <form onSubmit={handleSaveEdit} className="max-h-[75vh] overflow-y-auto p-5 space-y-4 text-xs">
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
                                            onChange={(e) => setEditForm((prev) => ({ ...prev, customer_name: e.target.value }))}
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
                                            onChange={(e) => setEditForm((prev) => ({ ...prev, customer_phone: e.target.value }))}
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
                                            onChange={(e) => setEditForm((prev) => ({ ...prev, customer_alternate_phone: e.target.value }))}
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-text">Email Address</label>
                                        <input
                                            type="email"
                                            value={editForm.customer_email || ''}
                                            onChange={(e) => setEditForm((prev) => ({ ...prev, customer_email: e.target.value }))}
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                        />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className="block text-[11px] font-bold text-text">Address</label>
                                        <input
                                            type="text"
                                            value={editForm.customer_address || ''}
                                            onChange={(e) => setEditForm((prev) => ({ ...prev, customer_address: e.target.value }))}
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-text">City</label>
                                        <input
                                            type="text"
                                            value={editForm.customer_city || ''}
                                            onChange={(e) => setEditForm((prev) => ({ ...prev, customer_city: e.target.value }))}
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-text">Postal Code</label>
                                        <input
                                            type="text"
                                            maxLength={6}
                                            value={editForm.customer_postal_code || ''}
                                            onChange={(e) => setEditForm((prev) => ({ ...prev, customer_postal_code: e.target.value }))}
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
                                            onChange={(e) => setEditForm((prev) => ({ ...prev, service_type: e.target.value }))}
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-text">Priority</label>
                                        <select
                                            value={editForm.priority || 'normal'}
                                            onChange={(e) => setEditForm((prev) => ({ ...prev, priority: e.target.value }))}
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
                                            onChange={(e) => setEditForm((prev) => ({ ...prev, scheduled_date: e.target.value }))}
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
                                            onChange={(e) => setEditForm((prev) => ({ ...prev, scheduled_time: e.target.value }))}
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-text">Estimated Amount (₹)</label>
                                        <input
                                            type="number"
                                            min="0"
                                            value={editForm.estimated_amount ?? 0}
                                            onChange={(e) => setEditForm((prev) => ({ ...prev, estimated_amount: Number(e.target.value) }))}
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-text">Status</label>
                                        <select
                                            value={editForm.status || 'open'}
                                            onChange={(e) => setEditForm((prev) => ({ ...prev, status: e.target.value }))}
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary capitalize"
                                        >
                                            <option value="open">Open</option>
                                            <option value="in_progress">In Progress</option>
                                            <option value="completed">Completed</option>
                                            <option value="cancelled">Cancelled</option>
                                        </select>
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className="block text-[11px] font-bold text-text">Assign Technician</label>
                                        <select
                                            value={String(editForm.technician_id || '')}
                                            onChange={(e) => setEditForm((prev) => ({ ...prev, technician_id: e.target.value ? e.target.value : null }))}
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
                                        <label className="block text-[11px] font-bold text-text">Problem Description</label>
                                        <textarea
                                            rows={2}
                                            value={editForm.problem_description || ''}
                                            onChange={(e) => setEditForm((prev) => ({ ...prev, problem_description: e.target.value }))}
                                            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary"
                                            required
                                        />
                                    </div>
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

            {/* Transfer Job Modal (POST /api/v1/jobs/{job_id}/transfer) - ONLY for Admin */}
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
                                <h3 id="transfer-job-title" className="text-sm font-bold text-text flex items-center gap-2 text-blue-600">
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
                                    Transferring this work order will re-route it to an authorized partner or business owner.
                                </p>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-text">
                                    Transfer Reason <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    rows={3}
                                    placeholder="Explain why this job is being transferred (e.g. customer relocation, outside service territory, technician unavailable)..."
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

            {/* Delete Confirmation Modal (DELETE /api/v1/jobs/{job_id}) */}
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
                                <span className="font-bold text-text">
                                    {deleteJob.customer_name}
                                </span>
                                ? This action will permanently remove the record via DELETE /api/v1/jobs/{deleteJob.id}.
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

            {/* Bulk Import Modal (/api/v1/jobs/bulk-import) */}
            <BulkImportJobsModal
                isOpen={isBulkImportOpen}
                onClose={() => setIsBulkImportOpen(false)}
                onSuccess={(count) => {
                    setNotice(`Bulk import successful! Created ${count} work order${count === 1 ? '' : 's'}.`)
                    void loadJobs()
                }}
            />
        </main>
    )
}
