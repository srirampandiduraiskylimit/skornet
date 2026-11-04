import axios from 'axios'
import type { FormErrors, Owner, OwnerForm } from '../types/owner.types'

export const emptyForm: OwnerForm = {
    companyName: '',
    businessName: '',
    registeredAddress: '',
    addressLine: '',
    panNo: '',
    gstNo: '',
    ownerName: '',
    fullName: '',
    contactPersonName: '',
    contactDetails: '',
    email: '',
    username: '',
    mobileNo: '',
    phone: '',
    telephoneNo: '',
    businessPhone: '',
    alternativePhone: '',
}

const isValidEmail = (value: string): boolean => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

const isValidIndianMobile = (value: string): boolean => {
    return /^[6-9]\d{9}$/.test(value)
}

const isValidPhone = (value: string): boolean => {
    return /^\d{7,15}$/.test(value)
}

const normalize = (value?: string | number | null): string => {
    return String(value ?? '').trim().toLowerCase()
}

export function validate(
    form: OwnerForm,
    existing: Owner[] = [],
): FormErrors {
    const errors: FormErrors = {}

    const companyName = form.companyName.trim()
    const registeredAddress = form.registeredAddress.trim()
    const panNo = form.panNo.trim().toUpperCase()
    const gstNo = form.gstNo.trim().toUpperCase()
    const ownerName = form.ownerName.trim()
    const contactPersonName = form.contactPersonName.trim()
    const email = form.email.trim().toLowerCase()
    const mobileNo = form.mobileNo.replace(/\D/g, '')
    const telephoneNo = form.telephoneNo.replace(/\D/g, '')
    const alternativePhone = form.alternativePhone.replace(/\D/g, '')

    // Company
    if (!companyName) {
        errors.companyName = 'Company name is required.'
    } else if (companyName.length < 2) {
        errors.companyName = 'Company name must contain at least 2 characters.'
    } else if (
        existing.some(
            (owner) =>
                normalize(owner.companyName || owner.businessName) ===
                normalize(companyName),
        )
    ) {
        errors.companyName = 'This company is already registered.'
    }

    // Registered address
    if (!registeredAddress) {
        errors.registeredAddress = 'Registered address is required.'
    } else if (registeredAddress.length < 5) {
        errors.registeredAddress = 'Please enter a complete registered address.'
    }

    // PAN
    if (!panNo) {
        errors.panNo = 'PAN number is required.'
    } else if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panNo)) {
        errors.panNo = 'Enter a valid PAN, for example ABCDE1234F.'
    }

    // GST
    // GST
    if (!gstNo) {
        errors.gstNo = 'GST number is required.'
    } else if (
        !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstNo)
    ) {
        errors.gstNo = 'Enter a valid 15-character GSTIN.'
    }

    // Owner
    if (!ownerName) {
        errors.ownerName = 'Owner name is required.'
    } else if (ownerName.length < 2) {
        errors.ownerName = 'Owner name must contain at least 2 characters.'
    }

    // Contact person
    if (!contactPersonName) {
        errors.contactPersonName = 'Contact person name is required.'
    }

    // Email
    if (!email) {
        errors.email = 'Email address is required.'
    } else if (!isValidEmail(email)) {
        errors.email = 'Enter a valid email address.'
    } else if (
        existing.some((owner) => normalize(owner.email) === normalize(email))
    ) {
        errors.email = 'This email address is already registered.'
    }

    // Mobile number: Indian mobile format
    if (!mobileNo) {
        errors.mobileNo = 'Mobile number is required.'
    } else if (!isValidIndianMobile(mobileNo)) {
        errors.mobileNo = 'Enter a valid 10-digit Indian mobile number.'
    }

    // Optional telephone
    if (telephoneNo && !isValidPhone(telephoneNo)) {
        errors.telephoneNo = 'Enter a valid telephone number.'
    }

    // Optional alternate number
    if (alternativePhone && !isValidPhone(alternativePhone)) {
        errors.alternativePhone = 'Enter a valid alternative phone number.'
    }

    // Prevent reuse of the same number for both optional and mobile fields.
    if (
        alternativePhone &&
        mobileNo &&
        alternativePhone === mobileNo
    ) {
        errors.alternativePhone =
            'Alternative phone number must differ from the mobile number.'
    }

    return errors
}

export function parseOwnerApiErrors(error: unknown): {
    fieldErrors: FormErrors
    generalMessage: string
} {
    const fieldErrors: FormErrors = {}
    let generalMessage = 'Unable to register the owner. Please try again.'

    if (error instanceof Error && error.message) {
        generalMessage = error.message
    }

    let responseData: any = null
    if (axios.isAxiosError(error) && error.response?.data) {
        responseData = error.response.data
    } else if (error && typeof error === 'object' && 'responseData' in error) {
        responseData = (error as { responseData?: unknown }).responseData
    } else if (error && typeof error === 'object' && 'detail' in error) {
        responseData = { detail: (error as { detail?: unknown }).detail }
    }

    const mapField = (rawField: string, msg: string) => {
        const lower = rawField.toLowerCase()
        if (lower.includes('email')) fieldErrors.email = msg
        else if (lower.includes('mobile') || lower.includes('phone')) fieldErrors.mobileNo = msg
        else if (lower.includes('company') || lower.includes('business')) fieldErrors.companyName = msg
        else if (lower.includes('address')) fieldErrors.registeredAddress = msg
        else if (lower.includes('pan')) fieldErrors.panNo = msg
        else if (lower.includes('gst')) fieldErrors.gstNo = msg
        else if (lower.includes('owner') || lower.includes('full_name')) fieldErrors.ownerName = msg
        else if (lower.includes('contact_person')) fieldErrors.contactPersonName = msg
        else if (lower.includes('contact_details')) fieldErrors.contactDetails = msg
        else if (lower in emptyForm) fieldErrors[lower as keyof OwnerForm] = msg
    }

    const mapMessageKeywords = (msg: string) => {
        const lower = msg.toLowerCase()
        if (lower.includes('email')) {
            fieldErrors.email = msg
        } else if (lower.includes('mobile') || lower.includes('phone number')) {
            fieldErrors.mobileNo = msg
        } else if (lower.includes('company') || lower.includes('business name')) {
            fieldErrors.companyName = msg
        } else if (lower.includes('pan')) {
            fieldErrors.panNo = msg
        } else if (lower.includes('gst')) {
            fieldErrors.gstNo = msg
        } else if (lower.includes('address')) {
            fieldErrors.registeredAddress = msg
        } else if (lower.includes('contact person')) {
            fieldErrors.contactPersonName = msg
        } else if (lower.includes('owner name')) {
            fieldErrors.ownerName = msg
        }
    }

    if (responseData) {
        const detail = responseData.detail
        if (Array.isArray(detail)) {
            for (const item of detail) {
                if (typeof item === 'object' && item) {
                    const loc = Array.isArray(item.loc) ? item.loc : []
                    const rawField = String(loc[loc.length - 1] || '')
                    const msg = item.msg || 'Invalid field'
                    if (rawField) {
                        mapField(rawField, msg)
                    } else {
                        mapMessageKeywords(msg)
                    }
                }
            }
        } else if (typeof detail === 'string') {
            generalMessage = detail
            mapMessageKeywords(detail)
        }

        if (typeof responseData.message === 'string') {
            mapMessageKeywords(responseData.message)
        }
    }

    // If no field matched yet, perform keyword matching on generalMessage
    if (Object.keys(fieldErrors).length === 0 && generalMessage) {
        mapMessageKeywords(generalMessage)
    }

    return { fieldErrors, generalMessage }
}
