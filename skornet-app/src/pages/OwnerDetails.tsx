import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { PageHeader } from '../context/PageHeaderContext'
import {
    AlertTriangle,
    Building2,
    Check,
    CheckCircle2,
    Clock,
    Eye,
    Loader2,
    Mail,
    MapPin,
    MoreHorizontal,
    Phone,
    Plus,
    Power,
    Trash2,
    X,
    XCircle,
} from 'lucide-react'

import MuiReactTable, { type ColumnDef } from '../components/MuiReactTable'

import type {
    Owner,
    OwnerForm,
    OwnerUpdatePayload,
} from '../types/owner.types'

import {
    activateOwnerService,
    approveOwnerService,
    createOwnerService,
    deactivateOwnerService,
    deleteOwnerService,
    getOwnersService,
    rejectOwnerService,
    updateOwnerService,
} from '../services/owner.service'

import AddOwnerPage from './AddOwnerPage'
import Toast from '../components/Toast'
import type { ToastType } from '../components/Toast'

type StatusTab = 'all' | 'pending' | 'approved' | 'rejected' | 'active' | 'inactive'

interface ViewEditFormData {
    business_name: string
    contact_person_name: string
    contact_phone: string
    business_email: string
    business_phone: string
    alternative_phone: string
    pan_number: string
    gst_number: string
    address: string
    city: string
    state: string
    postal_code: string
}

interface MenuAnchor {
    owner: Owner
    top: number
    left: number
    openUpward: boolean
}

const initialFormData: ViewEditFormData = {
    business_name: '',
    contact_person_name: '',
    contact_phone: '',
    business_email: '',
    business_phone: '',
    alternative_phone: '',
    pan_number: '',
    gst_number: '',
    address: '',
    city: '',
    state: '',
    postal_code: '',
}

function normalizeLocationLabel(value: string | null | undefined): string {
    if (!value) return ''
    return value
        .trim()
        .replace(/\bdgl\b/gi, 'Dindigul')
        .replace(/\btamilnadu\b/gi, 'Tamil Nadu')
        .replace(/\b\w/g, (c) => c.toUpperCase())
}

function cleanRejectionReason(reason: string | null | undefined): string {
    if (!reason) return ''
    const trimmed = reason.trim()
    if (['non', 'none', 'null', 'undefined', 'n/a', '-'].includes(trimmed.toLowerCase())) {
        return ''
    }
    return trimmed
}

