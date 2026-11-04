/* Small shared pieces used by both the technician list and the add-technician page. */

export type DocumentType = 'id_proof' | 'address_proof' | 'driving_license' | 'certificate' | 'photo' | 'other'

export type OwnerSummary = {
    id: number
    fullName: string
    businessName: string
    phone: string
    city: string | null
}

export const docLabels: Record<DocumentType, string> = {
    id_proof: 'ID proof',
    address_proof: 'Address proof',
    driving_license: 'Driving license',
    certificate: 'Certificate',
    photo: 'Photo',
    other: 'Other',
}

export type Specialization = 'Installation' | 'Repair' | 'Maintenance' | 'Gas Charging' | 'AMC'

export const SPECIALIZATIONS: Specialization[] = [
    'Installation',
    'Repair',
    'Maintenance',
    'Gas Charging',
    'AMC',
]

export type Gender = 'Male' | 'Female' | 'Other'

export const GENDER_OPTIONS: Gender[] = ['Male', 'Female', 'Other']