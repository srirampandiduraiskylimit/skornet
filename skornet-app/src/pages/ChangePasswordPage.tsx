import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
    AlertTriangle,
    CheckCircle2,
    Eye,
    EyeOff,
    KeyRound,
    Loader2,
    Lock,
    LogOut,
    ShieldAlert,
    ShieldCheck,
} from 'lucide-react'

import loginHero from '../assets/login.png'
import skornet from '../assets/skornet.jpeg'
import { useAuth } from '../context/AuthContext'
import { clearAuthStorage } from '../services/axiosInstance'

export default function ChangePasswordPage() {
    const navigate = useNavigate()
    const { token: sessionToken, user, logout, changePassword } = useAuth()

    const [currentPassword, setCurrentPassword] = useState('')
    const [newPassword, setNewPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')

    const [showCurrent, setShowCurrent] = useState(false)
    const [showNew, setShowNew] = useState(false)
    const [showConfirm, setShowConfirm] = useState(false)

    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [successMessage, setSuccessMessage] = useState<string | null>(null)

    // Ensure user has an active temporary session
    useEffect(() => {
        const storedToken =
            sessionToken ||
            localStorage.getItem('access_token') ||
            sessionStorage.getItem('access_token')

        if (!storedToken && !user) {
            navigate('/login', {
                replace: true,
                state: {
                    successNotice:
                        'Please sign in with your temporary credentials first.',
                },
            })
        }
    }, [sessionToken, user, navigate])

    const handleSignOut = async () => {
        try {
            clearAuthStorage()
            await logout()
        } finally {
            navigate('/login', { replace: true })
        }
    }

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault()
        setError(null)

        if (!currentPassword.trim()) {
            setError('Please enter your current or temporary password.')
            return
        }

        if (!newPassword.trim()) {
            setError('Please enter a new password.')
            return
        }

        if (newPassword.length < 8) {
            setError('New password must be at least 8 characters long.')
            return
        }

        if (newPassword === currentPassword) {
            setError('Your new password must be different from your temporary password.')
            return
        }

        if (newPassword !== confirmPassword) {
            setError('Passwords do not match. Please re-enter your new password.')
            return
        }

        const activeToken =
            sessionToken ||
            localStorage.getItem('access_token') ||
            sessionStorage.getItem('access_token') ||
            undefined

        try {
            setLoading(true)

            const response = await changePassword(
                currentPassword.trim(),
                newPassword.trim(),
                activeToken,
            )

            const notice =
                response?.message ||
                'Password updated successfully! Please log in with your new password.'

            setSuccessMessage(notice)

            // Clear temporary authentication session completely so user logs in cleanly
            clearAuthStorage()
            window.dispatchEvent(new CustomEvent('auth:logout'))
            try {
                await logout()
            } catch {
                // Ignore API logout error as password is already changed
            }

            // Redirect user to login with success notice
            setTimeout(() => {
                navigate('/login', {
                    replace: true,
                    state: { successNotice: notice },
                })
            }, 1200)
        } catch (err: unknown) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Failed to update password. Please check your temporary password and try again.',
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="grid min-h-screen grid-cols-12 bg-surface">
            {/* Left: Hero Image Branding */}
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
                        <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md">
                            <ShieldAlert size={15} className="text-amber-400" />
                            <span>First-Time Account Activation</span>
                        </div>
                        <h2 className="text-3xl font-bold leading-tight tracking-tight">
                            Set up your permanent account password.
                        </h2>
                        <p className="mt-3 text-sm text-white/80">
                            Your account is protected. Create a strong permanent password to access your dashboard, manage technicians, and oversee jobs.
                        </p>
                    </div>
                </div>
            </div>

            {/* Right: Change Password Form */}
            <div className="col-span-12 flex items-center justify-center px-5 py-10 sm:px-10 lg:col-span-6">
                <div className="w-full max-w-md rounded-2xl border border-border/80 bg-surface p-6 shadow-xs sm:p-8">
                    {/* Brand Logo */}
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
                            Change Temporary Password
                        </h1>
                        <p className="mt-1 text-sm text-muted">
                            Please set your new permanent password to complete sign-in.
                        </p>
                    </div>

                    {/* Success Notice */}
                    {successMessage ? (
                        <div className="mt-6 space-y-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-600">
                                <CheckCircle2 size={28} />
                            </div>
                            <h3 className="text-base font-bold text-text">
                                Password Updated Successfully!
                            </h3>
                            <p className="text-sm font-semibold text-emerald-700">
                                {successMessage}
                            </p>
                            <p className="text-xs text-muted">
                                Redirecting to sign in page...
                            </p>
                            <button
                                type="button"
                                onClick={() =>
                                    navigate('/login', {
                                        replace: true,
                                        state: { successNotice: successMessage },
                                    })
                                }
                                className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-primary-hover"
                            >
                                Continue to Sign In
                            </button>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
                            {/* Error Alert */}
                            {error && (
                                <div
                                    role="alert"
                                    className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-semibold text-red-600"
                                >
                                    <AlertTriangle size={15} className="shrink-0" />
                                    <span>{error}</span>
                                </div>
                            )}

                            {/* Temporary / Current Password */}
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
                                        type={showCurrent ? 'text' : 'password'}
                                        value={currentPassword}
                                        onChange={(e) => setCurrentPassword(e.target.value)}
                                        placeholder="Enter your temporary password"
                                        disabled={loading}
                                        autoFocus
                                        className="w-full rounded-lg border border-border bg-surface py-2.5 pl-10 pr-10 text-sm text-text placeholder:text-muted/70 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowCurrent((s) => !s)}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:text-text"
                                        aria-label={showCurrent ? 'Hide password' : 'Show password'}
                                    >
                                        {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </div>
                            </div>

                            {/* New Password */}
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-text">
                                    New Password <span className="text-primary">*</span>
                                </label>
                                <div className="relative">
                                    <KeyRound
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
                                        aria-label={showNew ? 'Hide password' : 'Show password'}
                                    >
                                        {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </div>
                                <span className="mt-1 block text-[11px] text-muted">
                                    Must contain a minimum of 8 characters.
                                </span>
                            </div>

                            {/* Confirm New Password */}
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-text">
                                    Confirm New Password <span className="text-primary">*</span>
                                </label>
                                <div className="relative">
                                    <ShieldCheck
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
                                        aria-label={showConfirm ? 'Hide password' : 'Show password'}
                                    >
                                        {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </div>
                            </div>

                            {/* Submit Button */}
                            <button
                                type="submit"
                                disabled={loading}
                                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-primary-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 size={16} className="animate-spin" />
                                        <span>Updating Password...</span>
                                    </>
                                ) : (
                                    <span>Update Password & Continue</span>
                                )}
                            </button>

                            {/* Cancel / Sign out */}
                            <div className="pt-2 text-center">
                                <button
                                    type="button"
                                    onClick={handleSignOut}
                                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-text transition"
                                >
                                    <LogOut size={14} />
                                    <span>Cancel & Sign Out</span>
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    )
}
