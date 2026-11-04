import { useEffect, useMemo, useState } from 'react'
import {
    ArrowLeft,
    BadgeCheck,
    Briefcase,
    CheckCircle2,
    ChevronRight,
    Clock,
    Eye,
    MapPin,
    Plus,
    User,
    X,
    XCircle,
} from 'lucide-react'
import MuiReactTable, { type ColumnDef } from '../components/MuiReactTable'
import AddTechnicianPage from './AddTechnicianPage'
import type { DocDraft, TechnicianForm } from './AddTechnicianPage'
import type { DocumentType, Gender, OwnerSummary, Specialization } from './technicianShared'
import type { Technician as ApiTechnician } from '../types/Technician.types'
import { getTechniciansService, toUiTechnician } from '../services/technician.service'
import { useAuth } from '../context/AuthContext'
import { initialOwners } from '../utils/owner.shared'

export type { OwnerSummary }

type VerificationStatus = 'pending' | 'approved' | 'rejected'

type TechnicianDocument = {
    id: number
    documentType: DocumentType
    documentNumber: string | null
    status: VerificationStatus
    remarks: string | null
    uploadedAt: string
    fileUrl: string | null
}

export type Technician = {
    id: number
    ownerId: number
    username: string
    fullName: string
    phone: string
    email: string | null
    dateOfBirth?: string | null
    gender?: Gender | string | null
    residentialAddress?: string | null
    city: string | null
    state: string | null
    pincode: string | null
    // Professional Details
    specializations: Specialization[]
    experienceYears: number | null
    aadhaarNumber?: string | null
    preferredWorkingArea?: string | null
    // Verification & Status
    isActive: boolean
    verificationStatus: VerificationStatus
    verifiedAt: string | null
    rejectionReason: string | null
    addressLine: string | null
    isAvailable: boolean
    lastLatitude: number | null
    lastLongitude: number | null
    lastLocationAt: string | null
    createdAt: string
    documents: TechnicianDocument[]
}

/* ------------------------------------------------------------------ */
/* Mock data                                                          */
/* ------------------------------------------------------------------ */

let docSeq = 1
const doc = (
    documentType: DocumentType,
    status: VerificationStatus,
    documentNumber: string | null = null,
    remarks: string | null = null,
): TechnicianDocument => ({
    id: docSeq++,
    documentType,
    documentNumber,
    status,
    remarks,
    uploadedAt: '2026-09-20T10:00:00+05:30',
    fileUrl: null,
})

