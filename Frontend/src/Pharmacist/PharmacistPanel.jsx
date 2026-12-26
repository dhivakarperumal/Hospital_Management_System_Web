import { useState } from "react";
import { Outlet } from "react-router-dom";
import PharmacistHeader from "./components/PharmacistHeader";
import PharmacistSidebar from "./components/PharmacistSidebar";

const currentYear = new Date().getFullYear();

export default function PharmacistPanel() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-800">
      <PharmacistSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      {sidebarOpen && (
        <button
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <div className="min-h-screen lg:pl-[264px]">
        <PharmacistHeader onMenuClick={() => setSidebarOpen(true)} />
        <main className="mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
        <footer className="border-t border-slate-200/80 bg-white px-5 py-4 text-center text-xs text-slate-500">
          © {currentYear} Q Techx Hospital · Pharmacy workspace
        </footer>
      </div>
    </div>
  );
}
