import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FiArrowRight,
  FiCreditCard,
  FiFileText,
  FiHash,
  FiMapPin,
  FiPercent,
  FiPrinter,
  FiSettings,
  FiTag,
  FiTruck,
  FiUser,
} from "react-icons/fi";
import { getReceiptSettings } from "./receiptSettingsApi";

const settingsLinks = [
  {
    title: "Shop Location",
    category: "Store",
    description:
      "View and update the current address and coordinates saved in your shop details.",
    path: "/admin/settings/location",
    label: "Manage shop location",
    icon: <FiMapPin size={20} />,
    iconGradient: "from-[#26033D] to-[#50066F] text-[#FFD76A] shadow-[#3B075B]/25",
    hoverBorder: "hover:border-[#6A1686]/45",
    glow: "bg-[#6A1686]",
    showShopLocation: true,
  },
  {
    title: "Delivery & Service Charges",
    category: "Store",
    description:
      "Set delivery pricing, service areas, free delivery minimum, distance limits, and estimated delivery time.",
    path: "/admin/settings/delivery",
    label: "Manage delivery charges",
    icon: <FiTruck size={20} />,
    iconGradient: "from-orange-700 to-amber-500 text-white shadow-orange-600/25",
    hoverBorder: "hover:border-orange-300",
    glow: "bg-orange-400",
  },
  {
    title: "Payment Methods",
    category: "Billing",
    description:
      "Choose available payment methods, UPI ID, and payment terms for customer orders.",
    path: "/admin/settings/payments",
    label: "Manage payment methods",
    icon: <FiCreditCard size={20} />,
    iconGradient: "from-indigo-700 to-violet-500 text-white shadow-indigo-600/25",
    hoverBorder: "hover:border-indigo-300",
    glow: "bg-indigo-400",
  },
  {
    title: "Receipt Settings",
    category: "Billing",
    description:
      "Configure the shop logo, store name, contact information, address, and footer printed on bills.",
    path: "/admin/settings/receipt",
    label: "Configure receipt",
    icon: <FiPrinter size={20} />,
    iconGradient: "from-blue-700 to-sky-500 text-white shadow-blue-600/25",
    hoverBorder: "hover:border-blue-300",
    glow: "bg-blue-400",
  },
  {
    title: "GST & Tax Settings",
    category: "Tax",
    description:
      "Configure GST slabs (0%–28%), exclusive or inclusive pricing mode, CGST/SGST split, GSTIN, and SAC code.",
    path: "/admin/settings/gst",
    label: "Configure GST",
    icon: <FiFileText size={20} />,
    iconGradient: "from-emerald-600 to-teal-500 text-white shadow-emerald-600/25",
    hoverBorder: "hover:border-emerald-300",
    glow: "bg-emerald-400",
  },
  {
    title: "Code Generation",
    category: "System",
    description:
      "Customize the shop prefix, record type codes, separators, and sequence length used for new records.",
    path: "/admin/settings/codes",
    label: "Configure codes",
    icon: <FiHash size={20} />,
    iconGradient:
      "from-[#A66B00] via-[#D4A017] to-[#FFD76A] text-[#26033D] shadow-[#D4A017]/30",
    hoverBorder: "hover:border-[#D4A017]/60",
    glow: "bg-[#FFD76A]",
  },
  {
    title: "Coupon Management",
    category: "Promos",
    description:
      "Create and manage discount codes, validity periods, usage limits, and product eligibility.",
    path: "/admin/coupons",
    label: "Manage coupons",
    icon: <FiTag size={20} />,
    iconGradient: "from-rose-700 to-rose-500 text-white shadow-rose-600/25",
    hoverBorder: "hover:border-rose-300",
    glow: "bg-rose-400",
  },
  {
    title: "Tag Offers Management",
    category: "Marketing",
    description:
      "Create promotions, set discount percentages, and choose which offers appear in the website header.",
    path: "/admin/tagoffers",
    label: "Manage offers",
    icon: <FiPercent size={20} />,
    iconGradient: "from-amber-600 to-orange-500 text-white shadow-amber-500/25",
    hoverBorder: "hover:border-amber-300",
    glow: "bg-amber-400",
  },
  {
    title: "Profile & Security",
    category: "Account",
    description:
      "Update your personal details, profile photo, password, and notification preferences.",
    path: "/admin/profile",
    label: "Open profile",
    icon: <FiUser size={20} />,
    iconGradient: "from-[#3B075B] to-[#6A1686] text-[#FFD76A] shadow-[#3B075B]/25",
    hoverBorder: "hover:border-[#6A1686]/45",
    glow: "bg-[#6A1686]",
  },
];

