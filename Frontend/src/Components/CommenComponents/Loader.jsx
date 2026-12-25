import { HeartPulse } from "lucide-react";

const Loader = ({ compact = false }) => {
  if (compact) {
    return (
      <div className="flex items-center justify-center gap-2 text-[#087EBD]" role="status" aria-label="Loading">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#087EBD]/20 border-t-[#087EBD]" />
        <span className="text-sm font-semibold">Loading...</span>
      </div>
    );
  }

  return (
    <div className="font-portal fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-[#F5FAFC]">
      <div className="pointer-events-none absolute inset-0 portal-dot-grid" />
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[#087EBD]/10 blur-[90px]" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-[#00A99D]/10 blur-[90px]" />

      <div className="relative flex flex-col items-center text-center animate-portal-enter">
        <div className="rounded-2xl border border-white/70 bg-white px-5 py-3 shadow-[0_16px_40px_-18px_rgba(8,43,89,0.28)]">
          <img
            src="/images/Q%20Techx%20Hospital%20Healthcare%20Logo.png"
            alt="Q Techx Hospital"
            className="h-12 w-auto object-contain"
          />
        </div>

        <div className="relative mt-7 flex h-20 w-20 items-center justify-center">
          <span className="absolute inset-0 rounded-full border border-[#087EBD]/15" />
          <span className="absolute inset-1 rounded-full border-2 border-transparent border-t-[#00A99D] border-r-[#087EBD] animate-spin" />
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#082B59] to-[#00A99D] text-white shadow-lg shadow-[#087EBD]/20">
            <HeartPulse className="h-6 w-6" aria-hidden="true" />
          </div>
        </div>

        <p className="mt-4 text-sm font-bold tracking-wide text-[#082B59]">Preparing your portal</p>
        <div className="mt-2 flex items-center justify-center gap-1.5" aria-label="Loading">
          {[0, 1, 2].map((index) => (
            <span
              key={index}
              className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#00A99D]"
              style={{ animationDelay: `${index * 140}ms` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default Loader;