export default function OwnerDetails() {
    const [owners, setOwners] = useState<Owner[]>([])
    const location = useLocation()
    const navigate = useNavigate()
    const isAddView = location.pathname.endsWith('/new')
    const [statusTab, setStatusTab] = useState<StatusTab>('all')

    const [toast, setToast] = useState<{
        message: string
        title: string
        type: ToastType
    } | null>(null)

    const [errorMessage, setErrorMessage] = useState('')

    const [viewEditOwner, setViewEditOwner] = useState<Owner | null>(null)
    const [formData, setFormData] = useState<ViewEditFormData>(initialFormData)
    const [formErrors, setFormErrors] = useState<Partial<Record<keyof ViewEditFormData, string>>>({})
    const [isSaving, setIsSaving] = useState(false)
    const [saveApiError, setSaveApiError] = useState('')

    const [deletingOwner, setDeletingOwner] = useState<Owner | null>(null)
    const [isDeleting, setIsDeleting] = useState(false)

    const [rejectModalOwner, setRejectModalOwner] = useState<Owner | null>(null)
    const [rejectionReason, setRejectionReason] = useState('')
    const [isRejecting, setIsRejecting] = useState(false)

    const [approvingOwnerId, setApprovingOwnerId] = useState<string | null>(null)

    const [menuAnchor, setMenuAnchor] = useState<MenuAnchor | null>(null)

    const [actionLoadingId, setActionLoadingId] = useState<string | null>(null)

    const [loadingOwners, setLoadingOwners] = useState(false)
    const [refreshKey, setRefreshKey] = useState(0)

    const showToast = (message: string, type: ToastType = 'success', title?: string) => {
        setToast({
            message,
            type,
            title: title || (type === 'success' ? 'Success' : type === 'error' ? 'Error' : 'Notification'),
        })
    }

    useEffect(() => {
        if (!menuAnchor) return

        const handleDismiss = () => setMenuAnchor(null)
        window.addEventListener('click', handleDismiss)
        window.addEventListener('scroll', handleDismiss, true)
        window.addEventListener('resize', handleDismiss)

        return () => {
            window.removeEventListener('click', handleDismiss)
            window.removeEventListener('scroll', handleDismiss, true)
            window.removeEventListener('resize', handleDismiss)
        }
    }, [menuAnchor])

    useEffect(() => {
        let cancelled = false

        async function fetchOwners() {
            setLoadingOwners(true)
            setErrorMessage('')

            try {
                const result = await getOwnersService({
                    size: 100,
                    page_size: 100,
                })

                if (cancelled) return
                setOwners(result.owners)
            } catch (error: unknown) {
                if (cancelled) return

                setErrorMessage(
                    error instanceof Error
                        ? error.message
                        : 'Unable to load owners.',
                )
                setOwners([])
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
    }, [refreshKey])

    const handleAddOwner = async (form: OwnerForm): Promise<void> => {
        setErrorMessage('')

        const response = await createOwnerService(form)

        showToast(response.message || 'Owner registered successfully.', 'success')
        setStatusTab('all')
        navigate('/owner')

        setRefreshKey((current) => current + 1)
    }

    const handleOpenViewEdit = (owner: Owner) => {
        setViewEditOwner(owner)
        setFormData({
            business_name: owner.business_name || owner.company_name || owner.businessName || '',
            contact_person_name:
                owner.contact_person_name ||
                owner.contactPersonName ||
                owner.ownerName ||
                owner.fullName ||
                '',
            contact_phone: owner.contact_phone || owner.mobileNo || owner.phone || '',
            business_email: owner.business_email || owner.email || '',
            business_phone: owner.business_phone || owner.telephoneNo || '',
            alternative_phone: owner.alternative_phone || '',
            pan_number: owner.pan_number || owner.panNo || '',
            gst_number: owner.gst_number || owner.gstNo || '',
            address: owner.address || owner.registeredAddress || owner.addressLine || '',
            city: owner.city || '',
            state: owner.state || '',
            postal_code: owner.postal_code || owner.pincode || '',
        })
        setFormErrors({})
        setSaveApiError('')
    }

    const validateForm = (): boolean => {
        const errors: Partial<Record<keyof ViewEditFormData, string>> = {}

        if (!formData.business_name.trim()) {
            errors.business_name = 'Business name is required'
        }
        if (!formData.contact_person_name.trim()) {
            errors.contact_person_name = 'Contact person name is required'
        }
        if (!formData.contact_phone.trim()) {
            errors.contact_phone = 'Contact phone is required'
        } else if (!/^\d{10}$/.test(formData.contact_phone.trim())) {
            errors.contact_phone = 'Phone number must be exactly 10 digits'
        }
        if (!formData.business_email.trim()) {
            errors.business_email = 'Business email is required'
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.business_email.trim())) {
            errors.business_email = 'Please enter a valid email address'
        }
        if (formData.pan_number.trim() && !/^[A-Za-z0-9]{10}$/.test(formData.pan_number.trim())) {
            errors.pan_number = 'PAN must be 10 alphanumeric characters'
        }
        if (formData.gst_number.trim() && !/^[A-Za-z0-9]{15}$/.test(formData.gst_number.trim())) {
            errors.gst_number = 'GST must be 15 alphanumeric characters'
        }

        setFormErrors(errors)
        return Object.keys(errors).length === 0
    }

    const handleSaveViewEdit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!viewEditOwner) return
        if (!validateForm()) return

        setIsSaving(true)
        setSaveApiError('')

        try {
            const payload: OwnerUpdatePayload = {
                ...(viewEditOwner.user_id ? { user_id: viewEditOwner.user_id } : {}),
                business_name: formData.business_name.trim(),
                contact_person_name: formData.contact_person_name.trim(),
                contact_phone: formData.contact_phone.trim(),
                business_email: formData.business_email.trim(),
                business_phone: formData.business_phone.trim(),
                alternative_phone: formData.alternative_phone.trim(),
                pan_number: formData.pan_number.trim().toUpperCase(),
                gst_number: formData.gst_number.trim().toUpperCase(),
                address: formData.address.trim(),
                city: formData.city.trim(),
                state: formData.state.trim(),
                postal_code: formData.postal_code.trim(),
            }

            await updateOwnerService(viewEditOwner.id, payload)
            showToast('Owner details updated successfully.', 'success')
            setViewEditOwner(null)
            setRefreshKey((k) => k + 1)
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Failed to update owner'
            setSaveApiError(msg)
        } finally {
            setIsSaving(false)
        }
    }

    const handleToggleStatus = async (owner: Owner) => {
        const ownerIdStr = String(owner.id)
        setActionLoadingId(ownerIdStr)
        const isCurrentlyActive = Boolean(owner.isActive ?? owner.is_active)

        try {
            if (isCurrentlyActive) {
                await deactivateOwnerService(owner.id)
                showToast(
                    `Owner "${owner.business_name || owner.company_name || 'profile'}" deactivated successfully.`,
                    'success',
                )
            } else {
                await activateOwnerService(owner.id)
                showToast(
                    `Owner "${owner.business_name || owner.company_name || 'profile'}" activated successfully.`,
                    'success',
                )
            }
            setRefreshKey((k) => k + 1)
        } catch (err: unknown) {
            const msg =
                err instanceof Error
                    ? err.message
                    : `Failed to ${isCurrentlyActive ? 'deactivate' : 'activate'} owner`
            showToast(msg, 'error')
        } finally {
            setActionLoadingId(null)
        }
    }

    const handleConfirmDelete = async () => {
        if (!deletingOwner) return

        setIsDeleting(true)
        try {
            await deleteOwnerService(deletingOwner.id)
            showToast(
                `Owner "${deletingOwner.business_name || deletingOwner.company_name || 'profile'}" deleted successfully.`,
                'success',
            )
            setDeletingOwner(null)
            setRefreshKey((k) => k + 1)
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Failed to delete owner'
            showToast(msg, 'error')
        } finally {
            setIsDeleting(false)
        }
    }

    const handleApproveOwner = async (owner: Owner) => {
        const ownerId = String(owner.id)
        setApprovingOwnerId(ownerId)

        try {
            await approveOwnerService(owner.id)
            showToast(
                `Owner "${owner.business_name || owner.company_name || 'profile'}" approved and activated.`,
                'success',
                'Owner Approved',
            )
            setRefreshKey((k) => k + 1)
            if (viewEditOwner && String(viewEditOwner.id) === ownerId) {
                setViewEditOwner((prev) =>
                    prev
                        ? {
                              ...prev,
                              approval_status: 'approved',
                              approvalStatus: 'approved',
                              is_active: true,
                              isActive: true,
                          }
                        : prev,
                )
            }
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Failed to approve owner registration'
            showToast(msg, 'error', 'Approval Failed')
        } finally {
            setApprovingOwnerId(null)
        }
    }

    const handleOpenRejectModal = (owner: Owner) => {
        setRejectModalOwner(owner)
        setRejectionReason('')
    }

    const handleConfirmReject = async () => {
        if (!rejectModalOwner) return

        setIsRejecting(true)
        try {
            await rejectOwnerService(rejectModalOwner.id, rejectionReason)
            showToast(
                `Owner "${rejectModalOwner.business_name || rejectModalOwner.company_name || 'profile'}" registration rejected.`,
                'info',
                'Registration Rejected',
            )
            const rejectedId = String(rejectModalOwner.id)
            const reason = rejectionReason
            setRejectModalOwner(null)
            setRejectionReason('')
            setRefreshKey((k) => k + 1)
            if (viewEditOwner && String(viewEditOwner.id) === rejectedId) {
                setViewEditOwner((prev) =>
                    prev
                        ? {
                              ...prev,
                              approval_status: 'rejected',
                              approvalStatus: 'rejected',
                              rejection_reason: reason,
                              rejectionReason: reason,
                          }
                        : prev,
                )
            }
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Failed to reject owner registration'
            showToast(msg, 'error', 'Rejection Failed')
        } finally {
            setIsRejecting(false)
        }
    }

    const counts = useMemo(() => {
        const total = owners.length
        const pending = owners.filter(
            (o) => (o.approval_status || o.approvalStatus || 'pending').toLowerCase() === 'pending',
        ).length
        const approved = owners.filter(
            (o) => (o.approval_status || o.approvalStatus || '').toLowerCase() === 'approved',
        ).length
        const rejected = owners.filter(
            (o) => (o.approval_status || o.approvalStatus || '').toLowerCase() === 'rejected',
        ).length
        const active = owners.filter((o) => {
            const app = (o.approval_status || o.approvalStatus || 'pending').toLowerCase()
            return app === 'approved' && Boolean(o.isActive ?? o.is_active)
        }).length
        const inactive = total - active
        return { all: total, pending, approved, rejected, active, inactive }
    }, [owners])

    const uniqueCitiesCount = useMemo(() => {
        const set = new Set(
            owners
                .map((o) => normalizeLocationLabel(o.city).toLowerCase())
                .filter(Boolean),
        )
        return set.size
    }, [owners])

    const tabFilteredOwners = useMemo(() => {
        if (statusTab === 'pending') {
            return owners.filter(
                (o) => (o.approval_status || o.approvalStatus || 'pending').toLowerCase() === 'pending',
            )
        }
        if (statusTab === 'approved') {
            return owners.filter(
                (o) => (o.approval_status || o.approvalStatus || '').toLowerCase() === 'approved',
            )
        }
        if (statusTab === 'rejected') {
            return owners.filter(
                (o) => (o.approval_status || o.approvalStatus || '').toLowerCase() === 'rejected',
            )
        }
        if (statusTab === 'active') {
            return owners.filter((o) => {
                const app = (o.approval_status || o.approvalStatus || 'pending').toLowerCase()
                return app === 'approved' && Boolean(o.isActive ?? o.is_active)
            })
        }
        if (statusTab === 'inactive') {
            return owners.filter((o) => {
                const app = (o.approval_status || o.approvalStatus || 'pending').toLowerCase()
                return !(app === 'approved' && Boolean(o.isActive ?? o.is_active))
            })
        }
        return owners
    }, [owners, statusTab])

    const statusTabs = [
        { key: 'all' as const, label: 'All Owners', count: counts.all },
        { key: 'pending' as const, label: 'Pending Approval', count: counts.pending, alert: counts.pending > 0 },
        { key: 'approved' as const, label: 'Approved', count: counts.approved },
        { key: 'rejected' as const, label: 'Rejected', count: counts.rejected },
        { key: 'active' as const, label: 'Active', count: counts.active },
        { key: 'inactive' as const, label: 'Inactive', count: counts.inactive },
    ]

    const columns: ColumnDef<Owner>[] = useMemo(
        () => [
            {
                id: 'company',
                header: 'Company / Business',
                accessorFn: (o) => o.companyName || o.businessName || o.business_name || '',
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                cell: ({ row }) => {
                    const name = row.companyName || row.businessName || row.business_name || '—'
                    const gst = row.gstNo || row.gst_number
                    return (
                        <div className="max-w-[135px] min-w-0">
                            <p
                                className="truncate text-xs font-bold text-text hover:text-primary transition-colors"
                                title={name}
                            >
                                {name}
                            </p>
                            <p
                                className="truncate text-[10px] text-muted font-mono mt-0.5"
                                title={gst || ''}
                            >
                                {gst ? `GST: ${gst}` : 'GST not provided'}
                            </p>
                        </div>
                    )
                },
            },
            {
                id: 'owner_name',
                header: 'Owner Name',
                accessorFn: (o) =>
                    o.contactPersonName ||
                    o.contact_person_name ||
                    o.ownerName ||
                    o.fullName ||
                    o.full_name ||
                    '',
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                cell: ({ row }) => {
                    const personName =
                        row.contactPersonName ||
                        row.contact_person_name ||
                        row.ownerName ||
                        row.fullName ||
                        row.full_name ||
                        '—'
                    return (
                        <p className="max-w-[115px] truncate text-xs font-semibold text-text" title={personName}>
                            {personName}
                        </p>
                    )
                },
            },
            {
                id: 'contact',
                header: 'Contact Details',
                accessorFn: (o) =>
                    [
                        o.email,
                        o.businessEmail,
                        o.business_email,
                        o.phone,
                        o.mobileNo,
                        o.contact_phone,
                        o.businessPhone,
                        o.business_phone,
                    ]
                        .filter(Boolean)
                        .join(' '),
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                cell: ({ row }) => {
                    const email = row.businessEmail || row.business_email || row.email
                    const phone = row.contact_phone || row.mobileNo || row.phone
                    return (
                        <div className="max-w-[140px] space-y-0.5 text-xs">
                            <p className="flex items-center gap-1 text-text" title={email || ''}>
                                <Mail size={11} className="text-muted shrink-0" />
                                <span className="truncate">{email || '—'}</span>
                            </p>
                            <p className="flex items-center gap-1 text-[11px] text-muted tabular-nums">
                                <Phone size={11} className="text-muted shrink-0" />
                                <span className="truncate">{phone ? `+91 ${phone}` : '—'}</span>
                            </p>
                        </div>
                    )
                },
            },
            {
                id: 'pan_gst',
                header: 'Tax & Compliance',
                accessorFn: (o) =>
                    [o.panNo, o.pan_number, o.gstNo, o.gst_number].filter(Boolean).join(' '),
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                cell: ({ row }) => {
                    const pan = row.panNo || row.pan_number
                    const gst = row.gstNo || row.gst_number
                    return (
                        <div className="max-w-[135px] space-y-0.5 font-mono text-[11px]">
                            <p className="truncate text-text font-medium" title={pan || ''}>
                                <span className="text-muted mr-1 font-sans text-[10px]">PAN:</span>
                                {pan || '—'}
                            </p>
                            <p className="truncate text-muted" title={gst || ''}>
                                <span className="text-muted mr-1 font-sans text-[10px]">GST:</span>
                                {gst || '—'}
                            </p>
                        </div>
                    )
                },
            },
            {
                id: 'location',
                header: 'City & Location',
                accessorFn: (o) =>
                    [o.city, o.state, o.postal_code, o.pincode, o.address, o.registeredAddress]
                        .filter(Boolean)
                        .join(' '),
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                cell: ({ row }) => {
                    const cityState = [
                        normalizeLocationLabel(row.city),
                        normalizeLocationLabel(row.state),
                    ]
                        .filter(Boolean)
                        .join(', ')
                    const pin = row.postal_code || row.pincode
                    const address = row.address || row.registeredAddress || row.addressLine
                    return (
                        <div className="max-w-[135px] text-xs">
                            <p className="flex items-center gap-1 font-semibold text-text">
                                <MapPin size={11} className="text-muted shrink-0" />
                                <span className="truncate">{cityState || '—'}</span>
                                {pin && <span className="text-muted font-normal shrink-0 text-[10px]">({pin})</span>}
                            </p>
                            {address && (
                                <p className="truncate text-[11px] text-muted mt-0.5" title={address}>
                                    {address}
                                </p>
                            )}
                        </div>
                    )
                },
            },
            {
                id: 'approval_status',
                header: 'Approval',
                accessorFn: (o) => (o.approval_status || o.approvalStatus || 'pending').toLowerCase(),
                enableSorting: true,
                enableFiltering: true,
                filterType: 'select',
                filterOptions: [
                    { label: 'Pending', value: 'pending' },
                    { label: 'Approved', value: 'approved' },
                    { label: 'Rejected', value: 'rejected' },
                ],
                cell: ({ row }) => {
                    const status = (row.approval_status || row.approvalStatus || 'pending').toLowerCase()
                    if (status === 'approved') {
                        return (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                                <CheckCircle2 size={11} className="shrink-0 text-emerald-600" />
                                Approved
                            </span>
                        )
                    }
                    if (status === 'rejected') {
                        const reason = cleanRejectionReason(row.rejection_reason || row.rejectionReason)
                        return (
                            <div className="space-y-0.5">
                                <span
                                    title={reason ? `Reason: ${reason}` : 'Registration Rejected'}
                                    className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200"
                                >
                                    <XCircle size={11} className="shrink-0 text-rose-600" />
                                    Rejected
                                </span>
                                {reason && (
                                    <p className="max-w-[100px] truncate text-[10px] text-rose-600 font-medium" title={reason}>
                                        {reason}
                                    </p>
                                )}
                            </div>
                        )
                    }
                    return (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200">
                            <Clock size={11} className="shrink-0 text-amber-600" />
                            Pending
                        </span>
                    )
                },
            },
            {
                id: 'status',
                header: 'Status',
                accessorFn: (o) => {
                    const app = (o.approval_status || o.approvalStatus || 'pending').toLowerCase()
                    return app === 'approved' && Boolean(o.isActive ?? o.is_active) ? 'Active' : 'Inactive'
                },
                enableSorting: true,
                enableFiltering: true,
                filterType: 'select',
                filterOptions: [
                    { label: 'Active', value: 'Active' },
                    { label: 'Inactive', value: 'Inactive' },
                ],
                cell: ({ row }) => {
                    const app = (row.approval_status || row.approvalStatus || 'pending').toLowerCase()
                    const isActive = app === 'approved' && Boolean(row.isActive ?? row.is_active)
                    return (
                        <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                isActive
                                    ? 'bg-success-light text-success ring-1 ring-success/20'
                                    : 'bg-neutral-light text-muted ring-1 ring-border'
                            }`}
                        >
                            <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                    isActive ? 'bg-success' : 'bg-muted'
                                }`}
                            />
                            {isActive ? 'Active' : 'Inactive'}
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
                    const isMenuOpen = menuAnchor?.owner.id === row.id
                    const isRowLoading =
                        actionLoadingId === String(row.id) || approvingOwnerId === String(row.id)
                    const approvalStatus = (
                        row.approval_status ||
                        row.approvalStatus ||
                        'pending'
                    ).toLowerCase()

                    return (
                        <div className="inline-flex items-center justify-end gap-1">
                            {approvalStatus === 'pending' && (
                                <>
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            void handleApproveOwner(row)
                                        }}
                                        disabled={isRowLoading}
                                        title="Approve Owner"
                                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 hover:text-emerald-700 transition cursor-pointer disabled:opacity-50"
                                    >
                                        <Check size={13} strokeWidth={2.5} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            handleOpenRejectModal(row)
                                        }}
                                        disabled={isRowLoading}
                                        title="Reject Owner"
                                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 hover:text-rose-700 transition cursor-pointer disabled:opacity-50"
                                    >
                                        <X size={13} strokeWidth={2.5} />
                                    </button>
                                </>
                            )}
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation()
                                    if (menuAnchor?.owner.id === row.id) {
                                        setMenuAnchor(null)
                                        return
                                    }

                                    const rect = e.currentTarget.getBoundingClientRect()
                                    const spaceBelow = window.innerHeight - rect.bottom
                                    const openUpward = spaceBelow < 250

                                    setMenuAnchor({
                                        owner: row,
                                        top: openUpward ? rect.top - 6 : rect.bottom + 6,
                                        left: Math.max(16, rect.right - 192),
                                        openUpward,
                                    })
                                }}
                                title="Actions"
                                aria-label="Open owner actions menu"
                                className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition cursor-pointer ${
                                    isMenuOpen
                                        ? 'border-primary bg-primary-light text-primary shadow-xs ring-2 ring-primary/25'
                                        : 'border-border bg-surface text-muted hover:border-neutral hover:bg-neutral-light hover:text-text'
                                }`}
                            >
                                {isRowLoading ? (
                                    <Loader2 size={14} className="animate-spin text-primary" />
                                ) : (
                                    <MoreHorizontal size={15} />
                                )}
                            </button>
                        </div>
                    )
                },
            },
        ],
        [menuAnchor, actionLoadingId, approvingOwnerId],
    )

    const headerActions = useMemo(
        () => (
            <button
                type="button"
                onClick={() => {
                    setErrorMessage('')
                    navigate('/owner/new')
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-primary-hover active:scale-[0.98] cursor-pointer"
            >
                <Plus size={15} strokeWidth={2.5} />
                <span>Add Owner</span>
            </button>
        ),
        [navigate],
    )

    if (isAddView) {
        return (
            <>
                <PageHeader
                    title="Create Business Owner"
                    subtitle="Register a new business owner profile and platform administrator account."
                />
                <AddOwnerPage
                    existing={owners}
                    onBack={() => {
                        navigate('/owner')
                        setErrorMessage('')
                    }}
                    onSave={handleAddOwner}
                />
            </>
        )
    }

    return (
        <div className="w-full space-y-4 sm:space-y-5">
            <div className="w-full space-y-4 sm:space-y-5">
                <PageHeader
                    title="Owner Management"
                    subtitle="Business owners, registration profiles, tax compliance, and platform account status."
                    actions={headerActions}
                />
            </div>

            {toast && (
                <Toast
                    message={toast.message}
                    title={toast.title}
                    type={toast.type}
                    onClose={() => setToast(null)}
                />
            )}

            {errorMessage && (
                <div
                    role="alert"
                    className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger-light p-4 text-xs font-semibold text-danger shadow-xs"
                >
                    <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                    <p className="flex-1">{errorMessage}</p>
                    <button
                        type="button"
                        onClick={() => setErrorMessage('')}
                        className="rounded-md p-1 hover:bg-danger/10"
                        aria-label="Dismiss error"
                    >
                        <X size={15} />
                    </button>
                </div>
            )}

            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div
                    onClick={() => setStatusTab('all')}
                    className="group rounded-2xl border border-border bg-surface p-4 shadow-card hover:border-primary/40 transition-all cursor-pointer"
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <div className="flex items-center gap-1.5">
                                <p className="text-xs font-semibold text-muted">Total Owners</p>
                            </div>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-text">
                                {counts.all}
                            </p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-light text-primary ring-1 ring-primary/20">
                            <Building2 size={22} />
                        </div>
                    </div>
                </div>

                <div
                    onClick={() => setStatusTab('pending')}
                    className="group rounded-2xl border border-border bg-surface p-4 shadow-card hover:border-amber-300 transition-all cursor-pointer"
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <div className="flex items-center gap-1.5">
                                <p className="text-xs font-semibold text-muted">Pending Approval</p>
                                {counts.pending > 0 && (
                                    <span className="flex h-2 w-2 rounded-full bg-amber-500" />
                                )}
                            </div>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-amber-600">
                                {counts.pending}
                            </p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200">
                            <Clock size={22} />
                        </div>
                    </div>
                </div>

                <div
                    onClick={() => setStatusTab('active')}
                    className="group rounded-2xl border border-border bg-surface p-4 shadow-card hover:border-success/30 transition-all cursor-pointer"
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <div className="flex items-center gap-1.5">
                                <p className="text-xs font-semibold text-muted">Active Businesses</p>
                            </div>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-success">
                                {counts.active}
                            </p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-success-light text-success ring-1 ring-success/20">
                            <CheckCircle2 size={22} />
                        </div>
                    </div>
                </div>

                <div className="group rounded-2xl border border-border bg-surface p-4 shadow-card hover:border-neutral/60 transition-all">
                    <div className="flex items-center justify-between">
                        <div>
                            <div className="flex items-center gap-1.5">
                                <p className="text-xs font-semibold text-muted">Cities Represented</p>
                            </div>
                            <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-text">
                                {uniqueCitiesCount}
                            </p>
                        </div>
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-neutral-light text-muted ring-1 ring-border">
                            <MapPin size={22} />
                        </div>
                    </div>
                </div>
            </section>

            {loadingOwners ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-surface p-16 shadow-card">
                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-light border-t-primary" />
                    <p className="mt-4 text-xs font-semibold text-muted">Loading owners...</p>
                </div>
            ) : (
                <MuiReactTable<Owner>
                    data={tabFilteredOwners}
                    columns={columns}
                    getRowId={(o) => String(o.id)}
                    onRowClick={(o) => handleOpenViewEdit(o)}
                    exportFileName="owners"
                    initialPageSize={10}
                    pageSizeOptions={[5, 10, 20, 50]}
                    topToolbarSlot={
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="inline-flex rounded-lg bg-neutral-light p-0.5" role="tablist">
                                {statusTabs.map((t) => (
                                    <button
                                        key={t.key}
                                        type="button"
                                        role="tab"
                                        aria-selected={statusTab === t.key}
                                        onClick={() => setStatusTab(t.key)}
                                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                                            statusTab === t.key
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
                        statusTab !== 'all'
                            ? `No ${statusTab} owners found.`
                            : 'No owners registered yet.'
                    }
                    emptySubMessage="Try adjusting your search criteria, column filters, or register a new owner."
                />
            )}

            {/* FLOATING ACTION MENU */}
            {menuAnchor && (
                <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                        position: 'fixed',
                        top: menuAnchor.openUpward ? undefined : `${menuAnchor.top}px`,
                        bottom: menuAnchor.openUpward ? `${window.innerHeight - menuAnchor.top}px` : undefined,
                        left: `${menuAnchor.left}px`,
                        zIndex: 9999,
                    }}
                    className="w-52 rounded-2xl border border-border bg-surface p-1.5 shadow-2xl animate-in fade-in zoom-in-95 text-left font-sans"
                >
                    <button
                        type="button"
                        onClick={() => {
                            const target = menuAnchor.owner
                            setMenuAnchor(null)
                            handleOpenViewEdit(target)
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-text transition hover:bg-neutral-light hover:text-primary cursor-pointer"
                    >
                        <Eye size={15} className="text-muted" />
                        <span>View & Edit</span>
                    </button>

                    {(menuAnchor.owner.approval_status || menuAnchor.owner.approvalStatus || 'pending').toLowerCase() === 'pending' && (
                        <>
                            <button
                                type="button"
                                disabled={approvingOwnerId === String(menuAnchor.owner.id)}
                                onClick={() => {
                                    const target = menuAnchor.owner
                                    setMenuAnchor(null)
                                    void handleApproveOwner(target)
                                }}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 cursor-pointer disabled:opacity-50"
                            >
                                <Check size={15} className="text-emerald-600" />
                                <span>Approve Owner</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    const target = menuAnchor.owner
                                    setMenuAnchor(null)
                                    handleOpenRejectModal(target)
                                }}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 cursor-pointer"
                            >
                                <XCircle size={15} className="text-rose-600" />
                                <span>Reject Owner</span>
                            </button>
                        </>
                    )}

                    <button
                        type="button"
                        disabled={actionLoadingId === String(menuAnchor.owner.id)}
                        onClick={() => {
                            const target = menuAnchor.owner
                            setMenuAnchor(null)
                            handleToggleStatus(target)
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-text transition hover:bg-neutral-light disabled:opacity-50 cursor-pointer"
                    >
                        <Power
                            size={15}
                            className={
                                Boolean(menuAnchor.owner.isActive ?? menuAnchor.owner.is_active)
                                    ? 'text-warning'
                                    : 'text-success'
                            }
                        />
                        <span>
                            {Boolean(menuAnchor.owner.isActive ?? menuAnchor.owner.is_active)
                                ? 'Deactivate'
                                : 'Activate'}
                        </span>
                    </button>

                    <div className="my-1 border-t border-border" />

                    <button
                        type="button"
                        onClick={() => {
                            const target = menuAnchor.owner
                            setMenuAnchor(null)
                            setDeletingOwner(target)
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-danger transition hover:bg-danger-light cursor-pointer"
                    >
                        <Trash2 size={15} />
                        <span>Delete Owner</span>
                    </button>
                </div>
            )}

            {/* REJECTION REASON MODAL */}
            {rejectModalOwner && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget && !isRejecting) {
                            setRejectModalOwner(null)
                        }
                    }}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="reject-dialog-title"
                        className="w-full max-w-md overflow-hidden rounded-2xl bg-surface p-6 shadow-2xl border border-border animate-in fade-in zoom-in-95"
                    >
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-danger-light text-danger">
                                <AlertTriangle size={20} />
                            </div>
                            <div>
                                <h2 id="reject-dialog-title" className="text-base font-bold text-text">
                                    Reject Owner Registration
                                </h2>
                                <p className="text-xs text-muted truncate max-w-[280px]">
                                    {rejectModalOwner.business_name || rejectModalOwner.company_name || 'Owner Profile'}
                                </p>
                            </div>
                        </div>

                        <p className="mt-4 text-xs text-text leading-relaxed">
                            Please specify the reason for rejecting this owner registration application. The owner profile status will be updated to rejected.
                        </p>

                        <div className="mt-3">
                            <label htmlFor="rejectionReason" className="block text-xs font-semibold text-text mb-1.5">
                                Rejection Reason
                            </label>
                            <textarea
                                id="rejectionReason"
                                rows={3}
                                value={rejectionReason}
                                onChange={(e) => setRejectionReason(e.target.value)}
                                placeholder="e.g. Incomplete GST documentation or unverified business location..."
                                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text placeholder:text-muted outline-none focus:border-danger focus:ring-2 focus:ring-danger/20"
                            />
                        </div>

                        <div className="mt-5 flex items-center justify-end gap-2.5">
                            <button
                                type="button"
                                disabled={isRejecting}
                                onClick={() => setRejectModalOwner(null)}
                                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text hover:bg-neutral-light transition cursor-pointer disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isRejecting}
                                onClick={handleConfirmReject}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-danger px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-danger-hover transition cursor-pointer disabled:opacity-50"
                            >
                                {isRejecting ? (
                                    <>
                                        <Loader2 size={13} className="animate-spin" />
                                        Rejecting...
                                    </>
                                ) : (
                                    <>
                                        <XCircle size={14} />
                                        Confirm Rejection
                                    </>
                                )}
                            </button>
                        </div>
                    </section>
                </div>
            )}

            {/* UNIFIED VIEW & EDIT OWNER MODAL */}
            {viewEditOwner && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget && !isSaving) {
                            setViewEditOwner(null)
                        }
                    }}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="view-edit-dialog-title"
                        className="w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden rounded-2xl bg-surface shadow-2xl"
                    >
                        <header className="flex items-center justify-between border-b border-border px-6 py-5">
                            <div className="flex items-center gap-3">
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-light font-bold text-primary">
                                    {(
                                        formData.business_name ||
                                        viewEditOwner.companyName ||
                                        'O'
                                    )
                                        .slice(0, 1)
                                        .toUpperCase()}
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2 id="view-edit-dialog-title" className="text-base font-bold text-text">
                                            {formData.business_name || 'Owner Profile'}
                                        </h2>
                                        <span
                                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                                (viewEditOwner.isActive ?? viewEditOwner.is_active)
                                                    ? 'bg-success-light text-success ring-1 ring-success/20'
                                                    : 'bg-neutral-light text-muted ring-1 ring-border'
                                            }`}
                                        >
                                            <span
                                                className={`h-1.5 w-1.5 rounded-full ${
                                                    (viewEditOwner.isActive ?? viewEditOwner.is_active)
                                                        ? 'bg-success'
                                                        : 'bg-muted'
                                                }`}
                                            />
                                            {(viewEditOwner.isActive ?? viewEditOwner.is_active) ? 'Active' : 'Inactive'}
                                        </span>

                                        {(() => {
                                            const appStatus = (
                                                viewEditOwner.approval_status ||
                                                viewEditOwner.approvalStatus ||
                                                'pending'
                                            ).toLowerCase()
                                            if (appStatus === 'approved') {
                                                return (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                                                        <CheckCircle2 size={11} className="text-emerald-600" />
                                                        Approved
                                                    </span>
                                                )
                                            }
                                            if (appStatus === 'rejected') {
                                                return (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200">
                                                        <XCircle size={11} className="text-rose-600" />
                                                        Rejected
                                                    </span>
                                                )
                                            }
                                            return (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200">
                                                    <Clock size={11} className="text-amber-600" />
                                                    Pending Approval
                                                </span>
                                            )
                                        })()}
                                    </div>
                                    <p className="mt-0.5 text-xs text-muted">
                                        View owner registration details or edit and save changes.
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => setViewEditOwner(null)}
                                aria-label="Close modal"
                                className="rounded-lg p-2 text-muted transition hover:bg-neutral-light hover:text-text disabled:opacity-40 cursor-pointer"
                            >
                                <X size={20} />
                            </button>
                        </header>

                        <form onSubmit={handleSaveViewEdit} className="flex-1 overflow-y-auto p-6 space-y-6">
                            {saveApiError && (
                                <div className="rounded-xl border border-danger/30 bg-danger-light p-4 text-xs font-semibold text-danger">
                                    {saveApiError}
                                </div>
                            )}

                            {(viewEditOwner.approval_status || viewEditOwner.approvalStatus || 'pending').toLowerCase() === 'pending' && (
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                                            <Clock size={18} />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-amber-900">Registration Pending Approval</p>
                                            <p className="text-[11px] text-amber-700">
                                                Review the owner&apos;s company and tax details before approving access.
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 self-end sm:self-auto">
                                        <button
                                            type="button"
                                            disabled={approvingOwnerId === String(viewEditOwner.id)}
                                            onClick={() => void handleApproveOwner(viewEditOwner)}
                                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
                                        >
                                            <Check size={14} strokeWidth={2.5} />
                                            Approve Owner
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleOpenRejectModal(viewEditOwner)}
                                            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-rose-700 transition cursor-pointer"
                                        >
                                            <X size={14} strokeWidth={2.5} />
                                            Reject
                                        </button>
                                    </div>
                                </div>
                            )}

                            {viewEditOwner.rejection_reason && (
                                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs">
                                    <p className="font-bold text-rose-900">Rejection Reason</p>
                                    <p className="text-rose-700 mt-0.5">{viewEditOwner.rejection_reason}</p>
                                </div>
                            )}

                            <div>
                                <h3 className="text-xs font-bold uppercase tracking-wider text-muted mb-3">
                                    Business Information
                                </h3>
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div className="sm:col-span-2">
                                        <label className="block text-xs font-semibold text-text mb-1">
                                            Business / Company Name <span className="text-danger">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.business_name}
                                            onChange={(e) =>
                                                setFormData((prev) => ({ ...prev, business_name: e.target.value }))
                                            }
                                            className={`w-full rounded-xl border px-3.5 py-2.5 text-xs outline-none transition ${
                                                formErrors.business_name
                                                    ? 'border-danger bg-danger-light/30 focus:border-danger'
                                                    : 'border-border bg-surface focus:border-primary focus:ring-2 focus:ring-primary/20'
                                            }`}
                                        />
                                        {formErrors.business_name && (
                                            <p className="mt-1 text-xs text-danger">{formErrors.business_name}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-text mb-1">
                                            PAN Number
                                        </label>
                                        <input
                                            type="text"
                                            maxLength={10}
                                            value={formData.pan_number}
                                            onChange={(e) =>
                                                setFormData((prev) => ({
                                                    ...prev,
                                                    pan_number: e.target.value.toUpperCase(),
                                                }))
                                            }
                                            placeholder="ABCDE1234F"
                                            className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-xs uppercase outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                                        />
                                        {formErrors.pan_number && (
                                            <p className="mt-1 text-xs text-danger">{formErrors.pan_number}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-text mb-1">
                                            GST Number
                                        </label>
                                        <input
                                            type="text"
                                            maxLength={15}
                                            value={formData.gst_number}
                                            onChange={(e) =>
                                                setFormData((prev) => ({
                                                    ...prev,
                                                    gst_number: e.target.value.toUpperCase(),
                                                }))
                                            }
                                            placeholder="33ABCDE1234F1Z5"
                                            className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-xs uppercase outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                                        />
                                        {formErrors.gst_number && (
                                            <p className="mt-1 text-xs text-danger">{formErrors.gst_number}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-text mb-1">
                                            Business Phone / Landline
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.business_phone}
                                            onChange={(e) =>
                                                setFormData((prev) => ({ ...prev, business_phone: e.target.value }))
                                            }
                                            placeholder="0431-2456789"
                                            className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-text mb-1">
                                            Alternative Phone
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.alternative_phone}
                                            onChange={(e) =>
                                                setFormData((prev) => ({
                                                    ...prev,
                                                    alternative_phone: e.target.value,
                                                }))
                                            }
                                            placeholder="9845671230"
                                            className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="border-t border-border pt-5">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-muted mb-3">
                                    Contact Person
                                </h3>
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div>
                                        <label className="block text-xs font-semibold text-text mb-1">
                                            Contact Person Name <span className="text-danger">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.contact_person_name}
                                            onChange={(e) =>
                                                setFormData((prev) => ({
                                                    ...prev,
                                                    contact_person_name: e.target.value,
                                                }))
                                            }
                                            className={`w-full rounded-xl border px-3.5 py-2.5 text-xs outline-none transition ${
                                                formErrors.contact_person_name
                                                    ? 'border-danger bg-danger-light/30 focus:border-danger'
                                                    : 'border-border bg-surface focus:border-primary focus:ring-2 focus:ring-primary/20'
                                            }`}
                                        />
                                        {formErrors.contact_person_name && (
                                            <p className="mt-1 text-xs text-danger">{formErrors.contact_person_name}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-text mb-1">
                                            Contact Phone (Mobile) <span className="text-danger">*</span>
                                        </label>
                                        <input
                                            type="tel"
                                            maxLength={10}
                                            value={formData.contact_phone}
                                            onChange={(e) =>
                                                setFormData((prev) => ({
                                                    ...prev,
                                                    contact_phone: e.target.value.replace(/\D/g, ''),
                                                }))
                                            }
                                            placeholder="9876543210"
                                            className={`w-full rounded-xl border px-3.5 py-2.5 text-xs outline-none transition ${
                                                formErrors.contact_phone
                                                    ? 'border-danger bg-danger-light/30 focus:border-danger'
                                                    : 'border-border bg-surface focus:border-primary focus:ring-2 focus:ring-primary/20'
                                            }`}
                                        />
                                        {formErrors.contact_phone && (
                                            <p className="mt-1 text-xs text-danger">{formErrors.contact_phone}</p>
                                        )}
                                    </div>

                                    <div className="sm:col-span-2">
                                        <label className="block text-xs font-semibold text-text mb-1">
                                            Business Email <span className="text-danger">*</span>
                                        </label>
                                        <input
                                            type="email"
                                            value={formData.business_email}
                                            onChange={(e) =>
                                                setFormData((prev) => ({
                                                    ...prev,
                                                    business_email: e.target.value,
                                                }))
                                            }
                                            placeholder="contact@example.com"
                                            className={`w-full rounded-xl border px-3.5 py-2.5 text-xs outline-none transition ${
                                                formErrors.business_email
                                                    ? 'border-danger bg-danger-light/30 focus:border-danger'
                                                    : 'border-border bg-surface focus:border-primary focus:ring-2 focus:ring-primary/20'
                                            }`}
                                        />
                                        {formErrors.business_email && (
                                            <p className="mt-1 text-xs text-danger">{formErrors.business_email}</p>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="border-t border-border pt-5">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-muted mb-3">
                                    Registered Address
                                </h3>
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div className="sm:col-span-2">
                                        <label className="block text-xs font-semibold text-text mb-1">
                                            Address Line
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.address}
                                            onChange={(e) =>
                                                setFormData((prev) => ({ ...prev, address: e.target.value }))
                                            }
                                            placeholder="No. 25, Main Road, Area"
                                            className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-text mb-1">
                                            City
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.city}
                                            onChange={(e) =>
                                                setFormData((prev) => ({ ...prev, city: e.target.value }))
                                            }
                                            placeholder="City"
                                            className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-text mb-1">
                                            State
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.state}
                                            onChange={(e) =>
                                                setFormData((prev) => ({ ...prev, state: e.target.value }))
                                            }
                                            placeholder="State"
                                            className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-text mb-1">
                                            Postal / PIN Code
                                        </label>
                                        <input
                                            type="text"
                                            maxLength={6}
                                            value={formData.postal_code}
                                            onChange={(e) =>
                                                setFormData((prev) => ({
                                                    ...prev,
                                                    postal_code: e.target.value.replace(/\D/g, ''),
                                                }))
                                            }
                                            placeholder="620018"
                                            className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                                        />
                                    </div>
                                </div>
                            </div>

                            <footer className="flex justify-end gap-3 border-t border-border pt-5">
                                <button
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() => setViewEditOwner(null)}
                                    className="rounded-xl border border-border px-5 py-2.5 text-xs font-semibold text-text transition hover:bg-neutral-light disabled:opacity-40 cursor-pointer"
                                >
                                    Close
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSaving}
                                    className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-primary-hover active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                                >
                                    {isSaving ? (
                                        <>
                                            <Loader2 size={15} className="animate-spin" />
                                            Saving...
                                        </>
                                    ) : (
                                        'Save Changes'
                                    )}
                                </button>
                            </footer>
                        </form>
                    </section>
                </div>
            )}

            {/* DELETE CONFIRMATION MODAL */}
            {deletingOwner && (
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget && !isDeleting) {
                            setDeletingOwner(null)
                        }
                    }}
                >
                    <section
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="delete-dialog-title"
                        className="w-full max-w-md overflow-hidden rounded-3xl border border-border bg-surface p-6 shadow-2xl animate-in fade-in zoom-in-95"
                    >
                        <div className="flex items-center gap-3.5">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-danger-light text-danger ring-8 ring-danger/10">
                                <AlertTriangle size={24} />
                            </div>
                            <div>
                                <h2 id="delete-dialog-title" className="text-base font-bold text-text">
                                    Delete Owner Profile
                                </h2>
                                <p className="text-[11px] text-muted font-mono mt-0.5">
                                    DELETE /api/v1/owners/{String(deletingOwner.id)}
                                </p>
                            </div>
                        </div>

                        <div className="mt-4 rounded-xl border border-border/80 bg-neutral-light/50 p-3.5">
                            <p className="text-xs text-muted leading-relaxed">
                                Are you sure you want to permanently delete{' '}
                                <strong className="text-text font-bold">
                                    {deletingOwner.business_name ||
                                        deletingOwner.businessName ||
                                        deletingOwner.companyName ||
                                        'this owner'}
                                </strong>
                                ?
                            </p>
                            <p className="mt-1.5 text-[11px] text-danger font-medium">
                                Warning: This action will permanently remove the business profile and cannot be undone.
                            </p>
                        </div>

                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setDeletingOwner(null)}
                                className="rounded-xl border border-border px-4 py-2.5 text-xs font-semibold text-text transition hover:bg-neutral-light disabled:opacity-40 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isDeleting}
                                onClick={handleConfirmDelete}
                                className="inline-flex items-center gap-2 rounded-xl bg-danger px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-danger/90 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                            >
                                {isDeleting ? (
                                    <>
                                        <Loader2 size={15} className="animate-spin" />
                                        Deleting...
                                    </>
                                ) : (
                                    <>
                                        <Trash2 size={15} />
                                        Delete Owner
                                    </>
                                )}
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </div>
    )
}