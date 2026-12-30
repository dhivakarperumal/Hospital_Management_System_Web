import { useEffect, useState } from "react";
import { FileCheck2, Printer, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../api";
import { printLabReport } from "./Utils/printLabReport";

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(typeof value === "string" && value.includes(" ") && !value.includes("T") ? value.replace(" ", "T") : value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

const PAYMENT_STYLE = {
  Paid: "bg-[#e0f7ee] text-[#0f7a4f]",
  Partial: "bg-amber-50 text-amber-700",
  Unpaid: "bg-rose-50 text-rose-700",
};

export default function PatientDeliveryPortal() {
  const [query, setQuery] = useState("");
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchReports = async (searchTerm = "") => {
    setLoading(true);
    try {
      const { data } = await api.get("/lab-tests/patient-portal/reports", {
        params: searchTerm.trim() ? { q: searchTerm.trim() } : {},
      });
      setReports(Array.isArray(data?.reports) ? data.reports : []);
    } catch {
      toast.error("Could not load lab reports.");
      setReports([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    api.get("/lab-tests/patient-portal/reports")
      .then(({ data }) => {
        if (active) setReports(Array.isArray(data?.reports) ? data.reports : []);
      })
      .catch(() => {
        if (active) setReports([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const handleSearch = (event) => {
    event.preventDefault();
    fetchReports(query);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 animate-in fade-in">
      <header className="relative overflow-hidden rounded-[26px] bg-gradient-to-r from-[#082B59] via-[#085A8C] to-[#00877F] px-6 py-7 text-white shadow-[0_18px_40px_-20px_rgba(8,43,89,0.5)] sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#7BE9DD]">
              <ShieldCheck className="h-3.5 w-3.5" /> Patient Delivery Portal
            </p>
            <h1 className="mt-2.5 text-2xl font-black tracking-tight sm:text-3xl">Lab Report Download &amp; Print</h1>
            <p className="mt-1.5 max-w-2xl text-sm text-white/80">
              Search by Patient ID, Mobile Number, Patient Name, or Sample / Container ID (BLD / URN) to view and print ready reports.
            </p>
          </div>
        </div>
      </header>

      <form
        onSubmit={handleSearch}
        className="flex flex-col gap-3 rounded-[22px] border border-white/90 bg-white/92 p-4 shadow-[0_14px_32px_-20px_rgba(8,43,89,0.2)] ring-1 ring-[#00877F]/15 sm:flex-row sm:items-center sm:p-5"
      >
        <label className="flex h-11 flex-1 items-center gap-2.5 rounded-full border border-slate-200 bg-white px-4 focus-within:border-[#00877F] focus-within:ring-4 focus-within:ring-[#00A99D]/15">
          <Search className="h-4 w-4 text-[#00877F]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter Patient ID, Mobile, Name, or Container ID (e.g. LB-BLD-0001)..."
            className="w-full bg-transparent text-xs font-medium text-[#082B59] outline-none placeholder:text-slate-400"
          />
        </label>
        <div className="flex gap-2">
          <button
            type="submit"
            className="h-11 cursor-pointer rounded-full bg-gradient-to-r from-[#082B59] to-[#00877F] px-6 text-xs font-bold text-white shadow-sm hover:opacity-95"
          >
            Find Reports
          </button>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              fetchReports("");
            }}
            className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full border border-[#082B59]/20 bg-white px-4 text-xs font-semibold text-[#082B59] hover:bg-[#eef4fb]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Reset
          </button>
        </div>
      </form>

      <section className="overflow-hidden rounded-[22px] border border-white/90 bg-white/95 shadow-[0_14px_32px_-20px_rgba(8,43,89,0.2)] ring-1 ring-[#082B59]/10">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#e2faf5] to-[#b8ece3] text-[#00877F]">
              <FileCheck2 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-[#082B59]">Available Reports ({reports.length})</h2>
              <p className="text-[11px] text-slate-500">Click Print PDF to view or hand over the official lab report.</p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-separate border-spacing-0 text-left">
            <thead className="bg-[#082B59]">
              <tr>
                {["Container ID", "Patient", "Test Name", "Volume / Dates", "Doctor", "Fee & Payment", "Action"].map((heading) => (
                  <th
                    key={heading}
                    className="whitespace-nowrap border-b-[3px] border-[#00A99D] px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.08em] text-white"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {reports.map((item) => (
                <tr key={item.id} className="transition hover:bg-[#f2f6fb]">
                  <td className="border-b border-slate-100 px-4 py-3.5 font-mono text-xs font-bold text-[#00877F]">
                    {item.containerId || "—"}
                  </td>
                  <td className="border-b border-slate-100 px-4 py-3.5">
                    <p className="text-xs font-bold text-[#082B59]">{item.patientName || "—"}</p>
                    <p className="font-mono text-[10.5px] text-slate-500">{item.patientCode || item.patientId}</p>
                  </td>
                  <td className="border-b border-slate-100 px-4 py-3.5">
                    <p className="text-xs font-bold text-[#082B59]">{item.testName}</p>
                    <span className="mt-0.5 inline-flex rounded-full bg-[#e2faf5] px-2 py-0.5 text-[10px] font-semibold text-[#007a73]">
                      {item.testCategory || item.sampleType}
                    </span>
                  </td>
                  <td className="border-b border-slate-100 px-4 py-3.5 text-[11px] text-slate-600">
                    <p>{item.sampleVolumeMl ? `${item.sampleVolumeMl} mL` : "—"} · Col: {formatDate(item.collectedAt)}</p>
                    <p className="font-semibold text-[#087EBD]">Res: {formatDate(item.resultDate)}</p>
                  </td>
                  <td className="border-b border-slate-100 px-4 py-3.5 text-xs text-slate-700">
                    {item.doctorName || "—"}
                  </td>
                  <td className="border-b border-slate-100 px-4 py-3.5 text-xs">
                    <p className="font-bold text-[#082B59]">
                      {item.reportAmount !== null && item.reportAmount !== undefined ? `₹${Number(item.reportAmount).toFixed(2)}` : "—"}
                    </p>
                    <span className={`mt-0.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${PAYMENT_STYLE[item.paymentStatus] || PAYMENT_STYLE.Unpaid}`}>
                      {item.paymentStatus || "Unpaid"}
                    </span>
                  </td>
                  <td className="border-b border-slate-100 px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (!printLabReport(item)) {
                          toast.error("Please allow pop-ups to print the report.");
                        }
                      }}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#082B59] px-3.5 text-[11px] font-bold text-white transition hover:bg-[#00877F]"
                    >
                      <Printer className="h-3.5 w-3.5" /> Print PDF
                    </button>
                  </td>
                </tr>
              ))}
              {!reports.length && (
                <tr>
                  <td colSpan={7} className="px-5 py-14 text-center text-sm text-slate-500">
                    {loading ? "Loading reports…" : "No ready lab reports matched your search."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
