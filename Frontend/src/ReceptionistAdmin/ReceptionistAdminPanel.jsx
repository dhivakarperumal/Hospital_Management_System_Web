import { useState, useEffect } from "react";
import { Outlet } from "react-router-dom";
import ReceptionistSidebar from "./ReceptionistSidebar";
import ReceptionistHeader from "./ReceptionistHeader";

const CURRENT_YEAR = new Date().getFullYear();

const ReceptionistAdminPanel = () => {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [isLargeScreen, setIsLargeScreen] = useState(
        window.innerWidth >= 1024
    );

    useEffect(() => {
        const handleResize = () => {
            const isLg = window.innerWidth >= 1024;
            setIsLargeScreen(isLg);
            if (isLg) setSidebarOpen(false);
        };

        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    return (
        <div className="admin-root flex min-h-screen bg-[var(--color-background)] text-[var(--color-text)]">

            {/* Sidebar */}
            <ReceptionistSidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
                collapsed={sidebarCollapsed}
                onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
            />

            {/* Main Content */}
            <div
                className={`
          flex flex-col flex-1 min-w-0 min-h-screen
          transition-all duration-300 ease-in-out
          ${isLargeScreen ? (sidebarCollapsed ? "lg:ml-20" : "lg:ml-80") : ""}
        `}
            >
                {/* Header */}
                <ReceptionistHeader onMenuClick={() => setSidebarOpen(true)} />

                {/* Page Content */}
                <main className="flex-1 p-4 sm:p-5 lg:p-6 overflow-y-auto">
                    <div className="glass-container">
                        <Outlet />
                    </div>
                </main>

                {/* Footer */}
                <footer className="glass-footer mt-10 border-t border-[var(--color-border)] bg-[var(--color-surface)]/90 px-4 py-4 text-center text-xs font-medium text-[var(--color-text-secondary)]">
                    © {CURRENT_YEAR} Q-Techx Solutions. All rights reserved.
                </footer>

            </div>
        </div>
    );
};

export default ReceptionistAdminPanel;
