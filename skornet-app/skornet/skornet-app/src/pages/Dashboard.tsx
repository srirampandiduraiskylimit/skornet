import { useCallback, useState, useMemo, useEffect } from 'react'
import { PageHeader } from '../context/PageHeaderContext'   
import { useNavigate } from 'react-router-dom'
import {
    Activity,
    AlertTriangle,
    ArrowRight,
    BarChart2,
    Briefcase,
    Calendar,
    CheckCircle2,
    Clock,
    FileText,
    Layers,
    Phone,
    PieChart,
    Plus,
    ShieldCheck,
    TrendingUp,
    UserCheck,
    Users,
    Wrench,
    Sparkles,
    Zap,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { initialOwners, initials, jobCode, type Owner } from '../utils/owner.shared'
import { getJobsService } from '../services/work.service'
import { getTechniciansService } from '../services/technician.service'
import { getOwnersService } from '../services/owner.service'
import { technicians } from './TechnicianList'
import type { Technician } from './TechnicianList'
import AddTechnicianModal from './AddTechnicianPage'
import type { DocDraft, TechnicianForm } from './AddTechnicianPage'
import type { Technician as ApiTechnician } from '../types/Technician.types'

/* ------------------------------------------------------------------ */
/* Types                                                              */
/* ------------------------------------------------------------------ */

type PeopleStats = {
    total: number
    active: number
    inactive: number
}

type JobStats = {
    total: number
    open: number
    inProgress: number
    completed: number
    overdue: number
}

type DashboardData = {
    owners: PeopleStats
    technicians: PeopleStats
    pendingDocuments: number
    jobs: JobStats
}

type Period = 'daily' | 'weekly' | 'monthly'

/* ---------------------------- */
/*    Platform Admin Mock Data     */
/* ---------------------------- */

const platformData: DashboardData = {
    owners: { total: 120, active: 96, inactive: 24 },
    technicians: { total: 340, active: 285, inactive: 55 },
    pendingDocuments: 18,
    jobs: {
        total: 1250,
        open: 210,
        inProgress: 145,
        completed: 860,
        overdue: 35,
    },
}

const platformWeeklyVelocity = [
    { day: 'Mon', completed: 95, active: 48 },
    { day: 'Tue', completed: 120, active: 55 },
    { day: 'Wed', completed: 145, active: 58 },
    { day: 'Thu', completed: 130, active: 52 },
    { day: 'Fri', completed: 165, active: 62 },
    { day: 'Sat', completed: 115, active: 45 },
    { day: 'Sun', completed: 90, active: 35 },
]

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

const formatNumber = (value: number) => value.toLocaleString('en-IN')

const percent = (part: number, total: number) =>
    total === 0 ? 0 : Math.min(100, Math.max(0, Math.round((part / total) * 100)))

function getNiceChartMax(rawMax: number): number {
    if (rawMax <= 0) return 20
    if (rawMax <= 10) return 12
    if (rawMax <= 20) return 20
    if (rawMax <= 50) return 60
    if (rawMax <= 100) return 100
    const step = 50
    return Math.ceil(rawMax / step) * step
}

/* ------------------------------------------------------------------ */
/* Subcomponent: Compact Radial Gauge                                 */
/* ------------------------------------------------------------------ */

function CompactRadialGauge({
    percentValue,
    colorClass,
    size = 48,
    strokeWidth = 4,
}: {
    percentValue: number
    colorClass: string
    size?: number
    strokeWidth?: number
}) {
    const safePercent = Math.min(100, Math.max(0, percentValue))
    const radius = 20
    const circumference = 2 * Math.PI * radius
    const offset = circumference - (safePercent / 100) * circumference

    return (
        <div
            className="relative flex shrink-0 items-center justify-center"
            style={{ width: size, height: size }}
        >
            <svg className="h-full w-full -rotate-90 transform" viewBox="0 0 48 48">
                <circle
                    cx="24"
                    cy="24"
                    r={radius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={strokeWidth}
                    className="text-neutral-light"
                />
                {safePercent > 0 && (
                    <circle
                        cx="24"
                        cy="24"
                        r={radius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={strokeWidth}
                        strokeDasharray={circumference}
                        strokeDashoffset={offset}
                        strokeLinecap="round"
                        className={`${colorClass} transition-all duration-700 ease-out`}
                    />
                )}
            </svg>
            <span className="absolute text-[11px] font-black tracking-tight text-text tabular-nums">
                {safePercent}%
            </span>
        </div>
    )
}

/* ------------------------------------------------------------------ */
/* Subcomponent: Rounded Column Bar Chart (Velocity)                  */
/* ------------------------------------------------------------------ */

function VelocityBarChart({
    items = platformWeeklyVelocity,
    maxVal,
    title = 'Job Completion Velocity',
    subtitle = 'Daily service throughput vs active field dispatches',
}: {
    items?: { day: string; completed: number; active: number }[]
    maxVal?: number
    title?: string
    subtitle?: string
}) {
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

    const computedMax = useMemo(() => {
        if (maxVal && maxVal > 0) return getNiceChartMax(maxVal)
        const peak = Math.max(0, ...items.map((i) => Math.max(i.completed, i.active)))
        return getNiceChartMax(peak)
    }, [items, maxVal])

    const yTicks = useMemo(() => {
        const step = Math.round(computedMax / 4)
        return [computedMax, step * 3, step * 2, step, 0]
    }, [computedMax])

    const totals = useMemo(
        () =>
            items.reduce(
                (acc, item) => ({
                    completed: acc.completed + item.completed,
                    active: acc.active + item.active,
                }),
                { completed: 0, active: 0 },
            ),
        [items],
    )

    const hoveredItem = hoveredIndex !== null ? items[hoveredIndex] ?? null : null

    return (
        <div className="flex h-full flex-col justify-between">
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-light text-primary">
                        <BarChart2 size={16} />
                    </div>
                    <div>
                        <h3 className="text-sm font-bold text-text">{title}</h3>
                        <p className="text-[11px] text-muted">{subtitle}</p>
                    </div>
                </div>

                <div className="flex items-center gap-3 text-xs">
                    <span className="flex items-center gap-1.5 text-text">
                        <span className="h-2 w-2 rounded-full bg-primary" />
                        Completed{' '}
                        <strong className="tabular-nums font-bold">
                            ({hoveredItem ? `${hoveredItem.day}: ${hoveredItem.completed}` : formatNumber(totals.completed)})
                        </strong>
                    </span>
                    <span className="flex items-center gap-1.5 text-muted">
                        <span className="h-2 w-2 rounded-full bg-secondary" />
                        Dispatches{' '}
                        <strong className="tabular-nums font-semibold text-text">
                            ({hoveredItem ? hoveredItem.active : formatNumber(totals.active)})
                        </strong>
                    </span>
                </div>
            </div>

            <div className="relative mt-6 flex h-48 w-full items-end pb-6 pt-2">
                <div className="pointer-events-none absolute inset-x-0 bottom-6 top-2 flex flex-col justify-between">
                    {yTicks.map((val, i) => (
                        <div key={`${val}-${i}`} className="flex items-center gap-2">
                            <span className="w-8 text-right text-[10px] font-medium text-muted tabular-nums">
                                {val}
                            </span>
                            <div className="h-px flex-1 border-b border-dashed border-border/60" />
                        </div>
                    ))}
                </div>

                <div className="ml-10 flex h-full flex-1 items-end justify-between gap-1 sm:gap-2">
                    {items.map((item, idx) => {
                        const isHovered = hoveredIndex === idx
                        const completedHeight = Math.min(100, (item.completed / computedMax) * 100)
                        const activeHeight = Math.min(100, (item.active / computedMax) * 100)

                        return (
                            <div
                                key={item.day}
                                onMouseEnter={() => setHoveredIndex(idx)}
                                onMouseLeave={() => setHoveredIndex(null)}
                                className={`group relative flex flex-1 flex-col items-center justify-end rounded-lg p-1 transition-all duration-200 cursor-pointer ${
                                    isHovered ? 'bg-primary/[0.06]' : 'hover:bg-neutral-light/50'
                                }`}
                                style={{ height: 'calc(100% - 10px)' }}
                            >
                                {isHovered && (
                                    <div className="pointer-events-none absolute -top-7 z-10 flex items-center gap-1.5 whitespace-nowrap rounded-md bg-text px-2 py-0.5 text-[10px] font-bold text-white shadow-md">
                                        <span className="text-primary-light font-extrabold">{item.completed}</span>
                                        <span className="text-white/50">/</span>
                                        <span className="text-white/90 font-semibold">{item.active}</span>
                                    </div>
                                )}

                                <div className="flex h-full w-full items-end justify-center gap-1 sm:gap-1.5 pb-1">
                                    <div
                                        style={{ height: `${completedHeight}%` }}
                                        className={`w-2.5 sm:w-3.5 rounded-t-md transition-all duration-300 ${
                                            isHovered ? 'bg-primary-hover shadow-xs' : 'bg-primary'
                                        }`}
                                    />
                                    <div
                                        style={{ height: `${activeHeight}%` }}
                                        className={`w-2.5 sm:w-3.5 rounded-t-md transition-all duration-300 ${
                                            isHovered ? 'bg-text' : 'bg-secondary'
                                        }`}
                                    />
                                </div>

                                <span
                                    className={`absolute -bottom-5 text-[11px] font-semibold transition-colors ${
                                        isHovered ? 'font-bold text-primary' : 'text-muted'
                                    }`}
                                >
                                    {item.day}
                                </span>
                            </div>
                        )
                    })}
                </div>
            </div>
        </div>
    )
}

/* ------------------------------------------------------------------ */
/* Subcomponent: Compact Donut Share Chart                            */
/* ------------------------------------------------------------------ */

function exactPercentages(values: number[]): number[] {
    const total = values.reduce((sum, v) => sum + v, 0)
    if (total <= 0) return values.map(() => 0)

    const raw = values.map((v) => (v / total) * 100)
    const floored = raw.map((r) => Math.floor(r))
    const remainder = 100 - floored.reduce((sum, f) => sum + f, 0)

    const order = raw
        .map((r, idx) => ({ idx, frac: r - floored[idx] }))
        .sort((a, b) => b.frac - a.frac)

    for (let i = 0; i < remainder; i++) {
        floored[order[i % order.length].idx] += 1
    }
    return floored
}

function CompactDonutChart({ jobs }: { jobs: JobStats }) {
    const [hoveredSlice, setHoveredSlice] = useState<string | null>(null)

    const slices = [
        {
            label: 'Completed',
            count: jobs.completed,
            color: '#D95482',
            colorClass: 'text-primary',
            bgClass: 'bg-primary',
        },
        {
            label: 'In progress',
            count: jobs.inProgress,
            color: '#2563EB',
            colorClass: 'text-blue-600',
            bgClass: 'bg-blue-600',
        },
        {
            label: 'Open',
            count: jobs.open,
            color: '#D97706',
            colorClass: 'text-amber-600',
            bgClass: 'bg-amber-500',
        },
        {
            label: 'Overdue',
            count: jobs.overdue,
            color: '#DC2626',
            colorClass: 'text-red-600',
            bgClass: 'bg-red-600',
        },
    ]

    const exactShares = exactPercentages(slices.map((s) => s.count))

    const radius = 42
    const circumference = 2 * Math.PI * radius

    let cumulativeOffset = 0
    const renderedSlices = slices.map((s, idx) => {
        const share = jobs.total === 0 ? 0 : s.count / jobs.total
        const dashLength = share * circumference
        const offset = cumulativeOffset
        cumulativeOffset += dashLength
        return {
            ...s,
            sharePercent: exactShares[idx],
            dashLength,
            dashOffset: -offset,
        }
    })

    const activeItem = hoveredSlice
        ? renderedSlices.find((s) => s.label === hoveredSlice)
        : null

    return (
        <div className="flex h-full flex-col justify-between">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-light text-primary">
                        <PieChart size={16} />
                    </div>
                    <div>
                        <h3 className="text-sm font-bold text-text">Job Status Breakdown</h3>
                        <p className="text-[11px] text-muted">Lifecycle volume split</p>
                    </div>
                </div>
            </div>

            <div className="my-2 flex items-center justify-center">
                <div className="relative flex h-36 w-36 items-center justify-center">
                    <svg className="h-full w-full -rotate-90 transform" viewBox="0 0 110 110">
                        <circle
                            cx="55"
                            cy="55"
                            r={radius}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="11"
                            className="text-neutral-light/80"
                        />
                        {renderedSlices.map((s) =>
                            s.dashLength > 0 ? (
                                <circle
                                    key={s.label}
                                    cx="55"
                                    cy="55"
                                    r={radius}
                                    fill="none"
                                    stroke={s.color}
                                    strokeWidth={hoveredSlice === s.label ? '13' : '11'}
                                    strokeDasharray={`${s.dashLength} ${circumference}`}
                                    strokeDashoffset={s.dashOffset}
                                    className="cursor-pointer transition-all duration-300 hover:brightness-110"
                                    onMouseEnter={() => setHoveredSlice(s.label)}
                                    onMouseLeave={() => setHoveredSlice(null)}
                                />
                            ) : null,
                        )}
                    </svg>

                    <div className="pointer-events-none absolute flex flex-col items-center justify-center text-center">
                        <span className="text-lg font-black tracking-tight text-text tabular-nums">
                            {activeItem ? formatNumber(activeItem.count) : formatNumber(jobs.total)}
                        </span>
                        <span className="text-[10px] font-bold text-muted">
                            {activeItem ? `${activeItem.label} (${activeItem.sharePercent}%)` : 'Total Jobs'}
                        </span>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 border-t border-border/60 pt-2.5">
                {renderedSlices.map((s) => (
                    <div
                        key={s.label}
                        onMouseEnter={() => setHoveredSlice(s.label)}
                        onMouseLeave={() => setHoveredSlice(null)}
                        className={`flex cursor-pointer items-center justify-between rounded-md px-1.5 py-1 text-[11px] transition-colors ${
                            hoveredSlice === s.label ? 'bg-surface-hover ring-1 ring-border' : ''
                        }`}
                    >
                        <div className="flex items-center gap-1.5 font-semibold text-text">
                            <span className={`h-2 w-2 rounded-full ${s.bgClass}`} />
                            <span className="truncate">{s.label}</span>
                        </div>
                        <span className={`font-bold tabular-nums ${s.colorClass}`}>
                            {s.sharePercent}%
                        </span>
                    </div>
                ))}
            </div>
        </div>
    )
}

/* ------------------------------------------------------------------ */
/* Component: Compact PeoplePanel                                     */
/* ------------------------------------------------------------------ */

type PeoplePanelProps = {
    title: string
    stats: PeopleStats
    icon: typeof Users
    accentColor: string
    accentBg: string
    gaugeColor: string
    barColor: string
    badgeBg: string
    activeDotClass?: string
    subtitle?: string
    onClick?: () => void
}

function CompactPeoplePanel({
    title,
    stats,
    icon: Icon,
    accentColor,
    accentBg,
    gaugeColor,
    barColor,
    badgeBg,
    activeDotClass = 'bg-primary',
    subtitle = 'Platform accounts',
    onClick,
}: PeoplePanelProps) {
    const activeShare = percent(stats.active, stats.total)

    return (
        <section
            onClick={onClick}
            className={`group relative overflow-hidden rounded-xl border border-border/80 bg-surface p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card sm:p-5 ${onClick ? 'cursor-pointer hover:border-primary/40' : ''
                }`}
        >
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                    <div
                        className={`flex h-9 w-9 items-center justify-center rounded-lg ${accentBg} ${accentColor} shadow-2xs ring-1 ring-black/5`}
                    >
                        <Icon size={18} strokeWidth={2.2} />
                    </div>
                    <div>
                        <h2 className="text-sm font-bold text-text">{title}</h2>
                        <p className="text-[11px] text-muted">{subtitle}</p>
                    </div>
                </div>

                <CompactRadialGauge
                    percentValue={activeShare}
                    colorClass={gaugeColor}
                />
            </div>

            <div className="mt-3.5 flex items-baseline justify-between border-t border-border/60 pt-3">
                <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                        Total Registered
                    </span>
                    <p className="text-2xl font-black tracking-tight text-text tabular-nums sm:text-3xl">
                        {formatNumber(stats.total)}
                    </p>
                </div>

                <span className={`inline-flex items-center gap-1 rounded-full ${badgeBg} px-2 py-0.5 text-[11px] font-bold ring-1`}>
                    <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
                    {activeShare}% Active
                </span>
            </div>

            <div
                role="img"
                aria-label={`${activeShare}% of ${title.toLowerCase()} are active`}
                className="mt-3.5 flex h-2.5 w-full overflow-hidden rounded-full bg-neutral-light p-0.5 ring-1 ring-border/40 shadow-inner gap-0.5"
            >
                <div
                    className={`h-full rounded-full ${barColor} transition-all duration-700`}
                    style={{ width: `${activeShare}%` }}
                />
                <div
                    className="h-full rounded-full bg-neutral/30 transition-all duration-700"
                    style={{ width: `${100 - activeShare}%` }}
                />
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-2.5">
                <div className="rounded-lg border border-border/70 bg-surface px-3 py-2 shadow-2xs">
                    <dt className="flex items-center gap-1.5 text-[11px] font-semibold text-muted">
                        <span className={`h-2 w-2 rounded-full ${activeDotClass}`} />
                        Active
                    </dt>
                    <dd className="mt-0.5 text-lg font-bold tracking-tight text-text tabular-nums">
                        {formatNumber(stats.active)}
                    </dd>
                </div>

                <div className="rounded-lg border border-border/70 bg-surface px-3 py-2 shadow-2xs">
                    <dt className="flex items-center gap-1.5 text-[11px] font-semibold text-muted">
                        <span className="h-1.5 w-1.5 rounded-full bg-neutral" />
                        Inactive
                    </dt>
                    <dd className="mt-0.5 text-lg font-bold tracking-tight text-muted tabular-nums">
                        {formatNumber(stats.inactive)}
                    </dd>
                </div>
            </dl>
        </section>
    )
}

/* ------------------------------------------------------------------ */
/* OWNER DASHBOARD COMPONENT                                          */
/* ------------------------------------------------------------------ */

function OwnerDashboard() {
    const { user, isOwner } = useAuth()
    const navigate = useNavigate()
    const [period, setPeriod] = useState<Period>('weekly')
    const [hoveredStatusSlice, setHoveredStatusSlice] = useState<string | null>(null)
    const [isAddingTech, setIsAddingTech] = useState(false)
    const [version, setVersion] = useState(0)

    // Stable handler so the modal's Escape listener isn't re-attached on every render.
    const closeAddTech = useCallback(() => setIsAddingTech(false), [])

    // Current owner details
    const currentOwner: Owner = useMemo(() => {
        const ownerId = user?.ownerId ?? user?.ownerData?.id
        const matched = initialOwners.find(
            (o) =>
                (ownerId !== undefined && o.id === ownerId) ||
                (user?.username && o.username.toLowerCase() === user.username.toLowerCase())
        )
        if (matched) {
            return {
                ...matched,
                ...(user?.ownerData?.businessName ? { businessName: user.ownerData.businessName } : {}),
                ...(user?.ownerData?.fullName ? { fullName: user.ownerData.fullName } : {}),
                ...(user?.ownerData?.phone ? { phone: user.ownerData.phone } : {}),
                ...(user?.ownerData?.city ? { city: user.ownerData.city } : {}),
            }
        }
        if (user?.ownerData) {
            return {
                ...initialOwners[0],
                id: user.ownerData.id,
                businessName: user.ownerData.businessName,
                fullName: user.ownerData.fullName,
                phone: user.ownerData.phone,
                city: user.ownerData.city ?? initialOwners[0].city,
                state: user.ownerData.state ?? initialOwners[0].state,
                lastJobNumber: user.ownerData.lastJobNumber ?? initialOwners[0].lastJobNumber,
            }
        }
        return initialOwners[0]
    }, [user])

    // Technicians belonging to this owner
    const ownerTechs = useMemo(() => {
        return technicians.filter((t) => t.ownerId === currentOwner.id)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentOwner.id, version])

    // --- 1. Top Metrics (User's Required KPIs) ---
    const totalTechs = ownerTechs.length
    const activeTechs = ownerTechs.filter((t) => t.isActive).length
    const inactiveTechs = totalTechs - activeTechs
    const activeTechShare = percent(activeTechs, totalTechs)

    const pendingDocs = ownerTechs.reduce(
        (acc, t) => acc + t.documents.filter((d) => d.status === 'pending').length,
        0
    )
    const pendingTechsCount = ownerTechs.filter((t) => t.verificationStatus === 'pending').length

    // Jobs breakdown
    const completedJobs = Number(currentOwner.lastJobNumber) > 0 ? Number(currentOwner.lastJobNumber) : 184
    const inProgressJobs = 14
    const assignedJobs = 12
    const overdueJobs = 6
    const totalJobs = completedJobs + inProgressJobs + assignedJobs + overdueJobs
    const completionRate = percent(completedJobs, totalJobs)

    // --- 2. Analytics: Jobs by Technician ---
    // Realistic distribution across the owner's technicians
    const jobsByTechnician = useMemo(() => {
        const breakdownData = [
            { id: 101, name: 'Vignesh Selvam', username: 'vignesh.s', completed: 78, inProgress: 5, assigned: 3 },
            { id: 102, name: 'Balamurugan Thangaraj', username: 'bala.t', completed: 56, inProgress: 4, assigned: 4 },
            { id: 103, name: 'Surya Kannan', username: 'surya.k', completed: 24, inProgress: 3, assigned: 2 },
            { id: 104, name: 'Ganesh Rajan', username: 'ganesh.r', completed: 18, inProgress: 2, assigned: 3 },
            { id: 105, name: 'Manikandan Pillai', username: 'mani.p', completed: 8, inProgress: 0, assigned: 0 },
        ]

        return ownerTechs.map((tech) => {
            const found = breakdownData.find((b) => b.id === tech.id) ?? {
                completed: Math.round(completedJobs / (totalTechs || 1)),
                inProgress: 2,
                assigned: 2,
            }
            const total = found.completed + found.inProgress + found.assigned
            return {
                ...tech,
                completedJobs: found.completed,
                inProgressJobs: found.inProgress,
                assignedJobs: found.assigned,
                totalJobs: total,
                rate: percent(found.completed, total),
            }
        })
    }, [ownerTechs, completedJobs, totalTechs])

    // --- 3. Analytics: Technician Workload (Capacity vs Active Tasks) ---
    const workloadData = useMemo(() => {
        const MAX_CAPACITY = 10 // Max concurrent workload per technician
        return jobsByTechnician.map((tech) => {
            const activeLoad = tech.inProgressJobs + tech.assignedJobs
            const utilization = Math.min(100, Math.round((activeLoad / MAX_CAPACITY) * 100))
            let status: 'high' | 'optimal' | 'available' = 'optimal'
            if (!tech.isActive) status = 'available'
            else if (utilization >= 75) status = 'high'
            else if (utilization <= 30) status = 'available'

            return {
                id: tech.id,
                name: tech.fullName,
                username: tech.username,
                isActive: tech.isActive,
                activeLoad,
                maxCapacity: MAX_CAPACITY,
                utilization,
                status,
            }
        })
    }, [jobsByTechnician])

    const totalActiveWorkload = workloadData.reduce((acc, w) => acc + w.activeLoad, 0)
    const totalMaxCapacity = workloadData.length * 10
    const overallUtilization = percent(totalActiveWorkload, totalMaxCapacity)

    // --- 4. Analytics: Jobs by Status Donut ---
    const statusSlices = [
        {
            label: 'Completed',
            count: completedJobs,
            color: '#B42858',
            colorClass: 'text-primary',
            bgClass: 'bg-primary',
            badgeBg: 'bg-primary-light text-primary ring-primary/20',
        },
        {
            label: 'In Progress',
            count: inProgressJobs,
            color: '#F41F6D',
            colorClass: 'text-accent',
            bgClass: 'bg-accent',
            badgeBg: 'bg-accent/10 text-accent ring-accent/20',
        },
        {
            label: 'Assigned',
            count: assignedJobs,
            color: '#4D4D4D',
            colorClass: 'text-secondary',
            bgClass: 'bg-secondary',
            badgeBg: 'bg-neutral-light text-secondary ring-secondary/20',
        },
        {
            label: 'Overdue',
            count: overdueJobs,
            color: '#961F48',
            colorClass: 'text-primary-hover',
            bgClass: 'bg-primary-hover',
            badgeBg: 'bg-primary-hover/10 text-primary-hover ring-primary-hover/20',
        },
    ]

    const donutRadius = 42
    const donutCircumference = 2 * Math.PI * donutRadius

    let cumulativeDonutOffset = 0
    const renderedStatusSlices = statusSlices.map((s) => {
        const share = totalJobs === 0 ? 0 : s.count / totalJobs
        const dashLength = share * donutCircumference
        const offset = cumulativeDonutOffset
        cumulativeDonutOffset += dashLength
        return {
            ...s,
            sharePercent: percent(s.count, totalJobs),
            dashLength,
            dashOffset: -offset,
        }
    })

    const activeDonutItem = hoveredStatusSlice
        ? renderedStatusSlices.find((s) => s.label === hoveredStatusSlice)
        : null

    // --- 5. Analytics: Daily / Weekly / Monthly Job Summary ---
    const summaryData = useMemo(() => {
        if (period === 'daily') {
            return {
                title: "Today's Operational Summary",
                subtitle: 'Hourly throughput and active dispatches across slots',
                items: [
                    { day: '08:00', completed: 4, active: 2 },
                    { day: '10:00', completed: 7, active: 4 },
                    { day: '12:00', completed: 9, active: 5 },
                    { day: '14:00', completed: 6, active: 3 },
                    { day: '16:00', completed: 8, active: 4 },
                    { day: '18:00', completed: 5, active: 2 },
                    { day: '20:00', completed: 3, active: 1 },
                ],
                maxVal: 12,
                totalOutput: 42,
                dispatchedTotal: 21,
                slaRate: '95.2%',
                avgTime: '32 mins',
            }
        }
        if (period === 'monthly') {
            return {
                title: 'Monthly Performance Summary',
                subtitle: 'Weekly completed jobs and field technician dispatches',
                items: [
                    { day: 'Wk 1', completed: 45, active: 18 },
                    { day: 'Wk 2', completed: 52, active: 22 },
                    { day: 'Wk 3', completed: 58, active: 24 },
                    { day: 'Wk 4', completed: 61, active: 26 },
                ],
                maxVal: 70,
                totalOutput: 216,
                dispatchedTotal: 90,
                slaRate: '98.1%',
                avgTime: '1.2 days',
            }
        }
        // Default: weekly
        return {
            title: 'Weekly Job Summary',
            subtitle: 'Day-by-day delivered jobs vs field technician dispatches',
            items: [
                { day: 'Mon', completed: 22, active: 8 },
                { day: 'Tue', completed: 28, active: 11 },
                { day: 'Wed', completed: 34, active: 14 },
                { day: 'Thu', completed: 29, active: 12 },
                { day: 'Fri', completed: 38, active: 15 },
                { day: 'Sat', completed: 21, active: 9 },
                { day: 'Sun', completed: 12, active: 5 },
            ],
            maxVal: 45,
            totalOutput: 184,
            dispatchedTotal: 74,
            slaRate: '97.4%',
            avgTime: '1.8 hrs',
        }
    }, [period])

    const handleAddTechnician = (f: TechnicianForm, drafts: DocDraft[], createdFromApi?: ApiTechnician) => {
        const now = new Date().toISOString()
        const nextId = createdFromApi?.id ?? (Math.max(0, ...technicians.map((t) => Number(t.id) || 0)) + 1)
        const created: Technician = {
            id: nextId,
            ownerId: Number(f.ownerId || currentOwner.id),
            username: f.username,
            fullName: createdFromApi?.full_name ?? f.fullName.trim(),
            phone: createdFromApi?.mobile_number ?? f.phone,
            email: createdFromApi?.email_address ?? (f.email || null),
            dateOfBirth: createdFromApi?.date_of_birth ?? (f.dateOfBirth || null),
            gender: f.gender || null,
            residentialAddress: f.address || null,
            specializations: f.specializations && f.specializations.length > 0 ? f.specializations : ['Repair'],
            experienceYears: f.experienceYears === '' ? null : Number(f.experienceYears),
            aadhaarNumber: null,
            preferredWorkingArea: null,
            isActive: Boolean(f.availabilityStatus !== 'inactive'),
            verificationStatus: 'pending',
            verifiedAt: null,
            rejectionReason: null,
            addressLine: f.address || null,
            city: f.city || null,
            state: f.state || null,
            pincode: f.postalCode || null,
            isAvailable: Boolean(f.availabilityStatus === 'available'),
            lastLatitude: null,
            lastLongitude: null,
            lastLocationAt: null,
            createdAt: now,
            documents: drafts.map((d, i) => ({
                id: Date.now() + i,
                documentType: d.documentType,
                documentNumber: d.documentNumber || null,
                status: 'pending',
                remarks: null,
                uploadedAt: now,
                fileUrl: d.file ? URL.createObjectURL(d.file) : null,
            })),
        }
        technicians.unshift(created)
        setVersion((v) => v + 1)
        setIsAddingTech(false)
    }
    
    const ownerBadge = useMemo(
        () => (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary-light px-2.5 py-0.5 text-[11px] font-bold text-primary ring-1 ring-primary/20">
                <ShieldCheck size={13} className="text-primary" />
                Verified Service Partner
            </span>
        ),
        [],
    )

    const ownerActions = useMemo(
        () => (
            <div className="flex items-center gap-2">
                {isOwner && (
                    <button
                        type="button"
                        onClick={() => setIsAddingTech(true)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-primary-hover active:scale-[0.98] cursor-pointer"
                    >
                        <Plus size={14} strokeWidth={2.5} />
                        <span>Add Technician</span>
                    </button>
                )}
                <button
                    type="button"
                    onClick={() => navigate('/technician')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text shadow-2xs hover:border-primary hover:text-primary transition cursor-pointer"
                >
                    <Wrench size={14} />
                    <span>My Technicians</span>
                </button>
            </div>
        ),
        [isOwner, navigate],
    )

    return (
        <div className="w-full space-y-4 sm:space-y-5">
            {/* ------------------------------------------------------------ */}
            {/* Owner Header Banner                                          */}
            {/* ------------------------------------------------------------ */}
            <PageHeader
                title={currentOwner.businessName}
                subtitle={`Owner: ${currentOwner.fullName} • ${currentOwner.city || 'Madurai'}, ${currentOwner.state || 'Tamil Nadu'}`}
                badge={ownerBadge}
                actions={ownerActions}
            />

            {/* ------------------------------------------------------------ */}
            {/* Top Metrics Grid (8 Core Required KPIs)                      */}
            {/* ------------------------------------------------------------ */}
            <div>
                <div className="mb-2.5 flex items-center justify-between">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
                        Executive Key Metrics
                    </h2>
                    <span className="text-[11px] text-muted">Live Sync • Tamil Nadu Region</span>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-4">
                    {/* 1. Total Technicians */}
                    <div className="rounded-xl border border-border/80 bg-surface p-3.5 shadow-2xs transition hover:-translate-y-0.5 hover:shadow-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-muted uppercase tracking-wider">
                                Total Technicians
                            </span>
                            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-light text-primary">
                                <Users size={15} strokeWidth={2.2} />
                            </div>
                        </div>
                        <p className="mt-2 text-2xl font-black tracking-tight text-text tabular-nums">
                            {totalTechs}
                        </p>
                        <div className="mt-2 flex items-center justify-between text-[11px] text-muted border-t border-border/60 pt-1.5">
                            <span>Field Workforce</span>
                            <span className="font-semibold text-primary">{activeTechShare}% active</span>
                        </div>
                    </div>

                    {/* 2. Active / Inactive Technicians */}
                    <div className="rounded-xl border border-border/80 bg-surface p-3.5 shadow-2xs transition hover:-translate-y-0.5 hover:shadow-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-muted uppercase tracking-wider">
                                Active / Inactive
                            </span>
                            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-success-light text-success">
                                <UserCheck size={15} strokeWidth={2.2} />
                            </div>
                        </div>
                        <p className="mt-2 text-2xl font-black tracking-tight text-text tabular-nums">
                            <span className="text-success">{activeTechs}</span>
                            <span className="text-muted/60 text-lg font-bold"> / </span>
                            <span className="text-muted">{inactiveTechs}</span>
                        </p>
                        <div className="mt-2 flex items-center justify-between text-[11px] text-muted border-t border-border/60 pt-1.5">
                            <span className="flex items-center gap-1">
                                <span className="h-1.5 w-1.5 rounded-full bg-success" />
                                {activeTechs} Ready
                            </span>
                            <span className="flex items-center gap-1">
                                <span className="h-1.5 w-1.5 rounded-full bg-neutral" />
                                {inactiveTechs} Off-duty
                            </span>
                        </div>
                    </div>

                    {/* 3. Pending Document Verification */}
                    <div className="rounded-xl border border-border/80 bg-surface p-3.5 shadow-2xs transition hover:-translate-y-0.5 hover:shadow-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-muted uppercase tracking-wider">
                                Pending Documents
                            </span>
                            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-warning-light text-warning">
                                <FileText size={15} strokeWidth={2.2} />
                            </div>
                        </div>
                        <p className="mt-2 text-2xl font-black tracking-tight text-warning tabular-nums">
                            {pendingDocs}
                        </p>
                        <div className="mt-2 flex items-center justify-between text-[11px] text-muted border-t border-border/60 pt-1.5">
                            <span>{pendingTechsCount} Tech Awaiting</span>
                            <span className="font-semibold text-warning">{pendingDocs > 0 ? 'Action Req.' : 'Clean'}</span>
                        </div>
                    </div>

                    {/* 4. Total Jobs */}
                    <div className="rounded-xl border border-border/80 bg-surface p-3.5 shadow-2xs transition hover:-translate-y-0.5 hover:shadow-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-muted uppercase tracking-wider">
                                Total Jobs
                            </span>
                            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-light text-primary">
                                <Briefcase size={15} strokeWidth={2.2} />
                            </div>
                        </div>
                        <p className="mt-2 text-2xl font-black tracking-tight text-text tabular-nums">
                            {formatNumber(totalJobs)}
                        </p>
                        <div className="mt-2 flex items-center justify-between text-[11px] text-muted border-t border-border/60 pt-1.5">
                            <span>Lifetime Service</span>
                            <span className="font-semibold text-text">{jobCode(Number(currentOwner.lastJobNumber) || 0)}</span>
                        </div>
                    </div>

                    {/* 5. Assigned Jobs */}
                    <div className="rounded-xl border border-border/80 bg-surface p-3.5 shadow-2xs transition hover:-translate-y-0.5 hover:shadow-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-muted uppercase tracking-wider">
                                Assigned Jobs
                            </span>
                            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-light text-secondary">
                                <Clock size={15} strokeWidth={2.2} />
                            </div>
                        </div>
                        <p className="mt-2 text-2xl font-black tracking-tight text-secondary tabular-nums">
                            {assignedJobs}
                        </p>
                        <div className="mt-2 flex items-center justify-between text-[11px] text-muted border-t border-border/60 pt-1.5">
                            <span>Awaiting field pickup</span>
                            <span className="font-semibold text-secondary">{percent(assignedJobs, totalJobs)}% share</span>
                        </div>
                    </div>

                    {/* 6. In-Progress Jobs */}
                    <div className="rounded-xl border border-border/80 bg-surface p-3.5 shadow-2xs transition hover:-translate-y-0.5 hover:shadow-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-muted uppercase tracking-wider">
                                In-Progress Jobs
                            </span>
                            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/10 text-accent">
                                <Activity size={15} strokeWidth={2.2} />
                            </div>
                        </div>
                        <p className="mt-2 text-2xl font-black tracking-tight text-accent tabular-nums">
                            {inProgressJobs}
                        </p>
                        <div className="mt-2 flex items-center justify-between text-[11px] text-muted border-t border-border/60 pt-1.5">
                            <span>Active in field</span>
                            <span className="font-semibold text-accent">{percent(inProgressJobs, totalJobs)}% share</span>
                        </div>
                    </div>

                    {/* 7. Completed Jobs */}
                    <div className="rounded-xl border border-border/80 bg-surface p-3.5 shadow-2xs transition hover:-translate-y-0.5 hover:shadow-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-muted uppercase tracking-wider">
                                Completed Jobs
                            </span>
                            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-light text-primary">
                                <CheckCircle2 size={15} strokeWidth={2.2} />
                            </div>
                        </div>
                        <p className="mt-2 text-2xl font-black tracking-tight text-primary tabular-nums">
                            {formatNumber(completedJobs)}
                        </p>
                        <div className="mt-2 flex items-center justify-between text-[11px] text-muted border-t border-border/60 pt-1.5">
                            <span>Delivered & signed off</span>
                            <span className="font-semibold text-primary">{completionRate}% rate</span>
                        </div>
                    </div>

                    {/* 8. Overdue Jobs */}
                    <div className="rounded-xl border border-border/80 bg-surface p-3.5 shadow-2xs transition hover:-translate-y-0.5 hover:shadow-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-muted uppercase tracking-wider">
                                Overdue Jobs
                            </span>
                            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-hover/10 text-primary-hover">
                                <AlertTriangle size={15} strokeWidth={2.2} />
                            </div>
                        </div>
                        <p className="mt-2 text-2xl font-black tracking-tight text-primary-hover tabular-nums">
                            {overdueJobs}
                        </p>
                        <div className="mt-2 flex items-center justify-between text-[11px] text-muted border-t border-border/60 pt-1.5">
                            <span>Requires priority</span>
                            <span className="font-bold text-primary-hover">Priority SLA</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* ------------------------------------------------------------ */}
            {/* Pending Documents Hero Alert Banner                          */}
            {/* ------------------------------------------------------------ */}
            {pendingDocs > 0 && (
                <section className="relative overflow-hidden rounded-xl border border-warning/30 bg-warning-light/20 p-4 shadow-xs">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-3.5">
                            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning text-white shadow-xs">
                                <FileText size={20} strokeWidth={2.2} />
                                <span className="absolute -right-1 -top-1 flex h-2.5 w-2.5">
                                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-warning opacity-75" />
                                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-white ring-2 ring-warning" />
                                </span>
                            </div>

                            <div>
                                <div className="flex items-center gap-2">
                                    <h2 className="text-sm font-bold text-text sm:text-base">
                                        Technician Document Verification Pending
                                    </h2>
                                    <span className="rounded-full bg-warning px-2 py-0.5 text-[10px] font-bold text-white">
                                        {pendingDocs} Documents
                                    </span>
                                </div>
                                <p className="text-xs text-muted">
                                    Surya Kannan and registered technicians have documents awaiting approval. Verify documents to dispatch technicians for high-value customer jobs.
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => navigate('/technician')}
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-warning px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:opacity-90 active:scale-[0.98]"
                        >
                            <span>Review Documents</span>
                            <ArrowRight size={14} strokeWidth={2.5} />
                        </button>
                    </div>
                </section>
            )}

            {/* ------------------------------------------------------------ */}
            {/* SECTION: DASHBOARD ANALYTICS                                 */}
            {/* ------------------------------------------------------------ */}
            <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-border/80 pb-2">
                    <div className="flex h-6 w-6 items-center justify-center rounded-md bg-primary-light text-primary">
                        <TrendingUp size={14} />
                    </div>
                    <h2 className="text-base font-bold text-text">Dashboard Analytics</h2>
                    <span className="rounded-full bg-neutral-light px-2 py-0.5 text-[10px] font-semibold text-muted">
                        Performance Hub
                    </span>
                </div>

                {/* ROW 1: Daily/Weekly/Monthly Job Summary + Jobs by Status */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                    {/* A. Daily / Weekly / Monthly Job Summary (2 cols) */}
                    <section className="rounded-xl border border-border/80 bg-surface p-4 shadow-xs sm:p-5 lg:col-span-2 flex flex-col justify-between">
                        <div>
                            {/* Header with Period Switcher */}
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-3">
                                <div className="flex items-center gap-2">
                                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-light text-primary">
                                        <Calendar size={16} />
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-bold text-text">{summaryData.title}</h3>
                                        <p className="text-[11px] text-muted">{summaryData.subtitle}</p>
                                    </div>
                                </div>

                                {/* Period Tab Toggle */}
                                <div className="inline-flex rounded-lg bg-neutral-light p-0.5" role="tablist">
                                    {(['daily', 'weekly', 'monthly'] as Period[]).map((p) => (
                                        <button
                                            key={p}
                                            type="button"
                                            onClick={() => setPeriod(p)}
                                            className={`rounded-md px-3 py-1 text-xs font-semibold capitalize transition ${period === p
                                                ? 'bg-surface text-primary shadow-2xs'
                                                : 'text-muted hover:text-text'
                                                }`}
                                        >
                                            {p}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Summary Metrics Strip */}
                            <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-neutral-light/40 p-2.5 text-xs">
                                <div>
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Delivered Output
                                    </span>
                                    <p className="mt-0.5 text-base font-extrabold text-primary tabular-nums">
                                        {summaryData.totalOutput} Jobs
                                    </p>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        On-Time SLA
                                    </span>
                                    <p className="mt-0.5 text-base font-extrabold text-success tabular-nums">
                                        {summaryData.slaRate}
                                    </p>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Avg Response
                                    </span>
                                    <p className="mt-0.5 text-base font-extrabold text-text tabular-nums">
                                        {summaryData.avgTime}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Velocity Bar Chart for the chosen period */}
                        <div className="mt-4">
                            <VelocityBarChart
                                key={period}
                                items={summaryData.items}
                                maxVal={summaryData.maxVal}
                                title={`${period.charAt(0).toUpperCase() + period.slice(1)} Throughput`}
                                subtitle="Completed deliveries vs active dispatches"
                            />
                        </div>
                    </section>

                    {/* B. Jobs by Status (Donut Breakdown) (1 col) */}
                    <section className="rounded-xl border border-border/80 bg-surface p-4 shadow-xs sm:p-5 flex flex-col justify-between">
                        <div>
                            <div className="flex items-center justify-between border-b border-border/60 pb-3">
                                <div className="flex items-center gap-2">
                                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-light text-primary">
                                        <PieChart size={16} />
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-bold text-text">Jobs by Status</h3>
                                        <p className="text-[11px] text-muted">Complete lifecycle volume split</p>
                                    </div>
                                </div>
                                <span className="text-xs font-bold text-text tabular-nums">
                                    {formatNumber(totalJobs)} Total
                                </span>
                            </div>

                            {/* Donut graphic */}
                            <div className="my-3 flex items-center justify-center">
                                <div className="relative flex h-36 w-36 items-center justify-center">
                                    <svg className="h-full w-full -rotate-90 transform" viewBox="0 0 110 110">
                                        <circle
                                            cx="55"
                                            cy="55"
                                            r={donutRadius}
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="11"
                                            className="text-neutral-light/70"
                                        />
                                        {renderedStatusSlices.map((s) => (
                                            <circle
                                                key={s.label}
                                                cx="55"
                                                cy="55"
                                                r={donutRadius}
                                                fill="none"
                                                stroke={s.color}
                                                strokeWidth={hoveredStatusSlice === s.label ? '13' : '11'}
                                                strokeDasharray={`${s.dashLength} ${donutCircumference}`}
                                                strokeDashoffset={s.dashOffset}
                                                className="cursor-pointer transition-all duration-300 hover:brightness-110"
                                                onMouseEnter={() => setHoveredStatusSlice(s.label)}
                                                onMouseLeave={() => setHoveredStatusSlice(null)}
                                            />
                                        ))}
                                    </svg>

                                    <div className="pointer-events-none absolute flex flex-col items-center justify-center text-center">
                                        <span className="text-lg font-black tracking-tight text-text tabular-nums">
                                            {activeDonutItem ? activeDonutItem.count : formatNumber(totalJobs)}
                                        </span>
                                        <span className="text-[10px] font-bold text-muted">
                                            {activeDonutItem ? `${activeDonutItem.label} (${activeDonutItem.sharePercent}%)` : 'Total Jobs'}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Segmented bar */}
                            <div className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-neutral-light p-0.5 shadow-inner gap-0.5">
                                {statusSlices.map((item) => (
                                    <div
                                        key={item.label}
                                        title={`${item.label}: ${item.count} (${percent(item.count, totalJobs)}%)`}
                                        className={`${item.bgClass} transition-all duration-700 first:rounded-l-full last:rounded-r-full hover:opacity-90`}
                                        style={{ width: `${(item.count / totalJobs) * 100}%` }}
                                    />
                                ))}
                            </div>
                        </div>

                        {/* Status Grid Breakdown */}
                        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border/60 pt-3">
                            {statusSlices.map((s) => (
                                <div
                                    key={s.label}
                                    onMouseEnter={() => setHoveredStatusSlice(s.label)}
                                    onMouseLeave={() => setHoveredStatusSlice(null)}
                                    className={`flex cursor-pointer items-center justify-between rounded-lg border border-border/60 p-2 text-xs transition ${hoveredStatusSlice === s.label ? 'bg-surface-hover ring-1 ring-border' : 'bg-surface'
                                        }`}
                                >
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <span className={`h-2 w-2 rounded-full shrink-0 ${s.bgClass}`} />
                                        <span className="font-semibold text-text truncate">{s.label}</span>
                                    </div>
                                    <div className="text-right">
                                        <span className="font-bold text-text tabular-nums block leading-tight">{s.count}</span>
                                        <span className="text-[10px] text-muted">{percent(s.count, totalJobs)}%</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>

                {/* ROW 2: Jobs by Technician + Technician Workload */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {/* C. Jobs by Technician */}
                    <section className="rounded-xl border border-border/80 bg-surface p-4 shadow-xs sm:p-5">
                        <div className="flex items-center justify-between border-b border-border/60 pb-3">
                            <div className="flex items-center gap-2">
                                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-light text-primary">
                                    <Layers size={16} />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-text">Jobs by Technician</h3>
                                    <p className="text-[11px] text-muted">Delivery throughput & completion rate comparison</p>
                                </div>
                            </div>
                            <span className="text-xs font-semibold text-muted">
                                {ownerTechs.length} Field Technicians
                            </span>
                        </div>

                        {/* Legend */}
                        <div className="mt-3 flex items-center justify-between text-[11px] text-muted px-1">
                            <span>Technician</span>
                            <div className="flex items-center gap-3">
                                <span className="flex items-center gap-1">
                                    <span className="h-2 w-2 rounded-full bg-primary" /> Completed
                                </span>
                                <span className="flex items-center gap-1">
                                    <span className="h-2 w-2 rounded-full bg-accent" /> In-Progress
                                </span>
                                <span className="flex items-center gap-1">
                                    <span className="h-2 w-2 rounded-full bg-secondary" /> Assigned
                                </span>
                            </div>
                        </div>

                        {/* Technicians List with Stacked Volume Bars */}
                        <div className="mt-3 space-y-3">
                            {jobsByTechnician.map((tech) => (
                                <div
                                    key={tech.id}
                                    className="rounded-lg border border-border/70 bg-neutral-light/20 p-2.5 transition hover:bg-neutral-light/40"
                                >
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-light text-[10px] font-bold text-primary">
                                                {initials(tech.fullName)}
                                            </div>
                                            <div>
                                                <p className="text-xs font-bold text-text">{tech.fullName}</p>
                                                <p className="text-[10px] text-muted">@{tech.username}</p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-extrabold text-text tabular-nums">
                                                {tech.totalJobs} <span className="text-[10px] font-medium text-muted">Jobs</span>
                                            </span>
                                            <span className="rounded-full bg-primary-light px-2 py-0.5 text-[10px] font-bold text-primary ring-1 ring-primary/20">
                                                {tech.rate}% delivered
                                            </span>
                                        </div>
                                    </div>

                                    {/* Multi-segmented Progress Bar */}
                                    <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-neutral-light shadow-inner gap-0.5">
                                        <div
                                            title={`Completed: ${tech.completedJobs}`}
                                            className="bg-primary rounded-l-full"
                                            style={{ width: `${tech.totalJobs > 0 ? (tech.completedJobs / tech.totalJobs) * 100 : 0}%` }}
                                        />
                                        <div
                                            title={`In Progress: ${tech.inProgressJobs}`}
                                            className="bg-accent"
                                            style={{ width: `${tech.totalJobs > 0 ? (tech.inProgressJobs / tech.totalJobs) * 100 : 0}%` }}
                                        />
                                        <div
                                            title={`Assigned: ${tech.assignedJobs}`}
                                            className="bg-secondary rounded-r-full"
                                            style={{ width: `${tech.totalJobs > 0 ? (tech.assignedJobs / tech.totalJobs) * 100 : 0}%` }}
                                        />
                                    </div>

                                    {/* Breakdown counts */}
                                    <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted font-medium">
                                        <span>
                                            <strong className="text-primary font-bold">{tech.completedJobs}</strong> completed
                                        </span>
                                        <span>
                                            <strong className="text-accent font-bold">{tech.inProgressJobs}</strong> on field
                                        </span>
                                        <span>
                                            <strong className="text-secondary font-bold">{tech.assignedJobs}</strong> scheduled
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* D. Technician Workload (Capacity Management) */}
                    <section className="rounded-xl border border-border/80 bg-surface p-4 shadow-xs sm:p-5">
                        <div className="flex items-center justify-between border-b border-border/60 pb-3">
                            <div className="flex items-center gap-2">
                                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-light text-primary">
                                    <Zap size={16} />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-text">Technician Workload</h3>
                                    <p className="text-[11px] text-muted">Real-time dispatch capacity & load allocation</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <span className="rounded-full bg-neutral-light px-2.5 py-0.5 text-xs font-bold text-text tabular-nums">
                                    {overallUtilization}% Fleet Load
                                </span>
                            </div>
                        </div>

                        {/* Top Capacity Summary Banner */}
                        <div className="mt-3 flex items-center justify-between rounded-lg bg-primary-light/30 border border-primary/20 p-2.5 text-xs">
                            <div className="flex items-center gap-2">
                                <CompactRadialGauge
                                    percentValue={overallUtilization}
                                    colorClass="text-primary"
                                    size={36}
                                    strokeWidth={3.5}
                                />
                                <div>
                                    <p className="font-bold text-text">
                                        {totalActiveWorkload} of {totalMaxCapacity} Active Slots Occupied
                                    </p>
                                    <p className="text-[10px] text-muted">
                                        Fleet running at optimal operational velocity
                                    </p>
                                </div>
                            </div>
                            <span className="rounded-md bg-surface px-2 py-1 text-[11px] font-bold text-primary shadow-2xs border border-border">
                                2 Techs Ready
                            </span>
                        </div>

                        {/* Technicians Workload List */}
                        <div className="mt-3 space-y-3">
                            {workloadData.map((worker) => {
                                const isHigh = worker.status === 'high'
                                const isOpt = worker.status === 'optimal'

                                return (
                                    <div
                                        key={worker.id}
                                        className="rounded-lg border border-border/70 bg-neutral-light/20 p-2.5 transition hover:bg-neutral-light/40"
                                    >
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <span
                                                    className={`h-2 w-2 rounded-full ${!worker.isActive
                                                        ? 'bg-neutral'
                                                        : isHigh
                                                            ? 'bg-primary-hover animate-pulse'
                                                            : 'bg-success'
                                                        }`}
                                                />
                                                <div>
                                                    <p className="text-xs font-bold text-text">{worker.name}</p>
                                                    <p className="text-[10px] text-muted">
                                                        {worker.activeLoad} / {worker.maxCapacity} active tasks
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                {isHigh && (
                                                    <span className="rounded-full bg-primary-hover/10 text-primary-hover ring-1 ring-primary-hover/20 px-2 py-0.5 text-[10px] font-extrabold">
                                                        High Load
                                                    </span>
                                                )}
                                                {isOpt && (
                                                    <span className="rounded-full bg-success-light text-success ring-1 ring-success/20 px-2 py-0.5 text-[10px] font-extrabold">
                                                        Optimal
                                                    </span>
                                                )}
                                                {!worker.isActive && (
                                                    <span className="rounded-full bg-neutral-light text-muted ring-1 ring-border px-2 py-0.5 text-[10px] font-extrabold">
                                                        Off-Duty
                                                    </span>
                                                )}
                                                <span className="text-xs font-extrabold text-text tabular-nums">
                                                    {worker.utilization}%
                                                </span>
                                            </div>
                                        </div>

                                        {/* Workload Progress Bar */}
                                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-neutral-light shadow-inner">
                                            <div
                                                className={`h-full rounded-full transition-all duration-700 ${!worker.isActive
                                                    ? 'bg-neutral'
                                                    : isHigh
                                                        ? 'bg-primary-hover'
                                                        : isOpt
                                                            ? 'bg-success'
                                                            : 'bg-primary'
                                                    }`}
                                                style={{ width: `${worker.utilization}%` }}
                                            />
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </section>
                </div>
            </div>

            {/* ------------------------------------------------------------ */}
            {/* Live Technicians Quick Roster Table                          */}
            {/* ------------------------------------------------------------ */}
            <section className="overflow-hidden rounded-xl border border-border/80 bg-surface shadow-xs">
                <div className="flex flex-col gap-3 border-b border-border/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-light text-primary">
                            <Users size={17} strokeWidth={2.2} />
                        </div>
                        <div>
                            <h2 className="text-base font-bold text-text">Your Technician Roster</h2>
                            <p className="text-[11px] text-muted">
                                Field technicians assigned under {currentOwner.businessName}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => navigate('/technician')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text shadow-2xs hover:border-primary hover:text-primary transition"
                    >
                        <span>Manage All in Technicians</span>
                        <ArrowRight size={13} />
                    </button>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-border/80 bg-neutral-light/50 text-[11px] font-bold uppercase tracking-wider text-muted">
                            <tr>
                                <th className="px-4 py-3">Technician</th>
                                <th className="px-4 py-3">Contact</th>
                                <th className="px-4 py-3">Experience</th>
                                <th className="px-4 py-3">Verification</th>
                                <th className="px-4 py-3">Field Status</th>
                                <th className="px-4 py-3 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                            {ownerTechs.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-4 py-8 text-center text-muted">
                                        No technicians found under this business. Click &quot;Add Technician&quot; to register your team.
                                    </td>
                                </tr>
                            ) : (
                                ownerTechs.map((tech) => (
                                    <tr key={tech.id} className="transition-colors hover:bg-neutral-light/30">
                                        <td className="px-4 py-3 font-semibold text-text">
                                            <div className="flex items-center gap-2.5">
                                                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-light text-[11px] font-bold text-primary">
                                                    {initials(tech.fullName)}
                                                </div>
                                                <div>
                                                    <p className="text-xs font-bold text-text">{tech.fullName}</p>
                                                    <p className="text-[10px] text-muted">@{tech.username} • ID #{tech.id}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-muted">
                                            <span className="flex items-center gap-1 font-mono text-xs">
                                                <Phone size={12} className="text-primary" />
                                                +91 {tech.phone}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-text font-medium">
                                            {tech.experienceYears ? `${tech.experienceYears} yrs` : '—'}
                                        </td>
                                        <td className="px-4 py-3">
                                            {tech.verificationStatus === 'approved' && (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-success-light px-2 py-0.5 text-[10px] font-bold text-success ring-1 ring-success/20">
                                                    <CheckCircle2 size={11} /> Approved
                                                </span>
                                            )}
                                            {tech.verificationStatus === 'pending' && (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-warning-light px-2 py-0.5 text-[10px] font-bold text-warning ring-1 ring-warning/30">
                                                    <Clock size={11} /> Pending Docs
                                                </span>
                                            )}
                                            {tech.verificationStatus === 'rejected' && (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-danger-light px-2 py-0.5 text-[10px] font-bold text-danger ring-1 ring-danger/30">
                                                    <AlertTriangle size={11} /> Flagged
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            {tech.isActive ? (
                                                tech.isAvailable && tech.verificationStatus === 'approved' ? (
                                                    <span className="inline-flex items-center gap-1.5 text-success font-semibold text-xs">
                                                        <span className="h-2 w-2 rounded-full bg-success" />
                                                        Available
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1.5 text-primary font-semibold text-xs">
                                                        <span className="h-2 w-2 rounded-full bg-primary" />
                                                        On Job
                                                    </span>
                                                )
                                            ) : (
                                                <span className="inline-flex items-center gap-1.5 text-muted font-semibold text-xs">
                                                    <span className="h-2 w-2 rounded-full bg-neutral" />
                                                    Offline
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <button
                                                type="button"
                                                onClick={() => navigate('/technician')}
                                                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-primary transition hover:bg-primary-light"
                                            >
                                                <span>Manage</span>
                                                <ArrowRight size={12} />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* ------------------------------------------------------------ */}
            {/* Add Technician modal (opens over the dashboard)              */}
            {/* ------------------------------------------------------------ */}
            {isOwner && isAddingTech && (
                <AddTechnicianModal
                    owner={currentOwner}
                    existingUsernames={technicians.map((t) => t.username)}
                    onCancel={closeAddTech}
                    onSave={handleAddTechnician}
                    asModal={true}
                />
            )}
        </div>
    )
}

/* ------------------------------------------------------------------ */
/* PLATFORM ADMIN DASHBOARD COMPONENT                                 */
/* ------------------------------------------------------------------ */

function AdminDashboard() {
    const navigate = useNavigate()
    const { isSuperAdmin } = useAuth()
    const { owners, technicians, pendingDocuments, jobs } = platformData

    const [liveOwnerStats, setLiveOwnerStats] = useState<PeopleStats>(owners)
    const [liveJobStats, setLiveJobStats] = useState<JobStats>(jobs)
    const [liveTechStats, setLiveTechStats] = useState<PeopleStats>(technicians)
    const [liveVelocity, setLiveVelocity] = useState(platformWeeklyVelocity)

    useEffect(() => {
        let active = true
        async function fetchLiveDashboard() {
            try {
                const [ownersRes, jobsRes, techsRes] = await Promise.allSettled([
                    isSuperAdmin
                        ? getOwnersService({ size: 100, page_size: 100 })
                        : Promise.resolve({ owners: [] }),
                    getJobsService({ page: 1, size: 100, page_size: 100 }),
                    getTechniciansService({ page: 1, page_size: 100, size: 100 }),
                ])
                if (!active) return

                if (isSuperAdmin && ownersRes.status === 'fulfilled') {
                    const ownerList = ownersRes.value.owners || []
                    const totalOwners = ownerList.length
                    const activeOwners = ownerList.filter((o) => {
                        const app = (o.approval_status || o.approvalStatus || 'pending').toLowerCase()
                        return app === 'approved' && Boolean(o.isActive ?? o.is_active)
                    }).length
                    setLiveOwnerStats({
                        total: totalOwners,
                        active: activeOwners,
                        inactive: Math.max(0, totalOwners - activeOwners),
                    })
                }

                if (jobsRes.status === 'fulfilled') {
                    const jobsResult = jobsRes.value
                    const jobsList = jobsResult.jobs || jobsResult.items || []
                    const total = jobsResult.total || jobsList.length
                    const open = jobsList.filter((j) =>
                        ['open', 'pending', 'assigned', 'on_hold'].includes((j.status || '').toLowerCase()),
                    ).length
                    const inProgress = jobsList.filter((j) =>
                        ['in_progress', 'ongoing', 'working'].includes((j.status || '').toLowerCase()),
                    ).length
                    const completed = jobsList.filter((j) =>
                        ['completed', 'closed', 'resolved'].includes((j.status || '').toLowerCase()),
                    ).length
                    const overdue = jobsList.filter((j) =>
                        ['overdue', 'cancelled'].includes((j.status || '').toLowerCase()),
                    ).length

                    setLiveJobStats({
                        total,
                        open,
                        inProgress,
                        completed,
                        overdue,
                    })

                    const dayOrder = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
                    const dayBuckets = new Map<string, { day: string; completed: number; active: number }>(
                        dayOrder.map((d) => [d, { day: d, completed: 0, active: 0 }]),
                    )
                    jobsList.forEach((j) => {
                        const rawDate = j.scheduled_date || j.created_at
                        if (!rawDate) return
                        const parsed = new Date(rawDate)
                        if (Number.isNaN(parsed.getTime())) return
                        const jsDay = parsed.getDay()
                        const label = dayOrder[jsDay === 0 ? 6 : jsDay - 1]
                        const bucket = dayBuckets.get(label)
                        if (!bucket) return
                        const st = (j.status || '').toLowerCase()
                        if (['completed', 'closed', 'resolved'].includes(st)) {
                            bucket.completed += 1
                        } else {
                            bucket.active += 1
                        }
                    })
                    setLiveVelocity(dayOrder.map((d) => dayBuckets.get(d)!))
                }

                if (techsRes.status === 'fulfilled') {
                    const techsResult = techsRes.value
                    const techs = techsResult.technicians || techsResult.items || []
                    const total = techsResult.total || techs.length
                    const activeCount = techs.filter((t) => t.is_active !== false).length
                    setLiveTechStats({
                        total,
                        active: activeCount,
                        inactive: Math.max(0, total - activeCount),
                    })
                }
            } catch {
                // Keep fallback defaults only if API requests fail
            }
        }
        void fetchLiveDashboard()
        return () => {
            active = false
        }
    }, [isSuperAdmin])

    const activeOwners = liveOwnerStats
    const activeJobs = liveJobStats
    const activeTechs = liveTechStats

    const jobExactShares = exactPercentages([
        activeJobs.completed,
        activeJobs.open,
        activeJobs.inProgress,
        activeJobs.overdue,
    ])
    const completionRate = jobExactShares[0]

    const jobBreakdown = [
        {
            label: 'Completed',
            value: activeJobs.completed,
            share: jobExactShares[0],
            icon: CheckCircle2,
            bar: 'bg-primary',
            text: 'text-primary',
            bgColor: 'bg-primary-light/40',
            borderColor: 'border-primary/20',
            badgeBg: 'bg-primary-light text-primary ring-1 ring-primary/20',
            desc: 'Signed off',
        },
        {
            label: 'Open',
            value: activeJobs.open,
            share: jobExactShares[1],
            icon: Clock,
            bar: 'bg-amber-500',
            text: 'text-amber-700',
            bgColor: 'bg-amber-50/60',
            borderColor: 'border-amber-200',
            badgeBg: 'bg-amber-100 text-amber-800 ring-1 ring-amber-200',
            desc: 'Awaiting assignment',
        },
        {
            label: 'In progress',
            value: activeJobs.inProgress,
            share: jobExactShares[2],
            icon: Activity,
            bar: 'bg-blue-600',
            text: 'text-blue-700',
            bgColor: 'bg-blue-50/60',
            borderColor: 'border-blue-200',
            badgeBg: 'bg-blue-100 text-blue-700 ring-1 ring-blue-200',
            desc: 'Active in field',
        },
        {
            label: 'Overdue',
            value: activeJobs.overdue,
            share: jobExactShares[3],
            icon: AlertTriangle,
            bar: 'bg-red-600',
            text: 'text-red-700',
            bgColor: 'bg-red-50/60',
            borderColor: 'border-red-200',
            badgeBg: 'bg-red-100 text-red-700 ring-1 ring-red-200',
            desc: 'Needs priority',
        },
    ]

    const headerBadge = useMemo(
        () => (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary-light px-2 py-0.5 text-[10px] font-bold text-primary ring-1 ring-primary/20">
                <Sparkles size={11} className="text-primary" />
                Live System
            </span>
        ),
        [],
    )

    return (
        <div className="w-full space-y-4 sm:space-y-5">
            <PageHeader
                title="Dashboard Overview"
                subtitle="Welcome back! Here is what is happening across the platform."
                badge={headerBadge}
            />

            {/* Command Grid: Super Admin sees Owners + Technicians; Admin sees Work Orders + Technicians */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {isSuperAdmin ? (
                    <CompactPeoplePanel
                        title="Owners"
                        stats={activeOwners}
                        icon={Users}
                        accentColor="text-primary"
                        accentBg="bg-primary-light"
                        gaugeColor="text-primary"
                        barColor="bg-primary"
                        badgeBg="bg-primary-light text-primary ring-primary/20"
                        activeDotClass="bg-primary"
                        subtitle="Platform accounts"
                        onClick={() => navigate('/owner')}
                    />
                ) : (
                    <CompactPeoplePanel
                        title="Work Orders"
                        stats={{
                            total: activeJobs.total,
                            active: activeJobs.inProgress + activeJobs.open,
                            inactive: activeJobs.completed,
                        }}
                        icon={Briefcase}
                        accentColor="text-primary"
                        accentBg="bg-primary-light"
                        gaugeColor="text-primary"
                        barColor="bg-primary"
                        badgeBg="bg-primary-light text-primary ring-primary/20"
                        activeDotClass="bg-primary"
                        subtitle="Live dispatched work orders"
                        onClick={() => navigate('/work')}
                    />
                )}
                <CompactPeoplePanel
                    title="Technicians"
                    stats={activeTechs}
                    icon={Wrench}
                    accentColor="text-emerald-600"
                    accentBg="bg-emerald-50"
                    gaugeColor="text-emerald-600"
                    barColor="bg-emerald-500"
                    badgeBg="bg-emerald-50 text-emerald-700 ring-emerald-200"
                    activeDotClass="bg-emerald-500"
                    subtitle="Registered field technicians"
                    onClick={() => navigate('/technician')}
                />
            </div>

            {/* Interactive Charts Section (Column Bar Chart + Donut) */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <section className="rounded-xl border border-border/80 bg-surface p-4 shadow-xs sm:p-5 lg:col-span-2">
                    <VelocityBarChart items={liveVelocity} />
                </section>

                <section className="rounded-xl border border-border/80 bg-surface p-4 shadow-xs sm:p-5">
                    <CompactDonutChart jobs={activeJobs} />
                </section>
            </div>

            {/* Pending Documents Hero Alert Banner */}
            <section
                className={`group relative overflow-hidden rounded-xl border p-4 transition-all duration-300 sm:p-4.5 ${
                    pendingDocuments > 0
                        ? 'border-primary/25 bg-primary-light/20 shadow-xs'
                        : 'border-border/80 bg-surface shadow-xs'
                }`}
            >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3.5">
                        <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-xs">
                            <FileText size={20} strokeWidth={2.2} />
                            {pendingDocuments > 0 && (
                                <span className="absolute -right-1 -top-1 flex h-2.5 w-2.5">
                                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-white ring-2 ring-primary" />
                                </span>
                            )}
                        </div>

                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-sm font-bold text-text sm:text-base">
                                    Pending documents
                                </h2>
                                {pendingDocuments > 0 && (
                                    <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-white">
                                        Action Required
                                    </span>
                                )}
                            </div>

                            <p className="text-xs text-muted">
                                <span className="font-extrabold text-text tabular-nums">{formatNumber(pendingDocuments)} documents</span> awaiting verification review.
                            </p>
                        </div>
                    </div>

                    {pendingDocuments > 0 && (
                        <button
                            type="button"
                            onClick={() => navigate('/technician')}
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-primary-hover active:scale-[0.98] cursor-pointer"
                        >
                            <span>Review documents</span>
                            <ArrowRight size={14} strokeWidth={2.5} />
                        </button>
                    )}
                </div>
            </section>

            {/* Jobs Command Center Section */}
            <section className="group relative overflow-hidden rounded-xl border border-border/80 bg-surface p-4 shadow-xs transition-all duration-300 sm:p-5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-light text-primary shadow-2xs">
                            <Briefcase size={17} strokeWidth={2.2} />
                        </div>
                        <div>
                            <h2 className="text-base font-bold text-text">Jobs</h2>
                            <p className="text-[11px] text-muted">Status distribution across operations</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary-light px-2.5 py-0.5 text-xs font-bold text-primary ring-1 ring-primary/20">
                            <CheckCircle2 size={13} strokeWidth={2.5} className="text-primary" />
                            {completionRate}% Completed
                        </span>

                        <div className="rounded-lg border border-border/80 bg-surface px-2.5 py-1 text-xs shadow-2xs">
                            <span className="text-muted">Total: </span>
                            <span className="font-extrabold text-text tabular-nums">
                                {formatNumber(activeJobs.total)}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="mt-4">
                    <div
                        role="img"
                        aria-label={jobBreakdown
                            .map((item) => `${item.label}: ${formatNumber(item.value)}`)
                            .join(', ')}
                        className="flex h-3 w-full overflow-hidden rounded-full bg-neutral-light p-0.5 shadow-inner ring-1 ring-border/50 gap-0.5"
                    >
                        {jobBreakdown.map((item) =>
                            item.value > 0 ? (
                                <div
                                    key={item.label}
                                    title={`${item.label}: ${formatNumber(item.value)} (${item.share}%)`}
                                    className={`${item.bar} transition-all duration-700 ease-out first:rounded-l-full last:rounded-r-full hover:opacity-90`}
                                    style={{
                                        width: `${activeJobs.total > 0 ? (item.value / activeJobs.total) * 100 : 0}%`,
                                    }}
                                />
                            ) : null,
                        )}
                    </div>
                </div>

                <dl className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {jobBreakdown.map((item) => {
                        const ItemIcon = item.icon

                        return (
                            <div
                                key={item.label}
                                className={`rounded-lg border ${item.borderColor} ${item.bgColor} p-3 shadow-2xs transition-all duration-200 hover:-translate-y-0.5`}
                            >
                                <dt className="flex items-center justify-between text-xs font-semibold text-muted">
                                    <div className="flex items-center gap-1.5">
                                        <ItemIcon size={14} className={item.text} strokeWidth={2.2} />
                                        <span className="font-bold text-text">{item.label}</span>
                                    </div>

                                    <span
                                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${item.badgeBg}`}
                                    >
                                        {item.share}%
                                    </span>
                                </dt>

                                <dd
                                    className={`mt-2 text-2xl font-black tracking-tight tabular-nums ${item.text}`}
                                >
                                    {formatNumber(item.value)}
                                </dd>

                                <div className="mt-2 flex items-center justify-between text-[10px] text-muted">
                                    <span>{item.desc}</span>
                                    <span className="font-semibold text-text">{item.share}% share</span>
                                </div>

                                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-light p-0.5 ring-1 ring-border/30">
                                    <div
                                        className={`h-full rounded-full ${item.bar} transition-all duration-700`}
                                        style={{ width: `${item.share}%` }}
                                    />
                                </div>
                            </div>
                        )
                    })}
                </dl>
            </section>
        </div>
    )
}

/* ------------------------------------------------------------------ */
/* Main Dashboard Export                                              */
/* ------------------------------------------------------------------ */

export default function Dashboard() {
    const { isOwner } = useAuth()

    if (isOwner) {
        return <OwnerDashboard />
    }

    return <AdminDashboard />
}