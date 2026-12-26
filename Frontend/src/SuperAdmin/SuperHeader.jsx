import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { useNavigate, Link, useLocation } from "react-router-dom";
import api from "../api";
import {
  Menu,
  Search,
  Bell,
  Settings,
  User,
  LogOut,
  ChevronDown,
  CreditCard,
  CarFront,
  X,
  AlertTriangle,
  Maximize,
} from "lucide-react";

import { useAuth } from "../PrivateRouter/AuthContext";
import { formatCurrency } from "../utils/currency";

const backendUrl = (import.meta.env.VITE_BACKEND_URL || "http://localhost:5000").replace(/\/$/, "");

const getHeaderProductImage = (product) => {
  const getFirstImage = (value) => {
    if (!value) return "";
    if (Array.isArray(value)) return value[0] || "";
    if (typeof value !== "string") return "";

    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed[0] || "" : parsed || "";
    } catch {
      return value;
    }
  };

  let variants = product.variants;
  if (typeof variants === "string") {
    try {
      variants = JSON.parse(variants);
    } catch {
      variants = [];
    }
  }
  const image = getFirstImage(variants?.[0]?.images) || getFirstImage(product.images);
  const fallback = `https://ui-avatars.com/api/?name=${encodeURIComponent(product.name || "Product")}&background=EDE9FE&color=7C3AED`;

  if (!image || /^(https?:|data:|blob:)/i.test(image)) return image || fallback;
  return `${backendUrl}${image.startsWith("/") ? image : `/${image}`}`;
};

const pageTitles = {
  "/superadmin/branches": "Hospital Branches",
  "/superadmin/agencies": "Hospital Branches",
  "/superadmin/goldshop": "Hospital Branches",
  "/superadmin/users": "User Management",
  "/superadmin/subscription-plans": "Subscription Plan Management",
  "/superadmin/payments": "Payment Management",
  "/superadmin/payments/trial-agencies": "Plans Ending Soon",
  "/superadmin/payments/trial-shops": "Plans Ending Soon",
  "/superadmin/payments/expired-agencies": "Fully Expired Hospitals",
  "/superadmin/payments/expired-shops": "Fully Expired Hospitals",
  "/superadmin/payments/today-expired": "Plans Expiring Today",
  "/superadmin/revenue-reports": "Revenue Analytics",
  "/superadmin/profile": "My Profile",
  "/superadmin/settings": "Settings",
  "/superadmin/code-settings": "Code Generation",
  "/admin": "Dashboard",
  "/admin/products/all": "All Resources",
  "/admin/products/add": "Add Resource",
  "/admin/products/edit": "Edit Resource",
  "/admin/products/category": "Departments",
  "/admin/products": "Resources",
  "/admin/orders/billing": "Billing & Payments",
  "/admin/orders/shop-create": "Create Invoice",
  "/admin/users/all": "Patients & Users",
  "/admin/users/new": "New Users",
  "/admin/banners": "Hospital Banners",
  "/admin/videos": "Media Gallery",
  "/admin/reviews": "Patient Reviews",
  "/admin/dealers": "Suppliers",
  "/admin/reports": "Reports",
  "/admin/settings": "Settings",
  "/admin/settings/receipt": "Receipt Settings",
  "/admin/profile": "Profile",
  "/admin/settings/profile": "Profile",
};

