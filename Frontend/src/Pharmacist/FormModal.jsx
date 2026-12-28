import { X } from "lucide-react";
import { createPortal } from "react-dom";

export default function FormModal({ title, onClose, children, className = "max-w-3xl" }) {
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-labelledby="pharmacist-form-title"
        aria-modal="true"
        className={`my-auto max-h-[calc(100vh-1.5rem)] w-full ${className} overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20 sm:max-h-[calc(100vh-3rem)]`}
        role="dialog"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-5 py-4 backdrop-blur sm:px-7">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-teal-700">Pharmacy workspace</p>
            <h2 id="pharmacist-form-title" className="mt-1 text-lg font-bold text-slate-900">{title}</h2>
          </div>
          <button
            aria-label="Close form"
            className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
            onClick={onClose}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </section>
    </div>,
    document.body
  );
}
