import axios from 'axios'
import type { AxiosRequestConfig, InternalAxiosRequestConfig } from 'axios'

// Ensure clean baseURL without trailing slashes
const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://127.0.0.1:8000'
export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '')

const axiosInstance = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
    },
    timeout: 15000,
})

/**
 * Request Interceptor:
 * Automatically injects Authorization: Bearer <access_token> into every request if available.
 */
axiosInstance.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
        const token =
            localStorage.getItem('access_token') ??
            sessionStorage.getItem('access_token')

        if (token && !config.headers.Authorization) {
            config.headers.Authorization = `Bearer ${token}`
        }

        return config
    },
    (error) => Promise.reject(error),
)

// Concurrency control for silent token refresh
let isRefreshing = false
let failedQueue: Array<{
    resolve: (token: string) => void
    reject: (error: unknown) => void
}> = []

const processQueue = (error: unknown, token: string | null = null) => {
    failedQueue.forEach((prom) => {
        if (error) {
            prom.reject(error)
        } else if (token) {
            prom.resolve(token)
        }
    })
    failedQueue = []
}

/**
 * Clears authentication tokens and cached user data from all storages.
 */
export const clearAuthStorage = () => {
    localStorage.removeItem('access_token')
    sessionStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    sessionStorage.removeItem('refresh_token')
    localStorage.removeItem('auth_user')
    sessionStorage.removeItem('auth_user')
    delete axiosInstance.defaults.headers.common.Authorization
}

/**
 * Response Interceptor:
 * Handles 401 Unauthorized automatically using single-flight request queue and token rotation.
 */
axiosInstance.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config as
            | (AxiosRequestConfig & { _retry?: boolean })
            | undefined

        // Handle temporary password requirement event from backend
        const detail = error.response?.data?.detail
        if (
            typeof detail === 'string' &&
            detail.toLowerCase().includes('temporary password')
        ) {
            window.dispatchEvent(
                new CustomEvent('require-password-change', {
                    detail,
                }),
            )
        }

        // Silent token refresh on 401 Unauthorized
        if (
            error.response?.status === 401 &&
            originalRequest &&
            !originalRequest._retry &&
            !originalRequest.url?.includes('/api/v1/auth/login') &&
            !originalRequest.url?.includes('/api/v1/auth/refresh')
        ) {
            const isLocal = Boolean(localStorage.getItem('refresh_token'))
            const refreshToken =
                localStorage.getItem('refresh_token') ??
                sessionStorage.getItem('refresh_token')

            // If no refresh token is stored, we cannot refresh. Clear session and redirect (unless on public routes).
            if (!refreshToken) {
                clearAuthStorage()
                window.dispatchEvent(new CustomEvent('auth:logout'))
                const path = window.location.pathname.toLowerCase()
                const isPublicRoute =
                    path.includes('/login') ||
                    path.includes('/register') ||
                    path.includes('/forgot-password') ||
                    path.includes('/reset-password')
                if (!isPublicRoute) {
                    window.location.href = '/login'
                }
                return Promise.reject(error)
            }

            // If a refresh is already in-flight, queue this failed request
            if (isRefreshing) {
                return new Promise<string>((resolve, reject) => {
                    failedQueue.push({ resolve, reject })
                })
                    .then((newToken) => {
                        originalRequest.headers = {
                            ...(originalRequest.headers ?? {}),
                            Authorization: `Bearer ${newToken}`,
                        }
                        return axiosInstance(originalRequest)
                    })
                    .catch((err) => Promise.reject(err))
            }

            originalRequest._retry = true
            isRefreshing = true

            try {
                // Call POST /api/v1/auth/refresh with bare axios instance to avoid recursive interceptors
                const response = await axios.post<{
                    access_token: string
                    refresh_token: string
                    token_type?: string
                    user?: Record<string, unknown>
                }>(
                    `${API_BASE_URL}/api/v1/auth/refresh`,
                    { refresh_token: refreshToken },
                    {
                        headers: {
                            'Content-Type': 'application/json',
                            Accept: 'application/json',
                        },
                    },
                )

                const { access_token, refresh_token: newRefreshToken, user } = response.data

                // Update BOTH access_token AND rotated refresh_token in storage
                if (isLocal) {
                    localStorage.setItem('access_token', access_token)
                    if (newRefreshToken) {
                        localStorage.setItem('refresh_token', newRefreshToken)
                    }
                    const storedUser = localStorage.getItem('auth_user')
                    if (storedUser) {
                        try {
                            const parsed = JSON.parse(storedUser)
                            localStorage.setItem(
                                'auth_user',
                                JSON.stringify({
                                    ...parsed,
                                    access_token,
                                    refresh_token: newRefreshToken || parsed.refresh_token,
                                    ...(user ? { user, ...user } : {}),
                                }),
                            )
                        } catch {
                            // ignore json parse error
                        }
                    }
                } else {
                    sessionStorage.setItem('access_token', access_token)
                    if (newRefreshToken) {
                        sessionStorage.setItem('refresh_token', newRefreshToken)
                    }
                    const storedUser = sessionStorage.getItem('auth_user')
                    if (storedUser) {
                        try {
                            const parsed = JSON.parse(storedUser)
                            sessionStorage.setItem(
                                'auth_user',
                                JSON.stringify({
                                    ...parsed,
                                    access_token,
                                    refresh_token: newRefreshToken || parsed.refresh_token,
                                    ...(user ? { user, ...user } : {}),
                                }),
                            )
                        } catch {
                            // ignore json parse error
                        }
                    }
                }

                // Update default header and original request headers
                axiosInstance.defaults.headers.common.Authorization = `Bearer ${access_token}`
                originalRequest.headers = {
                    ...(originalRequest.headers ?? {}),
                    Authorization: `Bearer ${access_token}`,
                }

                // Notify React AuthContext of the token rotation
                window.dispatchEvent(
                    new CustomEvent('auth:refreshed', {
                        detail: {
                            access_token,
                            refresh_token: newRefreshToken,
                            user,
                        },
                    }),
                )

                // Retry all queued requests with the new access token
                processQueue(null, access_token)

                // Retry original failed request
                return axiosInstance(originalRequest)
            } catch (refreshError) {
                // If the refresh call itself fails (expired, invalid, revoked), reject queue and purge
                processQueue(refreshError, null)
                clearAuthStorage()

                window.dispatchEvent(new CustomEvent('auth:logout'))
                const path = window.location.pathname.toLowerCase()
                const isPublicRoute =
                    path.includes('/login') ||
                    path.includes('/register') ||
                    path.includes('/forgot-password') ||
                    path.includes('/reset-password')
                if (!isPublicRoute) {
                    window.location.href = '/login'
                }

                return Promise.reject(refreshError)
            } finally {
                isRefreshing = false
            }
        }

        return Promise.reject(error)
    },
)

export default axiosInstance
