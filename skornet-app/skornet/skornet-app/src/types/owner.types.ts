export interface OwnerForm {
    companyName: string
    businessName: string
    registeredAddress: string
    addressLine: string
    address?: string
    city?: string
    state?: string
    postal_code?: string
    postalCode?: string
    pincode?: string
    panNo: string
    pan_number?: string
    gstNo: string
    gst_number?: string
    ownerName: string
    fullName: string
    contactPersonName: string
    contact_person_name?: string
    contactDetails?: string
    email: string
    businessEmail?: string
    business_email?: string
    username?: string
    mobileNo: string
    phone?: string
    contactPhone?: string
    contact_phone?: string
    telephoneNo: string
    businessPhone?: string
    business_phone?: string
    alternativePhone: string
    alternative_phone?: string
    password?: string
    confirmPassword?: string
    userId?: string
    user_id?: string
}

export type FormErrors = Partial<Record<keyof OwnerForm, string>>

export interface Owner {
    id: string | number
    userId?: string
    user_id?: string
    username?: string
    fullName?: string
    full_name?: string
    ownerName?: string
    phone?: string
    mobileNo?: string
    contact_phone?: string
    email?: string
    businessEmail?: string
    business_email?: string
    isActive?: boolean
    is_active?: boolean
    mustChangePassword?: boolean
    credentialsSentAt?: string | null
    lastLoginAt?: string | null
    createdAt?: string
    businessName?: string
    business_name?: string
    companyName?: string
    company_name?: string
    businessPhone?: string
    business_phone?: string
    telephoneNo?: string
    alternativePhone?: string
    alternative_phone?: string
    contactPersonName?: string
    contact_person_name?: string
    contactDetails?: string
    panNo?: string
    pan_number?: string
    gstNo?: string
    gst_number?: string
    registeredAddress?: string
    addressLine?: string
    address?: string
    city?: string
    state?: string
    pincode?: string
    postal_code?: string
    roleName?: string
    role_name?: string
    lastJobNumber?: string
    approval_status?: 'pending' | 'approved' | 'rejected' | string
    approvalStatus?: 'pending' | 'approved' | 'rejected' | string
    rejection_reason?: string | null
    rejectionReason?: string | null
    reviewed_by?: string | null
    reviewed_at?: string | null
}

export interface OwnerRegisterPayload {
    full_name: string
    email: string
    phone: string
    password?: string
    business_name: string
    pan_number: string
    gst_number: string
    contact_person_name: string
    contact_phone: string
    alternative_phone?: string
    business_phone?: string
    business_email: string
    address: string
    city: string
    state: string
    postal_code: string
}

export interface OwnerApprovalPayload {
    approval_status: 'approved' | 'rejected'
    rejection_reason?: string
}

export interface OwnerApiItem {
    id: string
    user_id: string
    business_name: string
    pan_number?: string
    gst_number?: string
    contact_person_name: string
    contact_phone: string
    alternative_phone?: string
    business_phone?: string
    business_email?: string
    address?: string
    city?: string
    state?: string
    postal_code?: string
    is_active: boolean
    full_name: string
    email: string
    role_name?: string
    must_change_password?: boolean
}

export interface GetOwnersResponse {
    items: OwnerApiItem[]
    total: number
    page: number
    page_size: number
}

export interface OwnerCreatePayload {
    user_id: string
    business_name: string
    pan_number: string
    gst_number: string
    contact_person_name: string
    contact_phone: string
    alternative_phone?: string
    business_phone?: string
    business_email: string
    address: string
    city: string
    state: string
    postal_code: string
}

export interface OwnerUpdatePayload {
    user_id?: string
    business_name: string
    pan_number: string
    gst_number: string
    contact_person_name: string
    contact_phone: string
    alternative_phone?: string
    business_phone?: string
    business_email: string
    address: string
    city: string
    state: string
    postal_code: string
}

export interface OwnerCreateRequest {
    company_name?: string
    business_name?: string
    registered_address?: string
    address?: string
    pan_no?: string
    pan_number?: string
    gst_no?: string
    gst_number?: string
    owner_name?: string
    full_name?: string
    contact_person_name: string
    contact_details?: string
    mobile_no?: string
    contact_phone?: string
    telephone_no?: string
    business_phone?: string
    alternative_phone_no?: string
    alternative_phone?: string
    email_id?: string
    business_email?: string
    city?: string
    state?: string
    postal_code?: string
    user_id?: string
}

export interface OwnerCreateResponse {
    id?: string | number
    user_id?: string
    business_name?: string
    company_name?: string
    message?: string
    detail?: string | Array<{ msg?: string }>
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
