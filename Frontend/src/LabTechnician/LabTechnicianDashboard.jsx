import {
  ArrowRight,
  CheckCircle2,
  Droplets,
  FlaskConical,
  HeartPulse,
  Microscope,
  Scan,
  ScanLine,
  Stethoscope,
  TestTube2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../PrivateRouter/AuthContext";
import { GlassMetric } from "../Pharmacist/Medicine/CatalogueUI";
import { getLabTechnicianIdentity } from "./Utils/identity";
import TodayAttendanceCard from "../Components/Attendance/TodayAttendanceCard";
import api from "../api";

const glassCardStyle = {
  background: "linear-gradient(135deg, rgba(255,255,255,0.96) 0%, rgba(255,255,255,0.9) 55%, rgba(220,244,240,0.48) 100%)",
  boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 6px 18px -10px rgba(0, 135, 127, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
};

const LABORATORY_LINKS = [
  {
    title: "Blood Test",
    description: "CBC, sugar, HbA1c, lipid, LFT, KFT, and thyroid panels.",
    to: "/lab-technician/laboratory/blood-test",
    icon: Droplets,
    iconBg: "from-[#dcf6f2] to-[#bcece5] text-[#00877F]",
  },
  {
    title: "Urine Test",
    description: "Routine & microscopy, culture, UPT, and protein tests.",
    to: "/lab-technician/laboratory/urine-test",
    icon: TestTube2,
    iconBg: "from-[#e6f0ff] to-[#c4dcff] text-[#082B59]",
  },
];

const DIAGNOSTICS_LINKS = [
  {
    title: "Scan",
    description: "Ultrasound, CT, and MRI diagnostic imaging orders.",
    to: "/lab-technician/diagnostics/scan",
    icon: Scan,
    iconBg: "from-[#e3f5fc] to-[#bce4f5] text-[#087EBD]",
  },
  {
    title: "ECG",
    description: "12-lead resting ECG, stress TMT, and rhythm strips.",
    to: "/lab-technician/diagnostics/ecg",
    icon: HeartPulse,
    iconBg: "from-[#dcf6f2] to-[#bcece5] text-[#00877F]",
  },
  {
    title: "X-ray",
    description: "Chest, spine, joint, dental, and abdominal X-rays.",
    to: "/lab-technician/diagnostics/xray",
    icon: ScanLine,
    iconBg: "from-[#e6f0ff] to-[#c4dcff] text-[#082B59]",
  },
];

export default function LabTechnicianDashboard() {
  const { user } = useAuth();
  const { name } = getLabTechnicianIdentity(user);
  const [metrics, setMetrics] = useState({
    laboratoryTests: 0,
    diagnosticStudies: 0,
    pendingSamples: 0,
    reportsCompleted: 0,
  });
  const [metricsLoading, setMetricsLoading] = useState(true);
  const [metricsError, setMetricsError] = useState("");

  useEffect(() => {
    let cancelled = false;
    api.get("/lab-tests/employee/dashboard")
      .then(({ data }) => {
        if (cancelled) return;
        setMetrics({
          laboratoryTests: Number(data.laboratoryTests || 0),
          diagnosticStudies: Number(data.diagnosticStudies || 0),
          pendingSamples: Number(data.pendingSamples || 0),
          reportsCompleted: Number(data.reportsCompleted || 0),
        });
      })
      .catch((error) => {
        if (!cancelled) {
          setMetricsError(error.response?.data?.message || "Could not load dashboard data.");
        }
      })
      .finally(() => {
        if (!cancelled) setMetricsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="animate-in fade-in space-y-5">
      {/* Hero Banner */}
      <section
        className="relative overflow-hidden rounded-[24px] border border-white/90 px-5 py-6 text-white ring-1 ring-[#00877F]/15 sm:px-7 sm:py-7"
        style={{
          background: "linear-gradient(125deg, #082B59 0%, #0A5273 54%, #00877F 100%)",
          boxShadow: "0 18px 40px -22px rgba(8, 43, 89, 0.45), 0 8px 20px -12px rgba(0, 135, 127, 0.3)",
        }}
      >
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-48 w-72 rounded-full bg-white/10 blur-2xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 right-24 h-40 w-64 rounded-full bg-[#5FE3D4]/20 blur-2xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-[#8FF3E7] backdrop-blur-md">
              <Microscope className="h-6 w-6" strokeWidth={2} />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7BE9DD]">
                Laboratory & Diagnostics Workspace
              </p>
              <h2 className="mt-1 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                Welcome back, {name}
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-5 text-white/80 sm:text-sm">
                Manage blood and urine laboratory tests alongside scan, ECG, and X-ray diagnostic studies.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-white/30 bg-white/15 px-4 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/25"
              to="/lab-technician/laboratory/blood-test"
            >
              <FlaskConical className="h-4 w-4" />
              Blood Test
            </Link>
            <Link
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-white px-5 text-xs font-bold text-[#082B59] shadow-md transition hover:bg-[#e5f6f3] hover:text-[#007a73]"
              to="/lab-technician/diagnostics/scan"
            >
              <Stethoscope className="h-4 w-4" />
              Diagnostics
            </Link>
          </div>
        </div>
      </section>

      <TodayAttendanceCard summaryPath="/lab-technician/attendance/summary" />

      {/* 4 Glass Metric Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassMetric
          icon={FlaskConical}
          label="Laboratory Tests"
          tone="teal"
          trend="Blood & Urine ready"
          value={metricsLoading ? "..." : metrics.laboratoryTests}
        />
        <GlassMetric
          icon={Stethoscope}
          label="Diagnostic Studies"
          tone="blue"
          trend="Scan, ECG & X-ray"
          value={metricsLoading ? "..." : metrics.diagnosticStudies}
        />
        <GlassMetric
          icon={Droplets}
          label="Pending Samples"
          tone="cyan"
          trend="Awaiting processing"
          value={metricsLoading ? "..." : metrics.pendingSamples}
        />
        <GlassMetric
          icon={CheckCircle2}
          label="Reports Completed"
          tone="navyTeal"
          trend="Ready for doctor review"
          value={metricsLoading ? "..." : metrics.reportsCompleted}
        />
      </section>
      {metricsError && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {metricsError}
        </p>
      )}

      {/* Quick Access Grids */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section
          className="rounded-[20px] border border-white/90 p-5 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-6"
          style={glassCardStyle}
        >
          <div className="mb-4 flex items-center gap-3 border-b border-slate-100 pb-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#dcf6f2] to-[#bcece5] text-[#00877F]">
              <FlaskConical className="h-5 w-5" strokeWidth={2} />
            </span>
            <div>
              <h3 className="text-[15px] font-bold text-[#082B59]">Laboratory</h3>
              <p className="text-xs text-slate-500">Clinical sample testing modules.</p>
            </div>
          </div>
          <div className="grid gap-3">
            {LABORATORY_LINKS.map(({ title, description, to, icon: Icon, iconBg }) => (
              <Link
                className="group flex items-center gap-4 rounded-2xl border border-[#082B59]/8 bg-white/90 p-4 transition hover:-translate-y-0.5 hover:border-[#00877F]/35 hover:shadow-md"
                key={to}
                to={to}
              >
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${iconBg}`}>
                  <Icon className="h-5 w-5" strokeWidth={2} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#082B59]">{title}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{description}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#00877F] transition group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </section>

        <section
          className="rounded-[20px] border border-white/90 p-5 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-6"
          style={glassCardStyle}
        >
          <div className="mb-4 flex items-center gap-3 border-b border-slate-100 pb-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#e6f0ff] to-[#c4dcff] text-[#082B59]">
              <Stethoscope className="h-5 w-5" strokeWidth={2} />
            </span>
            <div>
              <h3 className="text-[15px] font-bold text-[#082B59]">Diagnostics</h3>
              <p className="text-xs text-slate-500">Imaging and cardiac study modules.</p>
            </div>
          </div>
          <div className="grid gap-3">
            {DIAGNOSTICS_LINKS.map(({ title, description, to, icon: Icon, iconBg }) => (
              <Link
                className="group flex items-center gap-4 rounded-2xl border border-[#082B59]/8 bg-white/90 p-4 transition hover:-translate-y-0.5 hover:border-[#00877F]/35 hover:shadow-md"
                key={to}
                to={to}
              >
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${iconBg}`}>
                  <Icon className="h-5 w-5" strokeWidth={2} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#082B59]">{title}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{description}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#00877F] transition group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
