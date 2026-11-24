import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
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
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

interface ChangePasswordModalProps {
    forceOpen?: boolean
    onSuccess?: () => void
    onClose?: () => void
}

export default function ChangePasswordModal({
    forceOpen = false,
    onSuccess,
    onClose,
}: ChangePasswordModalProps) {
    const { user, token, resetPassword, logout } = useAuth()

    const [isOpen, setIsOpen] = useState(false)
    const [promptMessage, setPromptMessage] = useState(
        'Please change your temporary password to secure your account.',
    )
    const [oldPassword, setOldPassword] = useState('')
    const [newPassword, setNewPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [showOld, setShowOld] = useState(false)
    const [showNew, setShowNew] = useState(false)
    const [showConfirm, setShowConfirm] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)
    const [success, setSuccess] = useState(false)

    // Open if user must change password or if forceOpen is set
    useEffect(() => {
        if (forceOpen || user?.must_change_password) {
            setIsOpen(true)
        }
    }, [forceOpen, user?.must_change_password])

    // Listen to require-password-change event from axios interceptor
    useEffect(() => {
        const handlePasswordChangeRequired = (e: Event) => {
            const customEvent = e as CustomEvent<string>
            if (customEvent.detail) {
                setPromptMessage(customEvent.detail)
            }
            setIsOpen(true)
            setError(null)
        }

        window.addEventListener(
            'require-password-change',
            handlePasswordChangeRequired,
        )
        return () => {
            window.removeEventListener(
                'require-password-change',
                handlePasswordChangeRequired,
            )
        }
    }, [])

    if (!isOpen) return null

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

        const activeToken =
            token ||
            localStorage.getItem('access_token') ||
            sessionStorage.getItem('access_token')

        if (!activeToken) {
            setError('Authentication session not found. Please log in again.')
            return
        }

        try {
            setLoading(true)
            const res = await resetPassword({
                current_password: oldPassword,
                new_password: newPassword,
            }, activeToken)
            setPromptMessage(res?.message || 'Password changed successfully. Please log in again.')
            setSuccess(true)

            setTimeout(() => {
                setSuccess(false)
                setIsOpen(false)
                setOldPassword('')
                setNewPassword('')
                setConfirmPassword('')
                onSuccess?.()
                logout()
            }, 2000)
        } catch (err: unknown) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Failed to reset password. Please try again.',
            )
        } finally {
            setLoading(false)
        }
    }

    const handleCancel = () => {
        // If password change is mandatory, clicking close gives option to logout
        if (user?.must_change_password) {
            logout()
        } else {
            setIsOpen(false)
            if (onClose) onClose()
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border/80 bg-surface shadow-2xl">
                {/* Header */}
                <div className="border-b border-border/80 bg-neutral-light/30 px-6 py-5">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-light text-primary shadow-xs ring-1 ring-primary/20">
                            <KeyRound size={22} strokeWidth={2.4} />
                        </div>
                        <div>
                            <h2 className="text-base font-extrabold tracking-tight text-text sm:text-lg">
                                Change Temporary Password
                            </h2>
                            <p className="text-xs text-muted">
                                Required by security policy before proceeding
                            </p>
                        </div>
                    </div>
                </div>

                {/* Body */}
                <div className="p-6">
                    {success ? (
                        <div className="py-6 text-center space-y-3">
                            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
                                <CheckCircle2 size={32} />
                            </div>
                            <h3 className="text-base font-bold text-text">
                                Password Changed Successfully!
                            </h3>
                            <p className="text-xs font-semibold text-emerald-700">
                                {promptMessage || 'Password changed successfully. Please log in again.'}
                            </p>
                            <p className="text-[11px] text-muted">
                                Redirecting to sign in page...
                            </p>
                            <button
                                type="button"
                                onClick={() => logout()}
                                className="mt-2 inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-primary-hover"
                            >
                                Log in again
                            </button>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} noValidate className="space-y-4">
                            {/* Prompt notice */}
                            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700">
                                <ShieldAlert size={17} className="shrink-0 mt-0.5 text-amber-600" />
                                <span>{promptMessage}</span>
                            </div>

                            {/* Error alert */}
                            {error && (
                                <div
                                    role="alert"
                                    className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-semibold text-red-600"
                                >
                                    <AlertTriangle size={15} className="shrink-0" />
                                    <span>{error}</span>
                                </div>
                            )}

                            {/* Current / Temporary Password */}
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
                                        placeholder="Enter current or temporary password"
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

                            {/* New Password */}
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
                                        placeholder="Minimum 8 characters"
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

                            {/* Confirm Password */}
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

                            {/* Password requirements hint */}
                            <ul className="text-[11px] text-muted space-y-1 pl-1">
                                <li className="flex items-center gap-1.5">
                                    <span
                                        className={`h-1.5 w-1.5 rounded-full ${
                                            newPassword.length >= 8 ? 'bg-emerald-500' : 'bg-neutral/60'
                                        }`}
                                    />
                                    At least 8 characters
                                </li>
                                <li className="flex items-center gap-1.5">
                                    <span
                                        className={`h-1.5 w-1.5 rounded-full ${
                                            newPassword && newPassword === confirmPassword
                                                ? 'bg-emerald-500'
                                                : 'bg-neutral/60'
                                        }`}
                                    />
                                    Passwords must match
                                </li>
                            </ul>

                            {/* Footer Buttons */}
                            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                                <button
                                    type="button"
                                    onClick={handleCancel}
                                    disabled={loading}
                                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border px-4 py-2.5 text-xs font-semibold text-muted hover:text-text hover:bg-neutral-light transition active:scale-[0.98]"
                                >
                                    <LogOut size={14} />
                                    <span>{user?.must_change_password ? 'Log out' : 'Cancel'}</span>
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-primary-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    {loading ? (
                                        <>
                                            <Loader2 size={15} className="animate-spin" />
                                            <span>Updating password...</span>
                                        </>
                                    ) : (
                                        <span>Update Password</span>
                                    )}
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    )
}
