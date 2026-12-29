import { useState } from "react";
import { Outlet } from "react-router-dom";
import LabTechnicianHeader from "./LabTechnicianHeader";
import LabTechnicianSidebar from "./LabTechnicianSidebar";

const currentYear = new Date().getFullYear();

export default function LabTechnicianPanel() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#f4f7fb] text-slate-800">
      <LabTechnicianSidebar
        collapsed={sidebarCollapsed}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed((current) => !current)}
      />
      <div className={`flex min-h-screen flex-1 flex-col transition-all duration-300 ${sidebarCollapsed ? "lg:pl-20" : "lg:pl-80"}`}>
        <LabTechnicianHeader onMenuClick={() => setSidebarOpen(true)} />
        <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-24">
          <Outlet />
        </main>
        <footer className={`fixed bottom-0 left-0 right-0 z-20 border-t border-slate-200/80 bg-white px-5 py-4 text-center text-xs text-slate-500 transition-all duration-300 ${sidebarCollapsed ? "lg:left-20" : "lg:left-80"}`}>
          © {currentYear} Q Techx Hospital · Laboratory & Diagnostics workspace
        </footer>
      </div>
    </div>
  );
}
