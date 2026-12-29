import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Coffee,
  LogIn,
  LogOut,
  Timer,
} from "lucide-react";
import api from "../../api";
import { useAuth } from "../../PrivateRouter/AuthContext";

function getLocalDateStr(date = new Date()) {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }
}

function getSummaryPath(role) {
  const normalized = String(role || "").trim().toLowerCase().replace(/[\s_-]+/g, "");
  if (normalized === "pharmacist") return "/pharmacist/attendance/summary";
  if (normalized === "labtechnician") return "/lab-technician/attendance/summary";
  if (normalized === "doctor") return "/doctor/attendance/summary";
  if (normalized === "receptionist") return "/receptionist/attendance/summary";
  return "";
}

function formatTime12h(time24) {
  if (!time24 || String(time24).trim() === "--") return "—";
  const parts = String(time24).trim().split(":").map(Number);
  if (parts.length < 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) {
    return String(time24);
  }
  const d = new Date(2000, 0, 1, parts[0], parts[1]);
  return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
}

export default function TodayAttendanceCard({ summaryPath }) {
  const { user } = useAuth();
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(() => new Date());

  const targetPath = summaryPath || getSummaryPath(user?.role);

  const loadTodayAttendance = useCallback(async () => {
    if (!user) return;
    try {
      const { data } = await api.get("/attendance/me");
      setRecord(data?.todayRecord || null);
    } catch {
      setRecord(null);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadTodayAttendance();
    const onFocus = () => loadTodayAttendance();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadTodayAttendance]);

  useEffect(() => {
    if (!record?.check_in_time || record?.check_out_time) return undefined;
    const timer = window.setInterval(() => setCurrentTime(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [record?.check_in_time, record?.check_out_time]);

  const liveDuration = useMemo(() => {
    if (!record?.check_in_time) return "00h 00m 00s";
    const [h, m] = String(record.check_in_time).split(":").map(Number);
    const start = new Date(currentTime);
    start.setHours(h || 0, m || 0, 0, 0);

    let end = currentTime;
    if (record.check_out_time) {
      const [eh, em] = String(record.check_out_time).split(":").map(Number);
      end = new Date(currentTime);
      end.setHours(eh || 0, em || 0, 0, 0);
    }

    let diffSec = Math.max(0, Math.floor((end - start) / 1000));
    if (record.break_start_time) {
      const [bsh, bsm] = String(record.break_start_time).split(":").map(Number);
      const bStart = new Date(currentTime);
      bStart.setHours(bsh || 0, bsm || 0, 0, 0);
      let bEnd = end;
      if (record.break_end_time) {
        const [beh, bem] = String(record.break_end_time).split(":").map(Number);
        bEnd = new Date(currentTime);
        bEnd.setHours(beh || 0, bem || 0, 0, 0);
      }
      diffSec = Math.max(0, diffSec - Math.max(0, Math.floor((bEnd - bStart) / 1000)));
    }
    const hrs = Math.floor(diffSec / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    const secs = diffSec % 60;
    return `${String(hrs).padStart(2, "0")}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
  }, [currentTime, record]);

  const onBreak = Boolean(record?.break_start_time && !record?.break_end_time);
  const statusInfo = !record?.check_in_time
    ? {
        label: "Not Clocked In",
        badge: "bg-slate-100 text-slate-600 border-slate-200",
        dot: "bg-slate-400",
      }
    : record.check_out_time
      ? {
          label: "Completed",
          badge: "bg-[#e6f0ff] text-[#082B59] border-[#082B59]/15",
          dot: "bg-[#082B59]",
        }
      : onBreak
        ? {
            label: "On Break",
            badge: "bg-[#e3f5fc] text-[#087EBD] border-[#087EBD]/25",
            dot: "bg-[#087EBD] animate-pulse",
          }
        : {
            label: "Working",
            badge: "bg-[#e0f7ee] text-[#0f7a4f] border-[#00A99D]/25",
            dot: "bg-[#00A99D] animate-pulse",
          };

  const todayStr = getLocalDateStr();
  const isLate = Boolean(record?.late_entry && record.late_entry !== "No" && record.late_entry !== "--");

  const slots = [
    {
      key: "check_in",
      label: "Check In",
      value: record?.check_in_time,
      icon: LogIn,
      sublabel: isLate ? `Late by ${record.late_entry}` : record?.check_in_time ? "On time" : "Pending",
      subTone: isLate ? "text-amber-700" : "text-[#00877F]",
      cardDone: "border-[#00A99D]/30 bg-gradient-to-br from-[#e7f8f5] to-white",
      iconDone: "bg-[#00877F] text-white shadow-[0_6px_14px_-6px_rgba(0,135,127,0.7)]",
      ring: "bg-[#00A99D]",
    },
    {
      key: "break_start",
      label: "Break Start",
      value: record?.break_start_time,
      icon: Coffee,
      sublabel: record?.break_start_time ? (onBreak ? "Break in progress" : "Break started") : "Not taken",
      subTone: onBreak ? "text-[#087EBD]" : "text-slate-500",
      cardDone: "border-[#087EBD]/25 bg-gradient-to-br from-[#e8f5fc] to-white",
      iconDone: "bg-[#087EBD] text-white shadow-[0_6px_14px_-6px_rgba(8,126,189,0.65)]",
      ring: "bg-[#087EBD]",
    },
    {
      key: "break_end",
      label: "Break End",
      value: record?.break_end_time,
      icon: Timer,
      sublabel: record?.break_end_time ? "Resumed work" : onBreak ? "Active now" : "Not taken",
      subTone: record?.break_end_time ? "text-[#00877F]" : onBreak ? "text-[#087EBD]" : "text-slate-500",
      cardDone: "border-[#00877F]/25 bg-gradient-to-br from-[#eaf9f7] to-white",
      iconDone: "bg-[#00A99D] text-white shadow-[0_6px_14px_-6px_rgba(0,169,157,0.65)]",
      ring: "bg-[#00A99D]",
    },
    {
      key: "check_out",
      label: "Check Out",
      value: record?.check_out_time,
      icon: LogOut,
      sublabel: record?.check_out_time
        ? record.overtime && record.overtime !== "No"
          ? `OT: ${record.overtime}`
          : "Shift complete"
        : record?.check_in_time
          ? "Shift active"
          : "Pending",
      subTone: record?.check_out_time ? "text-[#082B59]" : "text-slate-500",
      cardDone: "border-[#082B59]/25 bg-gradient-to-br from-[#ecf2fa] to-white",
      iconDone: "bg-[#082B59] text-white shadow-[0_6px_14px_-6px_rgba(8,43,89,0.65)]",
      ring: "bg-[#082B59]",
    },
  ];

  return (
    <section
      aria-label="Today's attendance timings"
      className="relative overflow-hidden rounded-[22px] border border-white/90 ring-1 ring-[#00877F]/15 backdrop-blur-md"
      style={{
        background:
          "linear-gradient(135deg, rgba(232,241,252,0.52) 0%, rgba(255,255,255,0.97) 50%, rgba(218,246,241,0.55) 100%)",
        boxShadow:
          "0 14px 34px -20px rgba(8, 43, 89, 0.2), 0 6px 18px -10px rgba(0, 135, 127, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
      }}
    >
      {/* Top accent line */}
      <div
        aria-hidden="true"
        className="h-1 w-full"
        style={{
          background: "linear-gradient(90deg, #082B59 0%, #087EBD 48%, #00A99D 100%)",
        }}
      />

      <div className="p-4 sm:p-5">
        {/* Header Row */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#082B59] to-[#00877F] text-white shadow-sm">
              <Clock3 className="h-5 w-5" strokeWidth={2} />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">
                  Today&apos;s Attendance
                </h3>
                <span className="rounded-full bg-[#eaf1fa] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#082B59]">
                  {todayStr}
                </span>
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusInfo.badge}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} />
                  {statusInfo.label}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Active working time:{" "}
                <span className="font-mono font-bold text-[#007a73] tabular-nums">
                  {record?.check_out_time ? record.working_hours || liveDuration : liveDuration}
                </span>
                {record?.working_hours && record?.check_out_time && (
                  <span className="ml-1.5 text-slate-400">· Recorded total</span>
                )}
              </p>
            </div>
          </div>

          {targetPath && (
            <Link
              className="inline-flex h-9 w-fit shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#00877F]/30 bg-white px-4 text-xs font-bold text-[#007a73] shadow-xs transition hover:bg-[#00877F] hover:text-white"
              to={targetPath}
            >
              Manage Attendance
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {/* 4 Timing Tiles */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {slots.map(({ key, label, value, icon: Icon, sublabel, subTone, cardDone, iconDone, ring }) => {
            const hasValue = Boolean(value);
            return (
              <div
                className={`group relative overflow-hidden rounded-2xl border p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                  hasValue
                    ? cardDone
                    : "border-slate-200/80 bg-white/75"
                }`}
                key={key}
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${
                        hasValue
                          ? iconDone
                          : "bg-slate-100 text-slate-400"
                      }`}
                    >
                      <Icon className="h-4 w-4" strokeWidth={2.2} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                        {label}
                      </p>
                      <p
                        className={`mt-0.5 truncate font-mono text-base font-extrabold tabular-nums ${
                          hasValue ? "text-[#082B59]" : "text-slate-300"
                        }`}
                      >
                        {loading ? "…" : formatTime12h(value)}
                      </p>
                    </div>
                  </div>

                  {hasValue ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#00877F]" />
                  ) : (
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-dashed border-slate-300" />
                  )}
                </div>

                <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px]">
                  <span className={`font-semibold ${hasValue ? subTone : "text-slate-400"}`}>
                    {loading ? "Syncing…" : sublabel}
                  </span>
                  {hasValue && (
                    <span className={`h-1.5 w-6 rounded-full opacity-70 ${ring}`} />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
