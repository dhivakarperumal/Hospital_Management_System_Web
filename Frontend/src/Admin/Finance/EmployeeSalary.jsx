import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  Banknote,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  History,
  LayoutGrid,
  Loader2,
  Pencil,
  Plus,
  Printer,
  ReceiptText,
  Search,
  Table2,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  X,
} from "lucide-react";
import api from "../../api";
import FormModal from "../../Pharmacist/FormModal";
import {
  CustomFilterSelect,
  GlassMetric,
  PageSizePicker,
} from "../../Pharmacist/Medicine/CatalogueUI";
import {
  filterCardStyle,
  formatPaymentMethod,
  glassCardStyle,
  money,
  todayInputDate,
} from "./FinanceUI";
import PayslipModal from "./PayslipModal";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const PAYMENT_METHODS = [
  ["bank_transfer", "Bank Transfer"],
  ["cash", "Cash"],
  ["upi", "UPI"],
  ["cheque", "Cheque"],
  ["card", "Card"],
  ["other", "Other"],
];

function createEmptyForm() {
  const now = new Date();
  return {
    employee_id: "",
    month: now.getMonth() + 1,
    year: now.getFullYear(),
    basic_salary: 0,
    allowances: 0,
    present_days: 0,
    half_days: 0,
    leave_days: 0,
    leave_deduction: 0,
    incentive_percentage: "",
    incentive_amount: 0,
    additional_deduction: "",
    total_salary: 0,
    bank_name: "",
    account_holder_name: "",
    account_number: "",
    ifsc_code: "",
    upi_id: "",
    payment_method: "bank_transfer",
    payment_date: todayInputDate(),
    transaction_reference: "",
    notes: "",
    alreadyPaid: false,
    existingPaidInfo: null,
  };
}

