import { useNavigate } from 'react-router-dom'
import { ShieldAlert, LogOut, Home } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import skornetLogo from '../assets/skornet.jpeg'

export default function AccessDeniedPage() {
    const navigate = useNavigate()
    const { user, roleTitle, logout } = useAuth()

    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
            <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 shadow-sm text-center">
                <div className="mx-auto mb-6 flex h-20 items-center justify-center overflow-hidden">
                    <img
                        src={skornetLogo}
                        alt="Skornet Logo"
                        className="h-28 w-auto max-w-none object-contain"
                    />
                </div>

                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-danger-light text-danger">
                    <ShieldAlert size={32} strokeWidth={2.2} />
                </div>

                <h1 className="text-xl font-bold tracking-tight text-text">
                    403 • Access Denied
                </h1>

                <p className="mt-2 text-xs text-muted leading-relaxed">
                    You do not have administrative permission to access this module. If you believe this is a mistake, please reach out to your system administrator.
                </p>

                {user && (
                    <div className="mt-4 rounded-xl border border-border/80 bg-neutral-light/50 p-3 text-left">
                        <p className="text-[11px] font-semibold text-text truncate">
                            Signed in as: <span className="font-bold">{user.full_name || user.email}</span>
                        </p>
                        <p className="text-[10px] text-muted mt-0.5">
                            Assigned role: <span className="font-semibold text-primary uppercase">{roleTitle || user.role || 'User'}</span>
                        </p>
                    </div>
                )}

                <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                    <button
                        type="button"
                        onClick={() => navigate('/dashboard')}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-white shadow-2xs transition hover:bg-primary-hover active:scale-[0.98] cursor-pointer"
                    >
                        <Home size={14} />
                        <span>Go to Dashboard</span>
                    </button>

                    <button
                        type="button"
                        onClick={async () => {
                            await logout()
                            navigate('/login')
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-4 py-2.5 text-xs font-bold text-muted transition hover:bg-neutral-light hover:text-danger active:scale-[0.98] cursor-pointer"
                    >
                        <LogOut size={14} />
                        <span>Sign Out</span>
                    </button>
                </div>
            </div>
        </div>
    )
}