const SuperHeader = ({ onMenuClick }) => {
  const [showDropdown, setShowDropdown] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [notifications, setNotifications] = useState({ today: [], earlier: [] });
  const [unreadCount, setUnreadCount] = useState(0);
  const [platformAlerts, setPlatformAlerts] = useState([]);
  const [desktopNotificationPermission, setDesktopNotificationPermission] = useState(() => (
    !window.isSecureContext
      ? "insecure"
      : "Notification" in window ? window.Notification.permission : "unsupported"
  ));
  const [showDesktopNotificationPrompt, setShowDesktopNotificationPrompt] = useState(() => (
    window.isSecureContext
    && "Notification" in window
    && window.Notification.permission === "default"
  ));
  const [desktopNotificationError, setDesktopNotificationError] = useState("");
  const seenPlatformEvents = useRef(new Set());
  const hasLoadedPlatformEvents = useRef(false);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [allSearchItems, setAllSearchItems] = useState([]);
  const searchWrapperRef = useRef(null);

  // Low stock state
  const [lowStockItems, setLowStockItems] = useState([]);
  const [showLowStock, setShowLowStock] = useState(false);
  const lowStockRef = useRef(null);

  const searchInputRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  // ✅ CORRECT AUTH VALUES
  const { profileName, role, email, logout } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();
  const normalizedRole = String(role || "").toLowerCase().replace(/[\s_-]/g, "");
  const isSuperAdmin = normalizedRole === "superadmin";

  useEffect(() => {
    if (showSearch && searchInputRef.current) {
      setTimeout(() => searchInputRef.current?.focus(), 350); // wait for animation
    }
  }, [showSearch]);

  const getPageTitle = () => {
    if (location.pathname === "/superadmin/profile") {
      const tab = new URLSearchParams(location.search).get("tab");
      if (tab === "notifications") return "Notifications";
      if (tab === "security") return "Settings";
    }
    const currentPath = location.pathname.replace(/\/+$/, "") || "/";
    if (pageTitles[currentPath]) return pageTitles[currentPath];
    if (currentPath.startsWith("/superadmin/users/")) return "Operator Details";
    if (currentPath.startsWith("/superadmin/branches/") || currentPath.startsWith("/superadmin/agencies/") || currentPath.startsWith("/superadmin/goldshop/")) return "Hospital Details";
    if (currentPath.startsWith("/admin/enquiries/edit/")) return pageTitles["/admin/enquiries/edit"];
    if (/^\/admin\/products\/[^/]+$/.test(currentPath)
      && !["all", "add", "stock", "category"].includes(currentPath.split("/").at(-1))) {
      return pageTitles["/admin/products/all"];
    }
    const matchingPageTitles = Object.entries(pageTitles)
      .sort(([firstPath], [secondPath]) => secondPath.length - firstPath.length);
    for (const [path, title] of matchingPageTitles) {
      if (currentPath.startsWith(path + "/")) return title;
    }
    return "Dashboard";
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  const requestBrowserNotificationPermission = async () => {
    setDesktopNotificationError("");
    if (!window.isSecureContext) {
      setDesktopNotificationPermission("insecure");
      return;
    }
    if (!("Notification" in window)) {
      setDesktopNotificationPermission("unsupported");
      return;
    }
    if (window.Notification.permission === "default") {
      try {
        const permission = await window.Notification.requestPermission();
        setDesktopNotificationPermission(permission);
      } catch (error) {
        console.error("Failed to request browser notification permission:", error);
        setDesktopNotificationError("The browser could not show its permission prompt. Check the browser's site notification settings.");
      }
    } else {
      setDesktopNotificationPermission(window.Notification.permission);
    }
  };

  const fetchNotifications = useCallback(async () => {
    try {
      if (isSuperAdmin) {
        const response = await api.get("/super-admin/dashboard/analytics");
        const analytics = response.data?.data;
        if (!Array.isArray(analytics?.recentShops) || !Array.isArray(analytics?.recentPayments)) {
          throw new Error("Dashboard analytics response is missing recent platform activity");
        }

        const events = [
          ...analytics.recentShops.map((shop) => ({
            id: `shop-${shop.id}`,
            type: "shop",
            title: "Hospital branch registered",
            path: `/superadmin/branches/${shop.id}`,
            loan_number: shop.shop_name,
            jewellery_type: shop.owner_name || shop.email || "New hospital registration",
            loan_status: shop.approval_status || "pending",
            message: `${shop.shop_name || "A hospital branch"} · ${shop.owner_name || shop.email || "New registration"}`,
            date: shop.created_at,
          })),
          ...analytics.recentPayments.map((payment) => {
            const paymentStatus = String(payment.payment_status || "pending").toLowerCase();
            const paymentTitle = paymentStatus === "paid"
              ? "Subscription payment received"
              : `Subscription payment ${paymentStatus}`;
            return {
              id: `payment-${payment.id}-${paymentStatus}`,
              type: "payment",
              title: paymentTitle,
              path: "/superadmin/payments",
              loan_number: payment.paymentId,
              jewellery_type: `${payment.shop_name} · ${payment.plan_name}`,
              loan_status: paymentStatus,
              principal_amount: payment.amount,
              message: `${payment.shop_name || "Hospital branch"} · ${payment.plan_name || "Plan"} · ${payment.paymentId} · ${paymentStatus} · ${formatCurrency(payment.amount || 0)}`,
              date: payment.payment_date,
            };
          }),
          ...(Array.isArray(analytics.recentHelpRequests) ? analytics.recentHelpRequests : []).map((req) => ({
            id: `help-${req.id}`,
            type: "support",
            title: "Subscription help requested",
            path: `/superadmin/branches/${req.shop_id}`,
            loan_number: req.shop_name,
            jewellery_type: req.message,
            loan_status: "pending",
            message: `${req.shop_name || "Hospital branch"} (${req.actor_name || "Admin"}): ${req.message}`,
            date: req.created_at,
          })),
        ].sort((first, second) => new Date(second.date).getTime() - new Date(first.date).getTime());

        const eventIds = events.map((event) => event.id);
        if (hasLoadedPlatformEvents.current) {
          const newEvents = events.filter((event) => !seenPlatformEvents.current.has(event.id));
          if (newEvents.length) {
            setPlatformAlerts((current) => [...newEvents, ...current].slice(0, 4));
            newEvents.forEach((event) => {
              if ((document.visibilityState === "hidden" || !document.hasFocus())
                && "Notification" in window
                && window.Notification.permission === "granted") {
                const options = {
                  body: event.message,
                  tag: event.id,
                  data: { path: event.path },
                };
                const showDesktopNotification = async () => {
                  if ("serviceWorker" in navigator) {
                    try {
                      const registration = await navigator.serviceWorker.ready;
                      await registration.showNotification(event.title, options);
                      return;
                    } catch (error) {
                      console.error("Failed to show service-worker platform notification:", error);
                    }
                  }

                  try {
                    const browserNotification = new window.Notification(event.title, options);
                    browserNotification.onclick = () => {
                      window.focus();
                      navigate(event.path);
                      browserNotification.close();
                    };
                  } catch (error) {
                    console.error("Failed to show platform notification:", error);
                  }
                };
                void showDesktopNotification();
              }
            });
          }
        } else {
          hasLoadedPlatformEvents.current = true;
        }
        eventIds.forEach((id) => seenPlatformEvents.current.add(id));

        const now = new Date();
        const isToday = (value) => {
          const date = new Date(value);
          return !Number.isNaN(date.getTime())
            && date.getFullYear() === now.getFullYear()
            && date.getMonth() === now.getMonth()
            && date.getDate() === now.getDate();
        };
        setNotifications({
          today: events.filter((event) => isToday(event.date)),
          earlier: events.filter((event) => !isToday(event.date))
        });
        setUnreadCount(events.length);
        return;
      }

      const response = await api.get("/loans");
      const loans = Array.isArray(response.data) ? response.data : (response.data?.loans || []);

      const activeLoans = loans.filter(l => l.loan_status === "Active" || l.loan_status === "Processing" || l.loan_status === "Pending");

      const nowLocal = new Date();
      const todayY = nowLocal.getFullYear();
      const todayM = nowLocal.getMonth();
      const todayD = nowLocal.getDate();

      const isSameDay = (dateValue) => {
        if (!dateValue) return false;
        const d = new Date(dateValue);
        if (isNaN(d.getTime())) return false;
        return (
          d.getFullYear() === todayY &&
          d.getMonth() === todayM &&
          d.getDate() === todayD
        );
      };

      const categorized = activeLoans.reduce((acc, loan) => {
        const dateVal = loan.loan_date || loan.created_at || null;
        if (isSameDay(dateVal)) {
          acc.today.push(loan);
        } else {
          acc.earlier.push(loan);
        }
        return acc;
      }, { today: [], earlier: [] });

      setNotifications(categorized);
      setUnreadCount(activeLoans.length);
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
    }
  }, [isSuperAdmin, navigate]);

  // Pre-fetch searchable items on mount
  useEffect(() => {
    const loadSearchItems = async () => {
      if (isSuperAdmin) {
        setAllSearchItems([
          { type: "page", id: "branches", title: "Hospital Management", subtitle: "Manage Q Techx Hospital branches", meta: "Hospitals", path: "/superadmin/branches" },
          { type: "page", id: "plans", title: "Subscription Plans", subtitle: "Manage hospital plans & pricing", meta: "Plans", path: "/superadmin/subscription-plans" },
          { type: "page", id: "payments", title: "Payment Management", subtitle: "All hospital transactions", meta: "Finance", path: "/superadmin/payments" },
          { type: "page", id: "revenue", title: "Revenue Analytics", subtitle: "Hospital income & reports", meta: "Reports", path: "/superadmin/revenue-reports" },
          { type: "page", id: "users", title: "Hospital Admins", subtitle: "Hospital administrator accounts", meta: "Users", path: "/superadmin/users" },
          { type: "page", id: "profile", title: "My Profile", subtitle: "Account & security settings", meta: "Settings", path: "/superadmin/profile" },
        ]);
        return;
      }

      try {
        const [vehRes, ordRes] = await Promise.allSettled([
          api.get("/vehicles"),
          api.get("/orders")
        ]);

        const items = [];
        if (vehRes.status === "fulfilled") {
          const vehicles = Array.isArray(vehRes.value.data) ? vehRes.value.data : (vehRes.value.data?.data || []);
          vehicles.forEach(v => items.push({
            type: "vehicle",
            id: v.id,
            title: v.name || v.title || `Vehicle #${v.id}`,
            subtitle: v.category || "Fleet Vehicle",
            meta: formatCurrency(v.dailyRate || v.price || 0),
            path: `/admin/products/view/${v.id}`
          }));
        }
        if (ordRes.status === "fulfilled") {
          const orders = Array.isArray(ordRes.value.data) ? ordRes.value.data : (ordRes.value.data?.data || []);
          orders.forEach(o => items.push({
            type: "booking",
            id: o.id,
            title: o.booking_code || o.order_id || `Booking #${o.id}`,
            subtitle: o.customer_name || o.vehicle_name || "Ride Booking",
            meta: formatCurrency(o.total_amount || o.amount || 0),
            path: `/admin/orders/${o.id}`
          }));
        }
        setAllSearchItems(items);
      } catch (e) {
        console.error("Failed to preload search items", e);
      }
    };
    loadSearchItems();
  }, [isSuperAdmin]);

  // Live search filter
  const handleSearchInput = (e) => {
    const q = e.target.value;
    setSearchQuery(q);
    if (!q.trim()) {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }
    setSearchLoading(true);
    const lower = q.toLowerCase().trim();
    const matched = allSearchItems.filter(item => {
      return (
        item.title?.toLowerCase().includes(lower) ||
        item.subtitle?.toLowerCase().includes(lower) ||
        String(item.id).includes(lower)
      );
    }).slice(0, 6);
    setSearchResults(matched);
    setShowSearchResults(true);
    setSearchLoading(false);
  };

  const handleSearchResultClick = (item) => {
    navigate(item.path);
    setSearchQuery("");
    setSearchResults([]);
    setShowSearchResults(false);
    setShowSearch(false);
  };

  const clearSearch = () => {
    setSearchQuery("");
    setSearchResults([]);
    setShowSearchResults(false);
  };

  // Close all dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      // Search
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(e.target)) {
        setShowSearchResults(false);
        // If search is open but empty, close the search bar too
        if (showSearch && !searchQuery.trim()) {
          setShowSearch(false);
        }
      }
      
      // Low Stock
      if (lowStockRef.current && !lowStockRef.current.contains(e.target)) {
        setShowLowStock(false);
      }
      
      // Notifications
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
      
      // Profile Dropdown
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showSearch, searchQuery]); // Dependencies to check search state

  // Fetch low stock products
  const fetchLowStockProducts = async () => {
    try {
      const res = await api.get("/products");
      const products = Array.isArray(res.data) ? res.data : [];
      const alerts = products.filter(p => {
        const stock = parseInt(p.total_stock ?? p.stock ?? 0);
        return stock <= 10; // low stock threshold
      }).sort((a, b) => {
        const sa = parseInt(a.total_stock ?? a.stock ?? 0);
        const sb = parseInt(b.total_stock ?? b.stock ?? 0);
        return sa - sb; // worst first
      });
      setLowStockItems(alerts);
    } catch (e) {
      console.error("Failed to fetch low stock", e);
    }
  };

  useEffect(() => {
    if (isSuperAdmin) return undefined;
    const initialFetch = window.setTimeout(() => void fetchLowStockProducts(), 0);
    const interval = setInterval(fetchLowStockProducts, 60000);
    return () => {
      window.clearTimeout(initialFetch);
      clearInterval(interval);
    };
  }, [isSuperAdmin]);

  useEffect(() => {
    const initialFetch = window.setTimeout(() => void fetchNotifications(), 0);
    const interval = setInterval(fetchNotifications, 30000);
    return () => {
      window.clearTimeout(initialFetch);
      clearInterval(interval);
    };
  }, [fetchNotifications]);

  useEffect(() => {
    if (!platformAlerts.length) return undefined;
    const timers = platformAlerts.map((alert) => window.setTimeout(() => {
      setPlatformAlerts((current) => current.filter((item) => item.id !== alert.id));
    }, 7000));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [platformAlerts]);

  // ✅ Safe values
  const userName = profileName || "Admin";

  const profilePath = isSuperAdmin ? "/superadmin/profile" : "/admin/profile";
  const userRole = isSuperAdmin
    ? "Super Admin"
    : role
      ? role.charAt(0).toUpperCase() + role.slice(1)
      : "Administrator";

  return (
    <>
    <header className="sticky top-0 z-30 
      bg-white
      border-b border-slate-200/60
      shadow-[0_4px_30px_rgba(0,0,0,0.04)]">

      <div className="flex items-center justify-between px-4 py-3 sm:px-6">

        {/* LEFT */}
        <div className="flex items-center gap-4 min-w-0">
          <button
            onClick={onMenuClick}
            className="lg:hidden p-2 rounded-xl 
            bg-white hover:bg-slate-50 
            superadmin-header-theme-icon border border-slate-200 shadow-sm transition-all active:scale-95"
          >
            <Menu className="w-6 h-6" />
          </button>

          <div className="hidden sm:flex flex-col">
            <h1 className="text-xl sm:text-2xl font-black 
              text-slate-800 tracking-tight truncate leading-none">
              {getPageTitle()}
            </h1>
            <p className="superadmin-header-accent-text hidden sm:block text-[10px] font-bold uppercase tracking-[0.2em] mt-1 opacity-85">
              Hi Welcome, {userName} ({userRole})
            </p>
          </div>
        </div>

        {/* RIGHT */}
        <div className="flex items-center gap-3">

          {/* SEARCH */}
          <div className="relative flex items-center" ref={searchWrapperRef}>
            <div className={`flex items-center transition-all duration-300 overflow-visible ${showSearch ? 'w-56 sm:w-72 opacity-100 mr-2' : 'w-0 opacity-0 pointer-events-none'}`}>
              <div className="relative w-full">
                <Search className="superadmin-header-theme-icon absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={handleSearchInput}
                  onFocus={() => searchQuery && setShowSearchResults(true)}
                  placeholder="Search hospitals, users, records..."
                  className="superadmin-header-theme-input w-full bg-white border border-slate-200 rounded-xl pl-9 pr-8 py-2.5 text-sm focus:outline-none text-slate-700 transition-all"
                />
                {searchQuery && (
                  <button onClick={clearSearch} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}

                {/* Search Results Dropdown */}
                {showSearchResults && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-100 rounded-2xl shadow-2xl z-[200] overflow-hidden">
                    {searchLoading ? (
                      <div className="px-4 py-3 text-xs text-slate-400 font-bold">Searching...</div>
                    ) : searchResults.length > 0 ? (
                      <div className="divide-y divide-slate-50 max-h-[320px] overflow-y-auto">
                        <div className="px-4 py-2 bg-slate-50">
                          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{searchResults.length} Result{searchResults.length > 1 ? 's' : ''} found</p>
                        </div>
                        {searchResults.map(item => (
                          <button
                            key={`${item.type}-${item.id}`}
                            onClick={() => handleSearchResultClick(item)}
                            className="superadmin-header-theme-hover w-full px-4 py-3 flex items-center gap-3 transition-all text-left group"
                          >
                            <div className={`w-9 h-9 rounded-xl ${item.type === 'product' ? 'bg-amber-100 text-amber-700' : 'superadmin-header-theme-soft'} flex items-center justify-center text-xs font-black shrink-0 shadow-sm`}>
                              {item.type === 'product' ? 'PR' : 'LN'}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-black text-slate-800 truncate">{item.title}</p>
                                <span className="superadmin-header-theme-soft text-[9px] font-black px-1.5 py-0.5 rounded shrink-0 uppercase">{item.type}</span>
                              </div>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-[10px] text-slate-400 font-bold truncate">{item.subtitle}</span>
                                <span className="text-[9px] text-slate-300">•</span>
                                <span className="superadmin-header-accent-text text-[10px] font-black">{item.meta}</span>
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="px-4 py-6 text-center">
                        <Search className="w-6 h-6 text-slate-200 mx-auto mb-2" />
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">No results found</p>
                        <p className="text-[9px] text-slate-300 mt-1">Try hospital name, user, or record ID</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
            <button
              onClick={() => { setShowSearch(p => !p); if (showSearch) clearSearch(); }}
              className={`superadmin-header-theme-button p-2.5 rounded-xl transition-all active:scale-95 hover:scale-105 ${showSearch ? "shadow-lg" : "shadow-md"}`}
            >
              <Search className="w-[18px] h-[18px]" />
            </button>
          </div>

          {!isSuperAdmin && (
            <div className="relative" ref={lowStockRef}>
            <button
              onClick={() => { setShowLowStock(p => !p); setShowNotifications(false); }}
              className="superadmin-header-theme-button relative p-2.5 rounded-xl transition-all active:scale-95 hover:scale-105"
              title="Low Stock Alerts"
            >
              <AlertTriangle className="w-[18px] h-[18px]" />
              {lowStockItems.length > 0 && (
                <span className="superadmin-header-theme-counter absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-white text-[9px] font-black ring-2">
                  {lowStockItems.length > 9 ? '9+' : lowStockItems.length}
                </span>
              )}
            </button>

            {showLowStock && (
              <div className="fixed bottom-4 right-4 w-[calc(100vw-2rem)] max-w-80 bg-white border border-slate-100 rounded-2xl shadow-2xl z-[70] overflow-hidden">

                  {/* Header */}
                  <div className="px-5 py-4 border-b border-slate-50 flex items-center justify-between bg-amber-50">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-500" />
                      <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight">Low Stock</h3>
                    </div>
                    <span className="text-[10px] font-black bg-amber-100 text-amber-700 px-2.5 py-1 rounded-lg uppercase">
                      {lowStockItems.length} Alert{lowStockItems.length !== 1 ? 's' : ''}
                    </span>
                  </div>

                  <div className="max-h-[400px] overflow-y-auto divide-y divide-slate-50">
                    {lowStockItems.length > 0 ? lowStockItems.map(product => {
                      const stock = parseInt(product.total_stock ?? product.stock ?? 0);
                      const isOut = stock <= 0;
                      const img = getHeaderProductImage(product);
                      return (
                        <button
                          key={product.id}
                          onClick={() => { navigate('/admin/products/stock'); setShowLowStock(false); }}
                          className="w-full px-4 py-3 flex items-center gap-3 hover:bg-amber-50/40 transition-all text-left group"
                        >
                          {/* Product image */}
                          <div className="w-10 h-10 rounded-xl overflow-hidden bg-gray-100 border border-gray-100 shrink-0">
                            <img
                              src={img}
                              alt={product.name}
                              className="w-full h-full object-cover"
                              onError={(event) => {
                                event.currentTarget.onerror = null;
                                event.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(product.name || "Product")}&background=EDE9FE&color=7C3AED`;
                              }}
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-black text-slate-800 truncate">{product.name}</p>
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider truncate mt-0.5">{product.category || product.product_code || '—'}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className={`text-sm font-black ${isOut ? 'text-red-600' : 'text-amber-600'}`}>
                              {stock}
                            </p>
                            <span className={`text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded ${isOut ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'
                              }`}>
                              {isOut ? 'Out' : 'Low'}
                            </span>
                          </div>
                        </button>
                      );
                    }) : (
                      <div className="px-6 py-10 text-center">
                        <CarFront className="mx-auto w-10 h-10 opacity-10 mb-3" />
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">All supplies healthy</p>
                      </div>
                    )}
                  </div>

                  <Link
                    to="/admin/products/stock"
                    onClick={() => setShowLowStock(false)}
                    className="block w-full py-3.5 text-center text-[10px] font-black text-amber-600 uppercase tracking-[0.2em] bg-amber-50/60 hover:bg-amber-50 transition-colors border-t border-slate-50"
                  >
                    View Full Stock Report →
                  </Link>
                </div>
            )}
          </div>
          )}

          {/* NOTIFICATION */}
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => {
                void requestBrowserNotificationPermission();
                setShowNotifications((previous) => !previous);
              }}
              className={`superadmin-header-theme-button relative p-2.5 rounded-xl transition-all active:scale-95 hover:scale-105 ${showNotifications ? "shadow-lg" : "shadow-md"}`}
            >
              <Bell className="w-[18px] h-[18px]" />
              {unreadCount > 0 && (
                <span className="superadmin-header-theme-counter absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-white text-[9px] font-black ring-2">
                  {unreadCount}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-4 w-80 
              bg-white 
              border border-slate-100
              rounded-2xl shadow-2xl z-50 overflow-hidden">

                  <div className="px-5 py-4 border-b border-slate-50 flex items-center justify-between bg-white sticky top-0">
                    <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight">
                      {isSuperAdmin ? "Recent Platform Activity" : "Recent Activity"}
                    </h3>
                    <span className="superadmin-header-theme-soft text-[10px] font-black px-2.5 py-1 rounded-lg uppercase">
                      {(notifications.today?.length || 0) + (notifications.earlier?.length || 0)} {isSuperAdmin ? "Items" : "Active"}
                    </span>
                  </div>

                  {desktopNotificationPermission !== "granted" && (
                    <div className="border-b border-slate-100 superadmin-header-theme-soft px-5 py-3">
                      {desktopNotificationPermission === "default"
                        ? <button type="button" onClick={() => void requestBrowserNotificationPermission()} className="superadmin-header-accent-text text-xs font-bold hover:underline">Enable desktop alerts</button>
                        : <p className="text-xs leading-5 text-slate-600">
                          {desktopNotificationPermission === "denied"
                            ? "Notifications are blocked for this site. Allow them in your browser's site settings, then reload."
                            : desktopNotificationPermission === "insecure"
                              ? "Browser alerts require HTTPS (or localhost). Open this site using a secure address."
                              : "This browser does not support desktop notifications."}
                        </p>}
                      {desktopNotificationError && <p role="alert" className="mt-1 text-xs text-rose-700">{desktopNotificationError}</p>}
                    </div>
                  )}

                  <div className="max-h-[450px] overflow-y-auto custom-scrollbar">
                    {notifications.today?.length > 0 || notifications.earlier?.length > 0 ? (
                      <div className="divide-y divide-slate-50">
                        {/* Today Section */}
                        {notifications.today?.length > 0 && (
                          <>
                            <div className="px-5 py-2 bg-slate-50/50 sticky top-0 z-10 backdrop-blur-sm">
                              <p className="superadmin-header-accent-text text-[9px] font-black uppercase tracking-[0.2em]">
                                {isSuperAdmin ? "Today's activity" : "Today's Activity"}
                              </p>
                            </div>
                            {notifications.today.map((loan) => (
                              <button
                                key={loan.id}
                                onClick={() => {
                                  navigate(isSuperAdmin ? loan.path : `/admin/loans/details/${loan.id}`);
                                  setShowNotifications(false);
                                }}
                                className="superadmin-header-theme-hover w-full px-5 py-4 flex items-start gap-4 transition-all text-left group"
                              >
                                <div className="superadmin-header-theme-soft w-10 h-10 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform shadow-sm">
                                  {isSuperAdmin
                                    ? loan.type === "shop" ? <CarFront className="w-5 h-5" /> : <CreditCard className="w-5 h-5" />
                                    : <CarFront className="w-5 h-5" />}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between mb-0.5">
                                    <p className="text-sm font-black text-slate-800 tracking-tight">{loan.loan_number || `#BK-${loan.id}`}</p>
                                    {loan.principal_amount != null && (
                                      <p className="superadmin-header-accent-text text-[12px] font-black">{formatCurrency(loan.principal_amount)}</p>
                                    )}
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <p className="text-[10px] text-slate-500 font-bold truncate">
                                      {loan.jewellery_type || "Hospital Activity"}
                                    </p>
                                    <span className="superadmin-header-theme-soft text-[9px] font-black px-1.5 py-0.5 rounded uppercase">
                                      {loan.loan_status || "Active"}
                                    </span>
                                  </div>
                                </div>
                              </button>
                            ))}
                          </>
                        )}

                        {/* Earlier Section */}
                        {notifications.earlier?.length > 0 && (
                          <>
                            <div className="px-5 py-2 bg-slate-50/50 sticky top-0 z-10 backdrop-blur-sm">
                              <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">
                                {isSuperAdmin ? "Earlier activity" : "Active Records"}
                              </p>
                            </div>
                            {notifications.earlier.map((loan) => (
                              <button
                                key={loan.id}
                                onClick={() => {
                                  navigate(isSuperAdmin ? loan.path : `/admin/loans/details/${loan.id}`);
                                  setShowNotifications(false);
                                }}
                                className="w-full px-5 py-4 flex items-start gap-4 hover:bg-slate-50 transition-all text-left group opacity-80 hover:opacity-100"
                              >
                                <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 shrink-0 group-hover:scale-110 transition-transform">
                                  {isSuperAdmin
                                    ? loan.type === "shop" ? <CarFront className="w-5 h-5" /> : <CreditCard className="w-5 h-5" />
                                    : <CarFront className="w-5 h-5" />}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between mb-0.5">
                                    <p className="text-sm font-black text-slate-800 tracking-tight">{loan.loan_number || `#BK-${loan.id}`}</p>
                                    {loan.principal_amount != null && (
                                      <p className="text-[12px] text-slate-600 font-black">{formatCurrency(loan.principal_amount)}</p>
                                    )}
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <p className="text-[10px] text-slate-400 font-bold truncate">
                                      {loan.jewellery_type || "Hospital Activity"}
                                    </p>
                                    <span className="text-[9px] bg-slate-100 text-slate-500 font-black px-1.5 py-0.5 rounded uppercase">
                                      {loan.loan_status || "Active"}
                                    </span>
                                  </div>
                                </div>
                              </button>
                            ))}
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="px-6 py-12 text-center text-slate-400">
                        <CarFront className="mx-auto w-12 h-12 opacity-10 mb-3" />
                        <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-50">
                          {isSuperAdmin ? "No recent platform activity" : "No pending notifications"}
                        </p>
                      </div>
                    )}
                  </div>

                  <Link
                    to={isSuperAdmin ? "/superadmin/branches" : "/admin/orders/all"}
                    onClick={() => setShowNotifications(false)}
                    className="superadmin-header-theme-soft block w-full py-3.5 text-center text-[10px] font-black uppercase tracking-[0.2em] transition-colors border-t border-slate-50"
                  >
                    {isSuperAdmin ? "Manage Hospitals" : "View All Activity"} →
                  </Link>
                </div>
            )}
          </div>

          {/* FULLSCREEN TOGGLE */}
          <button
            onClick={() => {
              if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(() => {});
              } else {
                document.exitFullscreen().catch(() => {});
              }
            }}
            className="superadmin-header-theme-icon hidden sm:flex p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 transition-all active:scale-95 items-center justify-center shadow-sm"
            title="Toggle Fullscreen"
          >
            <Maximize className="w-[18px] h-[18px]" />
          </button>

          {/* PROFILE */}
          <div className="relative" ref={profileRef}>
            <button
              onClick={() => setShowDropdown(p => !p)}
              className={`flex items-center gap-2.5 px-2.5 py-2 rounded-2xl border transition-all active:scale-95
              ${showDropdown
                ? 'superadmin-header-theme-soft shadow-md'
                : 'superadmin-header-theme-neutral'}`}
            >
              <div className="superadmin-header-theme-avatar w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black">
                {userName.charAt(0).toUpperCase()}
              </div>

              <div className="hidden md:block text-left leading-tight">
                <p className="text-xs font-black text-slate-800">
                  {userName}
                </p>
                <p className="superadmin-header-accent-text text-[9px] font-bold uppercase tracking-widest">
                  {userRole}
                </p>
              </div>

              <ChevronDown
                className={`hidden sm:block w-3.5 h-3.5 text-slate-400 transition-transform duration-300
                ${showDropdown ? "rotate-180" : ""}`}
              />
            </button>

            {showDropdown && (
              <div className="absolute right-0 mt-4 w-52
                  bg-white 
                  border border-slate-100
                  rounded-2xl shadow-2xl z-50 p-2 overflow-hidden">

                  <div className="px-3 py-2 border-b border-slate-50 mb-1">
                    <p className="text-sm font-semibold text-black">
                      {userName}
                    </p>
                    <p className="text-xs text-black/60">
                      {email}
                    </p>
                  </div>

                  <Link
                    to={profilePath}
                    onClick={() => setShowDropdown(false)}
                    className="superadmin-header-theme-hover superadmin-header-theme-link flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition font-bold"
                  >
                    <User className="superadmin-header-accent-text w-4 h-4" /> Profile
                  </Link>

                  <Link
                    to={isSuperAdmin ? "/superadmin/profile?tab=security" : "/admin/settings"}
                    onClick={() => setShowDropdown(false)}
                    className="superadmin-header-theme-hover superadmin-header-theme-link flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition font-bold"
                  >
                    <Settings className="superadmin-header-accent-text w-4 h-4" /> All Settings
                  </Link>

                  <button
                    onClick={() => {
                      setShowDropdown(false);
                      setShowLogoutConfirm(true);
                    }}
                    className="flex items-center gap-3 px-3 py-2 
                    rounded-xl hover:bg-red-500/20 
                    text-sm text-red-400 w-full transition"
                  >
                    <LogOut className="w-4 h-4" /> Logout
                  </button>
                </div>
            )}
          </div>
        </div>
      </div>
      {showLogoutConfirm && createPortal(
        <div
          className="fixed inset-0 z-[1100] flex h-screen w-screen items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowLogoutConfirm(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="superadmin-logout-title"
            className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl"
          >
            <h2 id="superadmin-logout-title" className="text-lg font-black text-slate-800">
              Confirm Logout
            </h2>
            <p className="mt-2 mb-6 text-sm text-slate-500">
              Are you sure you want to logout?
            </p>
            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLogoutConfirm(false);
                  void handleLogout();
                }}
                className="superadmin-header-theme-primary rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm transition-colors"
              >
                Logout
              </button>
            </div>
          </section>
        </div>,
        document.body
      )}
      {isSuperAdmin && platformAlerts.length > 0 && (
        <div className="fixed bottom-5 right-5 z-[100] flex w-[min(24rem,calc(100vw-2.5rem))] flex-col gap-3">
          {platformAlerts.map((alert) => (
            <div
              key={alert.id}
              role="status"
              aria-live="polite"
              className="flex items-start gap-3 rounded-2xl border border-[color-mix(in_srgb,var(--color-accent)_35%,transparent)] bg-white p-4 shadow-[0_16px_50px_rgba(15,23,42,0.2)]"
            >
              <div className="superadmin-header-theme-soft flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                {alert.type === "shop"
                  ? <CarFront className="h-5 w-5" />
                  : <CreditCard className="h-5 w-5" />}
              </div>
              <button
                type="button"
                onClick={() => {
                  navigate(alert.path);
                  setPlatformAlerts((current) => current.filter((item) => item.id !== alert.id));
                }}
                className="min-w-0 flex-1 text-left"
              >
                <p className="text-sm font-extrabold text-slate-900">{alert.title}</p>
                <p className="mt-1 truncate text-xs font-medium text-slate-600">{alert.message}</p>
                <p className="superadmin-header-accent-text mt-2 text-[10px] font-black uppercase tracking-wider">Open activity</p>
              </button>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => setPlatformAlerts((current) => current.filter((item) => item.id !== alert.id))}
                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
      {showDesktopNotificationPrompt && isSuperAdmin && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/50 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="superadmin-desktop-notification-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="superadmin-header-theme-soft mb-4 flex h-12 w-12 items-center justify-center rounded-xl">
              <Bell className="h-6 w-6" />
            </div>
            <h2 id="superadmin-desktop-notification-title" className="text-lg font-black text-slate-800">
              Enable superadmin desktop alerts?
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Get notified when a hospital branch registers or a new subscription payment arrives, even while you are working in another app.
            </p>
            {desktopNotificationError && (
              <p role="alert" className="mt-3 text-sm text-rose-700">{desktopNotificationError}</p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowDesktopNotificationPrompt(false)}
                className="rounded-xl px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-100"
              >
                Not now
              </button>
              <button
                type="button"
                onClick={() => {
                  void requestBrowserNotificationPermission();
                  setShowDesktopNotificationPrompt(false);
                }}
                className="superadmin-header-theme-primary rounded-xl px-4 py-2.5 text-sm font-bold transition-colors"
              >
                Enable notifications
              </button>
            </div>
          </section>
        </div>
      )}
    </header>
    </>
  );
};

export default SuperHeader;
