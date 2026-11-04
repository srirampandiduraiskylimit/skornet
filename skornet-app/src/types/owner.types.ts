export interface OwnerForm {
    companyName: string
    businessName: string
    registeredAddress: string
    addressLine: string
    panNo: string
    gstNo: string
    ownerName: string
    fullName: string
    contactPersonName: string
    contactDetails: string
    email: string
    username: string
    mobileNo: string
    phone: string
    telephoneNo: string
    businessPhone: string
    alternativePhone: string
}

export type FormErrors = Partial<Record<keyof OwnerForm, string>>

export interface Owner {
    id: string | number
    userId?: string
    username?: string
    fullName?: string
    ownerName?: string
    phone?: string
    mobileNo?: string
    email?: string
    isActive?: boolean
    mustChangePassword?: boolean
    credentialsSentAt?: string | null
    lastLoginAt?: string | null
    createdAt?: string
    businessName?: string
    companyName?: string
    businessPhone?: string
    telephoneNo?: string
    alternativePhone?: string
    contactPersonName?: string
    contactDetails?: string
    panNo?: string
    gstNo?: string
    registeredAddress?: string
    addressLine?: string
    city?: string
    state?: string
    pincode?: string
    lastJobNumber?: string
}

export interface OwnerCreateRequest {
    company_name: string
    registered_address: string
    pan_no: string
    gst_no: string
    owner_name: string
    contact_person_name: string
    contact_details: string
    mobile_no: string
    telephone_no: string
    alternative_phone_no: string
    email_id: string
}

export interface OwnerCreateResponse {
    id?: string | number
    message?: string
    detail?: string | Array<{ msg?: string }>
    company_name?: string
    owner_name?: string
    contact_person_name?: string
    email_id?: string
    mobile_no?: string
    registered_address?: string
    pan_no?: string
    gst_no?: string
    [key: string]: unknown
}

export interface ApiErrorResponse {
    detail?: string | Array<{ loc?: Array<string | number>; msg?: string }>
    message?: string
    error?: string
}
