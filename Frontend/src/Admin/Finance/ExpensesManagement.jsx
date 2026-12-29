import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Eye,
  FlaskConical,
  Pencil,
  Pill,
  Plus,
  Receipt,
  Search,
  Stethoscope,
  Wallet,
  X,
} from "lucide-react";
import api from "../../api";
import FormModal from "../../Pharmacist/FormModal";
import {
  CustomFilterSelect,
  GlassMetric,
  PageSizePicker,
  formatRecordDate,
} from "../../Pharmacist/Medicine/CatalogueUI";
import {
  CancelConfirmModal,
  DetailItem,
  EntryTypeBadge,
  SourceBadge,
  StatusPill,
  filterCardStyle,
  formatPaymentMethod,
  glassCardStyle,
  money,
  todayInputDate,
} from "./FinanceUI";

const SOURCE_TABS = [
  { id: "all", label: "All Ledger" },
  { id: "doctor", label: "Doctor Fees" },
  { id: "pharmacist", label: "Pharmacy Sales" },
  { id: "lab_technician", label: "Lab Reports" },
  { id: "manual", label: "Operating Expenses" },
  { id: "fund", label: "Funds" },
  { id: "salary", label: "Salary" },
];

const EXPENSE_CATEGORIES = [
  "Salary",
  "Rent",
  "Electricity & Water",
  "Medical Supplies",
  "Equipment Maintenance",
  "Vendor Payment",
  "Lab Consumables",
  "Refund",
  "Other",
];

const LAB_CATEGORIES = [
  "Blood Test Fee",
  "Urine Test Fee",
  "Scan Fee",
  "ECG Fee",
  "X-ray Fee",
  "Lab Report Fee",
];

const PAYMENT_METHODS = [
  ["cash", "Cash"],
  ["upi", "UPI"],
  ["card", "Card"],
  ["bank_transfer", "Bank Transfer"],
  ["cheque", "Cheque"],
  ["other", "Other"],
];

function createEmptyExpenseForm() {
  return {
    sourceModule: "manual",
    entryType: "debit",
    category: "Medical Supplies",
    title: "",
    partyName: "",
    sourceReference: "",
    amount: "",
    paymentMethod: "bank_transfer",
    paymentStatus: "paid",
    transactionReference: "",
    entryDate: todayInputDate(),
    notes: "",
  };
}

