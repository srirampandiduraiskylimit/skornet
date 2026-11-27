import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import Navbar from '../components/Navbar'
import ChangePasswordModal from '../components/ChangePasswordModal'
import { PageHeaderProvider } from '../context/PageHeaderContext'

export default function MainLayout() {
    const [sidebarOpen, setSidebarOpen] = useState(false)

    const closeSidebar = () => setSidebarOpen(false)

    return (
        <PageHeaderProvider>
            <div className="fixed inset-0 flex overflow-hidden bg-background text-text">
                <Sidebar
                    open={sidebarOpen}
                    onClose={closeSidebar}
                />

                <div className="flex min-w-0 flex-1 flex-col h-full overflow-hidden lg:pl-64">
                    <Navbar onMenuClick={() => setSidebarOpen(true)} />

                    <main className="flex-1 overflow-y-auto p-4 pb-8 sm:p-6 sm:pb-10">
                        <Outlet />
                    </main>
                </div>

                <ChangePasswordModal />
            </div>
        </PageHeaderProvider>
    )
}