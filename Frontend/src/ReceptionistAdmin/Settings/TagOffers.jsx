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
  "superadmin-profile-input mt-1.5 w-full rounded-xl border px-4 py-2.5 text-sm font-medium outline-none transition";
const labelClass =
  "superadmin-profile-label block text-[10px] font-extrabold uppercase tracking-[0.12em]";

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
    const controller = new AbortController();
    api
      .get("/offers/admin", { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setOffers(Array.isArray(data.offers) ? data.offers : []);
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Could not load offers:", error);
        toast.error(error.response?.data?.message || "Could not load offers.");
        setOffers([]);
      });
    return () => controller.abort();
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
        : { ...emptyForm },
    );
  };

  const updateHeaderVisibility = async (offer, showInHeader) => {
    const previousValue = Boolean(offer.show_in_header);
    setUpdatingHeaderIds((current) => new Set(current).add(offer.id));
    setOffers((current) =>
      current.map((item) =>
        item.id === offer.id ? { ...item, show_in_header: showInHeader } : item,
      ),
    );
    try {
      await api.patch(`/offers/${offer.id}/header`, {
        show_in_header: showInHeader,
      });
    } catch (error) {
      setOffers((current) =>
        current.map((item) =>
          item.id === offer.id ? { ...item, show_in_header: previousValue } : item,
        ),
      );
      toast.error(
        error.response?.data?.message ||
          `Could not update header visibility for "${offer.title}".`,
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
    if (!window.confirm(`Delete "${offer.title}"? This cannot be undone.`)) return;
    setDeletingId(offer.id);
    try {
      await api.delete(`/offers/${offer.id}`);
      setOffers((current) => current.filter((item) => item.id !== offer.id));
      toast.success("Offer deleted.");
    } catch (error) {
      console.error("Could not delete offer:", error);
      toast.error(error.response?.data?.message || "Could not delete this offer.");
    } finally {
      setDeletingId(null);
    }
  };

  if (offers === null) {
    return (
      <div role="status" className="superadmin-dashboard-panel flex min-h-56 flex-col items-center justify-center gap-3 rounded-3xl border p-12">
        <Loader2 className="superadmin-header-accent-text h-8 w-8 animate-spin" />
        <p className="superadmin-text-muted text-xs font-bold uppercase tracking-widest">
          Loading offers...
        </p>
      </div>
    );
  }

  const activeCount = offers.filter((offer) => getStatusLabel(offer) === "Active").length;
  const inactiveCount = offers.length - activeCount;
  const headerOfferCount = offers.filter(
    (offer) => offer.status === "active" && offer.show_in_header,
  ).length;

  const stats = [
    {
      id: "all",
      label: "Total Offers",
      value: offers.length,
      sub: "All promotions",
      Icon: Tag,
      tone: "superadmin-metric-forest",
      hoverClass: "superadmin-metric-card-forest",
      glowClass: "superadmin-metric-glow-forest",
      dotClass: "superadmin-metric-dot-forest",
    },
    {
      id: "active",
      label: "Live Now",
      value: activeCount,
      sub: "Currently active",
      Icon: BadgeCheck,
      tone: "superadmin-metric-gold",
      hoverClass: "superadmin-metric-card-gold",
      glowClass: "superadmin-metric-glow-gold",
      dotClass: "superadmin-metric-dot-gold",
    },
    {
      id: "inactive",
      label: "Inactive",
      value: inactiveCount,
      sub: "Not currently active",
      Icon: CircleAlert,
      tone: "superadmin-metric-blue",
      hoverClass: "superadmin-metric-card-blue",
      glowClass: "superadmin-metric-glow-blue",
      dotClass: "superadmin-metric-dot-blue",
    },
    {
      id: "header",
      label: "Header Offers",
      value: headerOfferCount,
      sub: "Shown in portal header",
      Icon: ShoppingBag,
      tone: "superadmin-metric-burgundy",
      hoverClass: "superadmin-metric-card-burgundy",
      glowClass: "superadmin-metric-glow-burgundy",
      dotClass: "superadmin-metric-dot-burgundy",
    },
  ];

  const renderOfferCard = (offer) => {
    const Icon = OFFER_ICONS[offer.icon] || Tag;
    const isActive = offer.status === "active";
    return (
      <article
        key={offer.id}
        className="superadmin-dashboard-card superadmin-metric-card-forest flex h-full flex-col rounded-2xl border p-5 transition-all hover:-translate-y-0.5 hover:shadow-md"
      >
        <div className="flex items-start gap-3">
          <span className="superadmin-metric-forest flex h-12 w-12 shrink-0 items-center justify-center rounded-xl">
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="superadmin-heading truncate text-sm font-extrabold">
                  {offer.title}
                </h3>
                <p className="superadmin-text-subtle mt-0.5 text-[10px] font-semibold">
                  Offer ID #{offer.id}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                  isActive ? "superadmin-badge-success" : "superadmin-badge-warning"
                }`}
              >
                {getStatusLabel(offer)}
              </span>
            </div>
          </div>
        </div>
        <div className="mt-4">
          <span className="superadmin-table-cell-accent inline-flex rounded-lg border px-3 py-1 text-sm font-black">
            {Number(offer.offer_percentage)}% OFF
          </span>
        </div>
        <label className="superadmin-text-body mt-3 inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
          <input
            type="checkbox"
            checked={Boolean(offer.show_in_header)}
            disabled={updatingHeaderIds.has(offer.id)}
            onChange={(event) => updateHeaderVisibility(offer, event.target.checked)}
            aria-label={`Show ${offer.title} in portal header`}
            className="h-4 w-4 rounded accent-[var(--color-primary)] disabled:cursor-wait disabled:opacity-50"
          />
          Show in portal header
          {updatingHeaderIds.has(offer.id) && (
            <Loader2
              className="superadmin-header-accent-text h-3.5 w-3.5 animate-spin"
              aria-label="Saving header visibility"
            />
          )}
        </label>
        <p className="superadmin-text-muted mt-3 line-clamp-2 min-h-10 text-xs leading-5">
          {offer.description || "No description provided."}
        </p>
        <div className="superadmin-divider mt-auto flex justify-end gap-1.5 border-t pt-3">
          <button
            type="button"
            onClick={() => setDialog({ mode: "view", offer })}
            className="superadmin-table-action cursor-pointer rounded-lg border p-2 transition"
            aria-label={`View offer ${offer.title}`}
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => openForm(offer)}
            className="superadmin-table-action cursor-pointer rounded-lg border p-2 transition"
            aria-label={`Edit offer ${offer.title}`}
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => deleteOffer(offer)}
            disabled={deletingId === offer.id}
            className="superadmin-table-action-danger cursor-pointer rounded-lg border p-2 transition disabled:opacity-50"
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
    <main className="mx-auto w-full max-w-[1400px] space-y-6 pb-12">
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
                <ArrowLeft size={12} />
                Back to Settings
              </Link>
              <span className="superadmin-profile-role-badge rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em]">
                Marketing &amp; Header Bar
              </span>
            </div>

            <h1 className="superadmin-profile-hero-name text-2xl font-black tracking-tight sm:text-4xl">
              Tag <span className="superadmin-dashboard-accent">Offers</span>
            </h1>
            <p className="superadmin-profile-hero-email text-xs leading-relaxed sm:text-sm">
              Create health package promotions, set discount percentages, and choose which deals highlight inside the portal header.
            </p>
          </div>

          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={dialog?.mode === "create"}
            onClick={() => openForm()}
            className="superadmin-dashboard-accent-button inline-flex cursor-pointer items-center gap-2 self-start rounded-xl px-5 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5 sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            Add Offer
          </button>
        </div>
      </section>

      <section aria-label="Offer summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
              className={`superadmin-dashboard-card ${card.hoverClass} group relative flex min-h-[140px] w-full cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg ${
                active ? "ring-2 ring-[var(--color-primary)]" : ""
              }`}
            >
              <div
                aria-hidden="true"
                className={`${card.glowClass} pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-15 blur-2xl transition-opacity group-hover:opacity-25`}
              />
              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className={`${card.tone} flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-4 ring-white/80`}>
                  <Icon className="h-5 w-5" />
                </span>
                <ChevronRight className="superadmin-icon-muted h-4 w-4 shrink-0 transition group-hover:translate-x-0.5" />
              </div>

              <div className="relative z-10 mt-4">
                <p className="superadmin-heading text-3xl font-black leading-none tracking-tight tabular-nums">
                  {card.value}
                </p>
                <div className="mt-2 flex items-center gap-1.5 text-xs font-bold">
                  <span className={`${card.dotClass} h-2 w-2 rounded-full`} />
                  <span className="superadmin-heading">{card.label}</span>
                  <span className="superadmin-text-subtle font-medium">· {card.sub}</span>
                </div>
              </div>
            </button>
          );
        })}
      </section>

      <section
        aria-label="Search and filter offers"
        className="superadmin-dashboard-panel flex flex-wrap items-center justify-between gap-3 rounded-3xl border p-4 sm:px-5"
      >
        <label className="relative block w-full max-w-md flex-1">
          <Search className="superadmin-icon-muted pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by title or offer ID..."
            aria-label="Search offers"
            className="superadmin-profile-input w-full rounded-xl border py-2.5 pl-10 pr-4 text-sm font-medium outline-none transition"
          />
        </label>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter offers by status"
            className="superadmin-profile-input cursor-pointer rounded-xl border px-4 py-2.5 text-sm font-bold outline-none"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="header">Shown in portal header</option>
          </select>

          <div
            className="superadmin-shop-view-shell flex items-center gap-1 rounded-xl border p-1"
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
                  ? "superadmin-shop-view-active"
                  : "superadmin-text-muted"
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
                  ? "superadmin-shop-view-active"
                  : "superadmin-text-muted"
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      <section className="superadmin-dashboard-panel overflow-hidden rounded-3xl border p-4 sm:p-5">
        {filteredOffers.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <span className="superadmin-empty-icon flex h-14 w-14 items-center justify-center rounded-2xl">
              <Tag className="h-6 w-6" />
            </span>
            <h3 className="superadmin-heading mt-4 font-extrabold">
              {offers.length ? "No matching offers" : "Your first hospital offer starts here"}
            </h3>
            <p className="superadmin-text-muted mt-1 max-w-sm text-sm">
              {offers.length
                ? "Try changing the search or status filter."
                : "Create a promotion to start highlighting health packages and discounts."}
            </p>
            {!offers.length && (
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => openForm()}
                className="superadmin-profile-primary-btn mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold"
              >
                <Plus className="h-4 w-4" />
                Create first offer
              </button>
            )}
          </div>
        ) : viewMode === "table" ? (
          <div className="superadmin-table-wrapper overflow-x-auto rounded-2xl border">
            <table className="w-full min-w-[820px] border-separate border-spacing-0 text-left">
              <thead>
                <tr className="superadmin-table-header text-[10px] font-extrabold uppercase tracking-[0.12em]">
                  {["S No.", "Offer", "Discount", "Status", "Show in Header", "Actions"].map(
                    (heading, idx, arr) => (
                      <th
                        key={heading}
                        className={`border-b px-5 py-4 ${idx === 0 ? "rounded-tl-xl" : ""} ${
                          idx === arr.length - 1 ? "rounded-tr-xl" : ""
                        }`}
                      >
                        {heading}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {filteredOffers.map((offer, index) => {
                  const Icon = OFFER_ICONS[offer.icon] || Tag;
                  return (
                    <tr key={offer.id} className="superadmin-table-row transition-colors">
                      <td className="superadmin-text-subtle px-5 py-4 text-sm font-semibold tabular-nums">
                        {index + 1}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span className="superadmin-metric-forest flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                            <Icon className="h-[18px] w-[18px]" />
                          </span>
                          <div className="min-w-0">
                            <p className="superadmin-heading max-w-xs truncate text-sm font-extrabold">
                              {offer.title}
                            </p>
                            <p className="superadmin-text-muted mt-0.5 max-w-xs truncate text-xs">
                              {offer.description}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="superadmin-table-cell-accent inline-flex rounded-lg border px-3 py-1 text-xs font-black tabular-nums">
                          {Number(offer.offer_percentage)}% OFF
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                            offer.status === "active"
                              ? "superadmin-badge-success"
                              : "superadmin-badge-muted"
                          }`}
                        >
                          {getStatusLabel(offer)}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <label
                          className="inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center"
                          title={offer.show_in_header ? "Shown in portal header" : "Hidden from portal header"}
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(offer.show_in_header)}
                            disabled={updatingHeaderIds.has(offer.id)}
                            onChange={(event) => updateHeaderVisibility(offer, event.target.checked)}
                            aria-label={`Show ${offer.title} in portal header`}
                            className="h-4 w-4 cursor-pointer rounded accent-[var(--color-primary)] disabled:cursor-wait disabled:opacity-50"
                          />
                          {updatingHeaderIds.has(offer.id) && (
                            <Loader2
                              className="superadmin-header-accent-text ml-1.5 h-3.5 w-3.5 animate-spin"
                              aria-label="Saving header visibility"
                            />
                          )}
                        </label>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDialog({ mode: "view", offer })}
                            title="View offer"
                            className="superadmin-table-action cursor-pointer rounded-lg border p-2 transition"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openForm(offer)}
                            title="Edit offer"
                            className="superadmin-table-action cursor-pointer rounded-lg border p-2 transition"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteOffer(offer)}
                            disabled={deletingId === offer.id}
                            title="Delete offer"
                            className="superadmin-table-action-danger cursor-pointer rounded-lg border p-2 transition disabled:opacity-50"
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredOffers.map(renderOfferCard)}
          </div>
        )}
      </section>

      {dialog &&
        createPortal(
          <div
            className="superadmin-modal-backdrop fixed inset-0 flex items-center justify-center p-4 backdrop-blur-sm"
            style={{ zIndex: 9999 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !saving) setDialog(null);
            }}
          >
            <section
              className="superadmin-modal-shell flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border"
              role="dialog"
              aria-modal="true"
              aria-labelledby="offer-dialog-title"
            >
              <header className="superadmin-modal-header flex shrink-0 items-center justify-between px-6 py-4">
                <div>
                  <h2 id="offer-dialog-title" className="superadmin-profile-hero-name text-lg font-black tracking-tight sm:text-xl">
                    {dialog.mode === "view"
                      ? dialog.offer.title
                      : dialog.mode === "edit"
                        ? "Edit Offer"
                        : "Create New Offer"}
                  </h2>
                  <p className="superadmin-profile-hero-email mt-0.5 text-[11px]">
                    {dialog.mode === "view"
                      ? "Offer details and header visibility"
                      : "Manage offer details, icon, and header visibility"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDialog(null)}
                  disabled={saving}
                  className="superadmin-modal-close cursor-pointer rounded-xl border p-2 transition disabled:opacity-50"
                  aria-label="Close dialog"
                >
                  <X className="h-5 w-5" />
                </button>
              </header>

              {dialog.mode === "view" ? (
                <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-6">
                  <div className="superadmin-shop-accent-box flex items-center gap-4 rounded-2xl border p-5">
                    {(() => {
                      const Icon = OFFER_ICONS[dialog.offer.icon] || Tag;
                      return (
                        <span className="superadmin-metric-forest flex h-14 w-14 items-center justify-center rounded-2xl">
                          <Icon className="h-6 w-6" />
                        </span>
                      );
                    })()}
                    <div>
                      <p className="superadmin-heading text-2xl font-black">
                        {Number(dialog.offer.offer_percentage)}% OFF
                      </p>
                      <p className="superadmin-text-muted mt-0.5 text-xs font-semibold">
                        Offer ID #{dialog.offer.id}
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="superadmin-shop-info-card rounded-xl border p-4">
                      <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">
                        Status
                      </p>
                      <p className="superadmin-heading mt-1.5 font-extrabold">
                        {getStatusLabel(dialog.offer)}
                      </p>
                    </div>
                    <div className="superadmin-shop-info-card rounded-xl border p-4">
                      <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">
                        Portal Header
                      </p>
                      <p className="superadmin-heading mt-1.5 font-extrabold">
                        {dialog.offer.show_in_header ? "Shown when active" : "Hidden"}
                      </p>
                    </div>
                  </div>
                  <div>
                    <p className="superadmin-text-subtle text-[10px] font-bold uppercase tracking-wider">
                      Description
                    </p>
                    <p className="superadmin-text-body mt-2 whitespace-pre-wrap text-sm leading-6">
                      {dialog.offer.description || "No description provided."}
                    </p>
                  </div>
                  <div className="superadmin-divider flex justify-end border-t pt-4">
                    <button
                      type="button"
                      onClick={() => openForm(dialog.offer)}
                      className="superadmin-profile-primary-btn inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold"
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
                        value={dialog.mode === "edit" ? dialog.offer.id : "Generated automatically"}
                        className="superadmin-profile-input-readonly mt-1.5 w-full cursor-not-allowed rounded-xl border px-4 py-2.5 text-sm font-semibold outline-none"
                      />
                    </label>

                    <label className="superadmin-profile-tip-card flex cursor-pointer items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-bold">
                      <input
                        type="checkbox"
                        checked={Boolean(form.show_in_header)}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            show_in_header: event.target.checked,
                          }))
                        }
                        className="h-4 w-4 rounded accent-[var(--color-primary)]"
                      />
                      Show on Portal Header
                    </label>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="sm:col-span-2">
                        <span className={labelClass}>Offer title *</span>
                        <input
                          required
                          maxLength={160}
                          value={form.title}
                          onChange={(event) =>
                            setForm((current) => ({ ...current, title: event.target.value }))
                          }
                          placeholder="e.g. Annual Health Screening Discount"
                          className={inputClass}
                        />
                      </label>

                      <label>
                        <span className={labelClass}>Discount percentage *</span>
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
                          <span className="superadmin-header-accent-text absolute right-4 top-1/2 mt-0.5 -translate-y-1/2 text-sm font-bold">
                            %
                          </span>
                        </div>
                      </label>

                      <label>
                        <span className={labelClass}>Offer icon</span>
                        <select
                          value={form.icon}
                          onChange={(event) =>
                            setForm((current) => ({ ...current, icon: event.target.value }))
                          }
                          className={inputClass}
                        >
                          {Object.keys(OFFER_ICONS).map((icon) => (
                            <option key={icon} value={icon}>
                              {icon}
                            </option>
                          ))}
                        </select>
                        <span className="superadmin-text-body mt-2 inline-flex items-center gap-2 text-xs font-semibold">
                          {(() => {
                            const Icon = OFFER_ICONS[form.icon] || Tag;
                            return <Icon className="superadmin-header-accent-text h-4 w-4" />;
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
                          placeholder="Explain what makes this health offer special..."
                          className={`${inputClass} resize-y leading-6`}
                        />
                        <span className="superadmin-text-subtle mt-1 block text-right text-[10px] font-semibold">
                          {form.description.length} / 5000
                        </span>
                      </label>

                      <label className="sm:col-span-2">
                        <span className={labelClass}>Offer status</span>
                        <select
                          value={form.status}
                          onChange={(event) =>
                            setForm((current) => ({ ...current, status: event.target.value }))
                          }
                          className={inputClass}
                        >
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                        </select>
                      </label>
                    </div>
                  </div>

                  <div className="superadmin-modal-footer flex shrink-0 flex-col-reverse gap-2 border-t p-4 sm:flex-row sm:items-center sm:justify-end">
                    {dialog.mode === "edit" && (
                      <div className="superadmin-text-subtle mr-auto self-center text-xs font-bold">
                        Offer ID #{dialog.offer.id}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setDialog(null)}
                      className="superadmin-action-pill cursor-pointer rounded-xl border px-4 py-2.5 text-xs font-bold transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="superadmin-profile-primary-btn inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                      {saving ? "Saving..." : dialog.mode === "edit" ? "Save changes" : "Create offer"}
                    </button>
                  </div>
                </form>
              )}
            </section>
          </div>,
          document.body,
        )}
    </main>
  );
}

export default Offers;
