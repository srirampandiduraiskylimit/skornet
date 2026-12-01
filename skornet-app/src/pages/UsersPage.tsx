import { useState, useMemo, useEffect } from 'react'
import {
    UserCheck,
    Shield,
    Users as UsersIcon,
    AlertCircle,
    CheckCircle2,
    KeyRound,
    Eye,
    Mail,
    Phone,
    Copy,
    Check,
    X,
    RotateCcw,
} from 'lucide-react'
import { useUsers } from '../hooks/useUsers'
import { useRoles } from '../hooks/useRoles'
import { getUsersService } from '../services/user.service'
import MuiReactTable, { type ColumnDef } from '../components/MuiReactTable'

type User = ReturnType<typeof useUsers>['users'][number]
type QuickUserFilter = 'all' | 'active' | 'temp_password'

function formatIndianPhone(raw: string | null | undefined): string {
    if (!raw) return '—'
    const digits = raw.replace(/\D/g, '')
    const tenDigits = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
    return tenDigits ? `+91 ${tenDigits}` : raw
}

export default function UsersPage() {
    const [selectedRoleId, setSelectedRoleId] = useState<string>('all')
    const [quickFilter, setQuickFilter] = useState<QuickUserFilter>('all')
    const [inspectUser, setInspectUser] = useState<User | null>(null)
    const [copiedField, setCopiedField] = useState<'id' | 'email' | 'support' | null>(null)
    const [allUsers, setAllUsers] = useState<User[]>([])
    const [loadingExtraPages, setLoadingExtraPages] = useState(false)

    const { roles, loading: loadingRoles } = useRoles()

    const roleMap = useMemo(() => {
        const map = new Map<string, { name: string; description: string }>()
        roles.forEach((r) => map.set(r.id, { name: r.name, description: r.description }))
        return map
    }, [roles])

    const queryParams = useMemo(
        () => ({
            page: 1,
            page_size: 15,
        }),
        [],
    )

    const {
        users: firstPageUsers,
        loading: loadingUsers,
        error,
        total,
        pageSize,
        refetch,
    } = useUsers(queryParams)

    // Automatically fetch remaining pages (Page 2, 3...) when backend caps page_size at 15
    useEffect(() => {
        let isCancelled = false

        if (firstPageUsers.length === 0) {
            setAllUsers([])
            return
        }

        const effectivePageSize = pageSize > 0 ? pageSize : firstPageUsers.length
        const totalPages = Math.ceil(total / effectivePageSize)

        if (totalPages <= 1 || firstPageUsers.length >= total) {
            setAllUsers(firstPageUsers)
            return
        }

        setAllUsers(firstPageUsers)
        setLoadingExtraPages(true)

        const pageNumbers = Array.from({ length: totalPages - 1 }, (_, i) => i + 2)

        Promise.allSettled(
            pageNumbers.map((p) =>
                getUsersService({
                    page: p,
                    page_size: effectivePageSize,
                }),
            ),
        )
            .then((results) => {
                if (isCancelled) return
                const seen = new Set<string>(firstPageUsers.map((u) => u.id))
                const combined: User[] = [...firstPageUsers]

                results.forEach((res) => {
                    if (res.status === 'fulfilled') {
                        res.value.items.forEach((item) => {
                            if (!seen.has(item.id)) {
                                seen.add(item.id)
                                combined.push(item)
                            }
                        })
                    }
                })

                setAllUsers(combined)
            })
            .finally(() => {
                if (!isCancelled) setLoadingExtraPages(false)
            })

        return () => {
            isCancelled = true
        }
    }, [firstPageUsers, total, pageSize])

    useEffect(() => {
        setCopiedField(null)
    }, [inspectUser])

    const handleCopyText = (field: 'id' | 'email' | 'support', text: string) => {
        void navigator.clipboard?.writeText(text)
        setCopiedField(field)
        setTimeout(() => {
            setCopiedField((prev) => (prev === field ? null : prev))
        }, 1800)
    }

    const formatRoleName = (roleId: string): string => {
        const found = roleMap.get(roleId)
        if (!found) return 'User'
        return found.name
            .split('_')
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(' ')
    }

    const getRoleBadgeStyle = (roleId: string) => {
        const name = roleMap.get(roleId)?.name?.toLowerCase() || ''
        switch (name) {
            case 'super_admin':
                return 'bg-purple-50 text-purple-700 ring-1 ring-purple-200'
            case 'admin':
                return 'bg-primary-light text-primary ring-1 ring-primary/20'
            case 'technician':
                return 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
            case 'customer':
                return 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
            default:
                return 'bg-neutral-light text-text ring-1 ring-border'
        }
    }

    const stats = useMemo(() => {
        const totalCount = Math.max(total, allUsers.length)
        const active = allUsers.filter((u) => u.is_active).length
        const tempPassword = allUsers.filter((u) => u.must_change_password).length
        return { total: totalCount, active, tempPassword }
    }, [allUsers, total])

    const filteredUsers = useMemo(() => {
        return allUsers.filter((u) => {
            if (selectedRoleId !== 'all' && u.role_id !== selectedRoleId) return false
            if (quickFilter === 'active' && !u.is_active) return false
            if (quickFilter === 'temp_password' && !u.must_change_password) return false
            return true
        })
    }, [allUsers, selectedRoleId, quickFilter])

    const columns = useMemo<ColumnDef<User>[]>(
        () => [
            {
                id: 'user',
                header: 'User',
                accessorFn: (u) => `${u.full_name ?? ''} ${u.email ?? ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                cell: ({ row }) => {
                    const name = row.full_name || '—'
                    return (
                        <div className="min-w-0">
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation()
                                    setInspectUser(row)
                                }}
                                title={`Account ID: ${row.id}`}
                                className="truncate text-left text-xs font-bold text-text hover:text-primary transition cursor-pointer"
                            >
                                {name}
                            </button>
                            <p className="truncate text-[11px] text-muted">
                                {formatRoleName(row.role_id)} Account
                            </p>
                        </div>
                    )
                },
            },
            {
                id: 'contact',
                header: 'Contact Details',
                accessorFn: (u) => `${u.email ?? ''} ${u.phone ?? ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                cell: ({ row }) => (
                    <div className="space-y-0.5 text-xs">
                        <p className="flex items-center gap-1.5 font-medium text-text">
                            <Mail size={12} className="text-muted shrink-0" />
                            <span className="truncate">{row.email || '—'}</span>
                        </p>
                        <p className="flex items-center gap-1.5 text-[11px] text-muted tabular-nums">
                            <Phone size={12} className="text-muted shrink-0" />
                            <span>{formatIndianPhone(row.phone)}</span>
                        </p>
                    </div>
                ),
            },
            {
                id: 'role',
                header: 'Role',
                accessorFn: (u) => formatRoleName(u.role_id),
                enableSorting: true,
                enableFiltering: true,
                filterType: 'select',
                cell: ({ row }) => (
                    <span
                        className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-semibold ${getRoleBadgeStyle(
                            row.role_id,
                        )}`}
                    >
                        {formatRoleName(row.role_id)}
                    </span>
                ),
            },
            {
                id: 'security',
                header: 'Security',
                accessorFn: (u) => (u.must_change_password ? 'Temporary Password' : 'Password Set'),
                enableSorting: true,
                enableFiltering: true,
                filterType: 'select',
                filterOptions: [
                    { label: 'Password Set', value: 'Password Set' },
                    { label: 'Temporary Password', value: 'Temporary Password' },
                ],
                cell: ({ row }) =>
                    row.must_change_password ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
                            <KeyRound size={12} className="shrink-0 text-amber-600" />
                            Temporary Password
                        </span>
                    ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                            <CheckCircle2 size={12} className="shrink-0 text-emerald-600" />
                            Password Set
                        </span>
                    ),
            },
            {
                id: 'status',
                header: 'Status',
                accessorFn: (u) => (u.is_active ? 'Active' : 'Inactive'),
                enableSorting: true,
                enableFiltering: true,
                filterType: 'select',
                filterOptions: [
                    { label: 'Active', value: 'Active' },
                    { label: 'Inactive', value: 'Inactive' },
                ],
                cell: ({ row }) => (
                    <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            row.is_active
                                ? 'bg-success-light text-success ring-1 ring-success/20'
                                : 'bg-neutral-light text-muted ring-1 ring-border'
                        }`}
                    >
                        <span
                            className={`h-1.5 w-1.5 rounded-full ${
                                row.is_active ? 'bg-success' : 'bg-muted'
                            }`}
                        />
                        {row.is_active ? 'Active' : 'Inactive'}
                    </span>
                ),
            },
            {
                id: 'actions',
                header: 'Action',
                align: 'right',
                enableSorting: false,
                enableFiltering: false,
                enableHiding: false,
                cell: ({ row }) => (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation()
                            setInspectUser(row)
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-text shadow-2xs transition hover:bg-primary-light hover:text-primary hover:border-primary/30 cursor-pointer"
                        title="View User Account Details"
                    >
                        <Eye size={12} />
                        <span>View</span>
                    </button>
                ),
            },
        ],
        [roleMap],
    )

    const isBusy = loadingUsers || loadingExtraPages

    return (
        <div className="w-full space-y-4 sm:space-y-5">
            {error && (
                <div
                    role="alert"
                    className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger-light p-4 text-xs font-semibold text-danger shadow-xs"
                >
                    <AlertCircle size={16} className="mt-0.5 shrink-0" />
                    <p className="flex-1">{error}</p>
                    <button
                        type="button"
                        onClick={() => void refetch()}
                        className="font-bold underline hover:no-underline cursor-pointer"
                    >
                        Retry
                    </button>
                </div>
            )}

            {/* 4 Clickable KPI Summary Cards */}
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <button
                    type="button"
                    onClick={() => {
                        setSelectedRoleId('all')
                        setQuickFilter('all')
                    }}
                    className={`rounded-2xl border bg-surface p-4 text-left shadow-card transition-all cursor-pointer ${
                        selectedRoleId === 'all' && quickFilter === 'all'
                            ? 'border-primary ring-2 ring-primary/15'
                            : 'border-border hover:border-primary/30'
                    }`}
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-muted">Total Users</p>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-text">
                                {isBusy ? '...' : stats.total}
                            </p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-light text-primary ring-1 ring-primary/20">
                            <UsersIcon size={22} />
                        </div>
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() =>
                        setQuickFilter((prev) => (prev === 'active' ? 'all' : 'active'))
                    }
                    className={`rounded-2xl border bg-surface p-4 text-left shadow-card transition-all cursor-pointer ${
                        quickFilter === 'active'
                            ? 'border-success ring-2 ring-success/20'
                            : 'border-border hover:border-success/30'
                    }`}
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-muted">Active Users</p>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-success">
                                {isBusy ? '...' : stats.active}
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
                        setQuickFilter((prev) =>
                            prev === 'temp_password' ? 'all' : 'temp_password',
                        )
                    }
                    className={`rounded-2xl border bg-surface p-4 text-left shadow-card transition-all cursor-pointer ${
                        quickFilter === 'temp_password'
                            ? 'border-amber-400 ring-2 ring-amber-400/25'
                            : 'border-border hover:border-amber-300'
                    }`}
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-muted">Temporary Passwords</p>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-amber-600">
                                {isBusy ? '...' : stats.tempPassword}
                            </p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200">
                            <KeyRound size={22} />
                        </div>
                    </div>
                </button>

                <div className="rounded-2xl border border-border bg-surface p-4 shadow-card hover:border-purple-300 transition-all">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-muted">System Roles</p>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-text">
                                {loadingRoles ? '...' : roles.length}
                            </p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-purple-50 text-purple-600 ring-1 ring-purple-200">
                            <Shield size={22} />
                        </div>
                    </div>
                </div>
            </section>

            {/* Unified MuiReactTable */}
            {loadingUsers ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-surface p-16 shadow-card">
                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-light border-t-primary" />
                    <p className="mt-4 text-xs font-semibold text-muted">Loading users...</p>
                </div>
            ) : (
                <MuiReactTable<User>
                    data={filteredUsers}
                    columns={columns}
                    getRowId={(u) => u.id}
                    onRowClick={(u) => setInspectUser(u)}
                    exportFileName="users"
                    initialPageSize={10}
                    pageSizeOptions={[5, 10, 15, 25, 50]}
                    topToolbarSlot={
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="inline-flex flex-wrap rounded-lg bg-neutral-light p-0.5" role="tablist">
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={selectedRoleId === 'all'}
                                    onClick={() => setSelectedRoleId('all')}
                                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                                        selectedRoleId === 'all'
                                            ? 'bg-surface text-text shadow-2xs font-bold'
                                            : 'text-muted hover:text-text'
                                    }`}
                                >
                                    All Users{' '}
                                    <span className="tabular-nums text-muted font-normal ml-0.5">
                                        ({stats.total})
                                    </span>
                                </button>
                                {roles.map((r) => {
                                    const roleCount = allUsers.filter((u) => u.role_id === r.id).length
                                    return (
                                        <button
                                            key={r.id}
                                            type="button"
                                            role="tab"
                                            aria-selected={selectedRoleId === r.id}
                                            onClick={() => setSelectedRoleId(r.id)}
                                            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                                                selectedRoleId === r.id
                                                    ? 'bg-surface text-text shadow-2xs font-bold'
                                                    : 'text-muted hover:text-text'
                                            }`}
                                        >
                                            {formatRoleName(r.id)}{' '}
                                            <span className="tabular-nums text-muted font-normal ml-0.5">
                                                ({roleCount})
                                            </span>
                                        </button>
                                    )
                                })}
                            </div>

                            {quickFilter !== 'all' && (
                                <button
                                    type="button"
                                    onClick={() => setQuickFilter('all')}
                                    className="inline-flex items-center gap-1 rounded-lg border border-primary/25 bg-primary-light/40 px-2.5 py-1.5 text-xs font-bold text-primary hover:bg-primary-light transition cursor-pointer"
                                >
                                    <span>
                                        {quickFilter === 'temp_password'
                                            ? 'Filter: Temporary Password'
                                            : 'Filter: Active Only'}
                                    </span>
                                    <RotateCcw size={12} />
                                </button>
                            )}
                        </div>
                    }
                    emptyMessage="No user accounts found"
                    emptySubMessage="Try adjusting your search criteria, role filter, or column filters."
                />
            )}

            {/* User Account Details Modal */}
            {inspectUser && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="user-detail-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) setInspectUser(null)
                    }}
                >
                    <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
                        <div className="flex items-center justify-between border-b border-border bg-neutral-light/30 px-5 py-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-light font-extrabold text-primary text-sm">
                                    {(inspectUser.full_name || 'U').charAt(0).toUpperCase()}
                                </div>
                                <div>
                                    <h3 id="user-detail-title" className="text-sm font-bold text-text">
                                        {inspectUser.full_name || 'User Account'}
                                    </h3>
                                    <p className="text-[11px] text-muted">
                                        {formatRoleName(inspectUser.role_id)}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setInspectUser(null)}
                                aria-label="Close"
                                className="rounded-lg p-1.5 text-muted hover:bg-neutral-light hover:text-text transition cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="space-y-3 p-5 text-xs">
                            {inspectUser.must_change_password && (
                                <div className="flex items-start justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-amber-800">
                                    <div className="flex items-start gap-2">
                                        <KeyRound size={15} className="mt-0.5 shrink-0 text-amber-600" />
                                        <div>
                                            <p className="font-bold">Temporary Password Active</p>
                                            <p className="mt-0.5 text-[11px] text-amber-700">
                                                This user has not set a personal password yet and will be prompted to update it on login.
                                            </p>
                                        </div>
                                    </div>
                                    {inspectUser.email && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleCopyText(
                                                    'support',
                                                    `Skornet Account Login\nEmail: ${inspectUser.email}\nNote: Sign in with your temporary password and set a new password upon login.`,
                                                )
                                            }
                                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[10px] font-bold text-amber-800 hover:bg-amber-100/60 transition cursor-pointer"
                                        >
                                            {copiedField === 'support' ? (
                                                <>
                                                    <Check size={11} className="text-success" />
                                                    <span>Copied</span>
                                                </>
                                            ) : (
                                                <>
                                                    <Copy size={11} />
                                                    <span>Copy Info</span>
                                                </>
                                            )}
                                        </button>
                                    )}
                                </div>
                            )}

                            <div className="rounded-xl border border-border/80 bg-neutral-light/25 p-3">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                    Account UUID
                                </span>
                                <div className="mt-1 flex items-center justify-between gap-2">
                                    <code className="truncate font-mono text-[11px] text-text">
                                        {inspectUser.id}
                                    </code>
                                    <button
                                        type="button"
                                        onClick={() => handleCopyText('id', inspectUser.id)}
                                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-surface px-2 py-1 text-[10px] font-semibold text-text hover:bg-neutral-light transition cursor-pointer"
                                    >
                                        {copiedField === 'id' ? (
                                            <>
                                                <Check size={11} className="text-success" />
                                                <span>Copied</span>
                                            </>
                                        ) : (
                                            <>
                                                <Copy size={11} />
                                                <span>Copy</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="rounded-xl border border-border/80 p-3">
                                    <div className="flex items-center justify-between gap-1">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                            Email Address
                                        </span>
                                        {inspectUser.email && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleCopyText('email', inspectUser.email || '')
                                                }
                                                title="Copy email"
                                                className="text-muted hover:text-primary transition cursor-pointer"
                                            >
                                                {copiedField === 'email' ? (
                                                    <Check size={12} className="text-success" />
                                                ) : (
                                                    <Copy size={12} />
                                                )}
                                            </button>
                                        )}
                                    </div>
                                    <p className="mt-1 truncate font-semibold text-text">
                                        {inspectUser.email || '—'}
                                    </p>
                                </div>

                                <div className="rounded-xl border border-border/80 p-3">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Mobile Number
                                    </span>
                                    <p className="mt-1 font-semibold text-text tabular-nums">
                                        {formatIndianPhone(inspectUser.phone)}
                                    </p>
                                </div>

                                <div className="rounded-xl border border-border/80 p-3">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Authentication
                                    </span>
                                    <p className="mt-1 font-semibold text-text">
                                        {inspectUser.must_change_password ? 'Temporary Password' : 'Password Set'}
                                    </p>
                                </div>

                                <div className="rounded-xl border border-border/80 p-3">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Account Status
                                    </span>
                                    <p className={`mt-1 font-bold ${inspectUser.is_active ? 'text-success' : 'text-muted'}`}>
                                        {inspectUser.is_active ? 'Active' : 'Inactive'}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="border-t border-border bg-neutral-light/30 px-5 py-3 text-right">
                            <button
                                type="button"
                                onClick={() => setInspectUser(null)}
                                className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-hover transition cursor-pointer"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}