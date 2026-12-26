import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  ChevronRight,
  CircleAlert,
  Eye,
  Gift,
  Heart,
  LayoutGrid,
  Loader2,
  List,
  Pencil,
  Percent,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Star,
  Tag,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../../api";

const OFFER_ICONS = {
  Tag,
  Sparkles,
  ShoppingBag,
  Gift,
  Zap,
  Percent,
  Heart,
  Star,
  ShoppingCart,
};

const emptyForm = {
  title: "",
  offer_percentage: "",
  description: "",
  icon: "Tag",
  status: "active",
  show_in_header: false,
};

const inputClass =
  "w-full rounded-xl border border-[#3B075B]/15 bg-[#FCF9FF] px-4 py-2.5 text-sm font-medium text-[#26033D] outline-none transition placeholder:text-[#9684A3] hover:border-[#3B075B]/30 focus:border-[#D4A017] focus:bg-white focus:ring-4 focus:ring-[#D4A017]/15";
const labelClass =
  "mb-1.5 block text-[11px] font-bold uppercase tracking-[0.14em] text-[#563B65]";

function getStatusLabel(offer) {
  return offer.status === "active" ? "Active" : "Inactive";
}

function Offers() {
  const [offers, setOffers] = useState(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewMode, setViewMode] = useState("table");
  const [dialog, setDialog] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [deletingId, setDeletingId] = useState(null);
  const [updatingHeaderIds, setUpdatingHeaderIds] = useState(() => new Set());

  const fetchOffers = async () => {
    try {
      const { data } = await api.get("/offers/admin");
      setOffers(Array.isArray(data.offers) ? data.offers : []);
    } catch (error) {
      console.error("Could not load offers:", error);
      toast.error(error.response?.data?.message || "Could not load offers.");
      setOffers([]);
    }
  };

  useEffect(() => {
    let active = true;
    api
      .get("/offers/admin")
      .then(({ data }) => {
        if (active) setOffers(Array.isArray(data.offers) ? data.offers : []);
      })
      .catch((error) => {
        if (!active) return;
        console.error("Could not load offers:", error);
        toast.error(error.response?.data?.message || "Could not load offers.");
        setOffers([]);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!dialog) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !saving) setDialog(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [dialog, saving]);

  const filteredOffers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (offers || []).filter((offer) => {
      const matchesSearch =
        !query ||
        String(offer.title || "").toLowerCase().includes(query) ||
        String(offer.id || "").toLowerCase().includes(query);
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "header"
          ? offer.status === "active" && Boolean(offer.show_in_header)
          : offer.status === statusFilter);
      return matchesSearch && matchesStatus;
    });
  }, [offers, search, statusFilter]);

  const openForm = (offer = null) => {
    setDialog({ mode: offer ? "edit" : "create", offer });
    setForm(
      offer
        ? {
            title: offer.title || "",
            offer_percentage: String(offer.offer_percentage ?? ""),
            description: offer.description || "",
            icon: offer.icon || "Tag",
            status: offer.status || "active",
            show_in_header: Boolean(offer.show_in_header),
          }
        : { ...emptyForm }
    );
  };

  const updateHeaderVisibility = async (offer, showInHeader) => {
    const previousValue = Boolean(offer.show_in_header);
    setUpdatingHeaderIds((current) => new Set(current).add(offer.id));
    setOffers((current) =>
      current.map((item) =>
        item.id === offer.id ? { ...item, show_in_header: showInHeader } : item
      )
    );
    try {
      await api.patch(`/offers/${offer.id}/header`, {
        show_in_header: showInHeader,
      });
    } catch (error) {
      setOffers((current) =>
        current.map((item) =>
          item.id === offer.id ? { ...item, show_in_header: previousValue } : item
        )
      );
      toast.error(
        error.response?.data?.message ||
          `Could not update header visibility for "${offer.title}".`
      );
    } finally {
      setUpdatingHeaderIds((current) => {
        const next = new Set(current);
        next.delete(offer.id);
        return next;
      });
    }
  };

  const saveOffer = async (event) => {
    event.preventDefault();
    const percentage = Number(form.offer_percentage);
    if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
      toast.error("Offer percentage must be between 0 and 100.");
      return;
    }

    setSaving(true);
    try {
      const payload = { ...form, offer_percentage: percentage };
      if (dialog.mode === "edit") {
        await api.put(`/offers/${dialog.offer.id}`, payload);
        toast.success("Offer updated.");
      } else {
        await api.post("/offers", payload);
        toast.success("Offer created.");
      }
      setDialog(null);
      await fetchOffers();
    } catch (error) {
      console.error("Could not save offer:", error);
      toast.error(error.response?.data?.message || "Could not save this offer.");
    } finally {
      setSaving(false);
    }
  };

  const deleteOffer = async (offer) => {
    if (!window.confirm(`Delete "${offer.title}"? This cannot be undone.`))
      return;
    setDeletingId(offer.id);
    try {
      await api.delete(`/offers/${offer.id}`);
      setOffers((current) => current.filter((item) => item.id !== offer.id));
      toast.success("Offer deleted.");
    } catch (error) {
      console.error("Could not delete offer:", error);
      toast.error(
        error.response?.data?.message || "Could not delete this offer."
      );
    } finally {
      setDeletingId(null);
    }
  };

  if (offers === null) {
    return (
      <div className="admin-dash-panel flex min-h-56 flex-col items-center justify-center rounded-2xl border p-12">
        <div className="mb-4 h-11 w-11 animate-spin rounded-full border-4 border-[#3B075B]/15 border-t-[#D4A017]" />
        <p className="text-xs font-bold uppercase tracking-widest text-[#7A6889]">
          Loading offers...
        </p>
      </div>
    );
  }

  const activeCount = offers.filter(
    (offer) => getStatusLabel(offer) === "Active"
  ).length;
  const inactiveCount = offers.length - activeCount;
  const headerOfferCount = offers.filter(
    (offer) => offer.status === "active" && offer.show_in_header
  ).length;

  const stats = [
    {
      id: "all",
      label: "Total offers",
      value: offers.length,
      sub: "All promotions",
      Icon: Tag,
      gradient:
        "linear-gradient(135deg, #50066F 0%, #3B075B 55%, #26033D 100%)",
      glowColor: "#FFD76A",
      accentColor: "#FFD76A",
      borderColor: "rgba(255, 215, 106, 0.28)",
    },
    {
      id: "active",
      label: "Live now",
      value: activeCount,
      sub: "Currently active",
      Icon: BadgeCheck,
      gradient:
        "linear-gradient(135deg, #047857 0%, #065F46 55%, #023B2B 100%)",
      glowColor: "#34D399",
      accentColor: "#6EE7B7",
      borderColor: "rgba(110, 231, 183, 0.28)",
    },
    {
      id: "inactive",
      label: "Inactive",
      value: inactiveCount,
      sub: "Not currently active",
      Icon: CircleAlert,
      gradient:
        "linear-gradient(135deg, #B45309 0%, #854D0E 55%, #4A2804 100%)",
      glowColor: "#FBBF24",
      accentColor: "#FDE68A",
      borderColor: "rgba(253, 230, 138, 0.30)",
    },
    {
      id: "header",
      label: "Header offers",
      value: headerOfferCount,
      sub: "Shown in site header",
      Icon: ShoppingBag,
      gradient:
        "linear-gradient(135deg, #7E22CE 0%, #581C87 55%, #350F54 100%)",
      glowColor: "#C084FC",
      accentColor: "#D8B4FE",
      borderColor: "rgba(216, 180, 254, 0.28)",
    },
  ];

  const renderOfferCard = (offer) => {
    const Icon = OFFER_ICONS[offer.icon] || Tag;
    const isActive = offer.status === "active";
    return (
      <article
        key={offer.id}
        className="flex h-full flex-col rounded-2xl border border-[#3B075B]/12 bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#D4A017]/50 hover:shadow-md"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#26033D] to-[#50066F] text-[#FFD76A] shadow-sm">
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-extrabold text-[#26033D]">
                  {offer.title}
                </h3>
                <p className="mt-0.5 text-[10px] font-semibold text-[#7A6889]">
                  Offer ID #{offer.id}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                  isActive
                    ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border border-amber-200 bg-amber-50 text-amber-800"
                }`}
              >
                {getStatusLabel(offer)}
              </span>
            </div>
          </div>
        </div>
        <div className="mt-4">
          <span className="inline-flex rounded-lg border border-[#D4A017]/35 bg-[#FFD76A]/22 px-3 py-1 text-sm font-black text-[#26033D]">
            {Number(offer.offer_percentage)}% OFF
          </span>
        </div>
        <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#563B65]">
          <input
            type="checkbox"
            checked={Boolean(offer.show_in_header)}
            disabled={updatingHeaderIds.has(offer.id)}
            onChange={(event) =>
              updateHeaderVisibility(offer, event.target.checked)
            }
            aria-label={`Show ${offer.title} in website header`}
            className="h-4 w-4 rounded accent-[#50066F] disabled:cursor-wait disabled:opacity-50"
          />
          Show in website header
          {updatingHeaderIds.has(offer.id) && (
            <Loader2
              className="h-3.5 w-3.5 animate-spin text-[#50066F]"
              aria-label="Saving header visibility"
            />
          )}
        </label>
        <p className="mt-3 line-clamp-2 min-h-10 text-xs leading-5 text-[#6B5B78]">
          {offer.description || "No description provided."}
        </p>
        <div className="mt-auto flex justify-end gap-1 border-t border-[#3B075B]/[0.07] pt-3">
          <button
            type="button"
            onClick={() => setDialog({ mode: "view", offer })}
            className="cursor-pointer rounded-lg p-2 text-[#6B5B78] transition hover:bg-[#FAF7FC] hover:text-[#3B075B]"
            aria-label={`View offer ${offer.title}`}
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => openForm(offer)}
            className="cursor-pointer rounded-lg p-2 text-[#6B5B78] transition hover:bg-[#FFD76A]/20 hover:text-[#26033D]"
            aria-label={`Edit offer ${offer.title}`}
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => deleteOffer(offer)}
            disabled={deletingId === offer.id}
            className="cursor-pointer rounded-lg p-2 text-[#6B5B78] transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
            aria-label={`Delete offer ${offer.title}`}
          >
            {deletingId === offer.id ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="mx-auto max-w-[1360px] animate-in fade-in slide-in-from-bottom-4 space-y-6 pb-12 font-sans duration-500">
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
                <ArrowLeft size={12} /> Back to Settings
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD76A]/35 bg-[#D4A017]/20 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#FFD76A]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#FFD76A]" />
                Marketing &amp; Header Bar
              </span>
            </div>
            <h1 className="mt-2.5 text-2xl font-black tracking-tight sm:text-3xl">
              Tag <span className="admin-dash-gold-text">Offers</span>
            </h1>
            <p className="mt-1 max-w-2xl text-xs text-[#F8E7C2]/80 sm:text-sm">
              Create promotional offers, set discount percentages, and choose
              which deals scroll inside the website header.
            </p>
          </div>

          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={dialog?.mode === "create"}
            onClick={() => openForm()}
            className="admin-dash-cta-gold inline-flex cursor-pointer items-center gap-2 self-start rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5 sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            Add Offer
          </button>
        </div>
      </header>

      {/* ========== STATS STRIP ========== */}
      <section
        aria-label="Offer summary"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {stats.map((card) => {
          const { Icon } = card;
          const active = statusFilter === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setStatusFilter(card.id)}
              aria-label={`Filter offer list by ${card.label}`}
              aria-pressed={active}
              style={{ background: card.gradient, borderColor: card.borderColor }}
              className={`group relative flex min-h-[158px] w-full cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left text-white shadow-[0_12px_28px_rgba(38,3,61,0.18)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_38px_rgba(38,3,61,0.26)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD76A] ${
                active ? "ring-2 ring-[#FFD76A]/80" : ""
              }`}
            >
              <div
                aria-hidden="true"
                style={{
                  background: `radial-gradient(circle, ${card.glowColor} 0%, transparent 70%)`,
                }}
                className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 opacity-30 blur-2xl transition-all duration-500 group-hover:scale-125 group-hover:opacity-50"
              />
              <Icon
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-2 -right-2 h-16 w-16 text-white/[0.08] transition-transform duration-500 group-hover:scale-110"
              />

              <div className="relative z-10 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/[0.14] text-white backdrop-blur-md">
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <p className="truncate text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/90">
                    {card.label}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-white/75 transition group-hover:translate-x-0.5" />
              </div>

              <div className="relative z-10 mt-4">
                <p className="text-3xl font-black leading-none tracking-tight text-white tabular-nums">
                  {card.value}
                </p>
                <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/25 px-2.5 py-0.5 text-[10px] font-bold text-white/95">
                  <span
                    style={{ backgroundColor: card.accentColor }}
                    className="h-1.5 w-1.5 rounded-full"
                  />
                  <span>{card.sub}</span>
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* ========== SEARCH & FILTER BAR ========== */}
      <section
        aria-label="Search and filter offers"
        className="admin-dash-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4"
      >
        <label className="relative block w-full max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A6889]" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by title or offer ID..."
            aria-label="Search offers"
            className="w-full rounded-xl border border-[#3B075B]/15 bg-[#FCF9FF] py-2.5 pl-10 pr-4 text-sm font-medium text-[#26033D] outline-none transition placeholder:text-[#9684A3] focus:border-[#D4A017] focus:bg-white focus:ring-4 focus:ring-[#D4A017]/15"
          />
        </label>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter offers by status"
            className="cursor-pointer rounded-xl border border-[#3B075B]/15 bg-[#FCF9FF] px-4 py-2.5 text-sm font-bold text-[#3B075B] outline-none focus:border-[#D4A017]"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="header">Shown in website header</option>
          </select>

          <div
            className="flex items-center gap-1 rounded-xl border border-[#3B075B]/15 bg-[#FAF7FC] p-1"
            role="group"
            aria-label="Offer view"
          >
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label="Table view"
              aria-pressed={viewMode === "table"}
              className={`cursor-pointer rounded-lg p-2 transition ${
                viewMode === "table"
                  ? "bg-gradient-to-r from-[#26033D] to-[#50066F] text-[#FFD76A] shadow-sm"
                  : "text-[#6B5B78] hover:text-[#26033D]"
              }`}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              aria-label="Card view"
              aria-pressed={viewMode === "cards"}
              className={`cursor-pointer rounded-lg p-2 transition ${
                viewMode === "cards"
                  ? "bg-gradient-to-r from-[#26033D] to-[#50066F] text-[#FFD76A] shadow-sm"
                  : "text-[#6B5B78] hover:text-[#26033D]"
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* ========== OFFERS LIST ========== */}
      <section className="admin-dash-panel overflow-hidden rounded-2xl border">
        {filteredOffers.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#3B075B]/[0.07] text-[#3B075B]">
              <Tag className="h-6 w-6" />
            </span>
            <h3 className="mt-4 font-extrabold text-[#26033D]">
              {offers.length
                ? "No matching offers"
                : "Your next big offer starts here"}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-[#6B5B78]">
              {offers.length
                ? "Try changing the search or status filter."
                : "Create a promotion to start highlighting your best ice cream deals."}
            </p>
            {!offers.length && (
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => openForm()}
                className="admin-dash-cta-gold mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold"
              >
                <Plus className="h-4 w-4" />
                Create first offer
              </button>
            )}
          </div>
        ) : viewMode === "table" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="admin-dash-table-head text-[11px] font-bold uppercase tracking-[0.12em]">
                  {[
                    "S No.",
                    "Offer",
                    "Discount",
                    "Status",
                    "Show in Header",
                    "Actions",
                  ].map((heading) => (
                    <th key={heading} className="px-5 py-4">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#3B075B]/[0.07]">
                {filteredOffers.map((offer, index) => {
                  const Icon = OFFER_ICONS[offer.icon] || Tag;
                  return (
                    <tr
                      key={offer.id}
                      className="bg-white transition-colors even:bg-[#3B075B]/[0.02] hover:bg-[#FFD76A]/[0.12]"
                    >
                      <td className="px-5 py-4 text-sm font-semibold text-[#7A6889] tabular-nums">
                        {index + 1}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#26033D] to-[#50066F] text-[#FFD76A]">
                            <Icon className="h-[18px] w-[18px]" />
                          </span>
                          <div className="min-w-0">
                            <p className="max-w-xs truncate text-sm font-extrabold text-[#26033D]">
                              {offer.title}
                            </p>
                            <p className="mt-0.5 max-w-xs truncate text-xs text-[#6B5B78]">
                              {offer.description}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex rounded-lg border border-[#D4A017]/35 bg-[#FFD76A]/22 px-3 py-1 text-xs font-black text-[#26033D] tabular-nums">
                          {Number(offer.offer_percentage)}% OFF
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${
                            offer.status === "active"
                              ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border border-[#3B075B]/15 bg-[#3B075B]/[0.06] text-[#563B65]"
                          }`}
                        >
                          {getStatusLabel(offer)}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <label
                          className="inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center"
                          title={
                            offer.show_in_header
                              ? "Shown in website header"
                              : "Hidden from website header"
                          }
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(offer.show_in_header)}
                            disabled={updatingHeaderIds.has(offer.id)}
                            onChange={(event) =>
                              updateHeaderVisibility(offer, event.target.checked)
                            }
                            aria-label={`Show ${offer.title} in website header`}
                            className="h-4 w-4 cursor-pointer rounded accent-[#50066F] disabled:cursor-wait disabled:opacity-50"
                          />
                          {updatingHeaderIds.has(offer.id) && (
                            <Loader2
                              className="ml-1.5 h-3.5 w-3.5 animate-spin text-[#50066F]"
                              aria-label="Saving header visibility"
                            />
                          )}
                        </label>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDialog({ mode: "view", offer })}
                            title="View offer"
                            className="cursor-pointer rounded-lg p-2 text-[#6B5B78] transition hover:bg-[#FAF7FC] hover:text-[#3B075B]"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openForm(offer)}
                            title="Edit offer"
                            className="cursor-pointer rounded-lg p-2 text-[#6B5B78] transition hover:bg-[#FFD76A]/22 hover:text-[#26033D]"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteOffer(offer)}
                            disabled={deletingId === offer.id}
                            title="Delete offer"
                            className="cursor-pointer rounded-lg p-2 text-[#6B5B78] transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                          >
                            {deletingId === offer.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">
            {filteredOffers.map(renderOfferCard)}
          </div>
        )}
      </section>

      {/* ========== MODAL ========== */}
      {dialog &&
        createPortal(
          <div
            className="fixed inset-0 flex items-center justify-center bg-[#180226]/70 p-4 backdrop-blur-sm"
            style={{ zIndex: 9999 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !saving)
                setDialog(null);
            }}
          >
            <section
              className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#D4A017]/25 bg-white shadow-[0_30px_90px_rgba(24,2,38,0.45)] animate-in zoom-in-95 duration-200"
              role="dialog"
              aria-modal="true"
              aria-labelledby="offer-dialog-title"
            >
              <header className="flex shrink-0 items-center justify-between bg-gradient-to-r from-[#26033D] via-[#3B075B] to-[#50066F] px-6 py-4 text-white">
                <div>
                  <h2
                    id="offer-dialog-title"
                    className="text-lg font-black tracking-tight sm:text-xl"
                  >
                    {dialog.mode === "view"
                      ? dialog.offer.title
                      : dialog.mode === "edit"
                        ? "Edit Offer"
                        : "Create New Offer"}
                  </h2>
                  <p className="mt-0.5 text-[11px] text-[#F8E7C2]/75">
                    {dialog.mode === "view"
                      ? "Offer details and header visibility"
                      : "Manage offer details, icon, and header visibility"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDialog(null)}
                  disabled={saving}
                  className="cursor-pointer rounded-xl border border-white/15 bg-white/10 p-2 text-[#F8E7C2] transition hover:bg-white/20 disabled:opacity-50"
                  aria-label="Close dialog"
                >
                  <X className="h-5 w-5" />
                </button>
              </header>

              {dialog.mode === "view" ? (
                <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-6">
                  <div className="flex items-center gap-4 rounded-2xl border border-[#D4A017]/30 bg-gradient-to-r from-[#3B075B]/[0.06] to-[#FFD76A]/20 p-5">
                    {(() => {
                      const Icon = OFFER_ICONS[dialog.offer.icon] || Tag;
                      return (
                        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#26033D] to-[#50066F] text-[#FFD76A] shadow-sm">
                          <Icon className="h-6 w-6" />
                        </span>
                      );
                    })()}
                    <div>
                      <p className="text-2xl font-black text-[#26033D]">
                        {Number(dialog.offer.offer_percentage)}% OFF
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-[#6B5B78]">
                        Offer ID #{dialog.offer.id}
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#3B075B]/10 bg-[#FAF7FC] p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#7A6889]">
                        Status
                      </p>
                      <p className="mt-1.5 font-extrabold text-[#26033D]">
                        {getStatusLabel(dialog.offer)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#3B075B]/10 bg-[#FAF7FC] p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#7A6889]">
                        Website header
                      </p>
                      <p className="mt-1.5 font-extrabold text-[#26033D]">
                        {dialog.offer.show_in_header
                          ? "Shown when active"
                          : "Hidden"}
                      </p>
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#7A6889]">
                      Description
                    </p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#3B075B]">
                      {dialog.offer.description || "No description provided."}
                    </p>
                  </div>
                  <div className="flex justify-end border-t border-[#3B075B]/[0.08] pt-4">
                    <button
                      type="button"
                      onClick={() => openForm(dialog.offer)}
                      className="admin-dash-cta-gold inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold"
                    >
                      <Pencil className="h-4 w-4" />
                      Edit offer
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={saveOffer}
                  className="flex min-h-0 flex-1 flex-col overflow-hidden"
                >
                  <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-6">
                    <label className="block">
                      <span className={labelClass}>Offer ID</span>
                      <input
                        readOnly
                        value={
                          dialog.mode === "edit"
                            ? dialog.offer.id
                            : "Generated automatically"
                        }
                        className="w-full cursor-not-allowed rounded-xl border border-[#3B075B]/10 bg-[#3B075B]/[0.04] px-4 py-2.5 text-sm font-semibold text-[#6B5B78] outline-none"
                      />
                    </label>

                    <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#D4A017]/30 bg-[#FFD76A]/15 px-4 py-3 text-xs font-bold text-[#26033D]">
                      <input
                        type="checkbox"
                        checked={Boolean(form.show_in_header)}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            show_in_header: event.target.checked,
                          }))
                        }
                        className="h-4 w-4 rounded accent-[#50066F]"
                      />
                      Show on Website Header
                    </label>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="sm:col-span-2">
                        <span className={labelClass}>Offer title *</span>
                        <input
                          required
                          maxLength={160}
                          value={form.title}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              title: event.target.value,
                            }))
                          }
                          placeholder="e.g. Weekend Gelato Special"
                          className={inputClass}
                        />
                      </label>

                      <label>
                        <span className={labelClass}>
                          Discount percentage *
                        </span>
                        <div className="relative">
                          <input
                            required
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={form.offer_percentage}
                            onChange={(event) =>
                              setForm((current) => ({
                                ...current,
                                offer_percentage: event.target.value,
                              }))
                            }
                            placeholder="10"
                            className={`${inputClass} pr-10`}
                          />
                          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-[#6A1686]">
                            %
                          </span>
                        </div>
                      </label>

                      <label>
                        <span className={labelClass}>Offer icon</span>
                        <select
                          value={form.icon}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              icon: event.target.value,
                            }))
                          }
                          className={inputClass}
                        >
                          {Object.keys(OFFER_ICONS).map((icon) => (
                            <option key={icon} value={icon}>
                              {icon}
                            </option>
                          ))}
                        </select>
                        <span className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-[#563B65]">
                          {(() => {
                            const Icon = OFFER_ICONS[form.icon] || Tag;
                            return <Icon className="h-4 w-4 text-[#A66B00]" />;
                          })()}
                          Icon preview
                        </span>
                      </label>

                      <label className="sm:col-span-2">
                        <span className={labelClass}>Description</span>
                        <textarea
                          maxLength={5000}
                          rows={3}
                          value={form.description}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              description: event.target.value,
                            }))
                          }
                          placeholder="Explain what makes this offer special..."
                          className={`${inputClass} resize-y leading-6`}
                        />
                        <span className="mt-1 block text-right text-[10px] font-semibold text-[#7A6889]">
                          {form.description.length} / 5000
                        </span>
                      </label>

                      <label className="sm:col-span-2">
                        <span className={labelClass}>Offer status</span>
                        <select
                          value={form.status}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              status: event.target.value,
                            }))
                          }
                          className={inputClass}
                        >
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                        </select>
                      </label>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-[#3B075B]/[0.08] bg-[#FAF7FC] p-4 sm:flex-row sm:items-center sm:justify-end">
                    {dialog.mode === "edit" && (
                      <div className="mr-auto self-center text-xs font-bold text-[#7A6889]">
                        Offer ID #{dialog.offer.id}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setDialog(null)}
                      className="cursor-pointer rounded-xl border border-[#3B075B]/20 bg-white px-4 py-2.5 text-xs font-bold text-[#563B65] transition hover:bg-[#FAF7FC]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="admin-dash-cta-gold inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {saving ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Check className="h-4 w-4" />
                      )}
                      {saving
                        ? "Saving..."
                        : dialog.mode === "edit"
                          ? "Save changes"
                          : "Create offer"}
                    </button>
                  </div>
                </form>
              )}
            </section>
          </div>,
          document.body
        )}
    </div>
  );
}

export default Offers;
