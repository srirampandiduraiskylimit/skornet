import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { PageHeader } from '../context/PageHeaderContext'
import {
    AlertTriangle,
    ArrowRightLeft,
    CalendarDays,
    Check,
    CheckCircle2,
    Clock,
    Eye,
    Mail,
    MapPin,
    Phone,
    RefreshCw,
    X,
    XCircle,
} from 'lucide-react'

import MuiReactTable, { type ColumnDef } from '../components/MuiReactTable'
import {
    getJobTransfersService,
    respondToJobTransferService,
} from '../services/work.service'
import type { JobTransferRecord } from '../types/work.types'

type TransferStatusTab = 'all' | 'pending' | 'accepted' | 'rejected'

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

function formatShortJobCode(code: string | null | undefined, fallbackId: string | number): string {
    const raw = (code || `JOB-${fallbackId}`).trim()
    const stripped = raw.replace(/^JOB-/i, '')
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(stripped) || stripped.length > 14) {
        return `JOB-${stripped.slice(0, 6).toUpperCase()}`
    }
    return raw
}

export default function TransferWorkPage() {
    const [transfers, setTransfers] = useState<JobTransferRecord[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')

    // Filter tab
    const [statusTab, setStatusTab] = useState<TransferStatusTab>('all')

    // Modal state
    const [selectedTransfer, setSelectedTransfer] = useState<JobTransferRecord | null>(null)
    const [acceptingTransfer, setAcceptingTransfer] = useState<JobTransferRecord | null>(null)
    const [rejectingTransfer, setRejectingTransfer] = useState<JobTransferRecord | null>(null)
    const [rejectionReason, setRejectionReason] = useState('')
    const [isSubmittingAction, setIsSubmittingAction] = useState(false)
    const [actionError, setActionError] = useState('')

    // Fetch GET /api/v1/jobs/transfers
    const loadTransfers = useCallback(async () => {
        setIsLoading(true)
        setError('')

        try {
            const result = await getJobTransfersService({ page: 1, size: 15, page_size: 15 })
            setTransfers(result.transfers)
        } catch (err: unknown) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Unable to load transferred work orders from /api/v1/jobs/transfers.',
            )
        } finally {
            setIsLoading(false)
        }
    }, [])

    useEffect(() => {
        void loadTransfers()
    }, [loadTransfers])

    useEffect(() => {
        if (!notice) return
        const timer = setTimeout(() => setNotice(''), 4500)
        return () => clearTimeout(timer)
    }, [notice])

    // KPI Summary
    const counts = useMemo(() => {
        const total = transfers.length
        const pending = transfers.filter((t) => t.status === 'pending').length
        const accepted = transfers.filter((t) => t.status === 'accepted').length
        const rejected = transfers.filter((t) => t.status === 'rejected').length
        return { total, pending, accepted, rejected }
    }, [transfers])

    // Tab-filtered transfers
    const tabFilteredTransfers = useMemo(() => {
        if (statusTab === 'all') return transfers
        return transfers.filter((t) => t.status === statusTab)
    }, [transfers, statusTab])

    // Confirm Accept
    const handleConfirmAccept = async () => {
        if (!acceptingTransfer) return
        setIsSubmittingAction(true)
        setActionError('')

        try {
            await respondToJobTransferService(acceptingTransfer.job_id || acceptingTransfer.id, {
                action: 'accepted',
            })
            setNotice(`Work order #${acceptingTransfer.job_number || acceptingTransfer.id} accepted successfully!`)
            setAcceptingTransfer(null)
            void loadTransfers()
        } catch (err: unknown) {
            setActionError(err instanceof Error ? err.message : 'Failed to accept work transfer.')
        } finally {
            setIsSubmittingAction(false)
        }
    }

    // Confirm Reject
    const handleConfirmReject = async (e: FormEvent) => {
        e.preventDefault()
        if (!rejectingTransfer) return
        setIsSubmittingAction(true)
        setActionError('')

        try {
            await respondToJobTransferService(rejectingTransfer.job_id || rejectingTransfer.id, {
                action: 'rejected',
                rejection_reason: rejectionReason.trim() || undefined,
            })
            setNotice(`Work order #${rejectingTransfer.job_number || rejectingTransfer.id} rejected.`)
            setRejectingTransfer(null)
            setRejectionReason('')
            void loadTransfers()
        } catch (err: unknown) {
            setActionError(err instanceof Error ? err.message : 'Failed to reject work transfer.')
        } finally {
            setIsSubmittingAction(false)
        }
    }

    // Table Columns
    const columns = useMemo<ColumnDef<JobTransferRecord>[]>(() => {
        return [
            {
                id: 'job_code',
                header: 'Work Order Code',
                accessorFn: (t) => `${t.job_number ?? ''} ${t.job?.customer_code ?? ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                cell: ({ row }) => {
                    const fullCode = row.job_number || `JOB-${row.job_id || row.id}`
                    const shortCode = formatShortJobCode(row.job_number, row.job_id || row.id)

                    return (
                        <div className="min-w-0">
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation()
                                    setSelectedTransfer(row)
                                }}
                                className="font-mono text-xs font-bold text-primary hover:underline focus-visible:outline-none cursor-pointer"
                                title={`Full ID: ${fullCode}`}
                            >
                                {shortCode}
                            </button>
                            <p className="truncate text-[10px] text-muted">
                                {row.job?.customer_code ? `Ref: ${row.job.customer_code}` : 'Transferred Work'}
                            </p>
                        </div>
                    )
                },
            },
            {
                id: 'customer',
                header: 'Customer Details',
                accessorFn: (t) => `${t.customer_name ?? ''} ${t.customer_phone ?? ''} ${t.customer_email ?? ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                cell: ({ row }) => (
                    <div className="min-w-0 text-xs">
                        <p className="font-bold text-text truncate">{row.customer_name || 'Customer'}</p>
                        {row.customer_phone && (
                            <p className="flex items-center gap-1.5 text-[11px] text-muted tabular-nums mt-0.5">
                                <Phone size={11} className="text-muted/80 shrink-0" />
                                <span>+91 {row.customer_phone}</span>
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
                header: 'Service & Problem',
                accessorFn: (t) => `${t.service_type ?? ''} ${t.problem_description ?? ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                cell: ({ row }) => (
                    <div className="max-w-[210px] text-xs">
                        <p className="font-bold text-text truncate">{row.service_type || 'AC Repair'}</p>
                        <p className="text-[11px] text-muted truncate mt-0.5" title={row.problem_description || ''}>
                            {row.problem_description || 'No detailed issue noted'}
                        </p>
                    </div>
                ),
            },
            {
                id: 'transfer_reason',
                header: 'Transfer Reason',
                accessorFn: (t) => t.transfer_reason ?? '',
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                cell: ({ row }) => (
                    <div className="max-w-[210px] text-xs">
                        <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 px-2.5 py-1.5 text-[11px] text-blue-700">
                            <p className="font-medium line-clamp-2" title={row.transfer_reason || ''}>
                                {row.transfer_reason || 'No specific reason stated'}
                            </p>
                        </div>
                        {row.created_at && (
                            <p className="text-[10px] text-muted mt-1">
                                Transferred: {new Date(row.created_at).toLocaleDateString('en-IN')}
                            </p>
                        )}
                    </div>
                ),
            },
            {
                id: 'location',
                header: 'Site Location',
                accessorFn: (t) => `${t.customer_city ?? ''} ${t.customer_state ?? ''} ${t.customer_postal_code ?? ''} ${t.customer_address ?? ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                cell: ({ row }) => {
                    const cityState = [row.customer_city, row.customer_state].filter(Boolean).join(', ')
                    const pin = row.customer_postal_code
                    const address = row.customer_address
                    if (!cityState && !pin && !address) {
                        return <span className="text-xs text-muted">—</span>
                    }
                    return (
                        <div className="max-w-[190px] text-xs">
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
                accessorFn: (t) => `${t.scheduled_date ?? ''} ${t.estimated_amount ?? ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                cell: ({ row }) => (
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
                        {row.estimated_amount !== null && row.estimated_amount !== undefined && (
                            <div className="mt-1 font-bold text-success text-xs">
                                ₹{Number(row.estimated_amount).toLocaleString('en-IN')}
                            </div>
                        )}
                    </div>
                ),
            },
            {
                id: 'status',
                header: 'Decision Status',
                accessorFn: (t) => t.status,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'select',
                filterOptions: [
                    { label: 'Pending', value: 'pending' },
                    { label: 'Accepted', value: 'accepted' },
                    { label: 'Rejected', value: 'rejected' },
                ],
                cell: ({ row }) => {
                    const s = (row.status || 'pending').toLowerCase()
                    const isAccepted = s === 'accepted'
                    const isRejected = s === 'rejected'

                    const style = isAccepted
                        ? 'bg-success-light text-success ring-1 ring-success/20'
                        : isRejected
                            ? 'bg-danger-light text-danger ring-1 ring-danger/20'
                            : 'bg-warning-light text-warning-dark ring-1 ring-warning/30'

                    const dotColor = isAccepted
                        ? 'bg-success'
                        : isRejected
                            ? 'bg-danger'
                            : 'bg-warning'

                    return (
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${style}`}>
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
                    const isPending = row.status === 'pending'

                    return (
                        <div className="inline-flex items-center justify-end gap-1.5">
                            {isPending ? (
                                <>
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            setAcceptingTransfer(row)
                                            setActionError('')
                                        }}
                                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white shadow-2xs transition hover:bg-emerald-700 cursor-pointer"
                                        title="Accept Work Order Transfer"
                                    >
                                        <Check size={12} strokeWidth={2.5} />
                                        <span>Accept</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            setRejectingTransfer(row)
                                            setRejectionReason('')
                                            setActionError('')
                                        }}
                                        className="inline-flex items-center gap-1 rounded-lg border border-danger/40 bg-danger-light px-2.5 py-1 text-xs font-bold text-danger transition hover:bg-danger hover:text-white cursor-pointer"
                                        title="Reject Work Order Transfer"
                                    >
                                        <X size={12} strokeWidth={2.5} />
                                        <span>Reject</span>
                                    </button>
                                </>
                            ) : (
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        setSelectedTransfer(row)
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-text shadow-2xs transition hover:bg-neutral-light cursor-pointer"
                                >
                                    <Eye size={12} />
                                    <span>View</span>
                                </button>
                            )}
                        </div>
                    )
                },
            },
        ]
    }, [])

    const headerActions = useMemo(
        () => (
            <button
                type="button"
                onClick={() => void loadTransfers()}
                disabled={isLoading}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-text hover:bg-neutral-light disabled:opacity-50 transition shadow-2xs cursor-pointer"
            >
                <RefreshCw
                    size={14}
                    className={isLoading ? 'animate-spin text-primary' : ''}
                />
                <span>Refresh</span>
            </button>
        ),
        [isLoading, loadTransfers],
    )

    return (
        <main className="w-full space-y-4 sm:space-y-5 pb-12">
            {/* Header */}
            <PageHeader
                title="Transfer Work Orders"
                subtitle="Accept or reject service requests transferred between business owners."
                actions={headerActions}
            />

            {/* Notification Toast */}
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
                        <p className="font-bold">Error loading transfer orders</p>
                        <p className="mt-0.5">{error}</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => void loadTransfers()}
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
                            <p className="text-xs font-semibold text-muted">Total Transferred</p>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-text">
                                {isLoading ? '...' : counts.total}
                            </p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-600 ring-1 ring-blue-500/20">
                            <ArrowRightLeft size={22} />
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-border bg-surface p-4 shadow-card hover:border-warning/30 transition-all">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-warning-dark">Pending Decision</p>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-warning-dark">
                                {isLoading ? '...' : counts.pending}
                            </p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-warning-light text-warning ring-1 ring-warning/20">
                            <Clock size={22} />
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-border bg-surface p-4 shadow-card hover:border-success/30 transition-all">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-success">Accepted Orders</p>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-success">
                                {isLoading ? '...' : counts.accepted}
                            </p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-success-light text-success ring-1 ring-success/20">
                            <CheckCircle2 size={22} />
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-border bg-surface p-4 shadow-card hover:border-danger/30 transition-all">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-danger">Rejected Orders</p>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-danger">
                                {isLoading ? '...' : counts.rejected}
                            </p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-danger-light text-danger ring-1 ring-danger/20">
                            <XCircle size={22} />
                        </div>
                    </div>
                </div>
            </section>

            {/* MuiReactTable Implementation */}
            {isLoading ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-surface p-16 shadow-card">
                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-light border-t-primary" />
                    <p className="mt-4 text-xs font-semibold text-muted">Loading transfers ...</p>
                </div>
            ) : (
                <MuiReactTable<JobTransferRecord>
                    data={tabFilteredTransfers}
                    columns={columns}
                    getRowId={(t) => String(t.id || t.job_id)}
                    onRowClick={(t) => setSelectedTransfer(t)}
                    exportFileName="transfer-work-orders"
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
                                    { key: 'all' as TransferStatusTab, label: 'All Transfers', count: counts.total },
                                    { key: 'pending' as TransferStatusTab, label: 'Pending', count: counts.pending },
                                    { key: 'accepted' as TransferStatusTab, label: 'Accepted', count: counts.accepted },
                                    { key: 'rejected' as TransferStatusTab, label: 'Rejected', count: counts.rejected },
                                ].map((tab) => (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        role="tab"
                                        aria-selected={statusTab === tab.key}
                                        onClick={() => setStatusTab(tab.key)}
                                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${statusTab === tab.key
                                                ? 'bg-surface text-text shadow-2xs font-bold'
                                                : 'text-muted hover:text-text'
                                            }`}
                                    >
                                        {tab.label}{' '}
                                        <span className="tabular-nums text-muted font-normal ml-0.5">
                                            ({tab.count})
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    }
                    emptyMessage={
                        statusTab !== 'all'
                            ? `No ${statusTab} transferred work orders found.`
                            : 'No transferred work orders found.'
                    }
                    emptySubMessage="When an admin transfers a job to your business, it will appear here for review, acceptance, or rejection."
                />
            )}

            {/* Accept Confirmation Modal (POST /api/v1/jobs/{job_id}/transfer-response { "action": "accepted" }) */}
            {acceptingTransfer && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="accept-dialog-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs animate-in fade-in duration-200"
                >
                    <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
                        <div className="p-5 text-center">
                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
                                <CheckCircle2 size={24} />
                            </div>
                            <h3 id="accept-dialog-title" className="mt-3 text-base font-bold text-text">
                                Accept Work Order Transfer?
                            </h3>
                            <p className="mt-1 text-xs text-muted">
                                Are you sure you want to accept work order{' '}
                                <span className="font-bold text-text">
                                    {acceptingTransfer.job_number || `JOB-${acceptingTransfer.job_id || acceptingTransfer.id}`}
                                </span>{' '}
                                for{' '}
                                <span className="font-bold text-text">
                                    {acceptingTransfer.customer_name || 'Customer'}
                                </span>
                                ? This job will be assigned to your active service pipeline.
                            </p>

                            {actionError && (
                                <div className="mt-3 flex items-center gap-2 rounded-xl border border-danger/30 bg-danger-light p-2.5 text-xs text-danger text-left">
                                    <AlertTriangle size={15} className="shrink-0" />
                                    <span>{actionError}</span>
                                </div>
                            )}

                            <div className="mt-5 flex items-center justify-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => setAcceptingTransfer(null)}
                                    disabled={isSubmittingAction}
                                    className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text hover:bg-neutral-light transition cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={handleConfirmAccept}
                                    disabled={isSubmittingAction}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 shadow-xs disabled:opacity-60 transition cursor-pointer"
                                >
                                    {isSubmittingAction && <RefreshCw size={13} className="animate-spin" />}
                                    Yes, Accept Transfer
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Reject Confirmation Modal (POST /api/v1/jobs/{job_id}/transfer-response { "action": "rejected" }) */}
            {rejectingTransfer && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="reject-dialog-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs animate-in fade-in duration-200"
                >
                    <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
                        <div className="flex items-center justify-between border-b border-border bg-neutral-light/30 px-5 py-4">
                            <div>
                                <h3 id="reject-dialog-title" className="text-sm font-bold text-text flex items-center gap-2 text-danger">
                                    <XCircle size={16} />
                                    Reject Work Order Transfer
                                </h3>
                                <p className="text-[11px] font-bold text-primary mt-0.5">
                                    {rejectingTransfer.job_number || `JOB-${rejectingTransfer.job_id || rejectingTransfer.id}`} • {rejectingTransfer.customer_name}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setRejectingTransfer(null)}
                                className="rounded-lg p-1.5 text-muted hover:bg-neutral-light hover:text-text transition cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {actionError && (
                            <div className="mx-5 mt-4 flex items-center gap-2 rounded-xl border border-danger/30 bg-danger-light p-3 text-xs text-danger">
                                <AlertTriangle size={15} className="shrink-0" />
                                <span>{actionError}</span>
                            </div>
                        )}

                        <form onSubmit={handleConfirmReject} className="p-5 space-y-4 text-xs">
                            <p className="text-muted">
                                Please indicate why you cannot accept this transferred work order (e.g. technician fully booked, out of service territory):
                            </p>

                            <div>
                                <label className="block text-xs font-bold text-text">Rejection Reason (Optional)</label>
                                <textarea
                                    rows={3}
                                    placeholder="Explain why this transfer is being rejected..."
                                    value={rejectionReason}
                                    onChange={(e) => setRejectionReason(e.target.value)}
                                    className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-xs text-text outline-none focus:border-danger focus:ring-2 focus:ring-danger/20"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2.5 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setRejectingTransfer(null)}
                                    disabled={isSubmittingAction}
                                    className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text hover:bg-neutral-light transition cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmittingAction}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-danger px-5 py-2 text-xs font-bold text-white hover:bg-danger/90 shadow-xs disabled:opacity-60 transition cursor-pointer"
                                >
                                    {isSubmittingAction && <RefreshCw size={13} className="animate-spin" />}
                                    Confirm Rejection
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* View Details Modal */}
            {selectedTransfer && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="view-details-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs animate-in fade-in duration-200"
                >
                    <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
                        <div className="flex items-center justify-between border-b border-border bg-neutral-light/30 px-5 py-4">
                            <div>
                                <h3 id="view-details-title" className="text-sm font-bold text-text">
                                    Transferred Work Order Details
                                </h3>
                                <p className="text-[11px] font-bold text-primary mt-0.5">
                                    {selectedTransfer.job_number || `JOB-${selectedTransfer.job_id || selectedTransfer.id}`}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedTransfer(null)}
                                className="rounded-lg p-1.5 text-muted hover:bg-neutral-light hover:text-text transition cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="max-h-[75vh] space-y-4 overflow-y-auto p-5 text-xs">
                            {/* Transfer Reason callout */}
                            <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-3.5 space-y-1">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                                    Transfer Authorization Reason
                                </p>
                                <p className="text-xs font-medium text-text leading-relaxed">
                                    {selectedTransfer.transfer_reason || 'No reason provided'}
                                </p>
                            </div>

                            {/* Customer information card */}
                            <div className="rounded-xl border border-border/80 bg-neutral-light/20 p-3.5 space-y-2">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                    Customer & Contact
                                </p>
                                <div className="space-y-1">
                                    <p className="text-sm font-bold text-text">
                                        {selectedTransfer.customer_name || 'Customer'}
                                    </p>
                                    {selectedTransfer.customer_phone && (
                                        <p className="flex items-center gap-1.5 text-muted">
                                            <Phone size={12} /> +91 {selectedTransfer.customer_phone}
                                        </p>
                                    )}
                                    {selectedTransfer.customer_email && (
                                        <p className="flex items-center gap-1.5 text-muted">
                                            <Mail size={12} /> {selectedTransfer.customer_email}
                                        </p>
                                    )}
                                    {selectedTransfer.customer_address && (
                                        <p className="flex items-start gap-1.5 text-muted pt-1">
                                            <MapPin size={12} className="mt-0.5 shrink-0" />
                                            <span>
                                                {selectedTransfer.customer_address}
                                                {selectedTransfer.customer_city ? `, ${selectedTransfer.customer_city}` : ''}
                                                {selectedTransfer.customer_state ? `, ${selectedTransfer.customer_state}` : ''}
                                                {selectedTransfer.customer_postal_code ? ` - ${selectedTransfer.customer_postal_code}` : ''}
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
                                        {selectedTransfer.service_type || 'AC Repair'}
                                    </p>
                                </div>

                                <div className="rounded-xl border border-border/80 p-3">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Priority
                                    </p>
                                    <p className="mt-1 font-bold text-text capitalize">
                                        {formatLabel(selectedTransfer.priority || 'Normal')}
                                    </p>
                                </div>

                                <div className="rounded-xl border border-border/80 p-3">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Scheduled Date & Time
                                    </p>
                                    <p className="mt-1 font-bold text-text">
                                        {formatDate(selectedTransfer.scheduled_date)}
                                        {selectedTransfer.scheduled_time && ` at ${selectedTransfer.scheduled_time}`}
                                    </p>
                                </div>

                                <div className="rounded-xl border border-border/80 p-3">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Estimated Amount
                                    </p>
                                    <p className="mt-1 font-bold text-success">
                                        {selectedTransfer.estimated_amount !== null && selectedTransfer.estimated_amount !== undefined
                                            ? `₹${Number(selectedTransfer.estimated_amount).toLocaleString('en-IN')}`
                                            : 'Not specified'}
                                    </p>
                                </div>
                            </div>

                            {/* Problem description */}
                            {selectedTransfer.problem_description && (
                                <div className="rounded-xl border border-border/80 p-3.5 space-y-1">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Problem Description
                                    </p>
                                    <p className="text-text leading-relaxed">
                                        {selectedTransfer.problem_description}
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="border-t border-border bg-neutral-light/30 px-5 py-3 text-right">
                            <button
                                type="button"
                                onClick={() => setSelectedTransfer(null)}
                                className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-hover shadow-xs transition cursor-pointer"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </main>
    )
}

