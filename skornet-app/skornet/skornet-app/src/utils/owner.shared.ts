export type Owner = {
    id: number // owners.id
    userId: number // users.id
    username: string
    fullName: string // Name of Owner
    ownerName?: string
    phone: string // Mobile No
    mobileNo?: string
    email: string | null // Email ID
    isActive: boolean
    mustChangePassword: boolean
    credentialsSentAt: string | null
    lastLoginAt: string | null
    createdAt: string
    businessName: string // Name of the company
    companyName?: string
    businessPhone: string | null // Telephone No
    telephoneNo?: string | null
    alternativePhone: string | null // Alternative Phone No
    contactPersonName: string // Contact Person Name
    contactDetails: string | null // Contact Details (designation, timings, notes)
    panNo: string | null // PAN No
    gstNo: string | null // GST No
    registeredAddress: string | null // Registered Address
    addressLine: string | null
    city: string | null
    state: string | null
    pincode: string | null
    lastJobNumber: number
}

export type OwnerForm = {
    // 11 Core Owner Registration Inputs
    companyName: string // Name of the company
    registeredAddress: string // Registered Address
    ownerName: string // Name of Owner
    contactPersonName: string // Contact Person Name
    email: string // Email ID
    mobileNo: string // Mobile No
    telephoneNo: string // Telephone No
    alternativePhone: string // Alternative Phone No
    contactDetails: string // Contact Details
    panNo: string // PAN No
    gstNo: string // GST No

    // Backwards-compatible / alias fields
    fullName?: string
    businessName?: string
    phone?: string
    businessPhone?: string
    addressLine?: string
    city?: string
    state?: string
    pincode?: string

    // Portal Account & Access Credentials
    username: string
    password: string
    isActive: boolean
    mustChangePassword: boolean
    sendCredentials: boolean
}

export type FormErrors = Partial<Record<keyof OwnerForm, string>>

