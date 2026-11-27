import { useCallback, useEffect, useState } from 'react'
import {
    AlertTriangle,
    CalendarDays,
    Eye,
    LoaderCircle,
    MapPin,
    Plus,
    RefreshCw,
    UserRound,
    Wrench,
} from 'lucide-react'

import { workService } from '../services/work.service'
import type { JobResponse } from '../types/work.types'

interface WorkOrdersPageProps {
    onAddWorkOrder: () => void
    onViewWorkOrder?: (job: JobResponse) => void
}

function formatDate(date: string | null | undefined): string {
    if (!date) return 'Not scheduled'

    // For a date-only ISO string, avoid timezone shifts.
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

function priorityClass(priority?: string): string {
    switch ((priority || '').toLowerCase()) {
        case 'urgent':
            return 'bg-red-100 text-red-700'
        case 'high':
            return 'bg-amber-100 text-amber-700'
        default:
            return 'bg-emerald-100 text-emerald-700'
    }
}

export default function WorkOrdersPage({
    onAddWorkOrder,
    onViewWorkOrder,
}: WorkOrdersPageProps) {
    const [jobs, setJobs] = useState<JobResponse[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState('')

    const loadJobs = useCallback(async () => {
        setIsLoading(true)
        setError('')

        try {
            const result = await workService.getJobs()
            setJobs(result)
        } catch (err: unknown) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Unable to load work orders.',
            )
        } finally {
            setIsLoading(false)
        }
    }, [])

    useEffect(() => {
        void loadJobs()
    }, [loadJobs])

    return (
        <main className="space-y-6 pb-10">
            <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-extrabold tracking-tight text-text">
                        Work Orders
                    </h1>
                    <p className="mt-1 text-sm text-muted">
                        View and manage customer service requests.
                    </p>
                </div>

                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={() => void loadJobs()}
                        disabled={isLoading}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-text hover:bg-neutral-light disabled:opacity-50"
                    >
                        <RefreshCw
                            size={16}
                            className={isLoading ? 'animate-spin' : ''}
                        />
                        Refresh
                    </button>

                    <button
                        type="button"
                        onClick={onAddWorkOrder}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-primary-hover"
                    >
                        <Plus size={16} />
                        Add Work Order
                    </button>
                </div>
            </header>

            <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-border bg-surface p-4">
                    <p className="text-sm text-muted">Total Work Orders</p>
                    <p className="mt-2 text-2xl font-bold text-text">
                        {jobs.length}
                    </p>
                </div>

                <div className="rounded-2xl border border-border bg-surface p-4">
                    <p className="text-sm text-muted">Open Work Orders</p>
                    <p className="mt-2 text-2xl font-bold text-text">
                        {jobs.filter((job) =>
                            ['open', 'pending', 'assigned', 'on_hold'].includes(
                                job.status.toLowerCase(),
                            ),
                        ).length}
                    </p>
                </div>

                <div className="rounded-2xl border border-border bg-surface p-4">
                    <p className="text-sm text-muted">Completed</p>
                    <p className="mt-2 text-2xl font-bold text-text">
                        {jobs.filter(
                            (job) => job.status.toLowerCase() === 'completed',
                        ).length}
                    </p>
                </div>
            </section>

            {error && (
                <div
                    role="alert"
                    className="flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-700"
                >
                    <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                    <div className="flex-1">{error}</div>
                    <button
                        type="button"
                        onClick={() => void loadJobs()}
                        className="font-bold underline"
                    >
                        Retry
                    </button>
                </div>
            )}

            <section className="overflow-hidden rounded-2xl border border-border bg-surface">
                <div className="border-b border-border px-5 py-4">
                    <h2 className="font-bold text-text">All Work Orders</h2>
                    <p className="mt-1 text-xs text-muted">
                        Work orders returned by the owner jobs API.
                    </p>
                </div>

                {isLoading ? (
                    <div className="flex min-h-48 items-center justify-center gap-3 text-sm text-muted">
                        <LoaderCircle size={20} className="animate-spin" />
                        Loading work orders...
                    </div>
                ) : jobs.length === 0 ? (
                    <div className="flex min-h-56 flex-col items-center justify-center px-5 text-center">
                        <Wrench size={30} className="text-muted" />
                        <h3 className="mt-3 font-bold text-text">
                            No work orders found
                        </h3>
                        <p className="mt-1 text-sm text-muted">
                            Create a work order to see it listed here.
                        </p>
                        <button
                            type="button"
                            onClick={onAddWorkOrder}
                            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-primary-hover"
                        >
                            <Plus size={16} />
                            Create Work Order
                        </button>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[900px] text-left text-sm">
                            <thead className="bg-neutral-light/50 text-xs text-muted">
                                <tr>
                                    <th className="px-5 py-3 font-bold">Job ID</th>
                                    <th className="px-5 py-3 font-bold">Customer</th>
                                    <th className="px-5 py-3 font-bold">Work Type</th>
                                    <th className="px-5 py-3 font-bold">Technician</th>
                                    <th className="px-5 py-3 font-bold">Priority</th>
                                    <th className="px-5 py-3 font-bold">Scheduled</th>
                                    <th className="px-5 py-3 font-bold">Status</th>
                                    <th className="px-5 py-3 text-right font-bold">Action</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-border">
                                {jobs.map((job) => (
                                    <tr
                                        key={job.id}
                                        className="transition hover:bg-neutral-light/30"
                                    >
                                        <td className="whitespace-nowrap px-5 py-4 font-bold text-primary">
                                            {job.job_number}
                                        </td>

                                        <td className="px-5 py-4">
                                            <div className="font-semibold text-text">
                                                {job.customer_name}
                                            </div>
                                            <div className="mt-1 text-xs text-muted">
                                                {job.customer_mobile}
                                            </div>
                                            <div className="mt-1 flex max-w-56 items-start gap-1 text-xs text-muted">
                                                <MapPin
                                                    size={12}
                                                    className="mt-0.5 shrink-0"
                                                />
                                                <span>{job.site_address || 'No address'}</span>
                                            </div>
                                        </td>

                                        <td className="whitespace-nowrap px-5 py-4">
                                            {formatLabel(job.type_of_work)}
                                            <div className="mt-1 text-xs text-muted">
                                                {job.ac_brand_model}
                                            </div>
                                        </td>

                                        <td className="px-5 py-4">
                                            <div className="flex items-center gap-2">
                                                <UserRound
                                                    size={14}
                                                    className="text-muted"
                                                />
                                                <span>
                                                    {job.technician_name || 'Unassigned'}
                                                </span>
                                            </div>
                                        </td>

                                        <td className="px-5 py-4">
                                            <span
                                                className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${priorityClass(job.work_priority)}`}
                                            >
                                                {formatLabel(job.work_priority)}
                                            </span>
                                        </td>

                                        <td className="whitespace-nowrap px-5 py-4">
                                            <div className="flex items-center gap-2 text-text">
                                                <CalendarDays
                                                    size={14}
                                                    className="text-muted"
                                                />
                                                {formatDate(job.scheduled_date)}
                                            </div>
                                        </td>

                                        <td className="px-5 py-4">
                                            {formatLabel(job.status)}
                                        </td>

                                        <td className="px-5 py-4 text-right">
                                            <button
                                                type="button"
                                                onClick={() => onViewWorkOrder?.(job)}
                                                disabled={!onViewWorkOrder}
                                                title="View work order"
                                                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-text hover:bg-neutral-light disabled:cursor-default disabled:opacity-50"
                                            >
                                                <Eye size={14} />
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
        </main>
    )
}