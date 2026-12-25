import { Heart } from "lucide-react";

const Loader = ({ compact = false, message = "Preparing your portal" }) => {
  if (compact) {
    return (
      <div
        className="flex items-center justify-center gap-2.5 text-[#00877F]"
        role="status"
        aria-live="polite"
        aria-label="Loading"
      >
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#00A99D]/25 border-t-[#00A99D]" />
        <span className="text-sm font-semibold">Loading...</span>
      </div>
    );
  }

  return (
    <div
      className="font-portal fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-[#041730] px-6"
      role="status"
      aria-live="polite"
      aria-label="Loading Q Techx Hospital portal"
    >
      {/* Atmospheric medical grid & ambient glows */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#041730] via-[#062244] to-[#052940]" />
      <div className="pointer-events-none absolute inset-0 portal-cross-grid opacity-55" />
      <div className="pointer-events-none absolute -top-28 right-[-6%] h-[420px] w-[420px] rounded-full bg-[#00A99D]/20 blur-[110px]" />
      <div className="pointer-events-none absolute -bottom-28 left-[-6%] h-[380px] w-[380px] rounded-full bg-[#087EBD]/20 blur-[100px]" />

      {/* Frosted glass loader card */}
      <div className="relative z-10 flex w-full max-w-[340px] flex-col items-center overflow-hidden rounded-[26px] border border-white/20 bg-gradient-to-br from-white/[0.12] via-[#072346]/55 to-[#041730]/65 px-8 py-9 text-center shadow-[0_32px_80px_-20px_rgba(0,10,24,0.82)] ring-1 ring-inset ring-white/[0.12] backdrop-blur-2xl animate-portal-enter">
        {/* Specular cyan top highlight */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5FE3D4]/85 to-transparent" />
        <div className="pointer-events-none absolute -top-16 -right-16 h-40 w-40 rounded-full bg-[#35C9B9]/15 blur-3xl" />

        {/* Frosted glass logo badge matching Login & Register */}
        <div className="relative z-10 inline-flex items-center justify-center rounded-2xl border border-white/55 bg-white/45 px-5 py-2.5 shadow-[0_12px_32px_-12px_rgba(4,23,48,0.45)] ring-1 ring-inset ring-white/40 backdrop-blur-xl">
          <img
            src="/images/Q%20Techx%20Hospital%20Healthcare%20Logo.png"
            alt="Q Techx Hospital"
            className="h-12 w-auto object-contain"
          />
        </div>

        {/* Calm beating heart & animated ECG pulse monitor line */}
        <div className="relative z-10 mt-6 flex w-full flex-col items-center gap-2.5">
          <div className="relative flex h-11 w-11 items-center justify-center rounded-full border border-[#5FE3D4]/35 bg-[#00A99D]/15 shadow-[0_0_24px_rgba(53,201,185,0.28)] backdrop-blur-md">
            <span className="absolute inset-0 rounded-full bg-[#35C9B9]/15 blur-md" aria-hidden="true" />
            <Heart
              className="relative h-5 w-5 fill-[#35C9B9] text-[#5FE3D4] drop-shadow-[0_0_10px_rgba(95,227,212,0.65)] animate-portal-heartbeat"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>

          <svg
            viewBox="0 0 220 44"
            className="h-10 w-[210px] overflow-visible"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="portal-ecg-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#35C9B9" stopOpacity="0.2" />
                <stop offset="45%" stopColor="#5FE3D4" stopOpacity="1" />
                <stop offset="85%" stopColor="#40A9DD" stopOpacity="1" />
                <stop offset="100%" stopColor="#40A9DD" stopOpacity="0.2" />
              </linearGradient>
              <filter id="portal-ecg-glow" x="-10%" y="-40%" width="120%" height="180%">
                <feGaussianBlur stdDeviation="2.2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Subtle baseline track */}
            <path
              d="M4 24 H62 L72 24 L80 12 L90 36 L101 5 L112 38 L120 20 L127 24 H158 L166 19 L174 24 H216"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Animated glowing pulse sweep */}
            <path
              d="M4 24 H62 L72 24 L80 12 L90 36 L101 5 L112 38 L120 20 L127 24 H158 L166 19 L174 24 H216"
              pathLength="100"
              stroke="url(#portal-ecg-grad)"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              filter="url(#portal-ecg-glow)"
              className="animate-portal-ecg"
            />
          </svg>
        </div>

        {/* Status text */}
        <div className="relative z-10 mt-5 flex flex-col items-center gap-1">
          <div className="inline-flex items-center gap-2 text-sm font-semibold tracking-[0.01em] text-white/95">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#35C9B9] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#5FE3D4]" />
            </span>
            <span>{message}</span>
          </div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#9DC0DB]/85">
            Secure Healthcare Access
          </p>
        </div>
      </div>
    </div>
  );
};

export default Loader;