export default function ExpensesManagement() {
  const [summary, setSummary] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [activeTab, setActiveTab] = useState("all");
  const [query, setQuery] = useState("");
  const [entryTypeFilter, setEntryTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [form, setForm] = useState(createEmptyExpenseForm);
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const [viewingExpense, setViewingExpense] = useState(null);
  const [cancellingExpense, setCancellingExpense] = useState(null);
  const [cancelError, setCancelError] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);

  const loadFinanceData = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const [summaryRes, expensesRes] = await Promise.all([
        api.get("/admin/finance/summary"),
        api.get("/admin/finance/expenses"),
      ]);
      setSummary(summaryRes.data);
      setExpenses(expensesRes.data.expenses || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load expenses and ledger.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFinanceData();
  }, [loadFinanceData]);

  const filteredExpenses = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return expenses.filter((item) => {
      const isSalary = String(item.category || "").toLowerCase() === "salary";
      const matchesTab =
        activeTab === "all"
          ? true
          : activeTab === "salary"
            ? isSalary
            : activeTab === "manual"
              ? item.sourceModule === "manual" && !isSalary
              : item.sourceModule === activeTab;
      const matchesType = entryTypeFilter === "all" || item.entryType === entryTypeFilter;
      const matchesStatus = statusFilter === "all" || item.paymentStatus === statusFilter;
      const matchesSearch = !normalized || [
        item.transactionCode,
        item.title,
        item.category,
        item.partyName,
        item.sourceReference,
        item.transactionReference,
      ].some((value) => String(value || "").toLowerCase().includes(normalized));
      return matchesTab && matchesType && matchesStatus && matchesSearch;
    });
  }, [activeTab, entryTypeFilter, expenses, query, statusFilter]);

  const pageCount = Math.max(1, Math.ceil(filteredExpenses.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const pageExpenses = filteredExpenses.slice((safePage - 1) * pageSize, safePage * pageSize);
  const firstRecord = filteredExpenses.length ? (safePage - 1) * pageSize + 1 : 0;
  const lastRecord = Math.min(safePage * pageSize, filteredExpenses.length);

  const canModify = (item) =>
    ["manual", "lab_technician"].includes(item.sourceModule) && !item.sourceId && item.paymentStatus !== "cancelled";

  const openAddModal = (defaultSource = "manual") => {
    setEditingExpense(null);
    setForm({
      ...createEmptyExpenseForm(),
      sourceModule: defaultSource,
      entryType: defaultSource === "lab_technician" ? "credit" : "debit",
      category: defaultSource === "lab_technician" ? "Blood Test Fee" : "Medical Supplies",
    });
    setFormError("");
    setIsFormOpen(true);
  };

  const openEditModal = (item) => {
    setEditingExpense(item);
    setForm({
      sourceModule: item.sourceModule,
      entryType: item.entryType,
      category: item.category,
      title: item.title || "",
      partyName: item.partyName || "",
      sourceReference: item.sourceReference || "",
      amount: String(item.amount ?? ""),
      paymentMethod: item.paymentMethod || "bank_transfer",
      paymentStatus: item.paymentStatus || "paid",
      transactionReference: item.transactionReference || "",
      entryDate: item.entryDate || todayInputDate(),
      notes: item.notes || "",
    });
    setFormError("");
    setIsFormOpen(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    setFormError("");
    setNotice("");
    try {
      const payload = {
        ...form,
        amount: Number(form.amount),
      };
      const { data } = editingExpense
        ? await api.put(`/admin/finance/expenses/${encodeURIComponent(editingExpense.id)}`, payload)
        : await api.post("/admin/finance/expenses", payload);
      setIsFormOpen(false);
      setNotice(data.message || (editingExpense ? "Transaction updated." : "Transaction recorded."));
      await loadFinanceData();
    } catch (requestError) {
      setFormError(requestError.response?.data?.message || "Could not save transaction.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancellingExpense) return;
    setIsCancelling(true);
    setCancelError("");
    setNotice("");
    try {
      const { data } = await api.patch(`/admin/finance/expenses/${encodeURIComponent(cancellingExpense.id)}/cancel`);
      setCancellingExpense(null);
      setNotice(data.message || "Transaction cancelled.");
      await loadFinanceData();
    } catch (requestError) {
      setCancelError(requestError.response?.data?.message || "Could not cancel transaction.");
    } finally {
      setIsCancelling(false);
    }
  };

  const categoryOptions = form.sourceModule === "lab_technician" ? LAB_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div className="animate-in fade-in space-y-5">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassMetric
          icon={ArrowDownLeft}
          label="Total Credits (In)"
          tone="teal"
          trend="Funds + Doctor + Pharmacy + Lab"
          value={money(summary?.totalCredit)}
        />
        <GlassMetric
          direction={(summary?.totalDebit || 0) > 0 ? "down" : "up"}
          icon={ArrowUpRight}
          label="Total Debits (Out)"
          tone="blue"
          trend="Expenses + refunds"
          value={money(summary?.totalDebit)}
        />
        <GlassMetric
          icon={Wallet}
          label="Net Balance"
          tone="cyan"
          trend="Total Credits − Total Debits"
          value={money(summary?.netBalance)}
        />
        <GlassMetric
          icon={Receipt}
          label="Pending Payments"
          tone="navyTeal"
          trend="Awaiting settlement"
          value={money(summary?.pendingAmount)}
        />
      </section>

      {/* Department Revenue Breakdown Pills */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3.5 rounded-2xl border border-white/90 bg-white/95 p-4 ring-1 ring-[#087EBD]/15" style={glassCardStyle}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#e3f5fc] to-[#bce4f5] text-[#087EBD]">
            <Stethoscope className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Doctor Consultation Fees (Credit)</p>
            <p className="mt-0.5 text-lg font-extrabold text-[#082B59]">{money(summary?.doctorFees)}</p>
          </div>
        </div>
        <div className="flex items-center gap-3.5 rounded-2xl border border-white/90 bg-white/95 p-4 ring-1 ring-[#00877F]/15" style={glassCardStyle}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#dcf6f2] to-[#bcece5] text-[#00877F]">
            <Pill className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Pharmacist Medicine Sales (Credit)</p>
            <p className="mt-0.5 text-lg font-extrabold text-[#082B59]">{money(summary?.pharmacySales)}</p>
          </div>
        </div>
        <div className="flex items-center gap-3.5 rounded-2xl border border-white/90 bg-white/95 p-4 ring-1 ring-[#082B59]/12" style={glassCardStyle}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#e6f0ff] to-[#c4dcff] text-[#082B59]">
            <FlaskConical className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Lab Report Fees (Credit)</p>
            <p className="mt-0.5 text-lg font-extrabold text-[#082B59]">{money(summary?.labFees)}</p>
          </div>
        </div>
      </section>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700" role="alert">
          <span>{error}</span>
          <button aria-label="Dismiss error" className="cursor-pointer" onClick={() => setError("")} type="button">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#00877F]/25 bg-[#e5f6f3] px-4 py-3 text-xs font-medium text-[#006660]" role="status">
          <span>{notice}</span>
          <button aria-label="Dismiss notice" className="cursor-pointer" onClick={() => setNotice("")} type="button">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <section
        className="relative z-20 rounded-[20px] border border-white/90 p-4 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-5"
        style={filterCardStyle}
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <label className="flex h-10 w-full min-w-0 items-center gap-2.5 rounded-full border border-slate-200/80 bg-white/95 px-4 shadow-[0_2px_8px_-4px_rgba(8,43,89,0.09)] transition focus-within:border-[#00877F] focus-within:ring-4 focus-within:ring-[#00A99D]/15 sm:max-w-sm">
              <Search className="h-4 w-4 shrink-0 text-[#00877F]" strokeWidth={2} />
              <input
                aria-label="Search ledger"
                className="w-full bg-transparent text-xs font-medium text-slate-700 outline-none placeholder:text-slate-400"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search code, title, patient, vendor..."
                value={query}
              />
              {query && (
                <button
                  aria-label="Clear search"
                  className="cursor-pointer text-slate-400 hover:text-[#082B59]"
                  onClick={() => {
                    setQuery("");
                    setCurrentPage(1);
                  }}
                  type="button"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </label>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#082B59]/30 bg-white/95 px-4 text-xs font-semibold text-[#082B59] shadow-[0_2px_8px_-4px_rgba(8,43,89,0.16)] transition hover:bg-[#eef4fb]"
                onClick={() => openAddModal("lab_technician")}
                type="button"
              >
                <FlaskConical className="h-4 w-4 text-[#087EBD]" />
                Add Lab Fee
              </button>
              <button
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 text-xs font-semibold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389]"
                onClick={() => openAddModal("manual")}
                type="button"
              >
                <Plus className="h-4 w-4" strokeWidth={2.2} />
                Add Expense
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {SOURCE_TABS.map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    isSelected
                      ? "bg-[#082B59] text-white shadow-sm"
                      : "border border-slate-200/80 bg-white/90 text-slate-600 hover:border-[#00877F]/50 hover:text-[#082B59]"
                  }`}
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setCurrentPage(1);
                  }}
                  type="button"
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-end gap-3.5">
            <CustomFilterSelect
              icon={Wallet}
              label="Entry Type"
              onChange={(nextValue) => {
                setEntryTypeFilter(nextValue);
                setCurrentPage(1);
              }}
              options={[
                { value: "all", label: "All Types" },
                { value: "credit", label: "Credit (Income)" },
                { value: "debit", label: "Debit (Expense)" },
              ]}
              value={entryTypeFilter}
            />
            <CustomFilterSelect
              icon={Activity}
              label="Payment Status"
              onChange={(nextValue) => {
                setStatusFilter(nextValue);
                setCurrentPage(1);
              }}
              options={[
                { value: "all", label: "All Status" },
                { value: "paid", label: "Paid" },
                { value: "pending", label: "Pending" },
                { value: "partial", label: "Partial" },
                { value: "refunded", label: "Refunded" },
                { value: "cancelled", label: "Cancelled" },
              ]}
              value={statusFilter}
            />
          </div>
        </div>
      </section>

      <section
        className="relative z-10 rounded-[20px] border border-white/90 bg-white/95 ring-1 ring-[#00877F]/15 backdrop-blur-md"
        style={glassCardStyle}
      >
        <div className="flex flex-col justify-between gap-3 rounded-t-[20px] px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/90 bg-gradient-to-br from-[#e6f0ff] to-[#c4dcff] text-[#082B59]">
              <Receipt className="h-5 w-5" strokeWidth={2} />
            </span>
            <div className="flex flex-wrap items-baseline gap-2">
              <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">Credit & Debit Ledger</h3>
              <span className="text-xs font-medium text-slate-500">({filteredExpenses.length} records)</span>
            </div>
          </div>
          {summary?.hospitalName && (
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#00877F]/30 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#007a73]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00A99D]" />
              {summary.hospitalName} (#{summary.hospitalId})
            </span>
          )}
        </div>

        {isLoading ? (
          <p className="px-5 py-14 text-center text-sm text-slate-500">Loading ledger records…</p>
        ) : (
          <div className="px-4 pb-4 sm:px-5">
            <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-[0_6px_18px_-14px_rgba(8,43,89,0.22)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1060px] border-separate border-spacing-0 text-left">
                  <thead className="bg-[#082B59]">
                    <tr>
                      {[
                        { label: "Txn Code", sortable: true },
                        { label: "Title / Party", sortable: true },
                        { label: "Source", sortable: false },
                        { label: "Type", sortable: false },
                        { label: "Amount", sortable: true },
                        { label: "Balance", sortable: false },
                        { label: "Status", sortable: false },
                        { label: "Date", sortable: true },
                        { label: "Actions", sortable: false },
                      ].map(({ label, sortable }) => (
                        <th
                          className="whitespace-nowrap border-b-[3px] border-[#00A99D] px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.07em] text-white first:rounded-tl-2xl last:rounded-tr-2xl sm:px-5"
                          key={label}
                        >
                          <span className="inline-flex items-center gap-1">
                            {label}
                            {sortable && <ChevronsUpDown className="h-3 w-3 text-[#5FE3D4]" strokeWidth={2} />}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pageExpenses.map((item) => (
                      <tr className="group transition hover:bg-[#f2f6fb]" key={item.id}>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 font-mono text-[11px] font-bold text-[#00877F] group-last:border-b-0 sm:px-5">
                          {item.transactionCode}
                        </td>
                        <td className="border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                          <p className="text-xs font-bold text-[#082B59]">{item.title}</p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {item.category}
                            {item.partyName ? ` · ${item.partyName}` : ""}
                          </p>
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                          <SourceBadge category={item.category} source={item.sourceModule} />
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                          <EntryTypeBadge type={item.entryType} />
                        </td>
                        <td className={`whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-extrabold group-last:border-b-0 sm:px-5 ${item.entryType === "credit" ? "text-[#00877F]" : "text-[#082B59]"}`}>
                          {item.entryType === "credit" ? "+" : "−"} {money(item.amount)}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-bold text-[#082B59] group-last:border-b-0 sm:px-5">
                          {money(item.runningBalance)}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                          <StatusPill status={item.paymentStatus} />
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs text-slate-600 group-last:border-b-0 sm:px-5">
                          {item.entryDate || "—"}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                          <div className="flex items-center gap-1.5">
                            <button
                              aria-label={`View ${item.transactionCode}`}
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#00877F] bg-[#00877F] text-white transition hover:bg-white hover:text-[#00877F]"
                              onClick={() => setViewingExpense(item)}
                              title="View"
                              type="button"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            {canModify(item) && (
                              <>
                                <button
                                  aria-label={`Edit ${item.transactionCode}`}
                                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#00877F] bg-white text-[#00877F] transition hover:bg-[#00877F] hover:text-white"
                                  onClick={() => openEditModal(item)}
                                  title="Edit"
                                  type="button"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  aria-label={`Cancel ${item.transactionCode}`}
                                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#00877F] bg-[#00877F] text-white transition hover:bg-white hover:text-[#00877F]"
                                  onClick={() => {
                                    setCancellingExpense(item);
                                    setCancelError("");
                                  }}
                                  title="Cancel entry"
                                  type="button"
                                >
                                  <Ban className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!pageExpenses.length && (
                      <tr>
                        <td className="px-5 py-14 text-center text-sm text-slate-500" colSpan={9}>
                          {expenses.length
                            ? "No ledger entries match your search or filters."
                            : "No transactions recorded yet. New Doctor, Pharmacy, Fund, and Expense entries will appear here automatically."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3 rounded-b-[20px] border-t border-slate-100 px-4 py-3.5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <span className="font-medium">
            Showing {firstRecord}–{lastRecord} of {filteredExpenses.length} records
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              aria-label="Previous page"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={safePage === 1}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              type="button"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-gradient-to-r from-[#00877F] to-[#00A99D] px-2.5 text-xs font-bold text-white shadow-sm">
              {safePage}
            </span>
            <span className="px-0.5 text-xs font-medium text-slate-500">of {pageCount}</span>
            <button
              aria-label="Next page"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={safePage >= pageCount}
              onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}
              type="button"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <PageSizePicker
              onChange={(nextSize) => {
                setPageSize(nextSize);
                setCurrentPage(1);
              }}
              value={pageSize}
            />
          </div>
        </div>
      </section>

      {isFormOpen && (
        <FormModal
          className="max-w-xl"
          footer={(
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                className="h-10 cursor-pointer rounded-full border border-slate-200/90 bg-white px-5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                disabled={isSaving}
                onClick={() => setIsFormOpen(false)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="h-10 cursor-pointer rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-6 text-xs font-bold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389] disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isSaving}
                form="expense-entry-form"
                type="submit"
              >
                {isSaving ? "Saving…" : editingExpense ? "Update Entry" : "Save Entry"}
              </button>
            </div>
          )}
          icon={form.sourceModule === "lab_technician" ? FlaskConical : Receipt}
          kicker={form.sourceModule === "lab_technician" ? "Lab Report Credit" : "Hospital Expense"}
          onClose={() => {
            if (!isSaving) setIsFormOpen(false);
          }}
          subtitle="Updates the hospital credit/debit ledger immediately."
          title={
            editingExpense
              ? `Edit ${editingExpense.transactionCode}`
              : form.sourceModule === "lab_technician"
                ? "Add Lab Report Fee"
                : "Add Operating Expense"
          }
        >
          <form className="space-y-4 p-5 sm:p-6" id="expense-entry-form" onSubmit={handleSubmit}>
            {formError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700" role="alert">
                {formError}
              </p>
            )}

            <label className="block text-xs font-semibold text-[#082B59]">
              Title / Description<span className="ml-1 text-[#00877F]">*</span>
              <input
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                placeholder={form.sourceModule === "lab_technician" ? "e.g. CBC Blood Test Report" : "e.g. Monthly Electricity Bill"}
                required
                value={form.title}
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#082B59]">
                Category<span className="ml-1 text-[#00877F]">*</span>
                <span className="relative mt-1.5 block">
                  <select
                    className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-slate-200/90 bg-white/95 pl-3.5 pr-9 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                    onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
                    value={form.category}
                  >
                    {categoryOptions.map((category) => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#082B59]/70" />
                </span>
              </label>

              <label className="block text-xs font-semibold text-[#082B59]">
                Amount (₹)<span className="ml-1 text-[#00877F]">*</span>
                <input
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                  min="0.01"
                  onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))}
                  placeholder="Enter amount"
                  required
                  step="0.01"
                  type="number"
                  value={form.amount}
                />
              </label>

              <label className="block text-xs font-semibold text-[#082B59]">
                {form.sourceModule === "lab_technician" ? "Patient Name" : "Vendor / Staff Name"}
                <input
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                  onChange={(event) => setForm((current) => ({ ...current, partyName: event.target.value }))}
                  placeholder="Optional"
                  value={form.partyName}
                />
              </label>

              <label className="block text-xs font-semibold text-[#082B59]">
                Date<span className="ml-1 text-[#00877F]">*</span>
                <input
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                  onChange={(event) => setForm((current) => ({ ...current, entryDate: event.target.value }))}
                  required
                  type="date"
                  value={form.entryDate}
                />
              </label>

              <label className="block text-xs font-semibold text-[#082B59]">
                Payment Method
                <span className="relative mt-1.5 block">
                  <select
                    className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-slate-200/90 bg-white/95 pl-3.5 pr-9 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                    onChange={(event) => setForm((current) => ({ ...current, paymentMethod: event.target.value }))}
                    value={form.paymentMethod}
                  >
                    {PAYMENT_METHODS.map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#082B59]/70" />
                </span>
              </label>

              <label className="block text-xs font-semibold text-[#082B59]">
                Payment Status
                <span className="relative mt-1.5 block">
                  <select
                    className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-slate-200/90 bg-white/95 pl-3.5 pr-9 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                    onChange={(event) => setForm((current) => ({ ...current, paymentStatus: event.target.value }))}
                    value={form.paymentStatus}
                  >
                    <option value="paid">Paid</option>
                    <option value="pending">Pending</option>
                    <option value="partial">Partial</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#082B59]/70" />
                </span>
              </label>

              <label className="block text-xs font-semibold text-[#082B59]">
                Source Reference
                <input
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                  onChange={(event) => setForm((current) => ({ ...current, sourceReference: event.target.value }))}
                  placeholder="e.g. LAB-0001 / Bill No."
                  value={form.sourceReference}
                />
              </label>

              <label className="block text-xs font-semibold text-[#082B59]">
                Transaction Ref.
                <input
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                  onChange={(event) => setForm((current) => ({ ...current, transactionReference: event.target.value }))}
                  placeholder="UTR / Receipt No."
                  value={form.transactionReference}
                />
              </label>
            </div>

            <label className="block text-xs font-semibold text-[#082B59]">
              Notes
              <textarea
                className="mt-1.5 min-h-20 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                placeholder="Additional remarks"
                value={form.notes}
              />
            </label>
          </form>
        </FormModal>
      )}

      {viewingExpense && (
        <FormModal
          className="max-w-xl"
          footer={(
            <div className="flex justify-end">
              <button
                className="h-10 cursor-pointer rounded-full border border-[#082B59]/25 bg-white px-5 text-xs font-semibold text-[#082B59] transition hover:bg-[#eef4fb]"
                onClick={() => setViewingExpense(null)}
                type="button"
              >
                Close
              </button>
            </div>
          )}
          icon={Receipt}
          kicker="Transaction Details & Audit"
          onClose={() => setViewingExpense(null)}
          subtitle={viewingExpense.title}
          title={viewingExpense.transactionCode}
        >
          <div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-6">
            <DetailItem label="Hospital Name" value={viewingExpense.hospitalName} />
            <DetailItem label="Hospital ID" mono value={String(viewingExpense.hospitalId)} />
            <DetailItem label="Source Module" value={<SourceBadge category={viewingExpense.category} source={viewingExpense.sourceModule} />} />
            <DetailItem label="Entry Type" value={<EntryTypeBadge type={viewingExpense.entryType} />} />
            <DetailItem label="Category" value={viewingExpense.category} />
            <DetailItem label="Amount" value={money(viewingExpense.amount)} />
            <DetailItem label="Running Balance" value={money(viewingExpense.runningBalance)} />
            <DetailItem label="Payment Status" value={<StatusPill status={viewingExpense.paymentStatus} />} />
            <DetailItem label="Party / Patient" value={viewingExpense.partyName} />
            <DetailItem label="Source Reference" mono value={viewingExpense.sourceReference} />
            <DetailItem label="Payment Method" value={formatPaymentMethod(viewingExpense.paymentMethod)} />
            <DetailItem label="Transaction Ref." mono value={viewingExpense.transactionReference} />
            <DetailItem label="Entry Date" value={viewingExpense.entryDate} />
            <DetailItem label="Created By" mono value={viewingExpense.createdBy} />
            <DetailItem label="Updated By" mono value={viewingExpense.updatedBy} />
            <DetailItem label="Created At" value={formatRecordDate(viewingExpense.createdAt)} />
            <DetailItem full label="Updated At" value={formatRecordDate(viewingExpense.updatedAt)} />
            <DetailItem full label="Notes" value={viewingExpense.notes} />
          </div>
        </FormModal>
      )}

      {cancellingExpense && (
        <CancelConfirmModal
          error={cancelError}
          isSubmitting={isCancelling}
          label={`${cancellingExpense.transactionCode} (${money(cancellingExpense.amount)})`}
          onClose={() => setCancellingExpense(null)}
          onConfirm={handleConfirmCancel}
          title="Cancel Transaction"
        />
      )}
    </div>
  );
}
