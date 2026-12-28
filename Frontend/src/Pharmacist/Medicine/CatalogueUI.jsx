import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDownRight, Check, ChevronDown, Trash2, TrendingUp } from "lucide-react";
import { resolveMediaUrl } from "../../utils/media";

const metricTones = {
  teal: {
    cardBg: "linear-gradient(135deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.9) 55%, rgba(204,244,237,0.52) 100%)",
    cardShadow: "0 14px 32px -18px rgba(0, 135, 127, 0.28), 0 4px 14px -6px rgba(8, 43, 89, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
    ring: "ring-[#00A99D]/20",
    iconWrap: "bg-gradient-to-br from-[#e2faf5] to-[#b8ece3] text-[#00877F] shadow-[0_8px_16px_-8px_rgba(0,135,127,0.45),inset_0_1px_0_rgba(255,255,255,0.95)]",
    footer: "text-[#00877F]",
    waveOuter: "rgba(153, 230, 219, 0.42)",
    waveInner: "rgba(193, 240, 232, 0.58)",
  },
  blue: {
    cardBg: "linear-gradient(135deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.9) 55%, rgba(212,231,255,0.56) 100%)",
    cardShadow: "0 14px 32px -18px rgba(8, 43, 89, 0.26), 0 4px 14px -6px rgba(8, 43, 89, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
    ring: "ring-[#082B59]/15",
    iconWrap: "bg-gradient-to-br from-[#e6f0ff] to-[#c4dcff] text-[#082B59] shadow-[0_8px_16px_-8px_rgba(8,43,89,0.4),inset_0_1px_0_rgba(255,255,255,0.95)]",
    footer: "text-[#082B59]",
    waveOuter: "rgba(166, 203, 255, 0.42)",
    waveInner: "rgba(202, 224, 255, 0.58)",
  },
  cyan: {
    cardBg: "linear-gradient(135deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.9) 55%, rgba(209,240,247,0.56) 100%)",
    cardShadow: "0 14px 32px -18px rgba(8, 126, 189, 0.24), 0 4px 14px -6px rgba(8, 43, 89, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
    ring: "ring-[#087EBD]/20",
    iconWrap: "bg-gradient-to-br from-[#e3f5fc] to-[#bce4f5] text-[#087EBD] shadow-[0_8px_16px_-8px_rgba(8,126,189,0.4),inset_0_1px_0_rgba(255,255,255,0.95)]",
    footer: "text-[#087EBD]",
    waveOuter: "rgba(165, 218, 240, 0.44)",
    waveInner: "rgba(200, 234, 247, 0.58)",
  },
  navyTeal: {
    cardBg: "linear-gradient(135deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.9) 55%, rgba(214,234,244,0.56) 100%)",
    cardShadow: "0 14px 32px -18px rgba(8, 43, 89, 0.24), 0 4px 14px -6px rgba(0, 135, 127, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
    ring: "ring-[#082B59]/15",
    iconWrap: "bg-gradient-to-br from-[#e0f2f2] to-[#c5dfef] text-[#082B59] shadow-[0_8px_16px_-8px_rgba(8,43,89,0.38),inset_0_1px_0_rgba(255,255,255,0.95)]",
    footer: "text-[#00877F]",
    waveOuter: "rgba(154, 206, 224, 0.42)",
    waveInner: "rgba(192, 227, 236, 0.58)",
  },
};

export function GlassMetric({ label, value, trend, icon: Icon, tone = "teal", direction = "up" }) {
  const style = metricTones[tone] || metricTones.teal;
  const TrendIcon = direction === "down" ? ArrowDownRight : TrendingUp;

  return (
    <div
      className={`group relative overflow-hidden rounded-[20px] border border-white/90 ring-1 ${style.ring} backdrop-blur-md transition duration-200 hover:-translate-y-0.5`}
      style={{ background: style.cardBg, boxShadow: style.cardShadow }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(125deg,rgba(255,255,255,0.85)_0%,rgba(255,255,255,0.18)_42%,rgba(255,255,255,0)_70%)]"
      />
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 h-full w-full"
        preserveAspectRatio="none"
        viewBox="0 0 320 156"
      >
        <path
          d="M198 156 C206 106, 252 68, 320 62 L320 156 Z"
          fill={style.waveOuter}
          stroke="rgba(255,255,255,0.65)"
          strokeWidth="1.2"
        />
        <path
          d="M226 156 C236 112, 272 84, 320 80 L320 156 Z"
          fill={style.waveInner}
          stroke="rgba(255,255,255,0.55)"
          strokeWidth="1"
        />
        <path
          d="M192 156 C220 112, 266 96, 320 100 L320 156 Z"
          fill="rgba(255,255,255,0.22)"
        />
      </svg>

      <div className="relative px-5 pb-3.5 pt-5">
        <div className="flex items-center gap-4">
          <span
            className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] border border-white/90 ${style.iconWrap}`}
          >
            <Icon className="h-7 w-7" strokeWidth={2} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold leading-tight text-slate-600">{label}</p>
            <p className="mt-1.5 text-3xl font-extrabold leading-none tracking-tight text-[#082B59]">{value}</p>
          </div>
        </div>

        <div className="mt-4 border-t border-slate-200/60 pt-2.5">
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${style.footer}`}>
            <TrendIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} />
            <span>{trend}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

