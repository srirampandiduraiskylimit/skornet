import { useState, useMemo, useEffect } from 'react'
import {
    Search,
    UserCheck,
    Shield,
    Users as UsersIcon,
    AlertCircle,
    CheckCircle2,
    KeyRound,
} from 'lucide-react'
import { useUsers } from '../hooks/useUsers'
import { useRoles } from '../hooks/useRoles'

type ActiveFilter = 'all' | 'active' | 'inactive'

export default function UsersPage() {
    const [search, setSearch] = useState('')
    const [debouncedSearch, setDebouncedSearch] = useState('')
    const [selectedRoleId, setSelectedRoleId] = useState<string>('all')
    const [activeFilter, setActiveFilter] = useState<ActiveFilter>('all')
    const [page, setPage] = useState(1)

    // Debounce search input by 300ms to avoid unnecessary requests while typing
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search)
        }, 300)
        return () => clearTimeout(timer)
    }, [search])

    const { roles, loading: loadingRoles } = useRoles()

    // Map role_id to role object for quick lookup
    const roleMap = useMemo(() => {
        const map = new Map<string, { name: string; description: string }>()
        roles.forEach((r) => map.set(r.id, { name: r.name, description: r.description }))
        return map
    }, [roles])

    // Memoize params to ensure stable reference across re-renders
    const queryParams = useMemo(
        () => ({
            search: debouncedSearch.trim() || undefined,
            role_id: selectedRoleId !== 'all' ? selectedRoleId : undefined,
            is_active: activeFilter === 'all' ? undefined : activeFilter === 'active',
            page,
            page_size: 15,
        }),
        [debouncedSearch, selectedRoleId, activeFilter, page],
    )

    // Fetch users using the hook with backend params
    const {
        users,
        loading: loadingUsers,
        error,
        total,
        pageSize,
        refetch,
    } = useUsers(queryParams)

    const handleSearchChange = (val: string) => {
        setSearch(val)
        setPage(1)
    }

    const handleRoleChange = (roleId: string) => {
        setSelectedRoleId(roleId)
        setPage(1)
    }

    const handleActiveFilterChange = (filter: ActiveFilter) => {
        setActiveFilter(filter)
        setPage(1)
    }

    const handlePageChange = (newPage: number) => {
        setPage(newPage)
    }

    const totalPages = Math.max(1, Math.ceil(total / pageSize))

    const activeCount = useMemo(
        () => users.filter((u) => u.is_active).length,
        [users],
    )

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
                return 'bg-purple-100 text-purple-700 border-purple-200'
            case 'admin':
                return 'bg-rose-100 text-rose-700 border-rose-200'
            case 'technician':
                return 'bg-blue-100 text-blue-700 border-blue-200'
            case 'customer':
                return 'bg-emerald-100 text-emerald-700 border-emerald-200'
            default:
                return 'bg-slate-100 text-slate-700 border-slate-200'
        }
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                        User Management
                    </h1>
                    <p className="text-sm text-slate-500">
                        View and manage platform accounts, role assignments, and authentication status.
                    </p>
                </div>
            </div>

            {/* Error notice */}
            {error && (
                <div
                    role="alert"
                    className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >
                    <AlertCircle size={19} className="mt-0.5 shrink-0" />
                    <p>{error}</p>
                    <button
                        type="button"
                        onClick={() => void refetch()}
                        className="ml-auto text-xs font-bold underline hover:text-red-800"
                    >
                        Retry
                    </button>
                </div>
            )}

            {/* Stat cards */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <p className="text-sm font-medium text-slate-500">Total Users</p>
                            <p className="mt-2 text-3xl font-bold text-slate-900">{total}</p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                            <UsersIcon size={22} />
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <p className="text-sm font-medium text-slate-500">Active (Current Page)</p>
                            <p className="mt-2 text-3xl font-bold text-emerald-600">{activeCount}</p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                            <UserCheck size={22} />
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <p className="text-sm font-medium text-slate-500">System Roles</p>
                            <p className="mt-2 text-3xl font-bold text-slate-900">
                                {loadingRoles ? '…' : roles.length}
                            </p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
                            <Shield size={22} />
                        </div>
                    </div>
                </div>
            </section>

            {/* Filters and Table */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-col gap-4 border-b border-slate-100 p-5 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <h2 className="font-bold text-slate-900">Registered Accounts</h2>

                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        {/* Search input */}
                        <div className="relative w-full sm:w-64">
                            <Search
                                size={17}
                                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                            />
                            <input
                                type="search"
                                value={search}
                                onChange={(e) => handleSearchChange(e.target.value)}
                                placeholder="Search by name, email..."
                                aria-label="Search users"
                                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-rose-500 focus:ring-4 focus:ring-rose-100"
                            />
                        </div>

                        {/* Role filter */}
                        <select
                            value={selectedRoleId}
                            onChange={(e) => handleRoleChange(e.target.value)}
                            aria-label="Filter by role"
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-rose-500 focus:ring-4 focus:ring-rose-100"
                        >
                            <option value="all">All Roles</option>
                            {roles.map((r) => (
                                <option key={r.id} value={r.id}>
                                    {r.name.charAt(0).toUpperCase() + r.name.slice(1).replace('_', ' ')}
                                </option>
                            ))}
                        </select>

                        {/* Status filter */}
                        <select
                            value={activeFilter}
                            onChange={(e) =>
                                handleActiveFilterChange(e.target.value as ActiveFilter)
                            }
                            aria-label="Filter by status"
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-rose-500 focus:ring-4 focus:ring-rose-100"
                        >
                            <option value="all">All Status</option>
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                        </select>
                    </div>
                </div>

                {loadingUsers ? (
                    <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
                        <div className="h-8 w-8 animate-spin rounded-full border-4 border-rose-100 border-t-rose-600" />
                        <p className="mt-4 text-sm text-slate-500">Loading users...</p>
                    </div>
                ) : users.length === 0 ? (
                    <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
                        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                            <UsersIcon size={25} />
                        </div>
                        <h3 className="font-bold text-slate-800">No users found</h3>
                        <p className="mt-2 max-w-sm text-sm text-slate-500">
                            {search
                                ? 'Try adjusting your search or filters.'
                                : 'No user records currently exist.'}
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[760px] text-left text-sm">
                                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                                    <tr>
                                        <th className="px-5 py-4 font-semibold">User</th>
                                        <th className="px-5 py-4 font-semibold">Contact</th>
                                        <th className="px-5 py-4 font-semibold">Role</th>
                                        <th className="px-5 py-4 font-semibold">Security</th>
                                        <th className="px-5 py-4 font-semibold">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {users.map((item) => (
                                        <tr
                                            key={item.id}
                                            className="transition hover:bg-slate-50/80"
                                        >
                                            {/* Name & Avatar */}
                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 font-bold text-rose-600">
                                                        {(item.full_name || 'U').charAt(0).toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <p className="font-semibold text-slate-800">
                                                            {item.full_name || '—'}
                                                        </p>
                                                        <p className="text-xs text-slate-400 font-mono">
                                                            {item.id.slice(0, 8)}…
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Email & Phone */}
                                            <td className="px-5 py-4">
                                                <p className="font-medium text-slate-700">
                                                    {item.email}
                                                </p>
                                                <p className="text-xs text-slate-500 mt-0.5">
                                                    {item.phone || '—'}
                                                </p>
                                            </td>

                                            {/* Role badge */}
                                            <td className="px-5 py-4">
                                                <span
                                                    className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-semibold ${getRoleBadgeStyle(
                                                        item.role_id,
                                                    )}`}
                                                >
                                                    {formatRoleName(item.role_id)}
                                                </span>
                                            </td>

                                            {/* Security / Temporary password */}
                                            <td className="px-5 py-4">
                                                {item.must_change_password ? (
                                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 border border-amber-200/60">
                                                        <KeyRound size={12} />
                                                        Temporary Password
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                                                        <CheckCircle2 size={13} className="text-emerald-500" />
                                                        Password Set
                                                    </span>
                                                )}
                                            </td>

                                            {/* Status */}
                                            <td className="px-5 py-4">
                                                <span
                                                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${item.is_active
                                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                                                        }`}
                                                >
                                                    {item.is_active ? 'Active' : 'Inactive'}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination footer */}
                        <footer className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-sm text-slate-500">
                                {total === 0
                                    ? 'No users found'
                                    : `Showing ${(page - 1) * pageSize + 1}–${Math.min(
                                        page * pageSize,
                                        total,
                                    )} of ${total} users`}
                            </p>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={page <= 1 || loadingUsers}
                                    onClick={() => handlePageChange(page - 1)}
                                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    Previous
                                </button>

                                <span className="px-2 text-sm text-slate-600">
                                    Page {page} of {totalPages}
                                </span>

                                <button
                                    type="button"
                                    disabled={loadingUsers || page >= totalPages}
                                    onClick={() => handlePageChange(page + 1)}
                                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    Next
                                </button>
                            </div>
                        </footer>
                    </>
                )}
            </section>
        </div>
    )
}

