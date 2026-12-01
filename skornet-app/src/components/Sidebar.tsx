import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import {
    LayoutDashboard,
    Building2,
    Users,
    Wrench,
    Briefcase,
    ArrowRightLeft,
    ShieldCheck,
    PanelLeft,
} from 'lucide-react'
import skornetLogo from '../assets/skornet.jpeg'
import { useAuth } from '../context/AuthContext'

interface SidebarProps {
    open: boolean
    onClose: () => void
    onCollapseChange?: (collapsed: boolean) => void
}

export default function Sidebar({ open, onClose, onCollapseChange }: SidebarProps) {
    const { user, isOwner, isSuperAdmin, isAdmin } = useAuth()
    const [collapsed, setCollapsed] = useState(false)

    useEffect(() => {
        if (!open) {
            setCollapsed(false)
            onCollapseChange?.(false)
        }
    }, [open, onCollapseChange])
    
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

    const displayName = user?.full_name || user?.fullName || 'User'
    const roleDisplay = isSuperAdmin
        ? 'SUPER ADMIN'
        : isAdmin
          ? 'ADMIN'
          : isOwner
            ? 'OWNER'
            : (user?.role || 'USER').toUpperCase()

    const avatarInitials =
        displayName
            .trim()
            .split(/\s+/)
            .map((part) => part[0])
            .join('')
            .slice(0, 2)
            .toUpperCase() || 'U'

    const handleCollapseClick = () => {
        if (window.innerWidth < 1024) {
            onClose()
            return
        }
        setCollapsed((prev) => {
            const next = !prev
            onCollapseChange?.(next)
            return next
        })
    }

    const sidebarContent = (
        <aside
            className={`flex h-full flex-col justify-between border-r border-border bg-surface transition-all duration-200 ease-in-out select-none shrink-0 ${
                collapsed ? 'w-16' : 'w-64'
            }`}
        >
            {/* Top: Brand + Collapse Toggle */}
            <div className="flex min-h-0 flex-1 flex-col">
                <div
                    className={`flex h-16 shrink-0 items-center border-b border-border/80 ${
                        collapsed ? 'justify-center px-2' : 'justify-between px-3'
                    }`}
                >
                    {!collapsed && (
                        <div className="flex h-12 min-w-0 items-center overflow-hidden">
                            <img
                                src={skornetLogo}
                                alt="Skornet logo"
                                className="h-24 w-auto max-w-none object-contain -ml-2"
                            />
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={handleCollapseClick}
                        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-neutral-light hover:text-text transition cursor-pointer"
                    >
                        <PanelLeft
                            size={16}
                            className={`transition-transform duration-200 ${
                                collapsed ? 'rotate-180' : ''
                            }`}
                        />
                    </button>
                </div>

                {/* Navigation Links */}
                <nav className="flex-1 overflow-y-auto px-2 py-3">
                    {!collapsed && (
                        <p className="px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted">
                            Platform
                        </p>
                    )}

                    <div className="space-y-1">
                        {menuItems.map(({ name, path, icon: Icon }) => (
                            <NavLink
                                key={path}
                                to={path}
                                title={collapsed ? name : undefined}
                                onClick={() => {
                                    if (window.innerWidth < 1024) onClose()
                                }}
                                className={({ isActive }) =>
                                    `group flex items-center rounded-xl py-2.5 text-xs font-semibold transition ${
                                        collapsed ? 'justify-center px-2' : 'gap-3 px-3'
                                    } ${
                                        isActive
                                            ? 'bg-primary text-white font-bold shadow-2xs'
                                            : 'text-text/85 hover:bg-neutral-light hover:text-primary'
                                    }`
                                }
                            >
                                {({ isActive }) => (
                                    <>
                                        <Icon
                                            size={17}
                                            className={`shrink-0 ${
                                                isActive
                                                    ? 'text-white'
                                                    : 'text-muted group-hover:text-primary'
                                            }`}
                                        />
                                        {!collapsed && <span className="truncate">{name}</span>}
                                    </>
                                )}
                            </NavLink>
                        ))}
                    </div>
                </nav>
            </div>

            {/* Bottom: User Footer */}
            <div className="shrink-0 border-t border-border/80 p-2">
                <div
                    title={collapsed ? `${displayName} (${roleDisplay})` : undefined}
                    className={`flex items-center rounded-xl ${
                        collapsed
                            ? 'justify-center p-1.5'
                            : 'gap-2.5 bg-neutral-light/60 px-3 py-2'
                    }`}
                >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-light text-xs font-extrabold text-primary ring-1 ring-primary/20">
                        {avatarInitials}
                    </span>
                    {!collapsed && (
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-text">{displayName}</p>
                            <span className="block truncate text-[10px] font-semibold uppercase tracking-wider text-primary">
                                {roleDisplay}
                            </span>
                        </div>
                    )}
                </div>
                {!collapsed && (
                    <div className="mt-1.5 px-1 text-[10px] text-muted">Skornet © 2026</div>
                )}
            </div>
        </aside>
    )

    if (!open) return null

    return (
        <>
            {/* Mobile Drawer */}
            <div className="fixed inset-0 z-50 flex lg:hidden">
                <button
                    type="button"
                    aria-label="Close sidebar overlay"
                    onClick={onClose}
                    className="fixed inset-0 bg-black/40 transition-opacity"
                />
                <div className="relative z-10 h-full">{sidebarContent}</div>
            </div>

            {/* Desktop Layout Rail */}
            <div className="hidden lg:block h-screen sticky top-0 shrink-0">
                {sidebarContent}
            </div>
        </>
    )
}