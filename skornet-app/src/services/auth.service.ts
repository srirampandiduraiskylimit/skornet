
import axios from 'axios'
import type {
    LoginRequest,
    LoginResponse,
    ApiErrorResponse,
    ResetPasswordRequest,
} from '../types/auth.types'
import axiosInstance from './axiosInstance'

const formatApiDetail = (
    detail?: string | Array<{ msg?: string }>,
): string | undefined => {
    if (!detail) return undefined
    if (Array.isArray(detail)) {
        return detail
            .map((d) => (typeof d === 'object' && d?.msg ? d.msg : String(d)))
            .filter(Boolean)
            .join(', ')
    }
    return detail
}

export const loginService = async (
    credentials: LoginRequest,
): Promise<LoginResponse> => {
    try {
        const response = await axiosInstance.post<LoginResponse>(
            `${import.meta.env.VITE_API_BASE_URL}/api/v1/auth/login`,
            credentials,
        )

        return response.data
    } catch (error: unknown) {
        if (axios.isAxiosError<ApiErrorResponse>(error)) {
            if (error.response) {
                const detailMessage = formatApiDetail(error.response.data?.detail)
                throw new Error(
                    detailMessage ??
                    error.response.data?.message ??
                    'Invalid email or password.',
                )
            }

            if (error.code === 'ECONNABORTED') {
                throw new Error('Request timed out. Please try again.')
            }

            throw new Error('Unable to connect to the server.')
        }

        throw new Error('An unexpected error occurred.')
    }
}

export const resetPasswordService = async (
    data: ResetPasswordRequest,
): Promise<{ message?: string; detail?: string }> => {
    try {
        const config = data.token
            ? { headers: { Authorization: `Bearer ${data.token}` } }
            : undefined

        const response = await axiosInstance.post<{ message?: string; detail?: string }>(
            '/api/v1/auth/change-password',
            {
                old_password: data.old_password,
                new_password: data.new_password,
            },
            config,
        )

        return response.data
    } catch (error: unknown) {
        if (axios.isAxiosError<ApiErrorResponse>(error)) {
            if (error.response) {
                const detailMessage = formatApiDetail(error.response.data?.detail)

                throw new Error(
                    detailMessage ??
                    error.response.data?.message ??
                    `Password reset failed (${error.response.status}).`,
                )
            }

            if (error.code === 'ECONNABORTED') {
                throw new Error('Request timed out. Please try again.')
            }

            throw new Error('Unable to connect to the server.')
        }

        throw new Error('An unexpected error occurred.')
    }
}
