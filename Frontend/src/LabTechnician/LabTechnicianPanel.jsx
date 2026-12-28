import { useState } from "react";
import { Outlet } from "react-router-dom";
import LabTechnicianHeader from "./LabTechnicianHeader";
import LabTechnicianSidebar from "./LabTechnicianSidebar";

const currentYear = new Date().getFullYear();

export default function LabTechnicianPanel() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#f4f7fb] text-slate-800">
      <LabTechnicianSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      {sidebarOpen && (
        <button
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          type="button"
        />
      )}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-[264px]">
        <LabTechnicianHeader onMenuClick={() => setSidebarOpen(true)} />
        <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-24">
          <Outlet />
        </main>
        <footer className="fixed bottom-0 left-0 right-0 z-20 border-t border-slate-200/80 bg-white px-5 py-4 text-center text-xs text-slate-500 lg:left-[264px]">
          © {currentYear} Q Techx Hospital · Laboratory & Diagnostics workspace
        </footer>
      </div>
    </div>
  );
}