export const technicians: Technician[] = [
    {
        id: 101,
        ownerId: 1,
        username: 'vignesh.s',
        fullName: 'Vignesh Selvam',
        phone: '9786001122',
        email: 'vignesh.s@mail.com',
        dateOfBirth: '1995-04-12',
        gender: 'Male',
        residentialAddress: '9, Pasumalai Road, Madurai',
        specializations: ['Installation', 'Repair', 'Maintenance'],
        experienceYears: 6,
        aadhaarNumber: '4821 5509 3120',
        preferredWorkingArea: 'South Madurai, Pasumalai, Thirunagar',
        isActive: true,
        verificationStatus: 'approved',
        verifiedAt: '2026-06-05T11:30:00+05:30',
        rejectionReason: null,
        addressLine: '9, Pasumalai Road',
        city: 'Madurai',
        state: 'Tamil Nadu',
        pincode: '625004',
        isAvailable: true,
        lastLatitude: 9.9252,
        lastLongitude: 78.1198,
        lastLocationAt: '2026-10-12T09:40:00+05:30',
        createdAt: '2026-06-03T10:00:00+05:30',
        documents: [
            doc('id_proof', 'approved', 'XXXX XXXX 4821'),
            doc('address_proof', 'approved'),
            doc('driving_license', 'approved', 'TN58 2019 004412'),
            doc('photo', 'approved'),
        ],
    },
    {
        id: 102,
        ownerId: 1,
        username: 'bala.t',
        fullName: 'Balamurugan Thangaraj',
        phone: '9444778899',
        email: null,
        dateOfBirth: '1998-11-23',
        gender: 'Male',
        residentialAddress: '31, KK Nagar, Madurai',
        specializations: ['Repair', 'Gas Charging'],
        experienceYears: 3,
        aadhaarNumber: '7710 4402 1893',
        preferredWorkingArea: 'KK Nagar, Anna Nagar, Melur Road',
        isActive: true,
        verificationStatus: 'approved',
        verifiedAt: '2026-06-20T15:10:00+05:30',
        rejectionReason: null,
        addressLine: '31, KK Nagar',
        city: 'Madurai',
        state: 'Tamil Nadu',
        pincode: '625020',
        isAvailable: false,
        lastLatitude: 9.9387,
        lastLongitude: 78.1456,
        lastLocationAt: '2026-10-12T09:12:00+05:30',
        createdAt: '2026-06-18T12:00:00+05:30',
        documents: [doc('id_proof', 'approved', 'XXXX XXXX 7710'), doc('photo', 'approved')],
    },
    {
        id: 103,
        ownerId: 1,
        username: 'surya.k',
        fullName: 'Surya Kannan',
        phone: '9025334455',
        email: null,
        dateOfBirth: '2001-08-19',
        gender: 'Male',
        residentialAddress: '4, Iyer Bungalow, Madurai',
        specializations: ['Installation', 'Maintenance'],
        experienceYears: 1,
        aadhaarNumber: '3302 9184 7256',
        preferredWorkingArea: 'North Madurai, Iyer Bungalow, Othakadai',
        isActive: true,
        verificationStatus: 'pending',
        verifiedAt: null,
        rejectionReason: null,
        addressLine: '4, Iyer Bungalow',
        city: 'Madurai',
        state: 'Tamil Nadu',
        pincode: '625014',
        isAvailable: true,
        lastLatitude: null,
        lastLongitude: null,
        lastLocationAt: null,
        createdAt: '2026-10-10T16:20:00+05:30',
        documents: [
            doc('id_proof', 'pending', 'XXXX XXXX 3302'),
            doc('photo', 'pending'),
            doc('address_proof', 'pending'),
        ],
    },
    {
        id: 104,
        ownerId: 1,
        username: 'ganesh.r',
        fullName: 'Ganesh Rajan',
        phone: '9840556677',
        email: 'ganesh.r@mail.com',
        dateOfBirth: '1999-02-10',
        gender: 'Male',
        residentialAddress: '66, Sellur, Madurai',
        specializations: ['Repair', 'Gas Charging', 'AMC'],
        experienceYears: 2,
        aadhaarNumber: '9054 2831 6614',
        preferredWorkingArea: 'Central Madurai, Sellur, Goripalayam',
        isActive: true,
        verificationStatus: 'rejected',
        verifiedAt: '2026-09-28T10:45:00+05:30',
        rejectionReason: 'Address proof does not match the submitted ID.',
        addressLine: '66, Sellur',
        city: 'Madurai',
        state: 'Tamil Nadu',
        pincode: '625002',
        isAvailable: false,
        lastLatitude: null,
        lastLongitude: null,
        lastLocationAt: null,
        createdAt: '2026-09-25T09:30:00+05:30',
        documents: [
            doc('id_proof', 'approved', 'XXXX XXXX 9054'),
            doc('address_proof', 'rejected', null, 'Name and address differ from ID.'),
        ],
    },
    {
        id: 105,
        ownerId: 1,
        username: 'mani.p',
        fullName: 'Manikandan Pillai',
        phone: '9751223344',
        email: null,
        dateOfBirth: '1992-06-30',
        gender: 'Male',
        residentialAddress: '18, Station Road, Thirumangalam',
        specializations: ['Installation', 'Repair', 'Maintenance', 'Gas Charging', 'AMC'],
        experienceYears: 9,
        aadhaarNumber: '6192 4810 5532',
        preferredWorkingArea: 'Thirumangalam, Kappalur Industrial Zone',
        isActive: false,
        verificationStatus: 'approved',
        verifiedAt: '2026-04-02T12:00:00+05:30',
        rejectionReason: null,
        addressLine: null,
        city: 'Thirumangalam',
        state: 'Tamil Nadu',
        pincode: '625706',
        isAvailable: false,
        lastLatitude: 9.8231,
        lastLongitude: 77.9892,
        lastLocationAt: '2026-08-14T18:25:00+05:30',
        createdAt: '2026-03-28T09:00:00+05:30',
        documents: [
            doc('id_proof', 'approved'),
            doc('certificate', 'approved', 'ITI-2012-7781'),
            doc('photo', 'approved'),
        ],
    },
    {
        id: 106,
        ownerId: 2,
        username: 'ramesh.v',
        fullName: 'Ramesh Vel',
        phone: '9944100200',
        email: null,
        dateOfBirth: '1993-12-05',
        gender: 'Male',
        residentialAddress: '12, Race Course Road, Madurai',
        specializations: ['Repair', 'Maintenance', 'AMC'],
        experienceYears: 8,
        aadhaarNumber: '8392 7104 9912',
        preferredWorkingArea: 'Race Course, K.Pudur, Tallakulam',
        isActive: true,
        verificationStatus: 'approved',
        verifiedAt: '2026-07-01T10:00:00+05:30',
        rejectionReason: null,
        addressLine: '12, Race Course Road',
        city: 'Madurai',
        state: 'Tamil Nadu',
        pincode: '625016',
        isAvailable: true,
        lastLatitude: 9.9312,
        lastLongitude: 78.1105,
        lastLocationAt: '2026-10-12T08:50:00+05:30',
        createdAt: '2026-06-25T14:15:00+05:30',
        documents: [doc('id_proof', 'approved'), doc('driving_license', 'approved'), doc('photo', 'approved')],
    },
    {
        id: 107,
        ownerId: 2,
        username: 'anitha.b',
        fullName: 'Anitha Balu',
        phone: '9361889900',
        email: 'anitha.b@sundaramrepairs.com',
        dateOfBirth: '1997-09-15',
        gender: 'Female',
        residentialAddress: '5, Ellis Nagar, Madurai',
        specializations: ['Repair', 'Maintenance', 'AMC'],
        experienceYears: 4,
        aadhaarNumber: '5201 9943 1827',
        preferredWorkingArea: 'Ellis Nagar, Bypass Road, Periyar',
        isActive: true,
        verificationStatus: 'approved',
        verifiedAt: '2026-07-15T16:00:00+05:30',
        rejectionReason: null,
        addressLine: '5, Ellis Nagar',
        city: 'Madurai',
        state: 'Tamil Nadu',
        pincode: '625016',
        isAvailable: false,
        lastLatitude: 9.9189,
        lastLongitude: 78.1092,
        lastLocationAt: '2026-10-12T09:15:00+05:30',
        createdAt: '2026-07-10T10:30:00+05:30',
        documents: [doc('id_proof', 'approved'), doc('photo', 'approved')],
    },
    {
        id: 108,
        ownerId: 2,
        username: 'suresh.m',
        fullName: 'Suresh Mani',
        phone: '9597445566',
        email: null,
        dateOfBirth: '1996-01-22',
        gender: 'Male',
        residentialAddress: '24, Villapuram, Madurai',
        specializations: ['Installation', 'Gas Charging'],
        experienceYears: 5,
        aadhaarNumber: '6618 3920 4401',
        preferredWorkingArea: 'Villapuram, Avaniyapuram, Airport Road',
        isActive: true,
        verificationStatus: 'pending',
        verifiedAt: null,
        rejectionReason: null,
        addressLine: '24, Villapuram',
        city: 'Madurai',
        state: 'Tamil Nadu',
        pincode: '625012',
        isAvailable: true,
        lastLatitude: null,
        lastLongitude: null,
        lastLocationAt: null,
        createdAt: '2026-10-11T11:00:00+05:30',
        documents: [doc('id_proof', 'pending'), doc('photo', 'pending')],
    },
    {
        id: 109,
        ownerId: 3,
        username: 'hari.n',
        fullName: 'Hari Narayanan',
        phone: '9677890123',
        email: 'hari.n@pandianelectricals.in',
        dateOfBirth: '2000-07-08',
        gender: 'Male',
        residentialAddress: '15, Cantonment, Tiruchirappalli',
        specializations: ['Installation', 'Repair'],
        experienceYears: 2,
        aadhaarNumber: '4409 1823 7792',
        preferredWorkingArea: 'Cantonment, Thillai Nagar, Central Bus Stand',
        isActive: true,
        verificationStatus: 'approved',
        verifiedAt: '2026-10-10T10:00:00+05:30',
        rejectionReason: null,
        addressLine: '15, Cantonment',
        city: 'Tiruchirappalli',
        state: 'Tamil Nadu',
        pincode: '620001',
        isAvailable: true,
        lastLatitude: 10.7905,
        lastLongitude: 78.7047,
        lastLocationAt: '2026-10-12T07:30:00+05:30',
        createdAt: '2026-10-09T15:00:00+05:30',
        documents: [doc('id_proof', 'approved'), doc('driving_license', 'approved'), doc('photo', 'approved')],
    },
    {
        id: 110,
        ownerId: 5,
        username: 'dinesh.k',
        fullName: 'Dinesh Karthik',
        phone: '9894001100',
        email: 'dinesh.k@srcooling.com',
        dateOfBirth: '1994-03-17',
        gender: 'Male',
        residentialAddress: '42, Hastampatti, Salem',
        specializations: ['Installation', 'Repair', 'Gas Charging', 'AMC'],
        experienceYears: 7,
        aadhaarNumber: '3901 8824 5519',
        preferredWorkingArea: 'Fairlands, Hastampatti, Junction',
        isActive: true,
        verificationStatus: 'approved',
        verifiedAt: '2026-03-10T14:00:00+05:30',
        rejectionReason: null,
        addressLine: '42, Hastampatti',
        city: 'Salem',
        state: 'Tamil Nadu',
        pincode: '636007',
        isAvailable: true,
        lastLatitude: 11.6643,
        lastLongitude: 78.146,
        lastLocationAt: '2026-10-12T09:30:00+05:30',
        createdAt: '2026-03-08T11:00:00+05:30',
        documents: [doc('id_proof', 'approved'), doc('certificate', 'approved', 'HVAC-2018-091'), doc('photo', 'approved')],
    },
]