export const initialOwners: Owner[] = [
    {
        id: 1,
        userId: 11,
        username: 'arun.kumar',
        fullName: 'Arun Kumar',
        ownerName: 'Arun Kumar',
        phone: '9843012345',
        mobileNo: '9843012345',
        email: 'arun@kumarservices.in',
        isActive: true,
        mustChangePassword: false,
        credentialsSentAt: '2026-06-02T09:15:00+05:30',
        lastLoginAt: '2026-10-12T08:42:00+05:30',
        createdAt: '2026-06-02T09:10:00+05:30',
        businessName: 'Kumar Home Services',
        companyName: 'Kumar Home Services',
        businessPhone: '04522345678',
        telephoneNo: '04522345678',
        alternativePhone: '9443012346',
        contactPersonName: 'S. Murugan',
        contactDetails: 'Operations Manager • Available 9:00 AM - 7:00 PM',
        panNo: 'AAACK1234D',
        gstNo: '33AAACK1234D1Z5',
        registeredAddress: '14, South Masi Street, Madurai, Tamil Nadu - 625001',
        addressLine: '14, South Masi Street',
        city: 'Madurai',
        state: 'Tamil Nadu',
        pincode: '625001',
        lastJobNumber: 184,
    },
    {
        id: 2,
        userId: 12,
        username: 'meena.s',
        fullName: 'Meena Sundaram',
        ownerName: 'Meena Sundaram',
        phone: '9791234567',
        mobileNo: '9791234567',
        email: 'meena@sundaramrepairs.com',
        isActive: true,
        mustChangePassword: false,
        credentialsSentAt: '2026-06-18T11:00:00+05:30',
        lastLoginAt: '2026-10-11T17:20:00+05:30',
        createdAt: '2026-06-18T10:55:00+05:30',
        businessName: 'Sundaram Appliance Repairs',
        companyName: 'Sundaram Appliance Repairs',
        businessPhone: '04522567890',
        telephoneNo: '04522567890',
        alternativePhone: '9894123456',
        contactPersonName: 'K. Sundaram',
        contactDetails: 'Service Coordinator & Escalations Head',
        panNo: 'BCDPS5678M',
        gstNo: '33BCDPS5678M1Z2',
        registeredAddress: '52, Anna Nagar Main Road, Madurai, Tamil Nadu - 625020',
        addressLine: '52, Anna Nagar Main Road',
        city: 'Madurai',
        state: 'Tamil Nadu',
        pincode: '625020',
        lastJobNumber: 132,
    },
    {
        id: 3,
        userId: 13,
        username: 'rajesh.p',
        fullName: 'Rajesh Pandian',
        ownerName: 'Rajesh Pandian',
        phone: '9442098765',
        mobileNo: '9442098765',
        email: 'rajesh@pandianelectricals.in',
        isActive: true,
        mustChangePassword: true,
        credentialsSentAt: '2026-10-09T14:30:00+05:30',
        lastLoginAt: null,
        createdAt: '2026-10-09T14:25:00+05:30',
        businessName: 'Pandian Electricals',
        companyName: 'Pandian Electricals',
        businessPhone: '04312567890',
        telephoneNo: '04312567890',
        alternativePhone: '9442098766',
        contactPersonName: 'R. Balan',
        contactDetails: 'Technical Supervisor & Dispatcher',
        panNo: 'ABCPR9012K',
        gstNo: '33ABCPR9012K1Z9',
        registeredAddress: '8, Thillai Nagar, Tiruchirappalli, Tamil Nadu - 620018',
        addressLine: '8, Thillai Nagar',
        city: 'Tiruchirappalli',
        state: 'Tamil Nadu',
        pincode: '620018',
        lastJobNumber: 0,
    },
    {
        id: 4,
        userId: 14,
        username: 'lakshmi.v',
        fullName: 'Lakshmi Venkatesh',
        ownerName: 'Lakshmi Venkatesh',
        phone: '9884456123',
        mobileNo: '9884456123',
        email: 'lakshmi@vfixit.in',
        isActive: false,
        mustChangePassword: false,
        credentialsSentAt: '2026-04-11T10:00:00+05:30',
        lastLoginAt: '2026-07-30T12:05:00+05:30',
        createdAt: '2026-04-11T09:50:00+05:30',
        businessName: 'V-FixIt Solutions',
        companyName: 'V-FixIt Solutions',
        businessPhone: null,
        telephoneNo: null,
        alternativePhone: '9884456124',
        contactPersonName: 'Venkatesh Raman',
        contactDetails: 'Accounts & Administration Head',
        panNo: 'CDELV3456L',
        gstNo: '33CDELV3456L1Z4',
        registeredAddress: '221, Cross Cut Road, Coimbatore, Tamil Nadu - 641012',
        addressLine: '221, Cross Cut Road',
        city: 'Coimbatore',
        state: 'Tamil Nadu',
        pincode: '641012',
        lastJobNumber: 67,
    },
    {
        id: 5,
        userId: 15,
        username: 'senthil.r',
        fullName: 'Senthil Ramasamy',
        ownerName: 'Senthil Ramasamy',
        phone: '9965543210',
        mobileNo: '9965543210',
        email: 'senthil@srcooling.com',
        isActive: true,
        mustChangePassword: false,
        credentialsSentAt: '2026-03-05T16:45:00+05:30',
        lastLoginAt: '2026-10-12T07:10:00+05:30',
        createdAt: '2026-03-05T16:40:00+05:30',
        businessName: 'SR Cooling & Air',
        companyName: 'SR Cooling & Air',
        businessPhone: '04272456789',
        telephoneNo: '04272456789',
        alternativePhone: '9965543211',
        contactPersonName: 'A. Karthikeyan',
        contactDetails: 'HVAC Field Coordinator',
        panNo: 'DEFGK7890P',
        gstNo: '33DEFGK7890P1Z6',
        registeredAddress: '77, Fairlands, Salem, Tamil Nadu - 636016',
        addressLine: '77, Fairlands',
        city: 'Salem',
        state: 'Tamil Nadu',
        pincode: '636016',
        lastJobNumber: 241,
    },
    {
        id: 6,
        userId: 16,
        username: 'divya.n',
        fullName: 'Divya Natarajan',
        ownerName: 'Divya Natarajan',
        phone: '9677112233',
        mobileNo: '9677112233',
        email: 'divya@nrservices.in',
        isActive: true,
        mustChangePassword: true,
        credentialsSentAt: null,
        lastLoginAt: null,
        createdAt: '2026-10-11T18:05:00+05:30',
        businessName: 'NR Property Care',
        companyName: 'NR Property Care',
        businessPhone: null,
        telephoneNo: null,
        alternativePhone: '9677112234',
        contactPersonName: 'N. Natarajan',
        contactDetails: 'General Partner & Billing In-charge',
        panNo: 'EFGHD1234T',
        gstNo: '33EFGHD1234T1Z8',
        registeredAddress: '3, Gandhi Road, Tirunelveli, Tamil Nadu - 627001',
        addressLine: '3, Gandhi Road',
        city: 'Tirunelveli',
        state: 'Tamil Nadu',
        pincode: '627001',
        lastJobNumber: 0,
    },
    {
        id: 7,
        userId: 17,
        username: 'karthik.m',
        fullName: 'Karthik Murugan',
        ownerName: 'Karthik Murugan',
        phone: '9345678901',
        mobileNo: '9345678901',
        email: 'karthik@mfacilities.com',
        isActive: true,
        mustChangePassword: false,
        credentialsSentAt: '2026-05-21T13:10:00+05:30',
        lastLoginAt: '2026-10-10T19:48:00+05:30',
        createdAt: '2026-05-21T13:00:00+05:30',
        businessName: 'Murugan Facilities',
        companyName: 'Murugan Facilities',
        businessPhone: '04562334455',
        telephoneNo: '04562334455',
        alternativePhone: '9345678902',
        contactPersonName: 'M. Palani',
        contactDetails: 'Customer Support Lead',
        panNo: 'FGHIJ5678Q',
        gstNo: '33FGHIJ5678Q1Z1',
        registeredAddress: '19, Bypass Road, Virudhunagar, Tamil Nadu - 626001',
        addressLine: '19, Bypass Road',
        city: 'Virudhunagar',
        state: 'Tamil Nadu',
        pincode: '626001',
        lastJobNumber: 98,
    },
    {
        id: 8,
        userId: 18,
        username: 'priya.d',
        fullName: 'Priya Devaraj',
        ownerName: 'Priya Devaraj',
        phone: '9500123987',
        mobileNo: '9500123987',
        email: 'priya@devarajtech.in',
        isActive: false,
        mustChangePassword: false,
        credentialsSentAt: '2026-02-14T10:20:00+05:30',
        lastLoginAt: '2026-05-02T09:30:00+05:30',
        createdAt: '2026-02-14T10:15:00+05:30',
        businessName: 'Devaraj Tech Care',
        companyName: 'Devaraj Tech Care',
        businessPhone: null,
        telephoneNo: null,
        alternativePhone: '9500123988',
        contactPersonName: 'D. Anbarasu',
        contactDetails: 'Field Operations Executive',
        panNo: 'GHIJK9012R',
        gstNo: '33GHIJK9012R1Z3',
        registeredAddress: '45, Mission Street, Chennai, Tamil Nadu - 600004',
        addressLine: '45, Mission Street',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600004',
        lastJobNumber: 29,
    },
]

