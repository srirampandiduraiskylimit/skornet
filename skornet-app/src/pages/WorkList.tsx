import { useCallback, useEffect, useMemo, useState } from 'react'
import {
    AlertTriangle,
    CalendarDays,
    CheckCircle2,
    Eye,
    LoaderCircle,
    MapPin,
    Phone,
    Plus,
    RefreshCw,
    Search,
    UserRound,
    Wrench,
    X,
} from 'lucide-react'

import { getJobsService } from '../services/work.service'
import type { JobResponse } from '../types/work.types'
import AddWorkPage from './AddWorkPage'

type StatusFilter = 'all' | 'open' | 'in_progress' | 'completed' | 'cancelled'
type PriorityFilter = 'all' | 'urgent' | 'high' | 'normal'
type PageView = 'list' | 'add'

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
        .replace(/\b\w/g, (character) => character.toUpperCase())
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

function statusBadgeClass(status: string): string {
    const s = status.toLowerCase()
    if (s.includes('complete') || s === 'closed' || s === 'resolved') {
        return 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
    }
    if (s.includes('progress') || s === 'active' || s === 'in_progress') {
        return 'bg-blue-500/10 text-blue-600 border border-blue-500/20'
    }
    if (s.includes('cancel') || s === 'rejected') {
        return 'bg-neutral-light text-muted border border-border'
    }
    // Default open / pending
    return 'bg-amber-500/10 text-amber-600 border border-amber-500/20'
}

