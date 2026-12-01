import { NavLink } from 'react-router-dom'
import {
    LayoutDashboard,
    Building2,
    Users,
    X,
    Wrench,
    Briefcase,
    ArrowRightLeft,
    ShieldCheck,
} from 'lucide-react'
import skornetLogo from '../assets/skornet.jpeg'
import { useAuth } from '../context/AuthContext'

interface SidebarProps {
    open: boolean
    onClose: () => void
}

export default function Sidebar({ open, onClose }: SidebarProps) {
    const { user, isOwner, isSuperAdmin, isAdmin } = useAuth()

    const menuItems = [
        { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
        ...(isSuperAdmin
            ? [
                  { name: 'Owners', path: '/owner', icon: Building2 },
                  { name: 'Users', path: '/users', icon: Users },
                  {
                      name: 'Super Admin Technicians',
                      path: '/super-admin/technicians',
                      icon: ShieldCheck,
                  },
              ]
            : []),
        { name: isOwner ? 'My Technicians' : 'Technicians', path: '/technician', icon: Wrench },
        { name: isOwner ? 'My Work Orders' : 'Work Orders', path: '/work', icon: Briefcase },
        { name: 'Transfer Work', path: '/transfers', icon: ArrowRightLeft },
    ]

    const roleDisplay = isSuperAdmin
        ? 'Super Admin'
        : isAdmin
          ? 'Admin'
          : isOwner
            ? 'Owner'
            : user?.role || 'User'

    return (
        <>
            {open && (
                <button
                    type="button"
                    aria-label="Close sidebar overlay"
                    onClick={onClose}
                    className="fixed inset-0 z-40 bg-black/40 transition-opacity lg:hidden"
                />
            )}

            <aside
                className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-surface shadow-xl transition-transform duration-300 ease-in-out lg:z-30 lg:shadow-none ${
                    open ? 'translate-x-0' : '-translate-x-full'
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
                        className="rounded-lg p-2 text-muted hover:bg-background hover:text-text transition cursor-pointer"
                    >
                        <X size={20} />
                    </button>
                </div>

                <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4">
                    {menuItems.map(({ name, path, icon: Icon }) => (
                        <NavLink
                            key={path}
                            to={path}
                            onClick={() => {
                                if (window.innerWidth < 1024) onClose()
                            }}
                            className={({ isActive }) =>
                                `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition ${
                                    isActive
                                        ? 'bg-primary text-white shadow-2xs'
                                        : 'text-muted hover:bg-background hover:text-primary'
                                }`
                            }
                        >
                            <Icon size={20} className="shrink-0" />
                            <span className="truncate">{name}</span>
                        </NavLink>
                    ))}
                </nav>

                <div className="shrink-0 border-t border-border p-3">
                    <div className="mb-2 flex items-center justify-between rounded-xl bg-neutral-light/60 px-3 py-2.5">
                        <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-text">
                                {user?.full_name || user?.fullName || 'User'}
                            </p>
                            <span className="mt-0.5 inline-block text-[10px] font-semibold uppercase tracking-wider text-primary">
                                {roleDisplay}
                            </span>
                        </div>
                    </div>
                    <div className="px-2 text-[10px] text-muted">Skornet © 2026</div>
                </div>
            </aside>
        </>
    )
}