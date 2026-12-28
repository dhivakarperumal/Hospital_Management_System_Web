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
  Landmark,
  Pencil,
  Plus,
  Search,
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
  StatusPill,
  filterCardStyle,
  formatPaymentMethod,
  glassCardStyle,
  money,
  todayInputDate,
} from "./FinanceUI";

const FUND_CATEGORIES = ["Capital", "Grant", "Donation", "Deposit", "Reserve", "Reimbursement", "Other"];
const PAYMENT_METHODS = [
  ["bank_transfer", "Bank Transfer"],
  ["cash", "Cash"],
  ["upi", "UPI"],
  ["card", "Card"],
  ["cheque", "Cheque"],
  ["other", "Other"],
];

function createEmptyForm() {
  return {
    title: "",
    category: "Capital",
    entryType: "credit",
    amount: "",
    paymentMethod: "bank_transfer",
    transactionReference: "",
    entryDate: todayInputDate(),
    description: "",
  };
}

export default function FundManagement() {
  const [funds, setFunds] = useState([]);
  const [hospitalInfo, setHospitalInfo] = useState({ id: null, name: "" });
  const [totals, setTotals] = useState({ credit: 0, debit: 0, balance: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [query, setQuery] = useState("");
  const [entryTypeFilter, setEntryTypeFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingFund, setEditingFund] = useState(null);
  const [form, setForm] = useState(createEmptyForm);
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const [viewingFund, setViewingFund] = useState(null);
  const [cancellingFund, setCancellingFund] = useState(null);
  const [cancelError, setCancelError] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);

  const loadFunds = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const { data } = await api.get("/admin/finance/funds");
      setFunds(data.funds || []);
      setHospitalInfo({ id: data.hospitalId, name: data.hospitalName || "" });
      setTotals(data.totals || { credit: 0, debit: 0, balance: 0 });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load hospital funds.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFunds();
  }, [loadFunds]);

  const filteredFunds = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return funds.filter((fund) => {
      const matchesSearch = !normalized || [
        fund.fundCode,
        fund.title,
        fund.category,
        fund.hospitalName,
        fund.transactionReference,
      ].some((value) => String(value || "").toLowerCase().includes(normalized));
      const matchesType = entryTypeFilter === "all" || fund.entryType === entryTypeFilter;
      const matchesCategory = categoryFilter === "all" || fund.category === categoryFilter;
      const matchesStatus = statusFilter === "all" || fund.status === statusFilter;
      return matchesSearch && matchesType && matchesCategory && matchesStatus;
    });
  }, [categoryFilter, entryTypeFilter, funds, query, statusFilter]);

  const thisMonthCount = useMemo(() => {
    const prefix = todayInputDate().slice(0, 7);
    return funds.filter((fund) => fund.status === "active" && String(fund.entryDate || "").startsWith(prefix)).length;
  }, [funds]);

  const pageCount = Math.max(1, Math.ceil(filteredFunds.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const pageFunds = filteredFunds.slice((safePage - 1) * pageSize, safePage * pageSize);
  const firstRecord = filteredFunds.length ? (safePage - 1) * pageSize + 1 : 0;
  const lastRecord = Math.min(safePage * pageSize, filteredFunds.length);

  const openAddModal = () => {
    setEditingFund(null);
    setForm(createEmptyForm());
    setFormError("");
    setIsFormOpen(true);
  };

  const openEditModal = (fund) => {
    setEditingFund(fund);
    setForm({
      title: fund.title || "",
      category: fund.category || "Capital",
      entryType: fund.entryType || "credit",
      amount: String(fund.amount ?? ""),
      paymentMethod: fund.paymentMethod || "bank_transfer",
      transactionReference: fund.transactionReference || "",
      entryDate: fund.entryDate || todayInputDate(),
      description: fund.description || "",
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
      const { data } = editingFund
        ? await api.put(`/admin/finance/funds/${encodeURIComponent(editingFund.id)}`, payload)
        : await api.post("/admin/finance/funds", payload);
      setIsFormOpen(false);
      setNotice(data.message || (editingFund ? "Fund entry updated." : "Fund entry added."));
      await loadFunds();
    } catch (requestError) {
      setFormError(requestError.response?.data?.message || "Could not save fund entry.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancellingFund) return;
    setIsCancelling(true);
    setCancelError("");
    setNotice("");
    try {
      const { data } = await api.patch(`/admin/finance/funds/${encodeURIComponent(cancellingFund.id)}/cancel`);
      setCancellingFund(null);
      setNotice(data.message || "Fund entry cancelled.");
      await loadFunds();
    } catch (requestError) {
      setCancelError(requestError.response?.data?.message || "Could not cancel fund entry.");
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="animate-in fade-in space-y-5">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassMetric
          icon={ArrowDownLeft}
          label="Total Funds Added"
          tone="teal"
          trend="Credit entries"
          value={money(totals.credit)}
        />
        <GlassMetric
          direction={totals.debit > 0 ? "down" : "up"}
          icon={ArrowUpRight}
          label="Total Withdrawals"
          tone="blue"
          trend="Debit adjustments"
          value={money(totals.debit)}
        />
        <GlassMetric
          icon={Wallet}
          label="Fund Balance"
          tone="cyan"
          trend="Credit − Debit"
          value={money(totals.balance)}
        />
        <GlassMetric
          icon={Landmark}
          label="Entries This Month"
          tone="navyTeal"
          trend={hospitalInfo.name || "Active hospital"}
          value={thisMonthCount}
        />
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
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex h-10 w-full min-w-0 items-center gap-2.5 rounded-full border border-slate-200/80 bg-white/95 px-4 shadow-[0_2px_8px_-4px_rgba(8,43,89,0.09)] transition focus-within:border-[#00877F] focus-within:ring-4 focus-within:ring-[#00A99D]/15 sm:max-w-sm">
              <Search className="h-4 w-4 shrink-0 text-[#00877F]" strokeWidth={2} />
              <input
                aria-label="Search funds"
                className="w-full bg-transparent text-xs font-medium text-slate-700 outline-none placeholder:text-slate-400"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search fund code, title, reference..."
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
            <button
              className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 text-xs font-semibold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389]"
              onClick={openAddModal}
              type="button"
            >
              <Plus className="h-4 w-4" strokeWidth={2.2} />
              Add Fund
            </button>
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
                { value: "credit", label: "Credit (Added)" },
                { value: "debit", label: "Debit (Withdrawal)" },
              ]}
              value={entryTypeFilter}
            />
            <CustomFilterSelect
              icon={Landmark}
              label="Category"
              onChange={(nextValue) => {
                setCategoryFilter(nextValue);
                setCurrentPage(1);
              }}
              options={[
                { value: "all", label: "All Categories" },
                ...FUND_CATEGORIES.map((category) => ({ value: category, label: category })),
              ]}
              value={categoryFilter}
            />
            <CustomFilterSelect
              icon={Activity}
              label="Status"
              onChange={(nextValue) => {
                setStatusFilter(nextValue);
                setCurrentPage(1);
              }}
              options={[
                { value: "all", label: "All Status" },
                { value: "active", label: "Active" },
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
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/90 bg-gradient-to-br from-[#dcf6f2] to-[#bcece5] text-[#007a73]">
              <Landmark className="h-5 w-5" strokeWidth={2} />
            </span>
            <div className="flex flex-wrap items-baseline gap-2">
              <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">Hospital Fund Ledger</h3>
              <span className="text-xs font-medium text-slate-500">({filteredFunds.length} records)</span>
            </div>
          </div>
          {hospitalInfo.name && (
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#087EBD]/25 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#082B59]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#087EBD]" />
              {hospitalInfo.name} (#{hospitalInfo.id})
            </span>
          )}
        </div>

        {isLoading ? (
          <p className="px-5 py-14 text-center text-sm text-slate-500">Loading fund records…</p>
        ) : (
          <div className="px-4 pb-4 sm:px-5">
            <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-[0_6px_18px_-14px_rgba(8,43,89,0.22)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[960px] border-separate border-spacing-0 text-left">
                  <thead className="bg-[#082B59]">
                    <tr>
                      {[
                        { label: "Fund Code", sortable: true },
                        { label: "Title / Category", sortable: true },
                        { label: "Hospital", sortable: false },
                        { label: "Type", sortable: false },
                        { label: "Amount", sortable: true },
                        { label: "Payment", sortable: false },
                        { label: "Date", sortable: true },
                        { label: "Status", sortable: false },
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
                    {pageFunds.map((fund) => (
                      <tr className="group transition hover:bg-[#f2f6fb]" key={fund.id}>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 font-mono text-[11px] font-bold text-[#00877F] group-last:border-b-0 sm:px-5">
                          {fund.fundCode}
                        </td>
                        <td className="border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                          <p className="text-xs font-bold text-[#082B59]">{fund.title}</p>
                          <p className="mt-0.5 text-[11px] text-slate-500">{fund.category}</p>
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs text-slate-600 group-last:border-b-0 sm:px-5">
                          <p className="font-semibold text-[#082B59]">{fund.hospitalName}</p>
                          <p className="font-mono text-[10px] text-slate-400">ID: {fund.hospitalId}</p>
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                          <EntryTypeBadge type={fund.entryType} />
                        </td>
                        <td className={`whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-extrabold group-last:border-b-0 sm:px-5 ${fund.entryType === "credit" ? "text-[#00877F]" : "text-[#082B59]"}`}>
                          {fund.entryType === "credit" ? "+" : "−"} {money(fund.amount)}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs text-slate-600 group-last:border-b-0 sm:px-5">
                          {formatPaymentMethod(fund.paymentMethod)}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs text-slate-600 group-last:border-b-0 sm:px-5">
                          {fund.entryDate || "—"}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                          <StatusPill status={fund.status} />
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                          <div className="flex items-center gap-1.5">
                            <button
                              aria-label={`View ${fund.fundCode}`}
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#00877F] bg-[#00877F] text-white transition hover:bg-white hover:text-[#00877F]"
                              onClick={() => setViewingFund(fund)}
                              title="View"
                              type="button"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            {fund.status === "active" && (
                              <>
                                <button
                                  aria-label={`Edit ${fund.fundCode}`}
                                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#00877F] bg-white text-[#00877F] transition hover:bg-[#00877F] hover:text-white"
                                  onClick={() => openEditModal(fund)}
                                  title="Edit"
                                  type="button"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  aria-label={`Cancel ${fund.fundCode}`}
                                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#00877F] bg-[#00877F] text-white transition hover:bg-white hover:text-[#00877F]"
                                  onClick={() => {
                                    setCancellingFund(fund);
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
                    {!pageFunds.length && (
                      <tr>
                        <td className="px-5 py-14 text-center text-sm text-slate-500" colSpan={9}>
                          {funds.length ? "No fund records match your filters." : "No funds added yet. Click Add Fund to record the first entry."}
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
            Showing {firstRecord}–{lastRecord} of {filteredFunds.length} records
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
                form="fund-entry-form"
                type="submit"
              >
                {isSaving ? "Saving…" : editingFund ? "Update Fund" : "Save Fund"}
              </button>
            </div>
          )}
          icon={Landmark}
          kicker="Fund Management"
          onClose={() => {
            if (!isSaving) setIsFormOpen(false);
          }}
          subtitle={hospitalInfo.name ? `${hospitalInfo.name} · Auto-syncs to Expenses Ledger` : "Auto-syncs to Expenses Ledger"}
          title={editingFund ? `Edit ${editingFund.fundCode}` : "Add Hospital Fund"}
        >
          <form className="space-y-4 p-5 sm:p-6" id="fund-entry-form" onSubmit={handleSubmit}>
            {formError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700" role="alert">
                {formError}
              </p>
            )}
            <label className="block text-xs font-semibold text-[#082B59]">
              Title<span className="ml-1 text-[#00877F]">*</span>
              <input
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                placeholder="e.g. Initial Working Capital"
                required
                value={form.title}
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#082B59]">
                Entry Type<span className="ml-1 text-[#00877F]">*</span>
                <span className="relative mt-1.5 block">
                  <select
                    className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-slate-200/90 bg-white/95 pl-3.5 pr-9 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                    onChange={(event) => setForm((current) => ({ ...current, entryType: event.target.value }))}
                    value={form.entryType}
                  >
                    <option value="credit">Credit (Add Fund)</option>
                    <option value="debit">Debit (Withdrawal)</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#082B59]/70" />
                </span>
              </label>

              <label className="block text-xs font-semibold text-[#082B59]">
                Category<span className="ml-1 text-[#00877F]">*</span>
                <span className="relative mt-1.5 block">
                  <select
                    className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-slate-200/90 bg-white/95 pl-3.5 pr-9 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                    onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
                    value={form.category}
                  >
                    {FUND_CATEGORIES.map((category) => (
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
                Reference No.
                <input
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                  onChange={(event) => setForm((current) => ({ ...current, transactionReference: event.target.value }))}
                  placeholder="UTR / Cheque / Receipt No."
                  value={form.transactionReference}
                />
              </label>
            </div>

            <label className="block text-xs font-semibold text-[#082B59]">
              Description / Notes
              <textarea
                className="mt-1.5 min-h-20 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                placeholder="Optional remarks about this fund entry"
                value={form.description}
              />
            </label>
          </form>
        </FormModal>
      )}

      {viewingFund && (
        <FormModal
          className="max-w-xl"
          footer={(
            <div className="flex justify-end">
              <button
                className="h-10 cursor-pointer rounded-full border border-[#082B59]/25 bg-white px-5 text-xs font-semibold text-[#082B59] transition hover:bg-[#eef4fb]"
                onClick={() => setViewingFund(null)}
                type="button"
              >
                Close
              </button>
            </div>
          )}
          icon={Landmark}
          kicker="Fund Details & Audit"
          onClose={() => setViewingFund(null)}
          subtitle={viewingFund.title}
          title={viewingFund.fundCode}
        >
          <div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-6">
            <DetailItem label="Hospital Name" value={viewingFund.hospitalName} />
            <DetailItem label="Hospital ID" mono value={String(viewingFund.hospitalId)} />
            <DetailItem label="Entry Type" value={<EntryTypeBadge type={viewingFund.entryType} />} />
            <DetailItem label="Status" value={<StatusPill status={viewingFund.status} />} />
            <DetailItem label="Category" value={viewingFund.category} />
            <DetailItem label="Amount" value={money(viewingFund.amount)} />
            <DetailItem label="Payment Method" value={formatPaymentMethod(viewingFund.paymentMethod)} />
            <DetailItem label="Reference No." mono value={viewingFund.transactionReference} />
            <DetailItem label="Entry Date" value={viewingFund.entryDate} />
            <DetailItem label="Created By" mono value={viewingFund.createdBy} />
            <DetailItem label="Updated By" mono value={viewingFund.updatedBy} />
            <DetailItem label="Created At" value={formatRecordDate(viewingFund.createdAt)} />
            <DetailItem full label="Updated At" value={formatRecordDate(viewingFund.updatedAt)} />
            <DetailItem full label="Description" value={viewingFund.description} />
          </div>
        </FormModal>
      )}

      {cancellingFund && (
        <CancelConfirmModal
          error={cancelError}
          isSubmitting={isCancelling}
          label={`${cancellingFund.fundCode} (${money(cancellingFund.amount)})`}
          onClose={() => setCancellingFund(null)}
          onConfirm={handleConfirmCancel}
          title="Cancel Fund Entry"
        />
      )}
    </div>
  );
}
