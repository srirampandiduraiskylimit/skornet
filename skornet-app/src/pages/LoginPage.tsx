
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
    CheckCircle2,
    Eye,
    EyeOff,
    Loader2,
    Lock,
    LogIn,
    User,
} from 'lucide-react'

import loginHero from '../assets/login.png'
import skornet from '../assets/skornet.jpeg'
import { useAuth } from '../context/AuthContext'

/* ------------------------------------------------------------------ */
/* Login page: 12-column grid, 6 columns image + 6 columns login form */
/* ------------------------------------------------------------------ */

const HERO_IMAGE = loginHero
const LOGO = skornet

type Credentials = {
    email: string
    password: string
    remember: boolean
}

type Errors = Partial<
    Record<'email' | 'password' | 'form', string>
>

const inputClass = (hasError?: string) =>
    `w-full rounded-lg border bg-surface py-2.5 pl-10 pr-3 text-sm text-text placeholder:text-muted/70 outline-none transition focus:ring-2 ${hasError
        ? 'border-primary-hover/60 focus:ring-primary-hover/20'
        : 'border-border focus:border-primary focus:ring-primary/20'
    }`

export default function LoginPage() {
    const navigate = useNavigate()
    const location = useLocation()
    const locationState = location.state as { successNotice?: string } | null
    const { user, login } = useAuth()

    const [successNotice, setSuccessNotice] = useState<string | null>(
        locationState?.successNotice || null,
    )

    useEffect(() => {
        if (locationState?.successNotice) {
            setSuccessNotice(locationState.successNotice)
        }
    }, [locationState?.successNotice])

    useEffect(() => {
        // If there is an incoming success notice (e.g. from password update or sign out),
        // stay on the login page so the user can enter their new password.
        if (locationState?.successNotice) {
            return
        }

        if (user) {
            if (user.must_change_password) {
                navigate('/change-password', { replace: true })
            } else {
                navigate('/dashboard', { replace: true })
            }
        }
    }, [user, navigate, locationState?.successNotice])

    const [form, setForm] = useState<Credentials>({
        email: '',
        password: '',
        remember: false,
    })

    const [errors, setErrors] = useState<Errors>({})
    const [showPassword, setShowPassword] = useState(false)
    const [loading, setLoading] = useState(false)

    const set = <K extends keyof Credentials>(
        key: K,
        value: Credentials[K],
    ) => {
        setForm((previous) => ({
            ...previous,
            [key]: value,
        }))

        if (key !== 'remember') {
            setErrors((previous) => ({
                ...previous,
                [key]: undefined,
                form: undefined,
            }))
        }
    }


    const submit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        setSuccessNotice(null)

        const found: Errors = {}

        if (!form.email.trim()) {
            found.email = 'Enter your email'
        }

        if (!form.password) {
            found.password = 'Enter your password'
        }

        setErrors(found)

        if (Object.keys(found).length > 0) return

        try {
            setLoading(true)

            const sessionUser = await login(
                form.email.trim(),
                form.password,
                form.remember,
            )

            if (sessionUser.must_change_password) {
                navigate('/change-password', { replace: true })
            } else {
                navigate('/dashboard', { replace: true })
            }
        } catch (error: unknown) {
            setErrors({
                form:
                    error instanceof Error
                        ? error.message
                        : 'Sign-in failed. Please try again.',
            })
        } finally {
            setLoading(false)
        }
    }


    return (
        <div className="grid min-h-screen grid-cols-12 bg-surface">
            {/* Left: Hero image */}
            <div className="relative col-span-12 hidden overflow-hidden bg-gradient-to-br from-[#2B2B2B] via-[#4A1D2E] to-[#18181B] lg:col-span-6 lg:block">
                <img
                    src={HERO_IMAGE}
                    alt=""
                    onError={(e) => {
                        e.currentTarget.style.display = 'none'
                    }}
                    className="absolute inset-0 h-full w-full object-cover"
                />

                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/20" />

                <div className="relative flex h-full flex-col justify-between p-10 text-white">
                    <div className="flex items-center gap-2.5">
                        {/* Add your brand icon here if needed. */}
                    </div>

                    <div className="max-w-md">
                        <h2 className="text-3xl font-bold leading-tight tracking-tight">
                            Manage owners, technicians and jobs in one place.
                        </h2>

                        <p className="mt-3 text-sm text-white/80">
                            Verify technicians, track availability and keep every job moving.
                        </p>
                    </div>
                </div>
            </div>

            {/* Right: Login form */}
            <div className="col-span-12 flex items-center justify-center px-5 py-10 sm:px-10 lg:col-span-6">
                <div className="w-full max-w-md rounded-2xl border border-border/80 bg-surface p-6 shadow-xs sm:p-8">
                    {/* Brand logo */}
                    <div className="mb-6 flex justify-center">
                        <div className="flex h-14 items-center justify-center overflow-hidden">
                            <img
                                src={LOGO}
                                alt="Skornet"
                                className="h-28 w-auto object-contain"
                            />
                        </div>
                    </div>

                    {/* Heading */}
                    <div className="text-center">
                        <h1 className="text-2xl font-bold tracking-tight text-text">
                            Welcome back
                        </h1>

                        <p className="mt-1 text-sm text-muted">
                            Sign in with your email and password.
                        </p>
                    </div>

                    <form
                        onSubmit={submit}
                        noValidate
                        className="mt-6 space-y-4"
                    >
                        {/* Success notice */}
                        {successNotice && (
                            <div
                                role="status"
                                className="flex items-center gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-semibold text-emerald-700"
                            >
                                <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
                                <span>{successNotice}</span>
                            </div>
                        )}

                        {/* API error */}
                        {errors.form && (
                            <div
                                role="alert"
                                aria-live="polite"
                                className="rounded-lg border border-primary-hover/30 bg-neutral-light px-3 py-2 text-xs font-semibold text-primary-hover"
                            >
                                {errors.form}
                            </div>
                        )}

                        {/* Email */}
                        <label className="block">
                            <span className="mb-1 block text-xs font-semibold text-text">
                                Email
                            </span>

                            <div className="relative">
                                <User
                                    size={16}
                                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                                />

                                <input
                                    type="text"
                                    name="email"
                                    className={inputClass(errors.email)}
                                    value={form.email}
                                    onChange={(e) =>
                                        set('email', e.target.value)
                                    }
                                    placeholder="Enter your email"
                                    autoComplete="email"
                                    autoCapitalize="none"
                                    autoFocus
                                    aria-invalid={Boolean(errors.email)}
                                    aria-describedby={
                                        errors.email
                                            ? 'email-error'
                                            : undefined
                                    }
                                    disabled={loading}
                                />
                            </div>

                            {errors.email && (
                                <span
                                    id="email-error"
                                    className="mt-1 block text-[11px] font-medium text-primary-hover"
                                >
                                    {errors.email}
                                </span>
                            )}
                        </label>

                        {/* Password */}
                        <label className="block">
                            <span className="mb-1 block text-xs font-semibold text-text">
                                Password
                            </span>

                            <div className="relative">
                                <Lock
                                    size={16}
                                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                                />

                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    name="password"
                                    className={`${inputClass(errors.password)} pr-10`}
                                    value={form.password}
                                    onChange={(e) =>
                                        set('password', e.target.value)
                                    }
                                    placeholder="Enter your password"
                                    autoComplete="current-password"
                                    aria-invalid={Boolean(errors.password)}
                                    aria-describedby={
                                        errors.password
                                            ? 'password-error'
                                            : undefined
                                    }
                                    disabled={loading}
                                />

                                <button
                                    type="button"
                                    onClick={() =>
                                        setShowPassword((previous) => !previous)
                                    }
                                    aria-label={
                                        showPassword
                                            ? 'Hide password'
                                            : 'Show password'
                                    }
                                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted transition hover:bg-neutral-light hover:text-text"
                                >
                                    {showPassword ? (
                                        <EyeOff size={16} />
                                    ) : (
                                        <Eye size={16} />
                                    )}
                                </button>
                            </div>

                            {errors.password && (
                                <span
                                    id="password-error"
                                    className="mt-1 block text-[11px] font-medium text-primary-hover"
                                >
                                    {errors.password}
                                </span>
                            )}
                        </label>

                        {/* Remember me + Forgot password */}
                        <div className="flex items-center justify-between">
                            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-text">
                                <input
                                    type="checkbox"
                                    name="remember"
                                    checked={form.remember}
                                    onChange={(e) =>
                                        set('remember', e.target.checked)
                                    }
                                    className="h-4 w-4 rounded border-border accent-primary"
                                    disabled={loading}
                                />

                                Remember me
                            </label>

                            <button
                                type="button"
                                onClick={() =>
                                    navigate('/forgot-password')
                                }
                                className="text-xs font-semibold text-primary underline-offset-2 transition hover:text-primary-hover hover:underline"
                            >
                                Forgot password?
                            </button>
                        </div>

                        {/* Submit */}
                        <button
                            type="submit"
                            disabled={loading}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-primary-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {loading ? (
                                <Loader2
                                    size={16}
                                    className="animate-spin"
                                />
                            ) : (
                                <LogIn size={16} />
                            )}

                            {loading ? 'Signing in…' : 'Sign in'}
                        </button>
                    </form>

                    {/* Registration */}
                    <div className="mt-6 border-t border-border/70 pt-4 text-center space-y-2">
                        <p className="text-xs text-muted">
                            New business partner?{' '}
                            <Link
                                to="/register"
                                className="font-bold text-primary underline-offset-2 hover:underline cursor-pointer"
                            >
                                Register as Owner
                            </Link>
                        </p>
                        <p className="text-xs text-muted">
                            Looking to join as technician?{' '}
                            <Link
                                to="/register-technician"
                                className="font-bold text-primary underline-offset-2 hover:underline cursor-pointer"
                            >
                                Register as Technician
                            </Link>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    )
}
