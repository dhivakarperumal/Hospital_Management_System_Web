import { X } from "lucide-react";
import { createPortal } from "react-dom";

export default function FormModal({
  title,
  subtitle,
  kicker = "Pharmacy workspace",
  icon: Icon,
  footer,
  onClose,
  children,
  className = "max-w-3xl",
}) {
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#041730]/50 p-3 backdrop-blur-md sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="presentation"
    >
      <section
        aria-labelledby="pharmacist-form-title"
        aria-modal="true"
        className={`flex max-h-[calc(100vh-1.5rem)] w-full ${className} flex-col overflow-hidden rounded-[24px] border border-white/80 bg-white/92 ring-1 ring-white/50 backdrop-blur-xl sm:max-h-[calc(100vh-3rem)]`}
        role="dialog"
        style={{
          boxShadow:
            "0 30px 70px -20px rgba(4, 23, 48, 0.5), 0 12px 28px -14px rgba(0, 135, 127, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.9)",
        }}
      >
        {/* Fixed Blue-to-Teal Gradient Header */}
        <header
          className="relative shrink-0 overflow-hidden border-b border-white/15 px-5 py-4 sm:px-7 sm:py-5"
          style={{
            background: "linear-gradient(125deg, #082B59 0%, #0A5273 52%, #00877F 100%)",
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-14 h-36 w-52 rounded-full bg-white/10 blur-xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 right-16 h-28 w-44 rounded-full bg-[#5FE3D4]/20 blur-xl"
          />
          <div className="relative flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3.5">
              {Icon && (
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-[#8FF3E7] shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] backdrop-blur-md">
                  <Icon className="h-5 w-5" strokeWidth={2} />
                </span>
              )}
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7BE9DD]">
                  {kicker}
                </p>
                <h2
                  className="mt-0.5 truncate text-lg font-bold tracking-tight text-white sm:text-xl"
                  id="pharmacist-form-title"
                >
                  {title}
                </h2>
                {subtitle && (
                  <p className="mt-0.5 truncate text-xs text-white/75">{subtitle}</p>
                )}
              </div>
            </div>
            <button
              aria-label="Close modal"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-white/12 text-white backdrop-blur-md transition hover:bg-white/25 hover:text-white active:scale-95"
              onClick={onClose}
              type="button"
            >
              <X className="h-4 w-4" strokeWidth={2.25} />
            </button>
          </div>
        </header>

        {/* Scrollable Center Section */}
        <div className="min-h-0 flex-1 overflow-y-auto bg-gradient-to-br from-[#f2f7fd]/80 via-white/95 to-[#ebf9f6]/80">
          {children}
        </div>

        {/* Fixed Footer Section (optional) */}
        {footer && (
          <footer className="shrink-0 border-t border-[#082B59]/10 bg-white/92 px-5 py-3.5 shadow-[0_-8px_24px_-18px_rgba(8,43,89,0.22)] backdrop-blur-md sm:px-7">
            {footer}
          </footer>
        )}
      </section>
    </div>,
    document.body,
  );
}
