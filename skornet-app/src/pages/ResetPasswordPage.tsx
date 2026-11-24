import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
    AlertTriangle,
    ArrowLeft,
    CheckCircle2,
    Eye,
    EyeOff,
    KeyRound,
    Loader2,
    Lock,
    LogOut,
} from 'lucide-react'

import loginHero from '../assets/login.png'
import skornet from '../assets/skornet.jpeg'
import { resetPasswordService } from '../services/auth.service'
import { useAuth } from '../context/AuthContext'

export default function ResetPasswordPage() {
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const { token: sessionToken, user, resetPassword, logout } = useAuth()

    const isLoggedIn = Boolean(user && sessionToken)
    const urlToken = searchParams.get('token') || ''
    const [token, setToken] = useState(urlToken || sessionToken || '')
    const [oldPassword, setOldPassword] = useState('')
    const [newPassword, setNewPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [showOld, setShowOld] = useState(false)
    const [showNew, setShowNew] = useState(false)
    const [showConfirm, setShowConfirm] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [successMessage, setSuccessMessage] = useState<string | null>(null)

    useEffect(() => {
        if (urlToken) {
            setToken(urlToken)
        } else if (sessionToken) {
            setToken(sessionToken)
        }
    }, [urlToken, sessionToken])

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault()
        setError(null)

        if (!oldPassword) {
            setError('Please enter your current or temporary password.')
            return
        }

        if (!newPassword) {
            setError('Please enter a new password.')
            return
        }

        if (newPassword.length < 8) {
            setError('Password must be at least 8 characters long.')
            return
        }

        if (newPassword !== confirmPassword) {
            setError('Passwords do not match. Please re-enter.')
            return
        }

        try {
            setLoading(true)

            let message = 'Password changed successfully. Please log in again.'

            if (isLoggedIn) {
                const response = await resetPassword({
                    current_password: oldPassword,
                    new_password: newPassword,
                }, token.trim() || undefined)
                if (response?.message) {
                    message = response.message
                }
            } else {
                const response = await resetPasswordService({
                    current_password: oldPassword,
                    new_password: newPassword,
                    token: token.trim() || undefined,
                })
                if (response?.message) {
                    message = response.message
                }
            }

            setSuccessMessage(message)

            // After showing the message, clear session and redirect to login
            setTimeout(() => {
                logout()
                navigate('/login', {
                    replace: true,
                    state: { successNotice: message },
                })
            }, 2000)
        } catch (err: unknown) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Failed to update password. Please try again.',
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="grid min-h-screen grid-cols-12 bg-surface">
            {/* Left: Hero image */}
            <div className="relative col-span-12 hidden overflow-hidden bg-gradient-to-br from-[#2B2B2B] via-[#4A1D2E] to-[#18181B] lg:col-span-6 lg:block">
                <img
                    src={loginHero}
                    alt=""
                    onError={(e) => {
                        e.currentTarget.style.display = 'none'
                    }}
                    className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/20" />
                <div className="relative flex h-full flex-col justify-between p-10 text-white">
                    <div />
                    <div className="max-w-md">
                        <h2 className="text-3xl font-bold leading-tight tracking-tight">
                            Secure your account with a strong password.
                        </h2>
                        <p className="mt-3 text-sm text-white/80">
                            Reset your credentials and regain full access to your business portal.
                        </p>
                    </div>
                </div>
            </div>

            {/* Right: Reset password form */}
            <div className="col-span-12 flex items-center justify-center px-5 py-10 sm:px-10 lg:col-span-6">
                <div className="w-full max-w-md rounded-2xl border border-border/80 bg-surface p-6 shadow-xs sm:p-8">
                    {/* Brand logo */}
                    <div className="mb-6 flex justify-center">
                        <div className="flex h-14 items-center justify-center overflow-hidden">
                            <img
                                src={skornet}
                                alt="Skornet"
                                className="h-28 w-auto object-contain"
                            />
                        </div>
                    </div>

                    {/* Heading */}
                    <div className="text-center">
                        <h1 className="text-2xl font-bold tracking-tight text-text">
                            {isLoggedIn ? 'Change your password' : 'Reset your password'}
                        </h1>
                        <p className="mt-1 text-sm text-muted">
                            {isLoggedIn
                                ? 'Update your current or temporary password to secure your account.'
                                : 'Enter your reset token and your new account password.'}
                        </p>
                    </div>

                    {successMessage ? (
                        <div className="mt-6 space-y-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-600">
                                <CheckCircle2 size={28} />
                            </div>
                            <h3 className="text-base font-bold text-text">
                                Password Changed Successfully!
                            </h3>
                            <p className="text-sm font-semibold text-emerald-700">
                                {successMessage}
                            </p>
                            <p className="text-xs text-muted">
                                Redirecting to sign in page...
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    logout()
                                    navigate('/login', {
                                        replace: true,
                                        state: { successNotice: successMessage },
                                    })
                                }}
                                className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-primary-hover"
                            >
                                Back to Sign in
                            </button>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
                            {error && (
                                <div
                                    role="alert"
                                    className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-semibold text-red-600"
                                >
                                    <AlertTriangle size={15} className="shrink-0" />
                                    <span>{error}</span>
                                </div>
                            )}

                            {/* Token input (only if not logged in) */}
                            {!isLoggedIn && (
                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-text">
                                        Reset / Access Token <span className="text-muted font-normal">(optional if already logged in)</span>
                                    </label>
                                    <div className="relative">
                                        <KeyRound
                                            size={16}
                                            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                                        />
                                        <input
                                            type="text"
                                            value={token}
                                            onChange={(e) => setToken(e.target.value)}
                                            placeholder="Paste your reset token here (if provided)"
                                            disabled={loading}
                                            className="w-full rounded-lg border border-border bg-surface py-2.5 pl-10 pr-3 text-sm text-text placeholder:text-muted/70 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Old / Temporary Password */}
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-text">
                                    Current / Temporary Password <span className="text-primary">*</span>
                                </label>
                                <div className="relative">
                                    <Lock
                                        size={16}
                                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                                    />
                                    <input
                                        type={showOld ? 'text' : 'password'}
                                        value={oldPassword}
                                        onChange={(e) => setOldPassword(e.target.value)}
                                        placeholder="Enter your current or temporary password"
                                        disabled={loading}
                                        className="w-full rounded-lg border border-border bg-surface py-2.5 pl-10 pr-10 text-sm text-text placeholder:text-muted/70 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowOld((s) => !s)}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:text-text"
                                    >
                                        {showOld ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </div>
                            </div>

                            {/* New password */}
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-text">
                                    New Password <span className="text-primary">*</span>
                                </label>
                                <div className="relative">
                                    <Lock
                                        size={16}
                                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                                    />
                                    <input
                                        type={showNew ? 'text' : 'password'}
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        placeholder="At least 8 characters"
                                        disabled={loading}
                                        className="w-full rounded-lg border border-border bg-surface py-2.5 pl-10 pr-10 text-sm text-text placeholder:text-muted/70 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowNew((s) => !s)}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:text-text"
                                    >
                                        {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </div>
                            </div>

                            {/* Confirm password */}
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-text">
                                    Confirm New Password <span className="text-primary">*</span>
                                </label>
                                <div className="relative">
                                    <Lock
                                        size={16}
                                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                                    />
                                    <input
                                        type={showConfirm ? 'text' : 'password'}
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        placeholder="Re-enter your new password"
                                        disabled={loading}
                                        className="w-full rounded-lg border border-border bg-surface py-2.5 pl-10 pr-10 text-sm text-text placeholder:text-muted/70 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowConfirm((s) => !s)}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:text-text"
                                    >
                                        {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </div>
                            </div>

                            {/* Submit */}
                            <button
                                type="submit"
                                disabled={loading}
                                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-primary-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 size={16} className="animate-spin" />
                                        <span>{isLoggedIn ? 'Updating password...' : 'Resetting password...'}</span>
                                    </>
                                ) : (
                                    <span>{isLoggedIn ? 'Update Password' : 'Reset Password'}</span>
                                )}
                            </button>

                            <div className="text-center pt-2">
                                {isLoggedIn ? (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            logout()
                                            navigate('/login', { replace: true })
                                        }}
                                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-text transition"
                                    >
                                        <LogOut size={14} />
                                        <span>Sign out</span>
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => navigate('/login')}
                                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-text transition"
                                    >
                                        <ArrowLeft size={14} />
                                        <span>Back to Sign in</span>
                                    </button>
                                )}
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    )
}