export const formatDate = (iso: string | null) =>
    iso
        ? new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
        : null

export const initials = (name: string) =>
    name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase())
        .join('')

export const jobCode = (n: number) => (n === 0 ? '—' : `JOB-${String(n).padStart(4, '0')}`)

export const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
    const bytes = crypto.getRandomValues(new Uint32Array(10))
    return Array.from(bytes, (b) => chars[b % chars.length]).join('')
}

export const emptyForm = (): OwnerForm => ({
    companyName: '',
    registeredAddress: '',
    ownerName: '',
    contactPersonName: '',
    email: '',
    mobileNo: '',
    telephoneNo: '',
    alternativePhone: '',
    contactDetails: '',
    panNo: '',
    gstNo: '',

    // legacy aliases
    fullName: '',
    businessName: '',
    phone: '',
    businessPhone: '',
    addressLine: '',
    city: '',
    state: 'Tamil Nadu',
    pincode: '',

    username: '',
    password: generatePassword(),
    isActive: true,
    mustChangePassword: true,
    sendCredentials: true,
})

// Mirrors the DB / business constraints so the user sees clear errors before saving.
export function validate(f: OwnerForm, existing: Owner[]): FormErrors {
    const e: FormErrors = {}

    // 1. Name of the company
    const comp = (f.companyName || f.businessName || '').trim()
    if (!comp) {
        e.companyName = 'Name of the company is required'
    } else if (comp.length > 150) {
        e.companyName = 'Max 150 characters'
    }

    // 2. Registered Address
    const addr = (f.registeredAddress || f.addressLine || '').trim()
    if (!addr) {
        e.registeredAddress = 'Registered address is required'
    } else if (addr.length < 5) {
        e.registeredAddress = 'Please enter a complete registered address'
    }

    // 3. Name of Owner
    const owner = (f.ownerName || f.fullName || '').trim()
    if (!owner) {
        e.ownerName = 'Name of owner is required'
    } else if (owner.length > 120) {
        e.ownerName = 'Max 120 characters'
    }

    // 4. Contact Person Name
    if (!f.contactPersonName.trim()) {
        e.contactPersonName = 'Contact person name is required'
    } else if (f.contactPersonName.length > 120) {
        e.contactPersonName = 'Max 120 characters'
    }

    // 5. Email ID
    if (!f.email.trim()) {
        e.email = 'Email ID is required'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) {
        e.email = 'Enter a valid email address'
    }

    // 6. Mobile No
    const mob = (f.mobileNo || f.phone || '').trim().replace(/\D/g, '')
    if (!mob) {
        e.mobileNo = 'Mobile number is required'
    } else if (mob.length !== 10) {
        e.mobileNo = 'Enter a valid 10-digit mobile number'
    }

    // 7. Telephone No (optional, validate digits if entered)
    if (f.telephoneNo && f.telephoneNo.trim()) {
        const telDigits = f.telephoneNo.replace(/\D/g, '')
        if (telDigits.length < 6 || telDigits.length > 15) {
            e.telephoneNo = 'Enter a valid telephone number (6-15 digits)'
        }
    }

    // 8. Alternative Phone No (optional, validate digits if entered)
    if (f.alternativePhone && f.alternativePhone.trim()) {
        const altDigits = f.alternativePhone.replace(/\D/g, '')
        if (altDigits.length !== 10) {
            e.alternativePhone = 'Enter a valid 10-digit alternative phone number'
        }
    }

    // 9. Contact Details (optional additional contact information)
    if (f.contactDetails && f.contactDetails.length > 300) {
        e.contactDetails = 'Max 300 characters'
    }

    // 10. PAN No (Permanent Account Number: 5 letters, 4 digits, 1 letter)
    if (f.panNo && f.panNo.trim()) {
        const panClean = f.panNo.trim().toUpperCase()
        if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(panClean)) {
            e.panNo = 'Enter a valid 10-character PAN (e.g. AAACK1234D)'
        }
    }

    // 11. GST No (15-character GSTIN)
    if (f.gstNo && f.gstNo.trim()) {
        const gstClean = f.gstNo.trim().toUpperCase()
        if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstClean)) {
            e.gstNo = 'Enter a valid 15-character GSTIN (e.g. 33AAACK1234D1Z5)'
        }
    }

    // Username validation (if manually specified)
    if (f.username && f.username.trim()) {
        if (f.username.length < 4) e.username = 'At least 4 characters'
        else if (f.username !== f.username.toLowerCase()) e.username = 'Use lowercase only'
        else if (f.username.length > 50) e.username = 'Max 50 characters'
        else if (existing.some((o) => o.username === f.username.trim())) e.username = 'Username is already taken'
    }

    // Password validation
    if (f.password && f.password.length < 8) {
        e.password = 'Password must be at least 8 characters'
    }

    return e
}