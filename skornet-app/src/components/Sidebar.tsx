
import { NavLink } from 'react-router-dom'
import {
    LayoutDashboard,
    Building2,
    Users,
    X,
    Wrench,
    Briefcase,
    ArrowRightLeft,
    LogOut,
    ShieldCheck,
} from 'lucide-react'
import skornetLogo from '../assets/skornet.jpeg'
import { useAuth } from '../context/AuthContext'

interface SidebarProps {
    open: boolean
    onClose: () => void
}

export default function Sidebar({ open, onClose }: SidebarProps) {
    const { user, isOwner, isSuperAdmin, isAdmin, logout } = useAuth()

    const menuItems = [
        { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
        ...(isSuperAdmin
            ? [
                  { name: 'Owners', path: '/owner', icon: Building2 },
                  { name: 'Users', path: '/users', icon: Users },
                  { name: 'Super Admin Technicians', path: '/super-admin/technicians', icon: ShieldCheck },
              ]
            : []),
        { name: isOwner ? 'My Technicians' : 'Technicians', path: '/technician', icon: Wrench },
        { name: isOwner ? 'My Work Orders' : 'Work Orders', path: '/work', icon: Briefcase },
        { name: 'Transfer Work', path: '/transfers', icon: ArrowRightLeft },
    ]

    return (
        <>
            {open && (
                <button
                    aria-label="Close sidebar overlay"
                    onClick={onClose}
                    className="fixed inset-0 z-40 bg-black/40 lg:hidden"
                />
            )}

            <aside
                className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-surface transition-transform duration-300 lg:z-30 lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'
                    }`}
            >
                <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
                    <div className="flex h-14 items-center overflow-hidden">
                        <img
                            src={skornetLogo}
                            alt="Skornet logo"
                            className="h-28 w-auto max-w-none object-contain -ml-3"
                        />
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close sidebar"
                        className="rounded-lg p-2 text-muted hover:bg-background hover:text-text lg:hidden"
                    >
                        <X size={20} />
                    </button>
                </div>

                <nav className="flex-1 space-y-1 overflow-y-auto p-3">
                    {menuItems.map(({ name, path, icon: Icon }) => (
                        <NavLink
                            key={path}
                            to={path}
                            onClick={onClose}
                            className={({ isActive }) =>
                                `flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition ${isActive
                                    ? 'bg-primary text-white'
                                    : 'text-muted hover:bg-background hover:text-primary'
                                }`
                            }
                        >
                            <Icon size={20} />
                            <span>{name}</span>
                        </NavLink>
                    ))}
                </nav>

                <div className="shrink-0 border-t border-border p-3">
                    <div className="mb-2 flex items-center justify-between rounded-lg bg-neutral-light/50 px-2.5 py-2">
                        <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-text">
                                {user?.full_name || user?.fullName || 'User'}
                            </p>
                            <span className="inline-block text-[10px] font-semibold text-primary uppercase tracking-wider">
                                {isSuperAdmin ? 'Super Admin' : isAdmin ? 'Admin' : isOwner ? 'Owner' : (user?.role || 'User')}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={logout}
                            title="Sign out"
                            className="rounded-lg p-1.5 text-muted hover:bg-neutral-light hover:text-danger transition"
                        >
                            <LogOut size={16} />
                        </button>
                    </div>
                    <div className="px-2 text-[10px] text-muted">
                        Skornet © 2026
                    </div>
                </div>
            </aside>
        </>
    )
}
