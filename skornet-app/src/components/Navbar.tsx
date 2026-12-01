import { Bell, Menu, Search, LogOut } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { usePageHeader } from '../context/PageHeaderContext'
import { initials } from '../utils/owner.shared'

interface NavbarProps {
    onMenuClick: () => void
    showMenuButton?: boolean
}

interface RouteMeta {
    title: string
    subtitle: string
}

const defaultRouteMeta: Record<string, RouteMeta> = {
    '/dashboard': {
        title: 'Dashboard Overview',
        subtitle: 'Welcome back! Here is what is happening across the platform.',
    },
    '/owner': {
        title: 'Owner Management',
        subtitle: 'Business owners, registration profiles, tax compliance, and platform account status.',
    },
    '/owner/new': {
        title: 'Create Business Owner',
        subtitle: 'Register a new business owner profile and platform administrator account.',
    },
    '/users': {
        title: 'User Management',
        subtitle: 'View and manage platform accounts, role assignments, and authentication status.',
    },
    '/super-admin/technicians': {
        title: 'Super Admin Technicians',
        subtitle: 'System-wide directory of all field technicians across all owners and organizations.',
    },
    '/technician': {
        title: 'Field Technicians',
        subtitle: 'Registered field service technicians, trade specializations, and availability.',
    },
    '/technician/new': {
        title: 'Register Field Technician',
        subtitle: 'Complete user account credentials, employment details, trade skills, and service coverage.',
    },
    '/super-admin/technicians/new': {
        title: 'Register Field Technician',
        subtitle: 'Complete user account credentials, employment details, trade skills, and service coverage.',
    },
    '/work': {
        title: 'Work Orders',
        subtitle: 'Live service requests, dispatch status, scheduling, and technician assignments.',
    },
    '/work/new': {
        title: 'Create New Work Order',
        subtitle: 'Create and schedule a new customer service request or field dispatch.',
    },
    '/transfers': {
        title: 'Transfer Work Orders',
        subtitle: 'Accept or reject service requests transferred between business owners.',
    },
    '/transfer-work': {
        title: 'Transfer Work Orders',
        subtitle: 'Accept or reject service requests transferred between business owners.',
    },
}

export default function Navbar({ onMenuClick, showMenuButton = true }: NavbarProps) {
    const { pathname } = useLocation()
    const { user, isOwner, isSuperAdmin, isAdmin, roleTitle, logout } = useAuth()
    const pageHeader = usePageHeader()

    const fallback = defaultRouteMeta[pathname] ?? { title: 'Skornet', subtitle: '' }

    const ownerTitleOverride = isOwner
        ? pathname === '/dashboard'
            ? 'Owner Dashboard'
            : pathname === '/owner'
              ? 'My Business Details'
              : pathname === '/technician'
                ? 'My Technicians'
                : pathname === '/work'
                  ? 'My Work Orders'
                  : undefined
        : undefined

    const title = pageHeader.title ?? ownerTitleOverride ?? fallback.title
    const subtitle = pageHeader.subtitle ?? fallback.subtitle

    const displayName = user?.full_name || user?.fullName || 'User'
    const roleLabel = isSuperAdmin
        ? 'Super Admin'
        : isAdmin
          ? 'Admin'
          : isOwner
            ? 'Owner'
            : roleTitle ||
              (user?.role
                  ? user.role.charAt(0).toUpperCase() + user.role.slice(1)
                  : 'User')

    return (
        <header className="sticky top-0 z-30 flex min-h-16 shrink-0 items-center justify-between gap-4 border-b border-border bg-surface px-4 py-2.5 sm:px-6">
            {/* Left: Mobile Menu + Page Title & Subtitle */}
            <div className="flex min-w-0 flex-1 items-center gap-3">
                {showMenuButton && (
            <button
               type="button"
               onClick={onMenuClick}
               aria-label="Open sidebar"
               className="rounded-lg p-2 text-muted hover:bg-neutral-light hover:text-text transition cursor-pointer"
            >
               <Menu size={20} />
            </button>
            )}

                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2.5">
                        <h1 className="truncate text-base font-bold text-text sm:text-lg leading-tight">
                            {title}
                        </h1>
                        {pageHeader.badge && (
                            <div className="shrink-0">{pageHeader.badge}</div>
                        )}
                    </div>
                    {subtitle && (
                        <p className="mt-0.5 hidden truncate text-xs text-muted md:block">
                            {subtitle}
                        </p>
                    )}
                </div>
            </div>

            {/* Right: Page Actions + Search + Bell + Profile + Logout */}
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                {pageHeader.actions && (
                    <>
                        <div className="flex items-center gap-2">
                            {pageHeader.actions}
                        </div>
                        <div className="hidden h-6 w-px bg-border sm:block" />
                    </>
                )}

                <button
                    type="button"
                    aria-label="Search"
                    title="Search"
                    className="rounded-lg p-2 text-muted hover:bg-background hover:text-text transition"
                >
                    <Search size={19} />
                </button>

                <button
                    type="button"
                    aria-label="Notifications"
                    title="Notifications"
                    className="rounded-lg p-2 text-muted hover:bg-background hover:text-text transition"
                >
                    <Bell size={19} />
                </button>

                <div className="hidden sm:flex flex-col items-end">
                    <span className="text-xs font-bold text-text leading-tight">
                        {displayName}
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-primary">
                        {roleLabel}
                    </span>
                </div>

                <div
                    title={`${displayName} (${roleLabel})`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white shadow-2xs"
                >
                    {displayName ? initials(displayName) : 'U'}
                </div>

                <button
                    type="button"
                    onClick={logout}
                    title="Sign out"
                    aria-label="Sign out"
                    className="rounded-lg p-2 text-muted hover:bg-danger-light hover:text-danger transition"
                >
                    <LogOut size={18} />
                </button>
            </div>
        </header>
    )
}