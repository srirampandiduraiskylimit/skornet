
import { Bell, Menu, Search, LogOut } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { initials } from '../utils/owner.shared'

interface NavbarProps {
    onMenuClick: () => void
}

const pageTitles: Record<string, string> = {
    '/dashboard': 'Dashboard',
    '/owner': 'Owner Details',
    '/users': 'User Management',
    '/technician': 'Technicians',
    '/work': 'Work Orders',
    '/transfers': 'Transfer Work',
    '/transfer-work': 'Transfer Work',
}

export default function Navbar({ onMenuClick }: NavbarProps) {
    const { pathname } = useLocation()
    const { user, isOwner, isSuperAdmin, isAdmin, roleTitle, logout } = useAuth()
    const title = isOwner
        ? (pathname === '/dashboard'
            ? 'Owner Dashboard'
            : pathname === '/owner'
                ? 'My Business Details'
                : pathname === '/technician'
                    ? 'My Technicians'
                    : pathname === '/work'
                        ? 'My Work Orders'
                        : pathname === '/transfers' || pathname === '/transfer-work'
                            ? 'Transfer Work'
                            : pageTitles[pathname] ?? 'Skornet')
        : pageTitles[pathname] ?? 'Skornet'

    const displayName = user?.full_name || user?.fullName || 'User'
    const roleLabel =
        roleTitle ||
        (isSuperAdmin
            ? 'Platform Admin'
            : isAdmin
                ? 'Admin'
                : isOwner
                    ? 'Owner'
                    : user?.role
                        ? user.role.charAt(0).toUpperCase() + user.role.slice(1)
                        : 'User')

    return (
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-border bg-surface px-4 sm:px-6">
            <div className="flex items-center gap-3">
                <button
                    type="button"
                    onClick={onMenuClick}
                    aria-label="Open sidebar"
                    className="rounded-lg p-2 hover:bg-background lg:hidden"
                >
                    <Menu size={22} />
                </button>

                <h2 className="text-lg font-semibold text-text">{title}</h2>
            </div>

            <div className="flex items-center gap-3">
                <button
                    type="button"
                    aria-label="Search"
                    className="rounded-lg p-2 text-muted hover:bg-background"
                >
                    <Search size={20} />
                </button>

                <button
                    type="button"
                    aria-label="Notifications"
                    className="rounded-lg p-2 text-muted hover:bg-background"
                >
                    <Bell size={20} />
                </button>

                <div className="hidden sm:flex flex-col items-end">
                    <span className="text-xs font-bold text-text leading-tight">
                        {displayName}
                    </span>
                    <span className="text-[10px] font-semibold text-muted">
                        {roleLabel}
                    </span>
                </div>

                <div
                    title={displayName}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-primary font-bold text-white shadow-2xs"
                >
                    {displayName ? initials(displayName) : 'U'}
                </div>

                <button
                    type="button"
                    onClick={logout}
                    title="Sign out"
                    aria-label="Sign out"
                    className="rounded-lg p-2 text-muted hover:bg-neutral-light hover:text-danger transition"
                >
                    <LogOut size={18} />
                </button>
            </div>
        </header>
    )
}
