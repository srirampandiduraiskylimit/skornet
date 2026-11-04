import { useEffect, useState } from 'react'
import {
    Building2,
    CheckCircle2,
    Eye,
    Plus,
    Search,
    Users,
    X,
} from 'lucide-react'

import type {
    Owner,
    OwnerCreateRequest,
    OwnerForm,
} from '../types/owner.types'

import {
    createOwnerService,
    getOwnersService,
} from '../services/owner.service'

import AddOwnerPage from './AddOwnerPage'

type PageView = 'list' | 'add'
type ActiveFilter = 'all' | 'active' | 'inactive'

const PAGE_SIZE = 10

export default function OwnerDetails() {
    const [owners, setOwners] = useState<Owner[]>([])
    const [view, setView] = useState<PageView>('list')
    const [search, setSearch] = useState('')
    const [activeFilter, setActiveFilter] = useState<ActiveFilter>('all')

    const [notice, setNotice] = useState('')
    const [errorMessage, setErrorMessage] = useState('')
    const [selectedOwner, setSelectedOwner] = useState<Owner | null>(null)

    const [loadingOwners, setLoadingOwners] = useState(false)
    const [page, setPage] = useState(1)
    const [total, setTotal] = useState(0)
    const [refreshKey, setRefreshKey] = useState(0)

    // Fetch owners from the backend.
    useEffect(() => {
        let cancelled = false

        async function fetchOwners() {
            setLoadingOwners(true)
            setErrorMessage('')

            try {
                const result = await getOwnersService({
                    search: search.trim() || undefined,
                    is_active:
                        activeFilter === 'all'
                            ? undefined
                            : activeFilter === 'active',
                    page,
                    size: PAGE_SIZE,
                })

                if (cancelled) return

                setOwners(result.owners)
                setTotal(result.total)
            } catch (error: unknown) {
                if (cancelled) return

                setErrorMessage(
                    error instanceof Error
                        ? error.message
                        : 'Unable to load owners.',
                )
                setOwners([])
                setTotal(0)
            } finally {
                if (!cancelled) {
                    setLoadingOwners(false)
                }
            }
        }

        void fetchOwners()

        return () => {
            cancelled = true
        }
    }, [search, activeFilter, page, refreshKey])

    const handleAddOwner = async (form: OwnerForm): Promise<void> => {
        setNotice('')
        setErrorMessage('')

        const payload: OwnerCreateRequest = {
            company_name: form.companyName.trim(),
            registered_address: form.registeredAddress.trim(),
            pan_no: form.panNo.trim().toUpperCase(),
            gst_no: form.gstNo.trim().toUpperCase(),
            owner_name: form.ownerName.trim(),
            contact_person_name: form.contactPersonName.trim(),
            contact_details: form.contactDetails.trim(),
            mobile_no: form.mobileNo.trim(),
            telephone_no: form.telephoneNo.trim(),
            alternative_phone_no: form.alternativePhone.trim(),
            email_id: form.email.trim(),
        }

        // If creation fails, AddOwnerPage can display the thrown error.
        const response = await createOwnerService(payload)

        setNotice(response.message || 'Owner registered successfully.')
        setSearch('')
        setActiveFilter('all')
        setPage(1)
        setView('list')

        // Fetch the saved record from the backend instead of relying on
        // a temporary frontend-only owner record.
        setRefreshKey((current) => current + 1)
    }

    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

    if (view === 'add') {
        return (
            <AddOwnerPage
                existing={owners}
                onBack={() => {
                    setView('list')
                    setErrorMessage('')
                }}
                onSave={handleAddOwner}
            />
        )
    }

    return (
        <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-7xl space-y-6">
                {/* Header */}
                <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-3">
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                                Owner Management
                            </h1>
                            <p className="mt-1 text-sm text-slate-500">
                                Manage business owners and registration details.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            setNotice('')
                            setErrorMessage('')
                            setView('add')
                        }}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700 focus:outline-none focus:ring-4 focus:ring-rose-100"
                    >
                        <Plus size={18} />
                        Add Owner
                    </button>
                </header>

                {/* Success message */}
                {notice && (
                    <div
                        role="status"
                        className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
                    >
                        <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
                        <p>{notice}</p>

                        <button
                            type="button"
                            onClick={() => setNotice('')}
                            className="ml-auto rounded-md p-1 hover:bg-emerald-100"
                            aria-label="Dismiss success message"
                        >
                            <X size={16} />
                        </button>
                    </div>
                )}

                {/* Error message */}
                {errorMessage && (
                    <div
                        role="alert"
                        className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                    >
                        <p>{errorMessage}</p>

                        <button
                            type="button"
                            onClick={() => setErrorMessage('')}
                            className="ml-auto rounded-md p-1 hover:bg-red-100"
                            aria-label="Dismiss error message"
                        >
                            <X size={16} />
                        </button>
                    </div>
                )}

                {/* Summary cards */}
                <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <p className="text-sm font-medium text-slate-500">
                                    Total owners
                                </p>
                                <p className="mt-2 text-3xl font-bold text-slate-900">
                                    {total}
                                </p>
                            </div>

                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                                <Users size={22} />
                            </div>
                        </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <p className="text-sm font-medium text-slate-500">
                                    Owners on this page
                                </p>
                                <p className="mt-2 text-3xl font-bold text-slate-900">
                                    {owners.length}
                                </p>
                            </div>

                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                                <Search size={21} />
                            </div>
                        </div>
                    </div>
                </section>

                {/* Owners table */}
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="flex flex-col gap-4 border-b border-slate-100 p-5 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <h2 className="font-bold text-slate-900">
                                Registered Owners
                            </h2>
                            <p className="mt-1 text-xs text-slate-500">
                                Owner records retrieved from the server.
                            </p>
                        </div>

                        <div className="flex flex-col gap-3 sm:flex-row">
                            <div className="relative w-full sm:w-64">
                                <Search
                                    size={17}
                                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                                />

                                <input
                                    type="search"
                                    value={search}
                                    onChange={(event) => {
                                        setSearch(event.target.value)
                                        setPage(1)
                                    }}
                                    placeholder="Search owners..."
                                    aria-label="Search owners"
                                    className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-rose-500 focus:ring-4 focus:ring-rose-100"
                                />
                            </div>

                            <select
                                value={activeFilter}
                                onChange={(event) => {
                                    setActiveFilter(
                                        event.target.value as ActiveFilter,
                                    )
                                    setPage(1)
                                }}
                                aria-label="Filter owners by status"
                                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-rose-500 focus:ring-4 focus:ring-rose-100"
                            >
                                <option value="all">All owners</option>
                                <option value="active">Active</option>
                                <option value="inactive">Inactive</option>
                            </select>
                        </div>
                    </div>

                    {loadingOwners ? (
                        <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
                            <div className="h-8 w-8 animate-spin rounded-full border-4 border-rose-100 border-t-rose-600" />
                            <p className="mt-4 text-sm text-slate-500">
                                Loading owners...
                            </p>
                        </div>
                    ) : owners.length === 0 ? (
                        <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
                            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                                {search ? (
                                    <Search size={25} />
                                ) : (
                                    <Building2 size={25} />
                                )}
                            </div>

                            <h3 className="font-bold text-slate-800">
                                {errorMessage
                                    ? 'Unable to load owners'
                                    : search
                                        ? 'No matching owners'
                                        : 'No owners available'}
                            </h3>

                            <p className="mt-2 max-w-sm text-sm text-slate-500">
                                {errorMessage
                                    ? 'Check the API connection and try again.'
                                    : search
                                        ? 'Try another company name, owner name, email, or phone number.'
                                        : 'Register an owner to get started.'}
                            </p>

                            {errorMessage ? (
                                <button
                                    type="button"
                                    onClick={() =>
                                        setRefreshKey((current) => current + 1)
                                    }
                                    className="mt-5 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                                >
                                    Try again
                                </button>
                            ) : !search ? (
                                <button
                                    type="button"
                                    onClick={() => setView('add')}
                                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700"
                                >
                                    <Plus size={16} />
                                    Register Owner
                                </button>
                            ) : null}
                        </div>
                    ) : (
                        <>
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[760px] text-left text-sm">
                                    <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                                        <tr>
                                            <th className="px-5 py-4 font-semibold">
                                                Company
                                            </th>
                                            <th className="px-5 py-4 font-semibold">
                                                Owner
                                            </th>
                                            <th className="px-5 py-4 font-semibold">
                                                Email
                                            </th>
                                            <th className="px-5 py-4 font-semibold">
                                                Mobile
                                            </th>
                                            <th className="px-5 py-4 font-semibold">
                                                PAN
                                            </th>
                                            <th className="px-5 py-4 font-semibold">
                                                Status
                                            </th>
                                            <th className="px-5 py-4 text-right font-semibold">
                                                Action
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-slate-100">
                                        {owners.map((owner, index) => (
                                            <tr
                                                key={
                                                    owner.id
                                                        ? String(owner.id)
                                                        : `${owner.email}-${index}`
                                                }
                                                className="transition hover:bg-slate-50"
                                            >
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 font-bold text-rose-600">
                                                            {(
                                                                owner.companyName ||
                                                                owner.businessName ||
                                                                'O'
                                                            )
                                                                .slice(0, 1)
                                                                .toUpperCase()}
                                                        </div>

                                                        <div>
                                                            <p className="font-semibold text-slate-800">
                                                                {owner.companyName ||
                                                                    owner.businessName ||
                                                                    '—'}
                                                            </p>
                                                            <p className="mt-1 text-xs text-slate-500">
                                                                {owner.gstNo ||
                                                                    'GST not provided'}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="px-5 py-4 font-medium text-slate-700">
                                                    {owner.ownerName ||
                                                        owner.fullName ||
                                                        '—'}
                                                </td>

                                                <td className="px-5 py-4 text-slate-600">
                                                    {owner.email || '—'}
                                                </td>

                                                <td className="px-5 py-4 text-slate-600">
                                                    {owner.mobileNo ||
                                                        owner.phone ||
                                                        '—'}
                                                </td>

                                                <td className="px-5 py-4 text-slate-600">
                                                    {owner.panNo || '—'}
                                                </td>

                                                <td className="px-5 py-4">
                                                    <span
                                                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${owner.isActive
                                                            ? 'bg-emerald-50 text-emerald-700'
                                                            : 'bg-slate-100 text-slate-600'
                                                            }`}
                                                    >
                                                        {owner.isActive
                                                            ? 'Active'
                                                            : 'Inactive'}
                                                    </span>
                                                </td>

                                                <td className="px-5 py-4 text-right">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setSelectedOwner(owner)
                                                        }
                                                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                                                    >
                                                        <Eye size={15} />
                                                        View
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Pagination */}
                            <footer className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                                <p className="text-sm text-slate-500">
                                    {total === 0
                                        ? 'No owners found'
                                        : `Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(
                                            (page - 1) * PAGE_SIZE +
                                            owners.length,
                                            total,
                                        )} of ${total} owners`}
                                </p>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        disabled={page <= 1 || loadingOwners}
                                        onClick={() =>
                                            setPage((current) =>
                                                Math.max(1, current - 1),
                                            )
                                        }
                                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                        Previous
                                    </button>

                                    <span className="px-2 text-sm text-slate-600">
                                        Page {page} of {totalPages}
                                    </span>

                                    <button
                                        type="button"
                                        disabled={
                                            loadingOwners ||
                                            page >= totalPages ||
                                            owners.length < PAGE_SIZE
                                        }
                                        onClick={() =>
                                            setPage((current) => current + 1)
                                        }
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

            {/* Owner details modal */}
            {selectedOwner && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            setSelectedOwner(null)
                        }
                    }}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="owner-dialog-title"
                        className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-xl"
                    >
                        <header className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                            <div>
                                <h2
                                    id="owner-dialog-title"
                                    className="text-lg font-bold text-slate-900"
                                >
                                    Owner Details
                                </h2>
                                <p className="mt-1 text-sm text-slate-500">
                                    Company registration information
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => setSelectedOwner(null)}
                                aria-label="Close owner details"
                                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100"
                            >
                                <X size={19} />
                            </button>
                        </header>

                        <div className="grid grid-cols-1 gap-5 p-6 sm:grid-cols-2">
                            {[
                                [
                                    'Company',
                                    selectedOwner.companyName ||
                                    selectedOwner.businessName,
                                ],
                                [
                                    'Owner Name',
                                    selectedOwner.ownerName ||
                                    selectedOwner.fullName,
                                ],
                                [
                                    'Contact Person',
                                    selectedOwner.contactPersonName,
                                ],
                                ['Email', selectedOwner.email],
                                [
                                    'Mobile',
                                    selectedOwner.mobileNo ||
                                    selectedOwner.phone,
                                ],
                                [
                                    'Telephone',
                                    selectedOwner.telephoneNo ||
                                    selectedOwner.businessPhone,
                                ],
                                [
                                    'Alternative Phone',
                                    selectedOwner.alternativePhone,
                                ],
                                ['PAN', selectedOwner.panNo],
                                ['GST', selectedOwner.gstNo],
                                [
                                    'Registered Address',
                                    selectedOwner.registeredAddress ||
                                    selectedOwner.addressLine,
                                ],
                                [
                                    'Additional Contact Details',
                                    selectedOwner.contactDetails,
                                ],
                            ].map(([label, value]) => (
                                <div key={label}>
                                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                                        {label}
                                    </p>
                                    <p className="mt-1 break-words text-sm font-medium text-slate-800">
                                        {value || '—'}
                                    </p>
                                </div>
                            ))}
                        </div>

                        <footer className="flex justify-end border-t border-slate-100 px-6 py-4">
                            <button
                                type="button"
                                onClick={() => setSelectedOwner(null)}
                                className="rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-200"
                            >
                                Close
                            </button>
                        </footer>
                    </section>
                </div>
            )}
        </main>
    )
}