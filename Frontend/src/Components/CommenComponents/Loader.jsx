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
    <div className="font-portal fixed inset-0 z-[9999] flex items-center justify-center bg-white">
      <div className="relative flex min-w-[240px] flex-col items-center rounded-[28px] border border-[#E3EDF3] bg-white px-10 py-9 text-center shadow-[0_24px_70px_-32px_rgba(8,43,89,0.28)] animate-portal-enter">
        <div className="flex h-[68px] items-center justify-center">
          <img
            src="/images/Q%20Techx%20Hospital%20Healthcare%20Logo.png"
            alt="Q Techx Hospital"
            className="h-14 w-auto object-contain"
          />
        </div>

        <div className="mt-5 flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-[#DDEEF1] border-t-[#00A99D] animate-spin">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EAF7F5] text-[#00877F]">
            <HeartPulse className="h-4 w-4" aria-hidden="true" />
          </div>
        </div>

        <p className="mt-4 text-sm font-semibold text-[#082B59]">Loading portal</p>
      </div>
    </div>
  );
};

export default Loader;