export function RecordStatusBadge({ status }) {
  const isActive = status === "active";
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold ${
        isActive ? "bg-[#e0f7ee] text-[#0f7a4f]" : "bg-slate-100 text-slate-600"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${isActive ? "bg-[#16a36a]" : "bg-slate-400"}`} />
      {isActive ? "Active" : "Inactive"}
    </span>
  );
}

export function RecordThumbnail({ image, alt = "", icon: Icon }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/80 bg-gradient-to-br from-[#e2faf5] to-[#c7f0e9] text-[#00877F] shadow-[0_4px_10px_-6px_rgba(0,135,127,0.35)]">
      {image ? (
        <img alt={alt} className="h-full w-full object-cover" src={resolveMediaUrl(image)} />
      ) : (
        <Icon className="h-5 w-5" strokeWidth={2} />
      )}
    </span>
  );
}

export function CustomFilterSelect({ label, value, options, onChange, icon: Icon }) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const selectedOption = options.find((option) => option.value === value) || options[0];

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (!containerRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  return (
    <div className="relative flex shrink-0 flex-col gap-1.5 text-xs font-semibold text-[#082B59]" ref={containerRef}>
      <span className="inline-flex items-center gap-1.5 px-1">
        {Icon && <Icon className="h-3.5 w-3.5 text-[#00877F]" strokeWidth={2} />}
        <span>{label}</span>
      </span>
      <button
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label={label}
        className={`flex h-10 min-w-[160px] max-w-[240px] cursor-pointer items-center justify-between gap-2.5 rounded-full border bg-white/95 pl-4 pr-3.5 text-xs font-semibold text-[#082B59] shadow-[0_2px_8px_-4px_rgba(8,43,89,0.1)] outline-none transition ${
          isOpen
            ? "border-[#00877F] ring-4 ring-[#00A99D]/15"
            : "border-slate-200/90 hover:border-[#00877F]/50"
        }`}
        onClick={() => setIsOpen((open) => !open)}
        type="button"
      >
        <span className="truncate">{selectedOption?.label}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#082B59]/70 transition-transform duration-200 ${isOpen ? "rotate-180 text-[#00877F]" : ""}`}
          strokeWidth={2}
        />
      </button>

      {isOpen && (
        <ul
          aria-label={label}
          className="absolute left-0 top-full z-40 mt-2 max-h-60 min-w-full overflow-y-auto rounded-2xl border border-[#00877F]/20 bg-white/98 p-1.5 shadow-[0_18px_40px_-14px_rgba(8,43,89,0.2),0_4px_12px_-4px_rgba(0,135,127,0.14)] backdrop-blur-md"
          role="listbox"
        >
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <li key={option.value} role="none">
                <button
                  aria-selected={isSelected}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 whitespace-nowrap rounded-xl px-3 py-2 text-left text-xs transition ${
                    isSelected
                      ? "bg-[#e5f6f3] font-semibold text-[#007a73]"
                      : "font-medium text-slate-700 hover:bg-[#eef4fb] hover:text-[#082B59]"
                  }`}
                  onClick={() => {
                    onChange(option.value);
                    setIsOpen(false);
                  }}
                  role="option"
                  type="button"
                >
                  <span>{option.label}</span>
                  {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[#00877F]" strokeWidth={2.5} />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function PageSizePicker({ value, onChange }) {
  const presets = [10, 20, 30];
  const [isOpen, setIsOpen] = useState(false);
  const [customValue, setCustomValue] = useState("");
  const [customError, setCustomError] = useState("");
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (!containerRef.current?.contains(event.target)) {
        setIsOpen(false);
        setCustomError("");
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        setCustomError("");
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  const applyCustom = (event) => {
    event.preventDefault();
    const parsed = Number(customValue.trim());
    if (!Number.isInteger(parsed) || parsed < 1) {
      setCustomError("Enter a whole number ≥ 1");
      return;
    }
    onChange(parsed);
    setCustomValue("");
    setCustomError("");
    setIsOpen(false);
  };

  return (
    <div className="relative ml-2 flex items-center gap-2 font-medium" ref={containerRef}>
      <span>Items per page</span>
      <button
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label="Items per page"
        className={`inline-flex h-8 min-w-[64px] cursor-pointer items-center justify-between gap-2 rounded-lg border bg-white px-2.5 text-xs font-semibold text-[#082B59] outline-none transition ${
          isOpen
            ? "border-[#00877F] ring-4 ring-[#00A99D]/15"
            : "border-slate-200/90 hover:border-[#00877F]/50"
        }`}
        onClick={() => {
          setIsOpen((open) => !open);
          setCustomError("");
        }}
        type="button"
      >
        <span>{value}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-[#00877F] transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div
          aria-label="Items per page options"
          className="absolute bottom-full right-0 z-40 mb-2 w-44 rounded-2xl border border-[#00877F]/20 bg-white/98 p-1.5 shadow-[0_18px_40px_-14px_rgba(8,43,89,0.2),0_4px_12px_-4px_rgba(0,135,127,0.14)] backdrop-blur-md"
          role="listbox"
        >
          {presets.map((preset) => {
            const isSelected = value === preset;
            return (
              <button
                aria-selected={isSelected}
                className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition ${
                  isSelected
                    ? "bg-[#e5f6f3] font-semibold text-[#007a73]"
                    : "font-medium text-slate-700 hover:bg-[#eef4fb] hover:text-[#082B59]"
                }`}
                key={preset}
                onClick={() => {
                  onChange(preset);
                  setCustomError("");
                  setIsOpen(false);
                }}
                role="option"
                type="button"
              >
                <span>{preset}</span>
                {isSelected && <Check className="h-3.5 w-3.5 text-[#00877F]" strokeWidth={2.5} />}
              </button>
            );
          })}
          <form className="mt-1 border-t border-slate-100 px-1.5 pb-1 pt-2" onSubmit={applyCustom}>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-400">Custom</p>
            <div className="flex items-center gap-1.5">
              <input
                aria-label="Custom items per page"
                className="h-8 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-[#082B59] outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-[#00877F] focus:ring-2 focus:ring-[#00A99D]/15"
                min="1"
                onChange={(event) => {
                  setCustomValue(event.target.value);
                  if (customError) setCustomError("");
                }}
                placeholder="Enter..."
                step="1"
                type="number"
                value={customValue}
              />
              <button
                aria-label="Apply custom items per page"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[#082B59] text-white transition hover:bg-[#051F42]"
                type="submit"
              >
                <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
              </button>
            </div>
            {customError && <p className="mt-1 text-[10px] font-medium text-rose-600">{customError}</p>}
          </form>
        </div>
      )}
    </div>
  );
}

export function RecordDeleteModal({ title, name, isDeleting, error, onClose, onConfirm }) {
  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape" && !isDeleting) onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isDeleting, onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[1100] flex h-screen w-screen items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isDeleting) onClose();
      }}
      role="presentation"
    >
      <section
        aria-labelledby="record-delete-title"
        aria-modal="true"
        className="w-full max-w-sm rounded-2xl border border-slate-100 bg-white p-6 text-center shadow-2xl"
        role="dialog"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e2f7f3] text-[#00877F]">
          <Trash2 className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-[#082B59]" id="record-delete-title">
          {title}
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Are you sure you want to delete <span className="font-semibold text-[#082B59]">{name}</span>? This action cannot be undone.
        </p>
        {error && (
          <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700" role="alert">
            {error}
          </p>
        )}
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            className="flex-1 cursor-pointer rounded-full border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            disabled={isDeleting}
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button
            className="flex-1 cursor-pointer rounded-full bg-[#00877F] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#00736C] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isDeleting}
            onClick={onConfirm}
            type="button"
          >
            {isDeleting ? "Deleting…" : "Delete"}
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}

export function formatRecordDate(value) {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value).slice(0, 10);
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}