const Settings = () => {
  const [shopLocation, setShopLocation] = useState("");
  const [shopLocationLoading, setShopLocationLoading] = useState(true);
  const [shopLocationError, setShopLocationError] = useState("");

  useEffect(() => {
    let active = true;
    getReceiptSettings()
      .then((details) => {
        if (active) setShopLocation(details.address || "");
      })
      .catch((error) => {
        console.error("Failed to load shop location:", error);
        if (active) setShopLocationError("Could not load shop location.");
      })
      .finally(() => {
        if (active) setShopLocationLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* ========== HERO BANNER ========== */}
      <header className="admin-dash-inventory-card relative isolate overflow-hidden rounded-3xl border px-6 py-7 text-white sm:px-8 sm:py-8">
        <div className="pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full bg-[#FFD76A]/18 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/4 h-40 w-40 rounded-full bg-[#6A1686]/45 blur-3xl" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-28 h-80 w-80 rounded-full border border-[#FFD76A]/12"
        >
          <div className="absolute inset-9 rounded-full border border-[#FFD76A]/10" />
        </div>

        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div>
            <span className="mb-2.5 inline-flex items-center gap-2 rounded-full border border-[#FFD76A]/35 bg-[#D4A017]/20 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#FFD76A]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FFD76A]" />
              MIC Monaco · System Preferences
            </span>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
              Admin <span className="admin-dash-gold-text">Settings</span>
            </h1>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[#F8E7C2]/85 sm:text-sm">
              Manage shop location, billing receipts, GST slabs, record ID
              prefixes, promo coupons, header offers, and account security.
            </p>
          </div>

          <div className="inline-flex items-center gap-2.5 rounded-2xl border border-[#F8E7C2]/20 bg-white/10 px-4 py-2.5 backdrop-blur-md">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFD76A]/20 text-[#FFD76A]">
              <FiSettings size={16} />
            </span>
            <div>
              <p className="text-sm font-black leading-none text-white tabular-nums">
                {settingsLinks.length}
              </p>
              <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F8E7C2]/75">
                Modules
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* ========== SETTINGS DIRECTORY GRID ========== */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {settingsLinks.map((item) => (
          <Link
            key={item.title}
            to={item.path}
            className={`admin-dash-stat group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-6 transition-all duration-300 hover:-translate-y-1 ${item.hoverBorder}`}
          >
            <div
              className={`pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-15 blur-2xl transition-opacity duration-300 group-hover:opacity-30 ${item.glow}`}
            />

            <div className="relative">
              <div className="flex items-start justify-between gap-3">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br shadow-md ring-4 ring-white transition-transform duration-300 group-hover:scale-105 ${item.iconGradient}`}
                >
                  {item.icon}
                </div>
                <span className="rounded-full border border-[#3B075B]/12 bg-[#FAF7FC] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#6A1686]">
                  {item.category}
                </span>
              </div>

              <h2 className="mt-5 text-lg font-extrabold tracking-tight text-[#26033D]">
                {item.title}
              </h2>

              <p className="mt-1.5 whitespace-pre-line break-words text-[13px] leading-relaxed text-[#6B5B78]">
                {item.showShopLocation
                  ? shopLocationLoading
                    ? "Loading shop location..."
                    : shopLocationError ||
                      shopLocation ||
                      "No shop location added yet."
                  : item.description}
              </p>
            </div>

            <div className="relative mt-6 flex items-center justify-between border-t border-[#3B075B]/[0.08] pt-4 text-xs font-extrabold uppercase tracking-wider text-[#50066F] transition-colors group-hover:text-[#26033D]">
              <span>{item.label}</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#3B075B]/[0.06] text-[#50066F] transition-all duration-200 group-hover:translate-x-0.5 group-hover:bg-[#3B075B] group-hover:text-[#FFD76A]">
                <FiArrowRight size={14} />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default Settings;
