import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  FiArrowLeft,
  FiEdit2,
  FiPlus,
  FiSearch,
  FiTag,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import { LoaderCircle } from "lucide-react";
import api from "../../api";

const SERVICE_CATEGORIES = [
  "All Services",
  "OPD Consultation",
  "Diagnostics & Lab",
  "Pharmacy",
  "Health Packages",
  "Inpatient Care",
  "Special Offers",
];

const inputClass =
  "superadmin-profile-input mt-2 w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition";
const labelClass =
  "superadmin-profile-label block text-[10px] font-extrabold uppercase tracking-[0.12em]";

const formatMoney = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);

const Coupons = () => {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    code: "",
    title: "",
    description: "",
    discount_type: "Percentage",
    discount_value: "10",
    min_booking_amount: "0",
    max_discount_amount: "",
    valid_from: "",
    valid_until: "",
    usage_limit: "",
    applicable_categories: ["All Services"],
    status: "Active",
  });

  useEffect(() => {
    const controller = new AbortController();
    api
      .get("/coupons", { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setCoupons(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Failed to load coupons:", error);
        toast.error(error.response?.data?.message || "Could not load coupons.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!modalOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !saving) setModalOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modalOpen, saving]);

  const filteredCoupons = useMemo(() => {
    const query = search.trim().toLowerCase();
    return coupons.filter((coupon) => {
      if (statusFilter !== "All" && coupon.status !== statusFilter) return false;
      if (!query) return true;
      return [coupon.code, coupon.title, coupon.description]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(query));
    });
  }, [coupons, search, statusFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      code: "",
      title: "",
      description: "",
      discount_type: "Percentage",
      discount_value: "10",
      min_booking_amount: "0",
      max_discount_amount: "",
      valid_from: "",
      valid_until: "",
      usage_limit: "",
      applicable_categories: ["All Services"],
      status: "Active",
    });
    setModalOpen(true);
  };

  const openEditModal = (coupon) => {
    setEditingId(coupon.id);
    setForm({
      code: coupon.code || "",
      title: coupon.title || "",
      description: coupon.description || "",
      discount_type: coupon.discount_type || "Percentage",
      discount_value: String(coupon.discount_value ?? 10),
      min_booking_amount: String(coupon.min_booking_amount ?? 0),
      max_discount_amount: coupon.max_discount_amount ? String(coupon.max_discount_amount) : "",
      valid_from: coupon.valid_from || "",
      valid_until: coupon.valid_until || "",
      usage_limit: coupon.usage_limit ? String(coupon.usage_limit) : "",
      applicable_categories:
        Array.isArray(coupon.applicable_categories) && coupon.applicable_categories.length > 0
          ? coupon.applicable_categories
          : ["All Services"],
      status: coupon.status || "Active",
    });
    setModalOpen(true);
  };

  const toggleCategory = (cat) => {
    setForm((prev) => {
      if (cat === "All Services") {
        return { ...prev, applicable_categories: ["All Services"] };
      }
      const withoutAll = prev.applicable_categories.filter(
        (c) => c !== "All Services" && c !== "All Products" && c !== "All Vehicles",
      );
      const exists = withoutAll.includes(cat);
      const next = exists ? withoutAll.filter((c) => c !== cat) : [...withoutAll, cat];
      return {
        ...prev,
        applicable_categories: next.length > 0 ? next : ["All Services"],
      };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        const { data } = await api.put(`/coupons/${editingId}`, form);
        setCoupons((prev) => prev.map((c) => (c.id === editingId ? data : c)));
        toast.success(`Coupon ${data.code} updated.`);
      } else {
        const { data } = await api.post("/coupons", form);
        setCoupons((prev) => [data, ...prev]);
        toast.success(`Coupon ${data.code} created.`);
      }
      setModalOpen(false);
    } catch (error) {
      console.error("Failed to save coupon:", error);
      toast.error(error.response?.data?.message || "Could not save coupon.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (coupon) => {
    if (!window.confirm(`Delete coupon "${coupon.code}"?`)) return;
    try {
      await api.delete(`/coupons/${coupon.id}`);
      setCoupons((prev) => prev.filter((c) => c.id !== coupon.id));
      toast.success("Coupon deleted.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete coupon.");
    }
  };

  return (
    <main className="mx-auto w-full max-w-[1400px] space-y-6 pb-10">
      <section className="superadmin-profile-hero relative isolate overflow-hidden rounded-[28px] border p-6 sm:p-8">
        <div aria-hidden="true" className="superadmin-profile-hero-ring absolute -right-20 -top-32 -z-10 h-80 w-80 rounded-full border-[34px]" />
        <div aria-hidden="true" className="superadmin-profile-hero-glow-gold absolute -bottom-28 right-1/3 -z-10 h-56 w-56 rounded-full blur-3xl" />
        <div aria-hidden="true" className="superadmin-profile-hero-glow-primary absolute -left-20 -top-24 -z-10 h-64 w-64 rounded-full blur-3xl" />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/admin/settings"
                className="superadmin-hero-secondary-button inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md transition"
              >
                <FiArrowLeft size={12} />
                Back to Settings
              </Link>
              <span className="superadmin-profile-role-badge rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em]">
                Promotions &amp; Discounts
              </span>
            </div>

            <h1 className="superadmin-profile-hero-name text-2xl font-black tracking-tight sm:text-4xl">
              Coupon <span className="superadmin-dashboard-accent">Management</span>
            </h1>
            <p className="superadmin-profile-hero-email text-xs leading-relaxed sm:text-sm">
              Create promo codes, validity periods, usage limits, and hospital service category eligibility rules.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="superadmin-dashboard-accent-button inline-flex cursor-pointer items-center gap-2 self-start rounded-xl px-5 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5 sm:self-auto"
          >
            <FiPlus size={15} />
            Create Coupon
          </button>
        </div>
      </section>

      <section className="superadmin-dashboard-panel flex flex-wrap items-center justify-between gap-3 rounded-3xl border p-4 sm:px-5">
        <div className="relative w-full sm:w-80">
          <FiSearch className="superadmin-icon-muted pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search coupon code or title..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="superadmin-profile-input w-full rounded-xl border py-2.5 pl-10 pr-4 text-sm font-medium outline-none transition"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filter coupons by status"
          className="superadmin-profile-input cursor-pointer rounded-xl border px-4 py-2.5 text-sm font-bold outline-none"
        >
          <option value="All">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
      </section>

      <section className="superadmin-dashboard-panel overflow-hidden rounded-3xl border p-4 sm:p-5">
        {loading ? (
          <div role="status" className="space-y-4 py-12 text-center">
            <div className="superadmin-skeleton mx-auto h-12 max-w-md animate-pulse rounded-xl" />
            <p className="superadmin-text-muted flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest">
              <LoaderCircle size={15} className="animate-spin" />
              Loading coupons...
            </p>
          </div>
        ) : (
          <div className="superadmin-table-wrapper overflow-x-auto rounded-2xl border">
            <table className="w-full border-separate border-spacing-0 text-left text-sm">
              <thead>
                <tr className="superadmin-table-header text-[10px] font-extrabold uppercase tracking-[0.12em]">
                  <th className="rounded-tl-xl border-b px-5 py-4">Code</th>
                  <th className="border-b px-4 py-4">Offer Details</th>
                  <th className="border-b px-4 py-4">Discount</th>
                  <th className="border-b px-4 py-4">Validity &amp; Usage</th>
                  <th className="border-b px-4 py-4">Status</th>
                  <th className="rounded-tr-xl border-b px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredCoupons.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="superadmin-text-muted px-6 py-16 text-center text-sm font-medium"
                    >
                      No coupons found. Click &ldquo;Create Coupon&rdquo; to add one.
                    </td>
                  </tr>
                ) : (
                  filteredCoupons.map((coupon) => (
                    <tr key={coupon.id} className="superadmin-table-row transition-colors">
                      <td className="whitespace-nowrap px-5 py-4 align-top">
                        <span className="superadmin-table-cell-accent inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-black">
                          <FiTag className="superadmin-header-accent-text" /> {coupon.code}
                        </span>
                      </td>
                      <td className="px-4 py-4 align-top">
                        <p className="superadmin-heading font-extrabold">{coupon.title}</p>
                        <p className="superadmin-text-muted mt-0.5 text-xs">
                          {coupon.applicable_categories?.join(", ") || "All Services"}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 align-top">
                        <p className="superadmin-header-accent-text font-black tabular-nums">
                          {coupon.discount_type === "Percentage"
                            ? `${coupon.discount_value}% OFF`
                            : `${formatMoney(coupon.discount_value)} OFF`}
                        </p>
                        {coupon.min_booking_amount > 0 && (
                          <p className="superadmin-text-subtle mt-0.5 text-[11px]">
                            Min {formatMoney(coupon.min_booking_amount)}
                          </p>
                        )}
                      </td>
                      <td className="superadmin-text-body whitespace-nowrap px-4 py-4 align-top text-xs">
                        <p>
                          {coupon.valid_from || "Anytime"} → {coupon.valid_until || "No expiry"}
                        </p>
                        <p className="superadmin-text-subtle mt-0.5 text-[11px]">
                          Used {coupon.used_count}
                          {coupon.usage_limit ? ` / ${coupon.usage_limit}` : " (Unlimited)"}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 align-top">
                        <span
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                            coupon.status === "Active"
                              ? "superadmin-badge-success"
                              : "superadmin-badge-muted"
                          }`}
                        >
                          {coupon.status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right align-top">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(coupon)}
                            aria-label={`Edit ${coupon.code}`}
                            className="superadmin-table-action cursor-pointer rounded-lg border p-2 transition"
                          >
                            <FiEdit2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(coupon)}
                            aria-label={`Delete ${coupon.code}`}
                            className="superadmin-table-action-danger cursor-pointer rounded-lg border p-2 transition"
                          >
                            <FiTrash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modalOpen &&
        createPortal(
          <div
            className="superadmin-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !saving) setModalOpen(false);
            }}
          >
            <div className="superadmin-modal-shell flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border">
              <div className="superadmin-modal-header flex shrink-0 items-center justify-between px-6 py-4">
                <div>
                  <h2 className="superadmin-profile-hero-name text-lg font-black">
                    {editingId ? "Edit Coupon" : "Create Coupon"}
                  </h2>
                  <p className="superadmin-profile-hero-email text-[11px]">
                    Configure discount rules and service eligibility
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close coupon modal"
                  className="superadmin-modal-close cursor-pointer rounded-xl border p-1.5 transition"
                >
                  <FiX size={18} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto p-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className={labelClass}>Coupon Code *</span>
                    <input
                      type="text"
                      required
                      value={form.code}
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          code: event.target.value.toUpperCase(),
                        }))
                      }
                      placeholder="QTECHX10"
                      className={`${inputClass} font-mono font-bold uppercase`}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Title *</span>
                    <input
                      type="text"
                      required
                      value={form.title}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, title: event.target.value }))
                      }
                      placeholder="Health Checkup Offer"
                      className={inputClass}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  <label className="block">
                    <span className={labelClass}>Discount Type</span>
                    <select
                      value={form.discount_type}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, discount_type: event.target.value }))
                      }
                      className={inputClass}
                    >
                      <option value="Percentage">Percentage (%)</option>
                      <option value="Fixed">Fixed (₹)</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className={labelClass}>Value *</span>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      value={form.discount_value}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, discount_value: event.target.value }))
                      }
                      className={inputClass}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Status</span>
                    <select
                      value={form.status}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, status: event.target.value }))
                      }
                      className={inputClass}
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <label className="block">
                    <span className={labelClass}>Min Bill (₹)</span>
                    <input
                      type="number"
                      min="0"
                      value={form.min_booking_amount}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, min_booking_amount: event.target.value }))
                      }
                      className={inputClass}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Max Cap (₹)</span>
                    <input
                      type="number"
                      min="0"
                      value={form.max_discount_amount}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, max_discount_amount: event.target.value }))
                      }
                      placeholder="Optional"
                      className={inputClass}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Usage Limit</span>
                    <input
                      type="number"
                      min="1"
                      value={form.usage_limit}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, usage_limit: event.target.value }))
                      }
                      placeholder="Unlimited"
                      className={inputClass}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <label className="block">
                    <span className={labelClass}>Valid From</span>
                    <input
                      type="date"
                      value={form.valid_from}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, valid_from: event.target.value }))
                      }
                      className={inputClass}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Valid Until</span>
                    <input
                      type="date"
                      value={form.valid_until}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, valid_until: event.target.value }))
                      }
                      className={inputClass}
                    />
                  </label>
                </div>

                <div>
                  <span className={`${labelClass} mb-2`}>Service Category Eligibility</span>
                  <div className="flex flex-wrap gap-2">
                    {SERVICE_CATEGORIES.map((cat) => {
                      const selected = form.applicable_categories.includes(cat);
                      return (
                        <button
                          type="button"
                          key={cat}
                          onClick={() => toggleCategory(cat)}
                          className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                            selected
                              ? "superadmin-profile-primary-btn border-transparent shadow-sm"
                              : "superadmin-action-pill"
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="block">
                  <span className={labelClass}>Description</span>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, description: event.target.value }))
                    }
                    placeholder="Optional terms or promo summary..."
                    className={`${inputClass} resize-y`}
                  />
                </label>

                <div className="superadmin-modal-footer flex justify-end gap-2.5 border-t pt-4">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="superadmin-action-pill cursor-pointer rounded-xl border px-4 py-2.5 text-xs font-bold transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="superadmin-profile-primary-btn cursor-pointer rounded-xl px-5 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5 disabled:opacity-60"
                  >
                    {saving ? "Saving..." : editingId ? "Update Coupon" : "Create Coupon"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </main>
  );
};

export default Coupons;
