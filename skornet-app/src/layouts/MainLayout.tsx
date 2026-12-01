import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import Navbar from '../components/Navbar'
import ChangePasswordModal from '../components/ChangePasswordModal'
import { PageHeaderProvider } from '../context/PageHeaderContext'

export default function MainLayout() {
    const [sidebarOpen, setSidebarOpen] = useState(() =>
        typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
    )

    return (
        <PageHeaderProvider>
            <div className="fixed inset-0 flex overflow-hidden bg-background text-text">
                <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

                <div
                    className={`flex min-w-0 flex-1 flex-col h-full overflow-hidden transition-all duration-300 ease-in-out ${
                        sidebarOpen ? 'lg:pl-64' : 'lg:pl-0'
                    }`}
                >
                    <Navbar
                        onMenuClick={() => setSidebarOpen(true)}
                        showMenuButton={!sidebarOpen}
                    />

                    <main className="flex-1 overflow-y-auto [scrollbar-gutter:stable] pl-4 pr-1.5 py-5 sm:pl-6 sm:pr-2">
                        <Outlet />
                    </main>
                </div>

                <ChangePasswordModal />
            </div>
        </PageHeaderProvider>
    )
}