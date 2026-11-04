
import axios from 'axios'

const axiosInstance = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
    },
    timeout: 15000,
})

axiosInstance.interceptors.request.use((config) => {
    const token =
        localStorage.getItem('access_token') ??
        sessionStorage.getItem('access_token')

    if (token) {
        config.headers.Authorization = `Bearer ${token}`
    }

    return config
})

axiosInstance.interceptors.response.use(
    (response) => response,
    (error) => {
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
        return Promise.reject(error)
    },
)

export default axiosInstance
