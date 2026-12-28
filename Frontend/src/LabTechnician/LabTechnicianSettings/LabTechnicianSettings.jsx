import { useState } from "react";
import { Check, Settings } from "lucide-react";

const glassCardStyle = {
  boxShadow:
    "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 4px 14px -6px rgba(0, 135, 127, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
};

export default function LabTechnicianSettings() {
  const [labName, setLabName] = useState("Q Techx Hospital Diagnostics");
  const [autoReportCode, setAutoReportCode] = useState(true);
  const [saved, setSaved] = useState(false);

  const handleSave = (event) => {
    event.preventDefault();
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="animate-in fade-in space-y-5">
      <section
        className="rounded-[20px] border border-white/90 bg-white/95 p-5 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-6"
        style={glassCardStyle}
      >
        <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#dcf6f2] to-[#bcece5] text-[#00877F]">
            <Settings className="h-5 w-5" strokeWidth={2} />
          </span>
          <div>
            <h3 className="text-[15px] font-bold text-[#082B59]">Workspace Preferences</h3>
            <p className="text-xs text-slate-500">Initial local settings for the Laboratory & Diagnostics workspace.</p>
          </div>
        </div>

        <form className="space-y-4 max-w-xl" onSubmit={handleSave}>
          <label className="block text-xs font-semibold text-[#082B59]">
            Department Display Name
            <input
              className="mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-white px-3.5 text-sm text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
              onChange={(event) => setLabName(event.target.value)}
              value={labName}
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-[#082B59]/8 bg-[#f3f9fc]/70 p-4">
            <div>
              <p className="text-xs font-bold text-[#082B59]">Auto-generate sample IDs</p>
              <p className="mt-0.5 text-[11px] text-slate-500">Automatically assign sequential codes when creating new records.</p>
            </div>
            <input
              checked={autoReportCode}
              className="h-4 w-4 accent-[#00877F]"
              onChange={(event) => setAutoReportCode(event.target.checked)}
              type="checkbox"
            />
          </label>
          <div className="flex items-center gap-3 pt-2">
            <button
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-6 text-xs font-bold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389]"
              type="submit"
            >
              Save Changes
            </button>
            {saved && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00877F]">
                <Check className="h-4 w-4" /> Saved locally
              </span>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