function formatRoleLabel(role) {
  const cleaned = String(role || "Staff").trim().replace(/[_-]+/g, " ");
  return cleaned.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function calculateTotals({ basic_salary, allowances, present_days, half_days, month, year, incentive_percentage, additional_deduction }) {
  const basic = Number(basic_salary) || 0;
  const allow = Number(allowances) || 0;
  const pDays = Number(present_days) || 0;
  const hDays = Number(half_days) || 0;
  const effectivePresent = Number((pDays + hDays * 0.5).toFixed(2));
  const daysInMonth = new Date(Number(year) || new Date().getFullYear(), Number(month) || 1, 0).getDate();

  const dailyBasic = daysInMonth > 0 ? Number((basic / daysInMonth).toFixed(2)) : 0;
  const dailyAllowance = daysInMonth > 0 ? Number((allow / daysInMonth).toFixed(2)) : 0;
  const dailyTotal = Number(((basic + allow) / (daysInMonth || 1)).toFixed(2));

  const earnedBasic = basic > 0 && effectivePresent > 0 ? Number(((basic / daysInMonth) * effectivePresent).toFixed(2)) : 0;
  const earnedAllowances = allow > 0 && effectivePresent > 0 ? Number(((allow / daysInMonth) * effectivePresent).toFixed(2)) : 0;

  const incPct = Number(incentive_percentage) || 0;
  const incAmount = incPct > 0 ? Number(((basic * incPct) / 100).toFixed(2)) : 0;
  const addDeduct = Number(additional_deduction) || 0;

  const total = Number((earnedBasic + earnedAllowances + incAmount - addDeduct).toFixed(2));
  return {
    daysInMonth,
    effectivePresent,
    dailyBasic,
    dailyAllowance,
    dailyTotal,
    earnedBasic,
    earnedAllowances,
    incentive_amount: incAmount,
    addDeduct,
    total_salary: total > 0 ? total : 0,
  };
}

function DeleteSalaryModal({ record, isDeleting, error, onClose, onConfirm }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape" && !isDeleting) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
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
        aria-labelledby="delete-salary-title"
        aria-modal="true"
        className="w-full max-w-sm rounded-2xl border border-slate-100 bg-white p-6 text-center shadow-2xl"
        role="dialog"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eaf1fa] text-[#082B59]">
          <Trash2 className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-[#082B59]" id="delete-salary-title">
          Delete Salary Record
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Remove salary record for <span className="font-semibold text-[#082B59]">{record.employee_name}</span> ({MONTHS[(record.salary_month || 1) - 1]} {record.salary_year})? Its linked expense entry will also be removed.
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
            className="flex-1 cursor-pointer rounded-full bg-[#082B59] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#051F42] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isDeleting}
            onClick={onConfirm}
            type="button"
          >
            {isDeleting ? "Deleting…" : "Confirm Delete"}
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}

export default function EmployeeSalary() {
  const currentYear = new Date().getFullYear();

  const [employees, setEmployees] = useState([]);
  const [history, setHistory] = useState([]);
  const [totals, setTotals] = useState({ totalPaid: 0, totalIncentives: 0, totalDeductions: 0, recordsCount: 0 });
  const [hospitalName, setHospitalName] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [filterMonth, setFilterMonth] = useState("all");
  const [filterYear, setFilterYear] = useState("all");
  const [viewMode, setViewMode] = useState("table");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Pay / Edit modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(createEmptyForm);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Attendance history popup inside form
  const [attModalEmp, setAttModalEmp] = useState(null);
  const [attRows, setAttRows] = useState([]);
  const [attLoading, setAttLoading] = useState(false);
  const [attError, setAttError] = useState("");

  // Payslip & Delete modals
  const [selectedPayslip, setSelectedPayslip] = useState(null);
  const [deletingRecord, setDeletingRecord] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const [empRes, histRes] = await Promise.all([
        api.get("/admin/employees"),
        api.get("/admin/salaries/history"),
      ]);
      setEmployees(Array.isArray(empRes.data?.employees) ? empRes.data.employees : []);
      setHistory(Array.isArray(histRes.data?.data) ? histRes.data.data : []);
      setTotals(histRes.data?.totals || { totalPaid: 0, totalIncentives: 0, totalDeductions: 0, recordsCount: 0 });
      setHospitalName(histRes.data?.hospitalName || "");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load employee salary data.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Fetch employee salary & attendance details when creating a new salary entry
  useEffect(() => {
    if (!isFormOpen || editId || !form.employee_id || !form.month || !form.year) return undefined;
    let cancelled = false;
    setDetailsLoading(true);
    setFormError("");
    api
      .get(`/admin/salaries/details?employee_id=${encodeURIComponent(form.employee_id)}&month=${form.month}&year=${form.year}`)
      .then(({ data }) => {
        if (cancelled) return;
        const emp = data?.data || {};
        const basic = Number(emp.basic_salary) || 0;
        const allowances = Number(emp.allowances) || 0;
        const presentDays = Number(emp.present_days) || 0;
        const halfDays = Number(emp.half_days) || 0;
        const leaveDays = Number(emp.leave_days) || 0;
        const daysInMonth = new Date(Number(form.year), Number(form.month), 0).getDate();
        const leaveDeduct = basic > 0 && leaveDays > 0 ? Number(((basic / daysInMonth) * leaveDays).toFixed(2)) : 0;

        if (emp.alreadyPaid) {
          const paidDate = emp.existingSalary?.payment_date ? String(emp.existingSalary.payment_date).slice(0, 10) : "";
          const paidAmt = emp.existingSalary?.total_salary ? ` (${money(emp.existingSalary.total_salary)})` : "";
          setFormError(
            `Salary already paid for ${emp.employee_name || "this employee"} for ${MONTHS[form.month - 1]} ${form.year}${paidDate ? ` on ${paidDate}` : ""}${paidAmt}. Only one salary payment is allowed per employee per month.`,
          );
        }

        setForm((current) => {
          const calc = calculateTotals({
            basic_salary: basic,
            allowances,
            present_days: presentDays,
            half_days: halfDays,
            month: current.month,
            year: current.year,
            incentive_percentage: current.incentive_percentage,
            additional_deduction: current.additional_deduction,
          });
          return {
            ...current,
            basic_salary: basic,
            allowances,
            present_days: presentDays,
            half_days: halfDays,
            leave_days: leaveDays,
            leave_deduction: leaveDeduct,
            incentive_amount: calc.incentive_amount,
            total_salary: calc.total_salary,
            bank_name: emp.bank_name || "",
            account_holder_name: emp.account_holder_name || "",
            account_number: emp.account_number || "",
            ifsc_code: emp.ifsc_code || "",
            upi_id: emp.upi_id || "",
            alreadyPaid: Boolean(emp.alreadyPaid),
            existingPaidInfo: emp.existingSalary || null,
          };
        });
      })
      .catch((err) => {
        if (!cancelled) setFormError(err.response?.data?.message || "Could not load salary details.");
      })
      .finally(() => {
        if (!cancelled) setDetailsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [editId, form.employee_id, form.month, form.year, isFormOpen]);

  // Load attendance history popup inside form
  useEffect(() => {
    if (!attModalEmp) return undefined;
    let cancelled = false;
    setAttLoading(true);
    setAttError("");
    api
      .get(`/attendance/${encodeURIComponent(attModalEmp.id)}?month=${form.month}&year=${form.year}`)
      .then(({ data }) => {
        if (!cancelled) setAttRows(Array.isArray(data?.data) ? data.data : []);
      })
      .catch((err) => {
        if (!cancelled) setAttError(err.response?.data?.message || "Could not load attendance history.");
      })
      .finally(() => {
        if (!cancelled) setAttLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [attModalEmp, form.month, form.year]);

  const updateFormField = (name, value) => {
    setForm((current) => {
      const next = { ...current, [name]: value };
      if (["incentive_percentage", "additional_deduction", "basic_salary", "allowances", "present_days", "half_days"].includes(name)) {
        const calc = calculateTotals(next);
        next.incentive_amount = calc.incentive_amount;
        next.total_salary = calc.total_salary;
      }
      return next;
    });
  };

  const openPayModal = () => {
    setEditId(null);
    setForm(createEmptyForm());
    setFormError("");
    setIsFormOpen(true);
  };

  const openEditModal = (record) => {
    setEditId(record.id);
    setForm({
      employee_id: String(record.employee_record_id || record.employee_id),
      month: record.salary_month,
      year: record.salary_year,
      basic_salary: record.basic_salary,
      allowances: record.allowances || 0,
      present_days: record.present_days,
      half_days: record.half_days || 0,
      leave_days: record.leave_days,
      leave_deduction: record.leave_deduction,
      incentive_percentage: record.incentive_percentage || "",
      incentive_amount: record.incentive_amount,
      additional_deduction: record.additional_deduction || "",
      total_salary: record.total_salary,
      bank_name: record.bank_name || "",
      account_holder_name: record.account_holder_name || "",
      account_number: record.account_number || "",
      ifsc_code: record.ifsc_code || "",
      upi_id: record.upi_id || "",
      payment_method: record.payment_method || "bank_transfer",
      payment_date: record.payment_date || todayInputDate(),
      transaction_reference: record.transaction_reference || "",
      notes: record.notes || "",
      alreadyPaid: false,
      existingPaidInfo: null,
    });
    setFormError("");
    setIsFormOpen(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!form.employee_id) {
      setFormError("Please select an employee.");
      return;
    }
    if (form.alreadyPaid && !editId) {
      setFormError("Salary has already been paid for this employee for the selected month.");
      return;
    }
    if (Number(form.total_salary) <= 0) {
      setFormError("Total salary must be greater than ₹0.");
      return;
    }

    setIsSaving(true);
    setFormError("");
    setNotice("");
    try {
      const payload = {
        employee_id: form.employee_id,
        month: Number(form.month),
        year: Number(form.year),
        basic_salary: Number(form.basic_salary) || 0,
        allowances: Number(form.allowances) || 0,
        present_days: Number(form.present_days) || 0,
        half_days: Number(form.half_days) || 0,
        leave_days: Number(form.leave_days) || 0,
        leave_deduction: Number(form.leave_deduction) || 0,
        incentive_percentage: Number(form.incentive_percentage) || 0,
        incentive_amount: Number(form.incentive_amount) || 0,
        additional_deduction: Number(form.additional_deduction) || 0,
        total_salary: Number(form.total_salary) || 0,
        payment_method: form.payment_method,
        payment_date: form.payment_date,
        transaction_reference: form.transaction_reference,
        notes: form.notes,
      };
      const { data } = editId
        ? await api.put(`/admin/salaries/pay/${editId}`, payload)
        : await api.post("/admin/salaries/pay", payload);
      setIsFormOpen(false);
      setNotice(data?.message || (editId ? "Salary updated successfully." : "Salary paid successfully."));
      await loadData();
    } catch (requestError) {
      setFormError(requestError.response?.data?.message || "Could not save salary record.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingRecord) return;
    setIsDeleting(true);
    setDeleteError("");
    setNotice("");
    try {
      const { data } = await api.delete(`/admin/salaries/pay/${deletingRecord.id}`);
      setDeletingRecord(null);
      setNotice(data?.message || "Salary record deleted.");
      await loadData();
    } catch (requestError) {
      setDeleteError(requestError.response?.data?.message || "Could not delete salary record.");
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((item) => {
      const matchesMonth = filterMonth === "all" || Number(item.salary_month) === Number(filterMonth);
      const matchesYear = filterYear === "all" || Number(item.salary_year) === Number(filterYear);
      const matchesSearch =
        !q ||
        [item.employee_name, item.employee_code, item.designation, item.employee_role, item.transaction_reference]
          .some((val) => String(val || "").toLowerCase().includes(q));
      return matchesMonth && matchesYear && matchesSearch;
    });
  }, [filterMonth, filterYear, history, search]);

  const pageCount = Math.max(1, Math.ceil(filteredHistory.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const pageRows = filteredHistory.slice((safePage - 1) * pageSize, safePage * pageSize);
  const firstRecord = filteredHistory.length ? (safePage - 1) * pageSize + 1 : 0;
  const lastRecord = Math.min(safePage * pageSize, filteredHistory.length);

  const selectedFormEmployee = useMemo(
    () => employees.find((emp) => String(emp.id) === String(form.employee_id)) || null,
    [employees, form.employee_id],
  );

  const paidEmployeeIdsForPeriod = useMemo(() => {
    const ids = new Set();
    history.forEach((row) => {
      if (Number(row.salary_month) === Number(form.month) && Number(row.salary_year) === Number(form.year)) {
        if (row.employee_record_id) ids.add(String(row.employee_record_id));
        if (row.employee_id) ids.add(String(row.employee_id));
        if (row.employee_code) ids.add(`code:${row.employee_code}`);
      }
    });
    return ids;
  }, [form.month, form.year, history]);

  const calcBreakdown = useMemo(() => calculateTotals(form), [form]);

  const yearOptions = useMemo(() => {
    const set = new Set([currentYear - 1, currentYear, currentYear + 1]);
    history.forEach((row) => {
      if (row.salary_year) set.add(Number(row.salary_year));
    });
    return [...set].sort((a, b) => b - a);
  }, [currentYear, history]);

  return (
    <div className="animate-in fade-in space-y-5">
      {/* KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassMetric
          icon={Wallet}
          label="Total Salary Paid"
          tone="teal"
          trend="Posted to Expenses ledger"
          value={money(totals.totalPaid)}
        />
        <GlassMetric
          icon={Users}
          label="Salary Records"
          tone="blue"
          trend={`${employees.length} active staff`}
          value={totals.recordsCount}
        />
        <GlassMetric
          icon={TrendingUp}
          label="Total Incentives"
          tone="cyan"
          trend="Performance bonuses"
          value={money(totals.totalIncentives)}
        />
        <GlassMetric
          direction={totals.totalDeductions > 0 ? "down" : "up"}
          icon={Banknote}
          label="Total Deductions"
          tone="navyTeal"
          trend="Leave & additional"
          value={money(totals.totalDeductions)}
        />
      </section>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700" role="alert">
          <span className="inline-flex items-center gap-2"><AlertCircle className="h-4 w-4 shrink-0" />{error}</span>
          <button className="cursor-pointer" onClick={() => setError("")} type="button"><X className="h-3.5 w-3.5" /></button>
        </div>
      )}

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#00877F]/25 bg-[#e5f6f3] px-4 py-3 text-xs font-medium text-[#006660]" role="status">
          <span className="inline-flex items-center gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-[#00877F]" />{notice}</span>
          <button className="cursor-pointer" onClick={() => setNotice("")} type="button"><X className="h-3.5 w-3.5" /></button>
        </div>
      )}

      {/* Search & Filter Card */}
      <section
        className="rounded-[20px] border border-white/90 p-4 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-5"
        style={filterCardStyle}
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <label className="relative w-full min-w-[220px] max-w-xs">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#00877F]" />
              <input
                aria-label="Search salary history"
                className="h-10 w-full rounded-full border border-slate-200/90 bg-white pl-10 pr-4 text-xs text-[#082B59] outline-none transition placeholder:text-slate-400 focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                onChange={(event) => {
                  setSearch(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search employee, code, ref…"
                type="search"
                value={search}
              />
            </label>

            <CustomFilterSelect
              icon={CalendarDays}
              label="Month"
              onChange={(val) => {
                setFilterMonth(val);
                setCurrentPage(1);
              }}
              options={[
                { value: "all", label: "All Months" },
                ...MONTHS.map((label, idx) => ({ value: String(idx + 1), label })),
              ]}
              value={String(filterMonth)}
            />

            <CustomFilterSelect
              icon={CalendarDays}
              label="Year"
              onChange={(val) => {
                setFilterYear(val);
                setCurrentPage(1);
              }}
              options={[
                { value: "all", label: "All Years" },
                ...yearOptions.map((yr) => ({ value: String(yr), label: String(yr) })),
              ]}
              value={String(filterYear)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex h-10 items-center gap-1 rounded-full border border-slate-200/80 bg-white p-1">
              <button
                aria-label="Table view"
                aria-pressed={viewMode === "table"}
                className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition ${
                  viewMode === "table" ? "bg-gradient-to-r from-[#00877F] to-[#00A99D] text-white" : "text-slate-500 hover:text-[#082B59]"
                }`}
                onClick={() => setViewMode("table")}
                type="button"
              >
                <Table2 className="h-4 w-4" />
              </button>
              <button
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
                className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition ${
                  viewMode === "grid" ? "bg-gradient-to-r from-[#00877F] to-[#00A99D] text-white" : "text-slate-500 hover:text-[#082B59]"
                }`}
                onClick={() => setViewMode("grid")}
                type="button"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>

            <button
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 text-xs font-bold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389]"
              onClick={openPayModal}
              type="button"
            >
              <Plus className="h-4 w-4" />
              Pay Salary
            </button>
          </div>
        </div>
      </section>

      {/* Salary History List */}
      <section
        className="rounded-[20px] border border-white/90 bg-white/95 ring-1 ring-[#00877F]/15 backdrop-blur-md"
        style={glassCardStyle}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-t-[20px] px-4 py-4 sm:px-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#dcf6f2] to-[#bcece5] text-[#007a73]">
              <ReceiptText className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[15px] font-bold text-[#082B59]">Salary History</h2>
              <p className="text-xs text-slate-500">
                {filteredHistory.length} payroll {filteredHistory.length === 1 ? "record" : "records"} · automatically synced to Expenses
              </p>
            </div>
          </div>
        </div>

        {isLoading ? (
          <p className="px-5 py-14 text-center text-sm text-slate-500">Loading salary records…</p>
        ) : viewMode === "table" ? (
          <div className="px-4 pb-4 sm:px-5">
            <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-[0_6px_18px_-14px_rgba(8,43,89,0.22)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] border-separate border-spacing-0 text-left">
                  <thead className="bg-[#082B59]">
                    <tr>
                      {[
                        { label: "Employee", sortable: true },
                        { label: "Period", sortable: true },
                        { label: "Basic", sortable: false },
                        { label: "Attendance", sortable: false },
                        { label: "Incentive", sortable: false },
                        { label: "Deductions", sortable: false },
                        { label: "Net Paid", sortable: false },
                        { label: "Payment", sortable: false },
                        { label: "Actions", sortable: false },
                      ].map(({ label, sortable }) => (
                        <th
                          className="whitespace-nowrap border-b-[3px] border-[#00A99D] px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.07em] text-white first:rounded-tl-2xl last:rounded-tr-2xl sm:px-5"
                          key={label}
                        >
                          <span className="inline-flex items-center gap-1">
                            {label}
                            {sortable && <ChevronsUpDown className="h-3 w-3 text-[#5FE3D4]" />}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((row) => {
                      const monthLabel = MONTHS[(row.salary_month || 1) - 1]?.slice(0, 3) || "";
                      const totalDed = Number(row.leave_deduction || 0) + Number(row.additional_deduction || 0);
                      return (
                        <tr className="group transition hover:bg-[#f2f6fb]" key={row.id}>
                          <td className="border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                            <p className="text-xs font-bold text-[#082B59]">{row.employee_name}</p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {row.employee_code || "Staff"} · {formatRoleLabel(row.employee_role)}
                            </p>
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                            <span className="rounded-full bg-[#e3f5fc] px-3 py-1 text-[11px] font-semibold text-[#087EBD]">
                              {monthLabel} {row.salary_year}
                            </span>
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-semibold text-[#082B59] group-last:border-b-0 sm:px-5">
                            {money(row.basic_salary)}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-[11px] group-last:border-b-0 sm:px-5">
                            <span className="font-semibold text-[#007a73]">{row.present_days}P</span>
                            <span className="mx-1 text-slate-300">/</span>
                            <span className="font-semibold text-[#087EBD]">{row.half_days || 0}H</span>
                            <span className="mx-1 text-slate-300">/</span>
                            <span className="font-semibold text-[#082B59]">{row.leave_days}L</span>
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-semibold text-[#007a73] group-last:border-b-0 sm:px-5">
                            {money(row.incentive_amount)}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-semibold text-slate-600 group-last:border-b-0 sm:px-5">
                            {money(totalDed)}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-extrabold text-[#007a73] group-last:border-b-0 sm:px-5">
                            {money(row.total_salary)}
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-[11px] group-last:border-b-0 sm:px-5">
                            <p className="font-semibold text-[#082B59]">{formatPaymentMethod(row.payment_method)}</p>
                            <p className="text-slate-500">{row.payment_date}</p>
                          </td>
                          <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0 sm:px-5">
                            <div className="flex items-center gap-1.5">
                              <button
                                aria-label={`View payslip for ${row.employee_name}`}
                                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#00877F]/25 bg-[#00877F] text-white transition hover:bg-white hover:text-[#00877F]"
                                onClick={() => setSelectedPayslip(row)}
                                title="View & Print Payslip"
                                type="button"
                              >
                                <Printer className="h-3.5 w-3.5" />
                              </button>
                              <button
                                aria-label={`Edit salary for ${row.employee_name}`}
                                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#00877F]/35 bg-white text-[#00877F] transition hover:bg-[#00877F] hover:text-white"
                                onClick={() => openEditModal(row)}
                                title="Edit Salary"
                                type="button"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                aria-label={`Delete salary for ${row.employee_name}`}
                                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#082B59]/20 bg-[#082B59] text-white transition hover:bg-white hover:text-[#082B59]"
                                onClick={() => {
                                  setDeleteError("");
                                  setDeletingRecord(row);
                                }}
                                title="Delete Salary"
                                type="button"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {!pageRows.length && (
                      <tr>
                        <td className="px-5 py-14 text-center text-sm text-slate-500" colSpan={9}>
                          No salary records found. Click <span className="font-semibold text-[#00877F]">Pay Salary</span> to record payroll.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid gap-3.5 px-4 pb-4 sm:grid-cols-2 sm:px-5 xl:grid-cols-3">
            {pageRows.map((row) => (
              <article
                className="rounded-2xl border border-[#082B59]/10 bg-gradient-to-br from-white via-white to-[#f0fbf8]/60 p-4 shadow-xs"
                key={row.id}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#082B59]">{row.employee_name}</p>
                    <p className="text-[11px] text-slate-500">{row.employee_code || "Staff"} · {formatRoleLabel(row.employee_role)}</p>
                  </div>
                  <span className="rounded-full bg-[#e3f5fc] px-2.5 py-0.5 text-[11px] font-semibold text-[#087EBD]">
                    {MONTHS[(row.salary_month || 1) - 1]?.slice(0, 3)} {row.salary_year}
                  </span>
                </div>
                <div className="mt-3 flex items-baseline justify-between border-t border-slate-100 pt-3">
                  <span className="text-xs text-slate-500">Net Paid</span>
                  <span className="text-base font-extrabold text-[#007a73]">{money(row.total_salary)}</span>
                </div>
                <div className="mt-3 flex items-center justify-end gap-1.5">
                  <button
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#00877F]/25 bg-[#00877F] text-white transition hover:bg-white hover:text-[#00877F]"
                    onClick={() => setSelectedPayslip(row)}
                    type="button"
                  >
                    <Printer className="h-3.5 w-3.5" />
                  </button>
                  <button
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#00877F]/35 bg-white text-[#00877F] transition hover:bg-[#00877F] hover:text-white"
                    onClick={() => openEditModal(row)}
                    type="button"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#082B59]/20 bg-[#082B59] text-white transition hover:bg-white hover:text-[#082B59]"
                    onClick={() => {
                      setDeleteError("");
                      setDeletingRecord(row);
                    }}
                    type="button"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            ))}
            {!pageRows.length && (
              <p className="col-span-full py-12 text-center text-sm text-slate-500">No salary records found.</p>
            )}
          </div>
        )}

        <div className="flex flex-col gap-3 rounded-b-[20px] border-t border-slate-100 px-4 py-3.5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <span className="font-medium">
            Showing {firstRecord}–{lastRecord} of {filteredHistory.length} records
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              aria-label="Previous page"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:opacity-40"
              disabled={safePage === 1}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              type="button"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-gradient-to-r from-[#00877F] to-[#00A99D] px-2.5 text-xs font-bold text-white">
              {safePage}
            </span>
            <span>of {pageCount}</span>
            <button
              aria-label="Next page"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:opacity-40"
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

      {/* Pay / Edit Salary Modal */}
      {isFormOpen && (
        <FormModal
          className="h-[88vh] max-w-3xl"
          footer={(
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                className="h-10 cursor-pointer rounded-full border border-slate-200 bg-white px-5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                disabled={isSaving}
                onClick={() => setIsFormOpen(false)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="h-10 cursor-pointer rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-6 text-xs font-bold text-white shadow-md transition hover:from-[#00736C] hover:to-[#009389] disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isSaving || detailsLoading || !form.employee_id || Number(form.total_salary) <= 0 || (!editId && form.alreadyPaid)}
                form="hospital-salary-form"
                type="submit"
              >
                {isSaving ? "Saving…" : editId ? "Update Salary" : form.alreadyPaid ? "Already Paid" : "Pay Salary"}
              </button>
            </div>
          )}
          icon={Wallet}
          kicker="Hospital Payroll"
          onClose={() => {
            if (!isSaving) setIsFormOpen(false);
          }}
          subtitle="Attendance-linked calculation · automatically recorded in Expenses & Ledger"
          title={editId ? "Edit Employee Salary" : "Pay Employee Salary"}
        >
          <form className="space-y-5 p-5 sm:p-6" id="hospital-salary-form" onSubmit={handleSave}>
            {formError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700" role="alert">
                {formError}
              </p>
            )}

            {/* Employee & Period */}
            <div className="rounded-2xl border border-[#082B59]/10 bg-white/90 p-4">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#082B59]">
                Employee &amp; Payroll Period
              </h3>
              <div className="grid gap-3.5 sm:grid-cols-3">
                <label className="block text-xs font-semibold text-[#082B59] sm:col-span-1">
                  Employee<span className="ml-1 text-[#00877F]">*</span>
                  <span className="relative mt-1.5 block">
                    <select
                      className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-8 text-xs font-medium outline-none focus:border-[#00877F] disabled:cursor-not-allowed disabled:bg-slate-100"
                      disabled={Boolean(editId)}
                      onChange={(event) => updateFormField("employee_id", event.target.value)}
                      required
                      value={form.employee_id}
                    >
                      <option value="">Select Employee</option>
                      {employees.map((emp) => {
                        const isPaidThisMonth =
                          !editId &&
                          (paidEmployeeIdsForPeriod.has(String(emp.id)) ||
                            (emp.employee_code && paidEmployeeIdsForPeriod.has(`code:${emp.employee_code}`)));
                        return (
                          <option key={emp.id} value={emp.id}>
                            {emp.first_name} {emp.last_name} ({emp.employee_code || "Staff"}){isPaidThisMonth ? " — Paid" : ""}
                          </option>
                        );
                      })}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#082B59]/70" />
                  </span>
                </label>

                <label className="block text-xs font-semibold text-[#082B59]">
                  Month<span className="ml-1 text-[#00877F]">*</span>
                  <span className="relative mt-1.5 block">
                    <select
                      className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-8 text-xs font-medium outline-none focus:border-[#00877F] disabled:cursor-not-allowed disabled:bg-slate-100"
                      disabled={Boolean(editId)}
                      onChange={(event) => updateFormField("month", Number(event.target.value))}
                      value={form.month}
                    >
                      {MONTHS.map((label, idx) => (
                        <option key={label} value={idx + 1}>{label}</option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#082B59]/70" />
                  </span>
                </label>

                <label className="block text-xs font-semibold text-[#082B59]">
                  Year<span className="ml-1 text-[#00877F]">*</span>
                  <span className="relative mt-1.5 block">
                    <select
                      className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-8 text-xs font-medium outline-none focus:border-[#00877F] disabled:cursor-not-allowed disabled:bg-slate-100"
                      disabled={Boolean(editId)}
                      onChange={(event) => updateFormField("year", Number(event.target.value))}
                      value={form.year}
                    >
                      {[currentYear - 1, currentYear, currentYear + 1].map((yr) => (
                        <option key={yr} value={yr}>{yr}</option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#082B59]/70" />
                  </span>
                </label>
              </div>

              {detailsLoading && (
                <p className="mt-3 flex items-center gap-2 text-xs font-medium text-[#00877F]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Fetching salary &amp; attendance details…
                </p>
              )}

              {!editId && form.alreadyPaid && (
                <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-300/70 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-bold">Already Paid for {MONTHS[(form.month || 1) - 1]} {form.year}</p>
                    <p className="mt-0.5 text-[11px] text-amber-800">
                      Each employee can be paid only <strong>once per month</strong>.
                      {form.existingPaidInfo?.payment_date ? ` Paid on ${String(form.existingPaidInfo.payment_date).slice(0, 10)}` : ""}
                      {form.existingPaidInfo?.total_salary ? ` (${money(form.existingPaidInfo.total_salary)})` : ""}. Use Edit on the history row if you need to adjust it.
                    </p>
                  </div>
                </div>
              )}

              {selectedFormEmployee && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#00877F]/15 bg-[#e9f7f4]/70 px-3.5 py-2.5 text-xs">
                  <span className="text-slate-600">
                    Attendance for <strong>{MONTHS[(form.month || 1) - 1]} {form.year}</strong>
                  </span>
                  <button
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#00877F]/30 bg-white px-3 py-1 text-[11px] font-bold text-[#007a73] transition hover:bg-[#00877F] hover:text-white"
                    onClick={() => setAttModalEmp(selectedFormEmployee)}
                    type="button"
                  >
                    <History className="h-3.5 w-3.5" />
                    View Attendance History
                  </button>
                </div>
              )}
            </div>

            {/* Salary Calculation */}
            <div className="rounded-2xl border border-[#082B59]/10 bg-white/90 p-4">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#082B59]">
                Salary Calculation
              </h3>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#082B59]">
                  Basic Salary (₹)
                  <input
                    className="mt-1.5 h-10 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 text-sm font-semibold text-slate-700 outline-none"
                    readOnly
                    type="number"
                    value={form.basic_salary}
                  />
                </label>
                <label className="block text-xs font-semibold text-[#082B59]">
                  Allowances (₹)
                  <input
                    className="mt-1.5 h-10 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 text-sm font-semibold text-slate-700 outline-none"
                    readOnly
                    type="number"
                    value={form.allowances}
                  />
                </label>
              </div>

              <div className="mt-3.5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <label className="block text-xs font-semibold text-[#082B59]">
                  Present Days
                  <input
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-[#007a73] outline-none focus:border-[#00877F]"
                    min="0"
                    onChange={(event) => updateFormField("present_days", event.target.value)}
                    step="0.5"
                    type="number"
                    value={form.present_days}
                  />
                </label>
                <label className="block text-xs font-semibold text-[#082B59]">
                  Half Days
                  <input
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-[#087EBD] outline-none focus:border-[#00877F]"
                    min="0"
                    onChange={(event) => updateFormField("half_days", event.target.value)}
                    step="0.5"
                    type="number"
                    value={form.half_days}
                  />
                </label>
                <label className="block text-xs font-semibold text-[#082B59]">
                  Leave / Absent
                  <input
                    className="mt-1.5 h-10 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 text-sm font-semibold text-slate-700 outline-none"
                    readOnly
                    type="number"
                    value={form.leave_days}
                  />
                </label>
                <label className="block text-xs font-semibold text-[#082B59]">
                  Leave Deduct (₹)
                  <input
                    className="mt-1.5 h-10 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 text-sm font-semibold text-slate-700 outline-none"
                    readOnly
                    type="number"
                    value={form.leave_deduction}
                  />
                </label>
              </div>

              <div className="mt-3.5 grid gap-3.5 sm:grid-cols-3">
                <label className="block text-xs font-semibold text-[#082B59]">
                  Incentive (%)
                  <input
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#00877F]"
                    max="100"
                    min="0"
                    onChange={(event) => updateFormField("incentive_percentage", event.target.value)}
                    placeholder="0"
                    step="0.01"
                    type="number"
                    value={form.incentive_percentage}
                  />
                </label>
                <label className="block text-xs font-semibold text-[#082B59]">
                  Incentive Amount (₹)
                  <input
                    className="mt-1.5 h-10 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 text-sm font-semibold text-[#007a73] outline-none"
                    readOnly
                    type="number"
                    value={form.incentive_amount}
                  />
                </label>
                <label className="block text-xs font-semibold text-[#082B59]">
                  Additional Deduction (₹)
                  <input
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#00877F]"
                    min="0"
                    onChange={(event) => updateFormField("additional_deduction", event.target.value)}
                    placeholder="0"
                    step="0.01"
                    type="number"
                    value={form.additional_deduction}
                  />
                </label>
              </div>

              {/* Clear Step-by-Step Salary Calculation Breakdown */}
              <div className="mt-4 rounded-2xl border border-[#082B59]/10 bg-[#f6fafd] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#082B59]/10 pb-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#082B59]">
                    Calculation Breakdown ({MONTHS[(form.month || 1) - 1]} {form.year} · {calcBreakdown.daysInMonth} days)
                  </p>
                  <span className="rounded-full bg-[#e3f5fc] px-2.5 py-0.5 text-[10px] font-bold text-[#087EBD]">
                    Daily Rate: {money(calcBreakdown.dailyTotal)} / day
                  </span>
                </div>

                <dl className="mt-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-600">
                      Basic ({money(form.basic_salary)} ÷ {calcBreakdown.daysInMonth} days) × {calcBreakdown.effectivePresent} paid day{calcBreakdown.effectivePresent === 1 ? "" : "s"}
                    </dt>
                    <dd className="font-semibold text-[#082B59] tabular-nums">{money(calcBreakdown.earnedBasic)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-600">
                      Allowances ({money(form.allowances)} ÷ {calcBreakdown.daysInMonth} days) × {calcBreakdown.effectivePresent} paid day{calcBreakdown.effectivePresent === 1 ? "" : "s"}
                    </dt>
                    <dd className="font-semibold text-[#082B59] tabular-nums">{money(calcBreakdown.earnedAllowances)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-600">
                      Incentive ({Number(form.incentive_percentage) || 0}% of Basic {money(form.basic_salary)})
                    </dt>
                    <dd className="font-semibold text-[#007a73] tabular-nums">+ {money(calcBreakdown.incentive_amount)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-600">Additional Deduction</dt>
                    <dd className="font-semibold text-rose-600 tabular-nums">− {money(calcBreakdown.addDeduct)}</dd>
                  </div>
                </dl>

                <p className="mt-2.5 border-t border-dashed border-[#082B59]/15 pt-2 text-[11px] text-slate-500">
                  Formula: <strong>(Basic + Allowances) ÷ {calcBreakdown.daysInMonth} × (Present + 0.5 × Half Day) + Incentive − Deduction</strong>.
                  Leave deduction ({money(form.leave_deduction)}) is shown for reference only and is not deducted twice.
                </p>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#00877F]/25 bg-gradient-to-r from-[#e5f6f3] to-[#eaf4fd] px-4 py-3.5">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#082B59]">Total Calculated Salary</p>
                  {Number(form.present_days) === 0 && Number(form.half_days) === 0 && (
                    <p className="mt-0.5 text-[11px] font-medium text-rose-600">
                      No attendance marked for this month — calculated salary is ₹0.
                    </p>
                  )}
                </div>
                <p className="text-2xl font-extrabold text-[#007a73] tabular-nums">{money(form.total_salary)}</p>
              </div>
            </div>

            {/* Bank Details */}
            {!editId && (
              <div className="rounded-2xl border border-[#082B59]/10 bg-white/90 p-4">
                <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#082B59]">
                  <Building2 className="h-3.5 w-3.5 text-[#087EBD]" />
                  Employee Bank Details
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    ["Bank Name", form.bank_name],
                    ["Account Number", form.account_number],
                    ["IFSC Code", form.ifsc_code],
                    ["UPI ID", form.upi_id],
                  ].map(([label, val]) => (
                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2" key={label}>
                      <p className="text-[10px] font-bold uppercase text-slate-400">{label}</p>
                      <p className="mt-0.5 text-xs font-semibold text-[#082B59]">{val || "Not provided"}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Payment Details */}
            <div className="rounded-2xl border border-[#082B59]/10 bg-white/90 p-4">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#082B59]">
                Payment Details
              </h3>
              <div className="grid gap-3.5 sm:grid-cols-3">
                <label className="block text-xs font-semibold text-[#082B59]">
                  Payment Method
                  <span className="relative mt-1.5 block">
                    <select
                      className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-8 text-xs font-medium outline-none focus:border-[#00877F]"
                      onChange={(event) => updateFormField("payment_method", event.target.value)}
                      value={form.payment_method}
                    >
                      {PAYMENT_METHODS.map(([val, label]) => (
                        <option key={val} value={val}>{label}</option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#082B59]/70" />
                  </span>
                </label>

                <label className="block text-xs font-semibold text-[#082B59]">
                  Payment Date
                  <input
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#00877F]"
                    onChange={(event) => updateFormField("payment_date", event.target.value)}
                    type="date"
                    value={form.payment_date}
                  />
                </label>

                <label className="block text-xs font-semibold text-[#082B59]">
                  Reference / UTR No
                  <input
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#00877F]"
                    onChange={(event) => updateFormField("transaction_reference", event.target.value)}
                    placeholder="Optional UTR / Ref"
                    value={form.transaction_reference}
                  />
                </label>
              </div>
              <label className="mt-3.5 block text-xs font-semibold text-[#082B59]">
                Notes
                <textarea
                  className="mt-1.5 min-h-16 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#00877F]"
                  onChange={(event) => updateFormField("notes", event.target.value)}
                  placeholder="Optional payroll remarks"
                  value={form.notes}
                />
              </label>
            </div>
          </form>
        </FormModal>
      )}

      {/* Attendance History Modal (inside Salary flow) */}
      {attModalEmp && (
        <FormModal
          className="h-[80vh] max-w-4xl"
          footer={(
            <div className="flex justify-end">
              <button
                className="h-10 cursor-pointer rounded-full border border-[#082B59]/25 bg-white px-5 text-xs font-semibold text-[#082B59] transition hover:bg-[#eef4fb]"
                onClick={() => setAttModalEmp(null)}
                type="button"
              >
                Close
              </button>
            </div>
          )}
          icon={History}
          kicker="Payroll Attendance Check"
          onClose={() => setAttModalEmp(null)}
          subtitle={`${MONTHS[(form.month || 1) - 1]} ${form.year} · ${attModalEmp.employee_code || "Staff"}`}
          title={`${attModalEmp.first_name} ${attModalEmp.last_name}`}
        >
          <div className="flex min-h-full flex-col gap-3 p-5 sm:p-6">
            {attError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700" role="alert">
                {attError}
              </p>
            )}
            {attLoading ? (
              <div className="flex flex-1 items-center justify-center py-10 text-sm text-slate-500">
                Loading attendance records…
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] border-separate border-spacing-0 text-left">
                    <thead className="bg-[#082B59]">
                      <tr>
                        {["Date", "Check In", "Break", "Check Out", "Working Hours", "Status"].map((col) => (
                          <th className="whitespace-nowrap border-b-[3px] border-[#00A99D] px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-white" key={col}>
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {attRows.map((row) => (
                        <tr className="transition hover:bg-[#f2f6fb]" key={row.id || row.attendance_date}>
                          <td className="border-b border-slate-100 px-4 py-2.5 font-mono text-xs font-bold text-[#082B59]">{row.attendance_date}</td>
                          <td className="border-b border-slate-100 px-4 py-2.5 text-xs font-semibold text-[#00877F]">{row.check_in_time || "—"}</td>
                          <td className="border-b border-slate-100 px-4 py-2.5 text-xs text-slate-600">{row.break_start_time ? `${row.break_start_time} – ${row.break_end_time || "Active"}` : "—"}</td>
                          <td className="border-b border-slate-100 px-4 py-2.5 text-xs font-semibold text-[#082B59]">{row.check_out_time || "—"}</td>
                          <td className="border-b border-slate-100 px-4 py-2.5 text-xs font-bold text-[#082B59]">{row.working_hours || "—"}</td>
                          <td className="border-b border-slate-100 px-4 py-2.5">
                            <span className="rounded-full bg-[#e0f7ee] px-2.5 py-0.5 text-[11px] font-semibold text-[#0f7a4f]">
                              {row.attendance_status}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {!attRows.length && (
                        <tr>
                          <td className="px-4 py-10 text-center text-xs text-slate-500" colSpan={6}>
                            No attendance records found for {MONTHS[(form.month || 1) - 1]} {form.year}.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </FormModal>
      )}

      {/* Payslip Modal */}
      {selectedPayslip && (
        <PayslipModal
          hospitalName={hospitalName}
          onClose={() => setSelectedPayslip(null)}
          payslip={selectedPayslip}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletingRecord && (
        <DeleteSalaryModal
          error={deleteError}
          isDeleting={isDeleting}
          onClose={() => setDeletingRecord(null)}
          onConfirm={handleConfirmDelete}
          record={deletingRecord}
        />
      )}
    </div>
  );
}