export const technicianCountFor = (ownerId: number) =>
    technicians.filter((t) => t.ownerId === ownerId).length

type Filter = 'all' | 'approved' | 'pending' | 'rejected'
type View = 'list' | 'add'

function NameStatusIcon({
    status,
    verifiedAt,
}: {
    status: VerificationStatus
    verifiedAt: string | null
}) {
    if (status === 'approved') {
        return (
            <span
                className="inline-flex text-primary"
                title={`Verified${verifiedAt ? ` on ${new Date(verifiedAt).toLocaleDateString('en-IN')}` : ''}`}
            >
                <BadgeCheck size={14} strokeWidth={2.4} />
            </span>
        )
    }
    if (status === 'pending') {
        return (
            <span className="inline-flex text-muted" title="Verification pending review">
                <Clock size={13} strokeWidth={2.4} />
            </span>
        )
    }
    return (
        <span className="inline-flex text-muted" title="Verification rejected">
            <XCircle size={13} strokeWidth={2.4} />
        </span>
    )
}

const specializationColor = (_spec: Specialization) => {
    return 'bg-neutral-light text-text ring-border'
}

export default function TechnicianList({
    owner,
    owners = initialOwners,
    onBack,
}: {
    owner?: OwnerSummary
    owners?: OwnerSummary[]
    onBack?: () => void
}) {
    const { user, isOwner } = useAuth()
    const effectiveOwner: OwnerSummary | undefined =
        owner ??
        (isOwner && user?.ownerData
            ? {
                id: user.ownerData.id,
                businessName: user.ownerData.businessName,
                fullName: user.ownerData.fullName,
                phone: user.ownerData.phone,
                city: user.ownerData.city ?? null,
            }
            : undefined)

    const [filter, setFilter] = useState<Filter>('all')
    const [selectedOwnerId, setSelectedOwnerId] = useState<number | 'all'>('all')
    const [view, setView] = useState<View>('list')
    const [notice, setNotice] = useState<string | null>(null)
    const [inspectTech, setInspectTech] = useState<Technician | null>(null)
    const [version, setVersion] = useState(0)
    const [apiTechnicians, setApiTechnicians] = useState<Technician[]>([])
    const [, setLoadingTechnicians] = useState(false)

    const loadTechnicians = async () => {
        setLoadingTechnicians(true)
        try {
            const res = await getTechniciansService()
            if (res.technicians && res.technicians.length > 0) {
                const mapped = res.technicians.map((t) =>
                    toUiTechnician(t as unknown as Record<string, unknown>) as Technician,
                )
                setApiTechnicians(mapped)
            }
        } catch (err: unknown) {
            console.warn('Could not fetch technicians from API:', err)
        } finally {
            setLoadingTechnicians(false)
        }
    }

    useEffect(() => {
        loadTechnicians()
    }, [version])

    useEffect(() => {
        if (!notice) return
        const t = setTimeout(() => setNotice(null), 4000)
        return () => clearTimeout(t)
    }, [notice])

    // Only registered business owners can add technicians; admins cannot.
    const canAdd = isOwner && (Boolean(effectiveOwner) || (owners?.length ?? 0) > 0)

    const addTechnician = (f: TechnicianForm, drafts: DocDraft[], createdFromApi?: ApiTechnician) => {
        const now = new Date().toISOString()
        const nextId = createdFromApi?.id ?? (Math.max(0, ...technicians.map((t) => t.id)) + 1)
        const created: Technician = {
            id: nextId,
            ownerId: Number(f.ownerId),
            username: f.username,
            fullName: createdFromApi?.full_name ?? f.fullName.trim(),
            phone: createdFromApi?.mobile_number ?? f.phone,
            email: f.email || null,
            dateOfBirth: f.dateOfBirth || null,
            gender: f.gender || null,
            residentialAddress: f.residentialAddress || f.addressLine || null,
            specializations: f.specializations.length > 0 ? f.specializations : ['Repair'],
            experienceYears: f.experienceYears === '' ? null : Number(f.experienceYears),
            aadhaarNumber: f.aadhaarNumber || null,
            preferredWorkingArea: f.preferredWorkingArea || null,
            isActive: f.isActive,
            verificationStatus: 'pending',
            verifiedAt: null,
            rejectionReason: null,
            addressLine: f.residentialAddress || f.addressLine || null,
            city: f.city || null,
            state: f.state || null,
            pincode: f.pincode || null,
            isAvailable: f.isAvailable,
            lastLatitude: null,
            lastLongitude: null,
            lastLocationAt: null,
            createdAt: now,
            documents: drafts.map((d) => ({
                id: docSeq++,
                documentType: d.documentType,
                documentNumber: d.documentNumber.trim() || null,
                status: 'pending' as const,
                remarks: null,
                uploadedAt: now,
                fileUrl: d.file ? URL.createObjectURL(d.file) : null,
            })),
        }
        technicians.unshift(created)
        setVersion((v) => v + 1)
        setView('list')
        setFilter('all')
        setNotice(
            `${created.fullName} was added successfully with specializations: ${created.specializations.join(', ')}.`,
        )
    }

    const showOwnerColumn = !effectiveOwner
    const ownerById = useMemo(() => new Map((owners ?? []).map((o) => [o.id, o])), [owners])
    const ownerLabel = (id: number) => ownerById.get(id)?.businessName ?? `Owner #${id}`

    // Merge API technicians with any local newly-created technicians
    const allTechs = useMemo(() => {
        if (apiTechnicians.length > 0) {
            const apiIds = new Set(apiTechnicians.map((t) => t.id))
            const localOnly = technicians.filter((t) => !apiIds.has(t.id))
            return [...apiTechnicians, ...localOnly]
        }
        return technicians
    }, [apiTechnicians, version])

    // Filter by effectiveOwner or selectedOwnerId
    const list = useMemo(() => {
        if (effectiveOwner) {
            return allTechs.filter((t) => t.ownerId === effectiveOwner.id || t.ownerId === 0)
        }
        if (selectedOwnerId !== 'all') {
            return allTechs.filter((t) => t.ownerId === selectedOwnerId)
        }
        return allTechs
    }, [allTechs, effectiveOwner, selectedOwnerId])

    const counts = useMemo(
        () => ({
            all: list.length,
            approved: list.filter((t) => t.verificationStatus === 'approved').length,
            pending: list.filter((t) => t.verificationStatus === 'pending').length,
            rejected: list.filter((t) => t.verificationStatus === 'rejected').length,
        }),
        [list],
    )

    const tabFilteredList = useMemo(() => {
        if (filter === 'all') return list
        return list.filter((t) => t.verificationStatus === filter)
    }, [list, filter])

    const tabs: { key: Filter; label: string }[] = [
        { key: 'all', label: 'All' },
        { key: 'approved', label: 'Approved' },
        { key: 'pending', label: 'Pending' },
        { key: 'rejected', label: 'Rejected' },
    ]

    // Columns for MuiReactTable
    const columns = useMemo<ColumnDef<Technician>[]>(() => {
        const cols: ColumnDef<Technician>[] = [
            {
                id: 'technician',
                header: 'Technician',
                accessorFn: (t) => `${t.fullName} ${t.username} ${t.phone}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                filterFn: (t, val) =>
                    t.fullName.toLowerCase().includes(val.toLowerCase()) ||
                    t.username.toLowerCase().includes(val.toLowerCase()) ||
                    t.phone.includes(val),
                cell: ({ row }) => (
                    <div className="flex items-center gap-2.5">
                        <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        setInspectTech(row)
                                    }}
                                    className="truncate text-left font-bold text-text underline-offset-2 hover:text-primary hover:underline focus-visible:outline-none"
                                    title="Click to view complete technician profile"
                                >
                                    {row.fullName}
                                </button>
                                <NameStatusIcon status={row.verificationStatus} verifiedAt={row.verifiedAt} />
                                {!row.isActive && (
                                    <span className="rounded bg-neutral-light px-1.5 py-0.5 text-[10px] font-semibold text-muted">
                                        Inactive
                                    </span>
                                )}
                            </div>
                            <p className="truncate text-[11px] tabular-nums text-muted">
                                @{row.username} · +91 {row.phone}
                            </p>
                        </div>
                    </div>
                ),
            },
            {
                id: 'specializations',
                header: 'Specialization',
                accessorFn: (t) => t.specializations.join(', '),
                enableSorting: false,
                enableFiltering: true,
                filterType: 'text',
                filterFn: (t, val) =>
                    t.specializations.some((s) => s.toLowerCase().includes(val.toLowerCase())),
                cell: ({ row }) => (
                    <div className="flex flex-wrap gap-1 max-w-[220px]">
                        {row.specializations && row.specializations.length > 0 ? (
                            row.specializations.map((spec) => (
                                <span
                                    key={spec}
                                    className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold ring-1 ${specializationColor(
                                        spec,
                                    )}`}
                                >
                                    {spec}
                                </span>
                            ))
                        ) : (
                            <span className="text-xs text-muted">General Service</span>
                        )}
                    </div>
                ),
            },
            ...(showOwnerColumn
                ? [
                    {
                        id: 'owner',
                        header: 'Owner',
                        accessorFn: (t: Technician) => ownerLabel(t.ownerId),
                        enableSorting: true,
                        enableFiltering: true,
                        filterType: 'select' as const,
                        filterOptions: (owners ?? []).map((o) => ({
                            label: o.businessName,
                            value: o.businessName,
                        })),
                        cell: ({ row }: { row: Technician }) => {
                            const label = ownerLabel(row.ownerId)
                            return (
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        setSelectedOwnerId(row.ownerId)
                                    }}
                                    className="text-left text-xs font-semibold text-text underline-offset-2 hover:text-primary hover:underline"
                                    title={`Filter to ${label}`}
                                >
                                    {label}
                                </button>
                            )
                        },
                    },
                ]
                : []),
            {
                id: 'experience',
                header: 'Experience',
                accessorFn: (t) =>
                    t.experienceYears === null
                        ? 'Not provided'
                        : t.experienceYears === 0
                            ? 'Fresher'
                            : `${t.experienceYears} yr${t.experienceYears > 1 ? 's' : ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                filterFn: (t, val) => {
                    const exp =
                        t.experienceYears === null
                            ? 'not provided'
                            : t.experienceYears === 0
                                ? 'fresher'
                                : `${t.experienceYears} yr`
                    return exp.toLowerCase().includes(val.toLowerCase())
                },
                cell: ({ row }) => (
                    <span className="text-xs tabular-nums text-text font-semibold">
                        {row.experienceYears === null
                            ? <span className="text-muted">Not provided</span>
                            : row.experienceYears === 0
                                ? 'Fresher'
                                : `${row.experienceYears} yr${row.experienceYears > 1 ? 's' : ''}`}
                    </span>
                ),
            },
            {
                id: 'location',
                header: 'City & Working Area',
                accessorFn: (t) => `${t.city ?? ''} ${t.preferredWorkingArea ?? ''}`,
                enableSorting: true,
                enableFiltering: true,
                filterType: 'text',
                filterFn: (t, val) =>
                    [t.city, t.preferredWorkingArea].filter(Boolean).join(' ').toLowerCase().includes(val.toLowerCase()),
                cell: ({ row }) => (
                    <div className="max-w-[200px]">
                        <p className="flex items-center gap-1 text-xs font-semibold text-text">
                            <MapPin size={12} className="text-muted shrink-0" />
                            <span>{row.city || '—'}</span>
                        </p>
                        {row.preferredWorkingArea && (
                            <p className="truncate text-[11px] text-muted" title={row.preferredWorkingArea}>
                                Area: {row.preferredWorkingArea}
                            </p>
                        )}
                    </div>
                ),
            },
            {
                id: 'availability',
                header: 'Availability',
                accessorFn: (t) =>
                    !t.isActive || t.verificationStatus !== 'approved'
                        ? 'Inactive'
                        : t.isAvailable
                            ? 'Available'
                            : 'On a job',
                enableSorting: true,
                enableFiltering: true,
                filterType: 'select',
                filterOptions: [
                    { label: 'Available', value: 'Available' },
                    { label: 'On a job', value: 'On a job' },
                    { label: 'Inactive', value: 'Inactive' },
                ],
                cell: ({ row }) => {
                    if (row.verificationStatus !== 'approved' || !row.isActive) {
                        return <span className="text-xs text-muted">—</span>
                    }
                    return row.isAvailable ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text">
                            <span className="h-2 w-2 rounded-full bg-success" />
                            Available
                        </span>
                    ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
                            <span className="h-2 w-2 rounded-full bg-neutral" />
                            On a job
                        </span>
                    )
                },
            },
            // {
            //     id: 'verificationStatus',
            //     header: 'Verification',
            //     accessorFn: (t) => t.verificationStatus,
            //     enableSorting: true,
            //     enableFiltering: true,
            //     filterType: 'select',
            //     filterOptions: [
            //         { label: 'Approved', value: 'approved' },
            //         { label: 'Pending', value: 'pending' },
            //         { label: 'Rejected', value: 'rejected' },
            //     ],
            //     cell: ({ row }) => (
            //         <span
            //             className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${
            //                 row.verificationStatus === 'approved'
            //                     ? 'bg-primary-light text-primary ring-primary/20'
            //                     : row.verificationStatus === 'pending'
            //                     ? 'bg-amber-500/10 text-amber-600 ring-amber-500/20'
            //                     : 'bg-red-500/10 text-red-600 ring-red-500/20'
            //             }`}
            //         >
            //             {row.verificationStatus === 'approved' && <BadgeCheck size={11} strokeWidth={2.4} />}
            //             {row.verificationStatus === 'pending' && <Clock size={11} strokeWidth={2.4} />}
            //             {row.verificationStatus === 'rejected' && <XCircle size={11} strokeWidth={2.4} />}
            //             <span className="capitalize">{row.verificationStatus}</span>
            //         </span>
            //     ),
            // },
            {
                id: 'actions',
                header: 'Profile',
                align: 'center',
                cell: ({ row }) => (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation()
                            setInspectTech(row)
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-text shadow-2xs transition hover:bg-primary-light hover:text-primary hover:ring-1 hover:ring-primary/30"
                        title="View Technician Profile"
                    >
                        <Eye size={12} />
                        <span>View</span>
                    </button>
                ),
            },
        ]

        return cols
    }, [showOwnerColumn, owners])

    if (view === 'add') {
        return (
            <AddTechnicianPage
                owner={effectiveOwner}
                owners={owners ?? []}
                existingUsernames={technicians.map((t) => t.username)}
                onCancel={() => setView('list')}
                onSave={addTechnician}
            />
        )
    }

    return (
        <div className="w-full space-y-4 sm:space-y-5">
            {/* Breadcrumb + Header */}
            <div>
                {effectiveOwner && onBack && (
                    <nav className="mb-2 flex items-center gap-1.5 text-xs text-muted" aria-label="Breadcrumb">
                        <button
                            type="button"
                            onClick={onBack}
                            className="inline-flex items-center gap-1 rounded-md font-semibold text-muted transition hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                        >
                            <ArrowLeft size={13} />
                            Owners
                        </button>
                        <ChevronRight size={12} />
                        <span className="font-semibold text-text">{effectiveOwner.businessName}</span>
                    </nav>
                )}

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2.5">
                        {/* <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-light text-primary ring-1 ring-primary/20">
                            <Wrench size={20} strokeWidth={2.4} />
                        </div> */}
                        <div>
                            <h1 className="text-xl font-extrabold tracking-tight text-text sm:text-2xl">
                                Field Technicians
                            </h1>
                            <p className="text-xs text-muted">
                                {effectiveOwner
                                    ? `Field workforce managed by ${effectiveOwner.businessName}.`
                                    : 'Registered field service technicians, trade specializations, and availability.'}
                            </p>
                        </div>
                    </div>
                    {canAdd && (
                        <button
                            type="button"
                            onClick={() => setView('add')}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-primary-hover active:scale-[0.98]"
                        >
                            <Plus size={15} strokeWidth={2.5} />
                            <span>Add Technician</span>
                        </button>
                    )}
                </div>

                {showOwnerColumn && selectedOwnerId !== 'all' && (
                    <div className="mt-3 flex items-center justify-between rounded-xl border border-primary/25 bg-primary-light/30 px-3.5 py-2 text-xs">
                        <span className="text-text">
                            Showing technicians for <strong className="font-bold text-primary">{ownerLabel(selectedOwnerId)}</strong> ({list.length} technician{list.length === 1 ? '' : 's'})
                        </span>
                        <button
                            type="button"
                            onClick={() => setSelectedOwnerId('all')}
                            className="font-bold text-primary underline-offset-2 hover:underline"
                        >
                            Show all owners
                        </button>
                    </div>
                )}
            </div>

            {notice && (
                <div
                    role="status"
                    className="flex items-center gap-2.5 rounded-xl border border-primary/25 bg-primary-light/40 px-4 py-3 text-xs font-bold text-text shadow-xs"
                >
                    <CheckCircle2 size={16} className="text-primary shrink-0" />
                    <span>{notice}</span>
                </div>
            )}

            {/* MuiReactTable Implementation */}
            <MuiReactTable<Technician>
                data={tabFilteredList}
                columns={columns}
                getRowId={(t) => t.id}
                onRowClick={(t) => setInspectTech(t)}
                initialPageSize={10}
                pageSizeOptions={[5, 10, 20, 50]}
                topToolbarSlot={
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex rounded-lg bg-neutral-light p-0.5" role="tablist">
                            {tabs.map((t) => (
                                <button
                                    key={t.key}
                                    type="button"
                                    role="tab"
                                    aria-selected={filter === t.key}
                                    onClick={() => setFilter(t.key)}
                                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${filter === t.key
                                        ? 'bg-surface text-text shadow-2xs'
                                        : 'text-muted hover:text-text'
                                        }`}
                                >
                                    {t.label}{' '}
                                    <span className="tabular-nums text-muted">
                                        {t.key === 'all' ? counts.all : counts[t.key]}
                                    </span>
                                </button>
                            ))}
                        </div>

                        {showOwnerColumn && (
                            <select
                                value={selectedOwnerId}
                                onChange={(e) =>
                                    setSelectedOwnerId(
                                        e.target.value === 'all' ? 'all' : Number(e.target.value),
                                    )
                                }
                                aria-label="Filter by owner business"
                                className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text outline-none transition focus:border-primary focus:ring-1 focus:ring-primary/20"
                            >
                                <option value="all">All businesses ({allTechs.length} techs)</option>
                                {owners.map((o) => (
                                    <option key={o.id} value={o.id}>
                                        {o.businessName} ({technicianCountFor(o.id)})
                                    </option>
                                ))}
                            </select>
                        )}
                    </div>
                }
                emptyMessage={
                    list.length === 0
                        ? 'No technicians yet'
                        : 'No technicians match your search or filters'
                }
                emptySubMessage={
                    list.length === 0
                        ? effectiveOwner
                            ? `${effectiveOwner.businessName} has not onboarded any technicians.`
                            : 'No technicians have been onboarded yet.'
                        : 'Try clearing your search or switching the verification tab.'
                }
            />

            {/* Technician Profile Modal */}
            {inspectTech && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
                    <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-xl sm:p-7">
                        <div className="flex items-start justify-between border-b border-border/70 pb-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-light text-primary ring-1 ring-primary/20 font-bold text-base">
                                    {inspectTech.fullName.slice(0, 2).toUpperCase()}
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-lg font-extrabold text-text">
                                            {inspectTech.fullName}
                                        </h3>
                                        <NameStatusIcon
                                            status={inspectTech.verificationStatus}
                                            verifiedAt={inspectTech.verifiedAt}
                                        />
                                    </div>
                                    <p className="text-xs text-muted">
                                        Technician ID #{inspectTech.id} • @{inspectTech.username}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setInspectTech(null)}
                                className="rounded-lg border border-border p-1.5 text-muted hover:bg-neutral-light hover:text-text"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="mt-5 space-y-5">
                            {/* Personal Details */}
                            <div>
                                <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                                    <User size={14} className="text-primary" /> Personal Details
                                </h4>
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                        <span className="text-[11px] font-bold uppercase text-muted">Full Name</span>
                                        <p className="mt-0.5 font-bold text-text">{inspectTech.fullName}</p>
                                    </div>

                                    <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                        <span className="text-[11px] font-bold uppercase text-muted">Email Address</span>
                                        <p className="mt-0.5 font-semibold text-text truncate">
                                            {inspectTech.email || '—'}
                                        </p>
                                    </div>

                                    <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                        <span className="text-[11px] font-bold uppercase text-muted">Mobile Number</span>
                                        <p className="mt-0.5 font-bold tabular-nums text-text">
                                            +91 {inspectTech.phone}
                                        </p>
                                    </div>

                                    <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                        <span className="text-[11px] font-bold uppercase text-muted">Date of Birth & Gender</span>
                                        <p className="mt-0.5 font-semibold text-text">
                                            {inspectTech.dateOfBirth || '—'} · {inspectTech.gender || 'Not specified'}
                                        </p>
                                    </div>

                                    <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3 sm:col-span-2">
                                        <span className="text-[11px] font-bold uppercase text-muted">Residential Address</span>
                                        <p className="mt-0.5 text-xs font-semibold text-text">
                                            {inspectTech.residentialAddress || inspectTech.addressLine || '—'}, {inspectTech.city}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Professional Details */}
                            <div>
                                <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                                    <Briefcase size={14} className="text-primary" /> Professional Details
                                </h4>

                                <div className="space-y-3">
                                    <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                        <span className="text-[11px] font-bold uppercase text-muted">Specializations</span>
                                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                                            {inspectTech.specializations.map((spec) => (
                                                <span
                                                    key={spec}
                                                    className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs font-bold ring-1 ${specializationColor(
                                                        spec,
                                                    )}`}
                                                >
                                                    {spec}
                                                </span>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                            <span className="text-[11px] font-bold uppercase text-muted">Years of Experience</span>
                                            <p className="mt-0.5 font-bold text-text">
                                                {inspectTech.experienceYears === null
                                                    ? 'Not provided'
                                                    : inspectTech.experienceYears === 0
                                                        ? 'Fresher'
                                                        : `${inspectTech.experienceYears} Years`}
                                            </p>
                                        </div>

                                        <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                            <span className="text-[11px] font-bold uppercase text-muted">Aadhaar Number</span>
                                            <p className="mt-0.5 font-mono font-bold text-text">
                                                {inspectTech.aadhaarNumber || '—'}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="rounded-xl border border-border/70 bg-neutral-light/30 p-3">
                                        <span className="text-[11px] font-bold uppercase text-muted">Preferred Working Area</span>
                                        <p className="mt-0.5 text-xs font-semibold text-text">
                                            {inspectTech.preferredWorkingArea || `${inspectTech.city} municipal coverage`}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="mt-6 flex justify-end border-t border-border/70 pt-4">
                            <button
                                type="button"
                                onClick={() => setInspectTech(null)}
                                className="rounded-xl border border-border px-5 py-2 text-xs font-bold text-text hover:bg-neutral-light"
                            >
                                Close Profile
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}