export default function WorkList() {
    const [view, setView] = useState<PageView>('list')
    const [jobs, setJobs] = useState<JobResponse[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')

    // Filters and search
    const [search, setSearch] = useState('')
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
    const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all')

    // Inspect Job Modal
    const [selectedJob, setSelectedJob] = useState<JobResponse | null>(null)

    // Load jobs via GET /api/v1/owner/jobs
    const loadJobs = useCallback(async () => {
        setIsLoading(true)
        setError('')

        try {
            const result = await getJobsService()
            setJobs(result.jobs)
        } catch (err: unknown) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Unable to load work orders from server.',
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

    // Filter jobs client-side for ultra-responsive search
    const filteredJobs = useMemo(() => {
        return jobs.filter((job) => {
            if (search.trim()) {
                const query = search.trim().toLowerCase()
                const matchesId = (job.job_number || '').toLowerCase().includes(query)
                const matchesCustomer = (job.customer_name || '').toLowerCase().includes(query)
                const matchesMobile = (job.customer_mobile || '').toLowerCase().includes(query)
                const matchesAc = (job.ac_brand_model || '').toLowerCase().includes(query)
                const matchesTech = (job.technician_name || '').toLowerCase().includes(query)

                if (!matchesId && !matchesCustomer && !matchesMobile && !matchesAc && !matchesTech) {
                    return false
                }
            }

            if (statusFilter !== 'all') {
                const s = (job.status || '').toLowerCase()
                if (statusFilter === 'open' && !['open', 'pending', 'assigned'].includes(s)) {
                    return false
                }
                if (statusFilter === 'in_progress' && !['in_progress', 'ongoing', 'working'].includes(s)) {
                    return false
                }
                if (statusFilter === 'completed' && !['completed', 'closed', 'resolved'].includes(s)) {
                    return false
                }
                if (statusFilter === 'cancelled' && !['cancelled', 'rejected'].includes(s)) {
                    return false
                }
            }

            if (priorityFilter !== 'all') {
                if ((job.work_priority || '').toLowerCase() !== priorityFilter) {
                    return false
                }
            }

            return true
        })
    }, [jobs, search, statusFilter, priorityFilter])

    // Summary statistics
    const stats = useMemo(() => {
        const total = jobs.length
        const open = jobs.filter((j) =>
            ['open', 'pending', 'assigned', 'on_hold'].includes((j.status || '').toLowerCase()),
        ).length
        const inProgress = jobs.filter((j) =>
            ['in_progress', 'ongoing', 'working'].includes((j.status || '').toLowerCase()),
        ).length
        const completed = jobs.filter(
            (j) => (j.status || '').toLowerCase() === 'completed',
        ).length

        return { total, open, inProgress, completed }
    }, [jobs])

    if (view === 'add') {
        return (
            <AddWorkPage
                onCancel={() => setView('list')}
                onSave={() => {
                    setView('list')
                    setNotice('Work order created and dispatched successfully.')
                    void loadJobs()
                }}
            />
        )
    }

    return (
        <main className="space-y-6 pb-12">
            {/* Header */}
            <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-extrabold tracking-tight text-text">
                        Work Orders
                    </h1>
                    <p className="mt-1 text-sm text-muted">
                        Live service requests and dispatch status for your business.
                    </p>
                </div>

                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={() => void loadJobs()}
                        disabled={isLoading}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-xs font-semibold text-text hover:bg-neutral-light disabled:opacity-50 transition"
                    >
                        <RefreshCw
                            size={14}
                            className={isLoading ? 'animate-spin text-primary' : ''}
                        />
                        Refresh
                    </button>

                    <button
                        type="button"
                        onClick={() => setView('add')}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-white hover:bg-primary-hover shadow-xs transition"
                    >
                        <Plus size={16} />
                        Add Work Order
                    </button>
                </div>
            </header>

            {/* Notice / Toast */}
            {notice && (
                <div
                    role="status"
                    className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-700 animate-in fade-in"
                >
                    <div className="flex items-center gap-2">
                        <CheckCircle2 size={16} />
                        <span>{notice}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setNotice('')}
                        className="text-emerald-700 hover:text-emerald-900"
                    >
                        <X size={14} />
                    </button>
                </div>
            )}

            {/* Error banner */}
            {error && (
                <div
                    role="alert"
                    className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs font-medium text-red-700"
                >
                    <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                    <div className="flex-1">{error}</div>
                    <button
                        type="button"
                        onClick={() => void loadJobs()}
                        className="font-bold underline hover:no-underline"
                    >
                        Retry
                    </button>
                </div>
            )}

            {/* KPI Cards */}
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
                    <p className="text-xs font-semibold text-muted">Total Orders</p>
                    <p className="mt-1.5 text-2xl font-black text-text">
                        {isLoading ? '...' : stats.total}
                    </p>
                </div>

                <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
                    <p className="text-xs font-semibold text-amber-600">Open / Pending</p>
                    <p className="mt-1.5 text-2xl font-black text-text">
                        {isLoading ? '...' : stats.open}
                    </p>
                </div>

                <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
                    <p className="text-xs font-semibold text-blue-600">In Progress</p>
                    <p className="mt-1.5 text-2xl font-black text-text">
                        {isLoading ? '...' : stats.inProgress}
                    </p>
                </div>

                <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
                    <p className="text-xs font-semibold text-emerald-600">Completed</p>
                    <p className="mt-1.5 text-2xl font-black text-text">
                        {isLoading ? '...' : stats.completed}
                    </p>
                </div>
            </section>

            {/* Filter and Search Bar */}
            <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-3.5 shadow-xs md:flex-row md:items-center md:justify-between">
                <div className="relative flex-1">
                    <Search
                        size={15}
                        className="pointer-events-none absolute left-3 top-3 text-muted"
                    />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search by job ID, customer name, mobile, or AC brand..."
                        className="w-full rounded-xl border border-border bg-neutral-light/30 pl-9 pr-3.5 py-2 text-xs font-medium text-text outline-none transition focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/20"
                    />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {/* Status filter tabs */}
                    <div className="flex rounded-xl border border-border bg-neutral-light/40 p-0.5 text-xs">
                        {(['all', 'open', 'in_progress', 'completed'] as StatusFilter[]).map((tab) => (
                            <button
                                key={tab}
                                type="button"
                                onClick={() => setStatusFilter(tab)}
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition capitalize ${statusFilter === tab
                                        ? 'bg-surface text-primary shadow-xs'
                                        : 'text-muted hover:text-text'
                                    }`}
                            >
                                {tab.replace('_', ' ')}
                            </button>
                        ))}
                    </div>

                    {/* Priority dropdown */}
                    <div className="flex items-center gap-1.5">
                        <select
                            value={priorityFilter}
                            onChange={(e) => setPriorityFilter(e.target.value as PriorityFilter)}
                            aria-label="Filter work orders by priority"
                            className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text outline-none transition focus:border-primary"
                        >
                            <option value="all">All Priorities</option>
                            <option value="urgent">Urgent</option>
                            <option value="high">High</option>
                            <option value="normal">Normal</option>
                        </select>
                    </div>
                </div>
            </section>

            {/* Work Orders Table */}
            <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
                <div className="flex items-center justify-between border-b border-border px-5 py-4">
                    <div>
                        <h2 className="text-sm font-bold text-text">
                            All Work Orders
                        </h2>
                        <p className="mt-0.5 text-[11px] text-muted">
                            Fetched via GET /api/v1/owner/jobs • Showing {filteredJobs.length} of {jobs.length} orders
                        </p>
                    </div>

                    {filteredJobs.length !== jobs.length && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearch('')
                                setStatusFilter('all')
                                setPriorityFilter('all')
                            }}
                            className="text-xs font-semibold text-primary hover:underline"
                        >
                            Reset Filters
                        </button>
                    )}
                </div>

                {isLoading ? (
                    <div className="flex min-h-60 flex-col items-center justify-center gap-3 text-xs text-muted">
                        <LoaderCircle size={24} className="animate-spin text-primary" />
                        <span>Loading work orders from server...</span>
                    </div>
                ) : filteredJobs.length === 0 ? (
                    <div className="flex min-h-60 flex-col items-center justify-center px-5 py-10 text-center">
                        <Wrench size={34} className="text-muted/60" />
                        <h3 className="mt-3 text-sm font-bold text-text">
                            {jobs.length === 0
                                ? 'No work orders registered yet'
                                : 'No matching work orders found'}
                        </h3>
                        <p className="mt-1 text-xs text-muted max-w-sm">
                            {jobs.length === 0
                                ? 'Create your first work order to assign technicians and schedule service visits.'
                                : 'Try adjusting your search criteria or clearing active filters.'}
                        </p>
                        {jobs.length === 0 ? (
                            <button
                                type="button"
                                onClick={() => setView('add')}
                                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-hover shadow-xs transition"
                            >
                                <Plus size={15} />
                                Create Work Order
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearch('')
                                    setStatusFilter('all')
                                    setPriorityFilter('all')
                                }}
                                className="mt-3 text-xs font-semibold text-primary hover:underline"
                            >
                                Clear all filters
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[920px] text-left text-xs">
                            <thead className="border-b border-border bg-neutral-light/40 text-[11px] font-bold text-muted uppercase tracking-wider">
                                <tr>
                                    <th className="px-5 py-3.5">Job ID</th>
                                    <th className="px-5 py-3.5">Customer & Site</th>
                                    <th className="px-5 py-3.5">Equipment & Work</th>
                                    <th className="px-5 py-3.5">Technician</th>
                                    <th className="px-5 py-3.5">Priority</th>
                                    <th className="px-5 py-3.5">Scheduled</th>
                                    <th className="px-5 py-3.5">Status</th>
                                    <th className="px-5 py-3.5 text-right">Action</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-border">
                                {filteredJobs.map((job) => (
                                    <tr
                                        key={job.id}
                                        className="transition hover:bg-neutral-light/20"
                                    >
                                        <td className="whitespace-nowrap px-5 py-4 font-bold text-primary">
                                            {job.job_number || `JOB-${job.id}`}
                                        </td>

                                        <td className="px-5 py-4">
                                            <div className="font-bold text-text">
                                                {job.customer_name || 'Customer'}
                                            </div>
                                            {job.customer_mobile && (
                                                <div className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
                                                    <Phone size={11} />
                                                    <span>+91 {job.customer_mobile}</span>
                                                </div>
                                            )}
                                            {job.site_address && (
                                                <div className="mt-1 flex max-w-64 items-start gap-1 text-[11px] text-muted line-clamp-1">
                                                    <MapPin size={11} className="mt-0.5 shrink-0" />
                                                    <span className="truncate">{job.site_address}</span>
                                                </div>
                                            )}
                                        </td>

                                        <td className="whitespace-nowrap px-5 py-4">
                                            <div className="font-semibold text-text">
                                                {formatLabel(job.type_of_work)}
                                            </div>
                                            <div className="mt-0.5 text-[11px] text-muted">
                                                {job.ac_brand_model || 'Standard AC'}
                                            </div>
                                        </td>

                                        <td className="px-5 py-4">
                                            <div className="flex items-center gap-1.5">
                                                <UserRound
                                                    size={13}
                                                    className={job.technician_name ? 'text-primary' : 'text-muted'}
                                                />
                                                <span className={job.technician_name ? 'font-medium text-text' : 'text-muted italic'}>
                                                    {job.technician_name || 'Unassigned'}
                                                </span>
                                            </div>
                                        </td>

                                        <td className="whitespace-nowrap px-5 py-4">
                                            <span
                                                className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${priorityBadgeClass(
                                                    job.work_priority || 'normal',
                                                )}`}
                                            >
                                                {formatLabel(job.work_priority)}
                                            </span>
                                        </td>

                                        <td className="whitespace-nowrap px-5 py-4">
                                            <div className="flex items-center gap-1.5 text-text">
                                                <CalendarDays size={13} className="text-muted" />
                                                <span>{formatDate(job.scheduled_date)}</span>
                                            </div>
                                        </td>

                                        <td className="whitespace-nowrap px-5 py-4">
                                            <span
                                                className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${statusBadgeClass(
                                                    job.status || 'open',
                                                )}`}
                                            >
                                                {formatLabel(job.status)}
                                            </span>
                                        </td>

                                        <td className="whitespace-nowrap px-5 py-4 text-right">
                                            <button
                                                type="button"
                                                onClick={() => setSelectedJob(job)}
                                                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text hover:bg-neutral-light transition shadow-2xs"
                                            >
                                                <Eye size={13} />
                                                View
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* View Job Details Modal */}
            {selectedJob && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="job-details-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-200"
                >
                    <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-surface shadow-xl">
                        <div className="flex items-center justify-between border-b border-border bg-neutral-light/30 px-5 py-4">
                            <div>
                                <h3 id="job-details-title" className="text-sm font-bold text-text">
                                    Work Order Details
                                </h3>
                                <p className="text-[11px] font-bold text-primary mt-0.5">
                                    {selectedJob.job_number || `JOB-${selectedJob.id}`}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedJob(null)}
                                className="rounded-lg p-1.5 text-muted hover:bg-neutral-light hover:text-text transition"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="max-h-[75vh] space-y-4 overflow-y-auto p-5 text-xs">
                            {/* Customer information */}
                            <div className="rounded-xl border border-border/80 bg-neutral-light/20 p-3.5 space-y-2">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                    Customer & Location
                                </p>
                                <div className="space-y-1">
                                    <p className="text-sm font-bold text-text">
                                        {selectedJob.customer_name || 'Customer'}
                                    </p>
                                    {selectedJob.customer_mobile && (
                                        <p className="flex items-center gap-1.5 text-muted">
                                            <Phone size={12} /> +91 {selectedJob.customer_mobile}
                                        </p>
                                    )}
                                    {selectedJob.site_address && (
                                        <p className="flex items-start gap-1.5 text-muted">
                                            <MapPin size={12} className="mt-0.5 shrink-0" />
                                            <span>{selectedJob.site_address}</span>
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Service details */}
                            <div className="grid grid-cols-2 gap-3">
                                <div className="rounded-xl border border-border/80 p-3">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        AC Equipment
                                    </p>
                                    <p className="mt-1 font-bold text-text">
                                        {selectedJob.ac_brand_model || 'Standard AC'}
                                    </p>
                                </div>

                                <div className="rounded-xl border border-border/80 p-3">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Work Type
                                    </p>
                                    <p className="mt-1 font-bold text-text">
                                        {formatLabel(selectedJob.type_of_work)}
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
                                        Priority
                                    </p>
                                    <div className="mt-1">
                                        <span
                                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${priorityBadgeClass(
                                                selectedJob.work_priority || 'normal',
                                            )}`}
                                        >
                                            {formatLabel(selectedJob.work_priority)}
                                        </span>
                                    </div>
                                </div>

                                <div className="rounded-xl border border-border/80 p-3">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Scheduled Date
                                    </p>
                                    <p className="mt-1 font-bold text-text">
                                        {formatDate(selectedJob.scheduled_date)}
                                    </p>
                                </div>

                                <div className="rounded-xl border border-border/80 p-3">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Current Status
                                    </p>
                                    <div className="mt-1">
                                        <span
                                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${statusBadgeClass(
                                                selectedJob.status || 'open',
                                            )}`}
                                        >
                                            {formatLabel(selectedJob.status)}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Remarks */}
                            {selectedJob.remarks && (
                                <div className="rounded-xl border border-border/80 p-3.5 space-y-1">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Special Remarks
                                    </p>
                                    <p className="text-text leading-relaxed">
                                        {selectedJob.remarks}
                                    </p>
                                </div>
                            )}

                            {selectedJob.created_at && (
                                <p className="text-[10px] text-muted text-right">
                                    Created at: {new Date(selectedJob.created_at).toLocaleString('en-IN')}
                                </p>
                            )}
                        </div>

                        <div className="border-t border-border bg-neutral-light/30 px-5 py-3 text-right">
                            <button
                                type="button"
                                onClick={() => setSelectedJob(null)}
                                className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-hover shadow-xs transition"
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
