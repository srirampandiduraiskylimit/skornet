import axios from 'axios'
import axiosInstance, { clearAuthStorage } from './axiosInstance'
import type {
    LoginRequest,
    LoginResponse,
    ApiErrorResponse,
    ChangePasswordRequest,
    CurrentUserResponse,
    MessageResponse,
} from '../types/auth.types'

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

/**
 * POST /api/v1/auth/login
 * Authenticates user credentials and returns tokens and user info.
 */
export const login = async (
    emailOrPayload: string | LoginRequest,
    maybePassword?: string,
): Promise<LoginResponse> => {
    const payload: LoginRequest =
        typeof emailOrPayload === 'string'
            ? { email: emailOrPayload, password: maybePassword || '' }
            : emailOrPayload

    try {
        const response = await axiosInstance.post<LoginResponse>(
            '/api/v1/auth/login',
            payload,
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
            throw new Error('Unable to connect to the authentication server.')
        }
        throw new Error('An unexpected error occurred during login.')
    }
}

/**
 * POST /api/v1/auth/logout
 * Revokes the current refresh token on the server and purges local storage.
 */
export const logout = async (): Promise<MessageResponse> => {
    const refreshToken =
        localStorage.getItem('refresh_token') ??
        sessionStorage.getItem('refresh_token')

    try {
        if (refreshToken) {
            const response = await axiosInstance.post<MessageResponse>(
                '/api/v1/auth/logout',
                { refresh_token: refreshToken },
            )
            return response.data
        }
        return { message: 'Logged out locally.' }
    } catch {
        // Even if the server logout fails, local credentials must be purged
        return { message: 'Logged out.' }
    } finally {
        clearAuthStorage()
    }
}

/**
 * POST /api/v1/auth/logout-all
 * Revokes all refresh tokens and sessions for the current user.
 */
export const logoutAll = async (): Promise<MessageResponse> => {
    try {
        const response = await axiosInstance.post<MessageResponse>(
            '/api/v1/auth/logout-all',
        )
        return response.data
    } catch {
        // If endpoint is not supported or fails, proceed to purge locally
        return { message: 'All local sessions cleared.' }
    } finally {
        clearAuthStorage()
    }
}

/**
 * GET /api/v1/auth/me
 * Retrieves the currently authenticated user's profile.
 */
export const getCurrentUser = async (): Promise<CurrentUserResponse> => {
    try {
        const response = await axiosInstance.get<CurrentUserResponse>(
            '/api/v1/auth/me',
        )
        return response.data
    } catch (error: unknown) {
        if (axios.isAxiosError<ApiErrorResponse>(error)) {
            if (error.response) {
                const detail = formatApiDetail(error.response.data?.detail)
                throw new Error(detail ?? error.response.data?.message ?? 'Failed to fetch user.')
            }
        }
        throw new Error('Unable to load current user profile.')
    }
}

/**
 * POST /api/v1/auth/refresh
 * Explicitly sends the refresh token to rotate tokens.
 */
export const refreshTokenService = async (
    refreshToken: string,
): Promise<LoginResponse> => {
    try {
        const response = await axiosInstance.post<LoginResponse>(
            '/api/v1/auth/refresh',
            { refresh_token: refreshToken },
        )
        return response.data
    } catch (error: unknown) {
        if (axios.isAxiosError<ApiErrorResponse>(error)) {
            if (error.response) {
                const detailMessage = formatApiDetail(error.response.data?.detail)
                throw new Error(
                    detailMessage ??
                    error.response.data?.message ??
                    `Token refresh failed (${error.response.status}).`,
                )
            }
        }
        throw new Error('Failed to refresh authentication token.')
    }
}

/**
 * POST /api/v1/auth/change-password
 */
export const changePasswordService = async (
    data: ChangePasswordRequest,
): Promise<{ message?: string; detail?: string }> => {
    try {
        const config = data.token
            ? { headers: { Authorization: `Bearer ${data.token}` } }
            : undefined

        const currentPassword = data.current_password || data.old_password || ''

        const response = await axiosInstance.post<{ message?: string; detail?: string }>(
            '/api/v1/auth/change-password',
            {
                current_password: currentPassword,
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
                    `Password update failed (${error.response.status}).`,
                )
            }
        }
        throw new Error('An unexpected error occurred while changing password.')
    }
}

export const resetPasswordService = changePasswordService
export const loginService = login

const authService = {
    login,
    logout,
    logoutAll,
    getCurrentUser,
    refreshTokenService,
    changePasswordService,
    resetPasswordService,
}

export default authService

