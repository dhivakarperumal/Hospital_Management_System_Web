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
import api from "../../api";

const PRODUCT_CATEGORIES = [
  "All Products",
  "Scoops",
  "Family Tubs",
  "Cones",
  "Sundaes",
  "Milkshakes",
  "Special Offers",
];

const inputClass =
  "mt-1.5 w-full rounded-xl border border-[#3B075B]/15 bg-[#FCF9FF] px-3.5 py-2.5 text-sm font-medium text-[#26033D] outline-none transition placeholder:text-[#9684A3] hover:border-[#3B075B]/30 focus:border-[#D4A017] focus:bg-white focus:ring-4 focus:ring-[#D4A017]/15";
const labelClass =
  "block text-[11px] font-bold uppercase tracking-[0.14em] text-[#563B65]";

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
    applicable_categories: ["All Products"],
    status: "Active",
  });

  useEffect(() => {
    let active = true;
    api
      .get("/coupons")
      .then(({ data }) => {
        if (active) setCoupons(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        console.error("Failed to load coupons:", error);
        toast.error(error.response?.data?.message || "Could not load coupons.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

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
      applicable_categories: ["All Products"],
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
      max_discount_amount: coupon.max_discount_amount
        ? String(coupon.max_discount_amount)
        : "",
      valid_from: coupon.valid_from || "",
      valid_until: coupon.valid_until || "",
      usage_limit: coupon.usage_limit ? String(coupon.usage_limit) : "",
      applicable_categories: Array.isArray(coupon.applicable_categories)
        ? coupon.applicable_categories
        : ["All Products"],
      status: coupon.status || "Active",
    });
    setModalOpen(true);
  };

  const toggleCategory = (cat) => {
    setForm((prev) => {
      if (cat === "All Products") {
        return { ...prev, applicable_categories: ["All Products"] };
      }
      const withoutAll = prev.applicable_categories.filter(
        (c) => c !== "All Products" && c !== "All Vehicles"
      );
      const exists = withoutAll.includes(cat);
      const next = exists
        ? withoutAll.filter((c) => c !== cat)
        : [...withoutAll, cat];
      return {
        ...prev,
        applicable_categories: next.length > 0 ? next : ["All Products"],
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
    <div className="mx-auto max-w-[1360px] space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* ========== HERO HEADER ========== */}
      <header className="admin-dash-inventory-card relative isolate overflow-hidden rounded-3xl border px-6 py-6 text-white sm:px-8 sm:py-7">
        <div className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full bg-[#FFD76A]/18 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-14 left-1/4 h-36 w-36 rounded-full bg-[#6A1686]/45 blur-3xl" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-28 h-72 w-72 rounded-full border border-[#FFD76A]/12"
        />

        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/admin/settings"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#F8E7C2]/25 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#F8E7C2] backdrop-blur-md transition hover:border-[#FFD76A]/55 hover:bg-white/18 hover:text-[#FFD76A]"
              >
                <FiArrowLeft size={12} /> Back to Settings
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD76A]/35 bg-[#D4A017]/20 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#FFD76A]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#FFD76A]" />
                Promotions &amp; Discounts
              </span>
            </div>
            <h1 className="mt-2.5 text-2xl font-black tracking-tight sm:text-3xl">
              Coupon <span className="admin-dash-gold-text">Management</span>
            </h1>
            <p className="mt-1 max-w-2xl text-xs text-[#F8E7C2]/80 sm:text-sm">
              Create promo codes, validity periods, usage limits, and ice cream
              category eligibility rules.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="admin-dash-cta-gold inline-flex cursor-pointer items-center gap-2 self-start rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5 sm:self-auto"
          >
            <FiPlus size={15} />
            Create Coupon
          </button>
        </div>
      </header>

      {/* ========== FILTERS ========== */}
      <div className="admin-dash-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4">
        <div className="relative w-full sm:w-80">
          <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7A6889]" />
          <input
            type="text"
            placeholder="Search coupon code or title..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full rounded-xl border border-[#3B075B]/15 bg-[#FCF9FF] py-2.5 pl-10 pr-4 text-sm font-medium text-[#26033D] outline-none transition placeholder:text-[#9684A3] focus:border-[#D4A017] focus:bg-white focus:ring-4 focus:ring-[#D4A017]/15"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filter coupons by status"
          className="cursor-pointer rounded-xl border border-[#3B075B]/15 bg-[#FCF9FF] px-4 py-2.5 text-sm font-bold text-[#3B075B] outline-none focus:border-[#D4A017] focus:bg-white"
        >
          <option value="All">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
      </div>

      {/* ========== TABLE ========== */}
      <div className="admin-dash-panel overflow-hidden rounded-2xl border">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-20">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#3B075B]/15 border-t-[#D4A017]" />
            <p className="text-xs font-bold uppercase tracking-widest text-[#7A6889]">
              Loading coupons...
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="admin-dash-table-head">
                  <th className="px-5 py-4 text-[11px] font-bold uppercase tracking-wider">
                    Code
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider">
                    Offer Details
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider">
                    Discount
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider">
                    Validity &amp; Usage
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-5 py-4 text-right text-[11px] font-bold uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#3B075B]/[0.07]">
                {filteredCoupons.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-16 text-center text-sm font-medium text-[#7A6889]"
                    >
                      No coupons found. Click &ldquo;Create Coupon&rdquo; to add
                      one.
                    </td>
                  </tr>
                ) : (
                  filteredCoupons.map((coupon) => (
                    <tr
                      key={coupon.id}
                      className="bg-white transition-colors even:bg-[#3B075B]/[0.02] hover:bg-[#FFD76A]/[0.12]"
                    >
                      <td className="whitespace-nowrap px-5 py-4 align-top">
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4A017]/35 bg-[#FFD76A]/18 px-2.5 py-1 font-mono text-xs font-black text-[#26033D]">
                          <FiTag className="text-[#A66B00]" /> {coupon.code}
                        </span>
                      </td>
                      <td className="px-4 py-4 align-top">
                        <p className="font-extrabold text-[#26033D]">
                          {coupon.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[#6B5B78]">
                          {coupon.applicable_categories?.join(", ") ||
                            "All Products"}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 align-top">
                        <p className="font-black text-[#3B075B] tabular-nums">
                          {coupon.discount_type === "Percentage"
                            ? `${coupon.discount_value}% OFF`
                            : `${formatMoney(coupon.discount_value)} OFF`}
                        </p>
                        {coupon.min_booking_amount > 0 && (
                          <p className="mt-0.5 text-[11px] text-[#7A6889]">
                            Min {formatMoney(coupon.min_booking_amount)}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 align-top text-xs text-[#563B65]">
                        <p>
                          {coupon.valid_from || "Anytime"} →{" "}
                          {coupon.valid_until || "No expiry"}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#7A6889]">
                          Used {coupon.used_count}
                          {coupon.usage_limit
                            ? ` / ${coupon.usage_limit}`
                            : " (Unlimited)"}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 align-top">
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                            coupon.status === "Active"
                              ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border border-[#3B075B]/15 bg-[#3B075B]/[0.06] text-[#563B65]"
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
                            className="cursor-pointer rounded-lg border border-[#3B075B]/15 p-2 text-[#50066F] transition hover:border-[#3B075B] hover:bg-[#3B075B] hover:text-[#FFD76A]"
                          >
                            <FiEdit2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(coupon)}
                            aria-label={`Delete ${coupon.code}`}
                            className="cursor-pointer rounded-lg border border-[#3B075B]/15 p-2 text-rose-600 transition hover:border-rose-200 hover:bg-rose-50"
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
      </div>

      {/* ========== CREATE / EDIT MODAL ========== */}
      {modalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#180226]/70 p-4 backdrop-blur-sm">
            <div className="max-h-[90vh] w-full max-w-lg overflow-hidden rounded-3xl border border-[#D4A017]/25 bg-white shadow-[0_30px_90px_rgba(24,2,38,0.45)] flex flex-col">
              <div className="flex shrink-0 items-center justify-between bg-gradient-to-r from-[#26033D] via-[#3B075B] to-[#50066F] px-6 py-4 text-white">
                <div>
                  <h2 className="text-lg font-black">
                    {editingId ? "Edit Coupon" : "Create Coupon"}
                  </h2>
                  <p className="text-[11px] text-[#F8E7C2]/75">
                    Configure discount rules and eligibility
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close coupon modal"
                  className="cursor-pointer rounded-xl border border-white/15 bg-white/10 p-1.5 text-[#F8E7C2] transition hover:bg-white/20"
                >
                  <FiX size={18} />
                </button>
              </div>

              <form
                onSubmit={handleSubmit}
                className="flex-1 space-y-4 overflow-y-auto p-6"
              >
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
                      placeholder="MONACO10"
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
                        setForm((prev) => ({
                          ...prev,
                          title: event.target.value,
                        }))
                      }
                      placeholder="Weekend Scoop Offer"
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
                        setForm((prev) => ({
                          ...prev,
                          discount_type: event.target.value,
                        }))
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
                        setForm((prev) => ({
                          ...prev,
                          discount_value: event.target.value,
                        }))
                      }
                      className={inputClass}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Status</span>
                    <select
                      value={form.status}
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          status: event.target.value,
                        }))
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
                    <span className={labelClass}>Min Order (₹)</span>
                    <input
                      type="number"
                      min="0"
                      value={form.min_booking_amount}
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          min_booking_amount: event.target.value,
                        }))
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
                        setForm((prev) => ({
                          ...prev,
                          max_discount_amount: event.target.value,
                        }))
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
                        setForm((prev) => ({
                          ...prev,
                          usage_limit: event.target.value,
                        }))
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
                        setForm((prev) => ({
                          ...prev,
                          valid_from: event.target.value,
                        }))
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
                        setForm((prev) => ({
                          ...prev,
                          valid_until: event.target.value,
                        }))
                      }
                      className={inputClass}
                    />
                  </label>
                </div>

                <div>
                  <span className={`${labelClass} mb-2`}>
                    Product Category Eligibility
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {PRODUCT_CATEGORIES.map((cat) => {
                      const selected = form.applicable_categories.includes(cat);
                      return (
                        <button
                          type="button"
                          key={cat}
                          onClick={() => toggleCategory(cat)}
                          className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                            selected
                              ? "border-[#3B075B] bg-gradient-to-r from-[#26033D] to-[#50066F] text-[#FFD76A] shadow-sm"
                              : "border-[#3B075B]/15 bg-[#FCF9FF] text-[#563B65] hover:border-[#D4A017]"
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
                      setForm((prev) => ({
                        ...prev,
                        description: event.target.value,
                      }))
                    }
                    placeholder="Optional terms or promo summary..."
                    className={`${inputClass} resize-y`}
                  />
                </label>

                <div className="flex justify-end gap-2.5 border-t border-[#3B075B]/[0.08] pt-4">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="cursor-pointer rounded-xl border border-[#3B075B]/20 px-4 py-2.5 text-xs font-bold text-[#563B65] transition hover:bg-[#FAF7FC]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="admin-dash-cta-gold cursor-pointer rounded-xl px-5 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5 disabled:opacity-60"
                  >
                    {saving
                      ? "Saving..."
                      : editingId
                        ? "Update Coupon"
                        : "Create Coupon"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default Coupons;
