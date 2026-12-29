import { useState, useRef, useEffect } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import api from "../api";
import {
  Menu,
  Search,
  Bell,
  User,
  LogOut,
  ChevronDown,
  ShoppingBag,
  Package,
  X,
  AlertTriangle,
  Settings,
} from "lucide-react";

import { useAuth } from "../PrivateRouter/AuthContext";
import { resolveMediaUrl } from "../utils/media";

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
  const fallback = `https://ui-avatars.com/api/?name=${encodeURIComponent(product.name || "Product")}&background=E5F8F6&color=00877F`;

  if (!image || /^(https?:|data:|blob:)/i.test(image)) return image || fallback;
  return `${backendUrl}${image.startsWith("/") ? image : `/${image}`}`;
};

const pageTitles = {
  "/admin": "Dashboard",
  "/admin/employees": "All Employees",
  "/admin/employees/add": "Add Employee",
  "/admin/patients": "All Patients",
  "/admin/patients/add": "Register Patient",
  "/admin/appointments": "Appointments",
  "/admin/appointments/add": "Book Appointment",
  "/admin/finance": "Fund Management",
  "/admin/finance/funds": "Fund Management",
  "/admin/finance/expenses": "Expenses Management",
  "/admin/finance/salary": "Employee Salary",
  "/admin/expenses/salary": "Employee Salary",
  "/admin/attendance": "Attendance Management",
  "/admin/equipment/add": "Add Equipment",
  "/admin/equipment/categories": "Equipment Categories",
  "/admin/equipment": "Equipment Management",
  "/admin/equipment-requests": "Equipment Requests",
  "/admin/room-bed-management": "Room & Bed Management",
  "/admin/products/all": "All Products",
  "/admin/products/add": "Add Product",
  "/admin/products/edit": "Edit Product",
  "/admin/products/category": "Categories",
  "/admin/products/stock": "Stock Details",
  "/admin/products/stock/add": "Add Stock",
  "/admin/products": "Inventory",
  "/admin/orders/billing": "Billing",
  "/admin/orders/shop-create": "Create Billing",
  "/admin/orders/new": "New Orders",
  "/admin/orders/all": "All Orders",
  "/admin/orders/delivery": "Delivery Orders",
  "/admin/orders/cancelled": "Cancelled Orders",
  "/admin/orders": "Orders",
  "/admin/users/all": "Customers",
  "/admin/users/new": "New Users",
  
  "/admin/banners": "Banners",
  "/admin/videos": "Reals Videos",
  "/admin/dealers": "Dealers",
  "/admin/dealers/add": "Add Dealer",
  "/admin/invoices/add": "Add Invoice",
  "/admin/reviews": "Reviews",
  "/admin/reports": "Reports",
  "/admin/settings": "Settings",
  "/admin/profile": "Profile",
  "/admin/settings/profile": "Profile",
};

const Header = ({ onMenuClick }) => {
  const [showDropdown, setShowDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [notifications, setNotifications] = useState({ today: [], earlier: [] });
  const [unreadCount, setUnreadCount] = useState(0);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [allOrders, setAllOrders] = useState([]);
  const searchWrapperRef = useRef(null);

  // Low stock state
  const [lowStockItems, setLowStockItems] = useState([]);
  const [showLowStock, setShowLowStock] = useState(false);
  const lowStockRef = useRef(null);

  const searchInputRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  // ✅ CORRECT AUTH VALUES
  const { user, profileName, role, email, logout } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (showSearch && searchInputRef.current) {
      setTimeout(() => searchInputRef.current?.focus(), 350); // wait for animation
    }
  }, [showSearch]);

  const getPageTitle = () => {
    if (pageTitles[location.pathname]) return pageTitles[location.pathname];
    for (const [path, title] of Object.entries(pageTitles)) {
      if (location.pathname.startsWith(path + "/")) return title;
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

  const fetchNotifications = async () => {
    try {
      const response = await api.get("/orders");
      const data = response.data || [];

      // Filter for all pending/new orders
      const pendingOrders = Array.isArray(data)
        ? data.filter(o => o.status?.trim() === "Order Placed")
        : [];

      // Get today's date parts in local time (handles M/D/YYYY and ISO formats)
      const nowLocal = new Date();
      const todayY = nowLocal.getFullYear();
      const todayM = nowLocal.getMonth();   // 0-indexed
      const todayD = nowLocal.getDate();

      const isSameDay = (dateValue) => {
        if (!dateValue) return false;
        // Handle string formats like "3/11/2026" or ISO "2026-03-11T..."
        const d = new Date(dateValue);
        if (isNaN(d.getTime())) return false;
        return (
          d.getFullYear() === todayY &&
          d.getMonth() === todayM &&
          d.getDate() === todayD
        );
      };

      const categorized = pendingOrders.reduce((acc, order) => {
        const dateVal = order.created_at || order.order_date || order.date || null;
        if (isSameDay(dateVal)) {
          acc.today.push(order);
        } else {
          acc.earlier.push(order);
        }
        return acc;
      }, { today: [], earlier: [] });

      setNotifications(categorized);
      setUnreadCount(pendingOrders.length);
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
    }
  };

  // Pre-fetch orders for search on mount
  useEffect(() => {
    const loadAllOrders = async () => {
      try {
        const res = await api.get("/orders");
        setAllOrders(Array.isArray(res.data) ? res.data : []);
      } catch (e) {
        console.error("Failed to preload orders for search", e);
      }
    };
    loadAllOrders();
  }, []);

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
    const matched = allOrders.filter(o => {
      const orderId = `ORD-0${o.id}`;
      const name = (o.customer_name || "").toLowerCase();
      const phone = (o.customer_phone || "").toLowerCase();
      return (
        orderId.toLowerCase().includes(lower) ||
        String(o.id).includes(lower) ||
        name.includes(lower) ||
        phone.includes(lower)
      );
    }).slice(0, 6);
    setSearchResults(matched);
    setShowSearchResults(true);
    setSearchLoading(false);
  };

  const handleSearchResultClick = (orderId) => {
    navigate(`/admin/orders/${orderId}`);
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
    fetchLowStockProducts();
    const interval = setInterval(fetchLowStockProducts, 60000); // refresh every 1 min
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleNotificationClick = (orderId) => {
    navigate(`/admin/orders/${orderId}`);
    setShowNotifications(false);
  };

  // ✅ Safe values
  const userName = profileName || "Admin";

  const userRole =
    role
      ? role.charAt(0).toUpperCase() + role.slice(1)
      : "Administrator";

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur-md shadow-[0_4px_24px_color-mix(in_srgb,var(--color-secondary)_5%,transparent)]">

      <div className="flex items-center justify-between px-4 py-3 sm:px-6">

        {/* LEFT */}
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
            className="superadmin-header-theme-neutral lg:hidden rounded-xl p-2 shadow-sm transition-all active:scale-95"
          >
            <Menu className="superadmin-header-theme-icon w-6 h-6" />
          </button>

          <div className="hidden sm:flex flex-col">
            <h1 className="superadmin-heading text-xl sm:text-2xl font-black tracking-tight truncate leading-none">
              {getPageTitle()}
            </h1>
            <p className="superadmin-header-accent-text hidden sm:block text-[10px] font-bold uppercase tracking-[0.2em] mt-1 opacity-90">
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
                <Search className="superadmin-header-theme-icon absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 opacity-70" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={handleSearchInput}
                  onFocus={() => searchQuery && setShowSearchResults(true)}
                  placeholder="Order ID, name, phone..."
                  className="superadmin-header-theme-input w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] pl-9 pr-8 py-2.5 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-secondary)] focus:bg-[var(--color-surface)] focus:outline-none transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)] hover:text-[var(--color-heading)]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}

                {/* Search Results Dropdown */}
                {showSearchResults && (
                  <div className="absolute top-full left-0 right-0 mt-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl z-[200] overflow-hidden">
                    {searchLoading ? (
                      <div className="px-4 py-3 text-xs font-bold text-[var(--color-text-secondary)]">Searching...</div>
                    ) : searchResults.length > 0 ? (
                      <div className="divide-y divide-[var(--color-border)]/60 max-h-[320px] overflow-y-auto">
                        <div className="px-4 py-2 bg-[var(--color-background)]">
                          <p className="text-[9px] font-black text-[var(--color-text-secondary)] uppercase tracking-widest">{searchResults.length} Result{searchResults.length > 1 ? 's' : ''} found</p>
                        </div>
                        {searchResults.map(order => (
                          <button
                            key={order.id}
                            type="button"
                            onClick={() => handleSearchResultClick(order.id)}
                            className="superadmin-header-theme-hover w-full px-4 py-3 flex items-center gap-3 transition-all text-left group"
                          >
                            {/* Avatar */}
                            <div className="superadmin-header-theme-avatar w-9 h-9 rounded-xl flex items-center justify-center text-xs font-black shrink-0">
                              {(order.customer_name || "?").charAt(0).toUpperCase()}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <p className="superadmin-heading text-xs font-black truncate">{order.customer_name || "Unknown"}</p>
                                <span className="superadmin-header-theme-soft text-[9px] font-black px-1.5 py-0.5 rounded shrink-0">ORD-0{order.id}</span>
                              </div>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-[10px] text-[var(--color-text-secondary)] font-bold truncate">{order.customer_phone || "No phone"}</span>
                                <span className="text-[9px] text-[var(--color-border)]">•</span>
                                <span className="superadmin-header-accent-text text-[10px] font-black">₹{Number(order.total_amount).toLocaleString('en-IN')}</span>
                              </div>
                            </div>
                            <div>
                              <span className={`text-[8px] font-black px-1.5 py-0.5 rounded uppercase tracking-wider ${order.status === 'Order Placed' ? 'bg-[var(--color-light-blue)] text-[var(--color-accent-dark)]' :
                                order.status === 'Delivered' ? 'superadmin-header-theme-soft' :
                                  order.status === 'Cancelled' ? 'bg-rose-50 text-[var(--color-danger)]' :
                                    'bg-amber-50 text-amber-700'
                                }`}>{order.status}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="px-4 py-6 text-center">
                        <Search className="w-6 h-6 text-[var(--color-border)] mx-auto mb-2" />
                        <p className="text-[10px] font-black text-[var(--color-text-secondary)] uppercase tracking-widest">No orders found</p>
                        <p className="text-[9px] text-[var(--color-text-secondary)]/80 mt-1">Try name, phone or order ID</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => { setShowSearch(p => !p); if (showSearch) clearSearch(); }}
              aria-label="Toggle search"
              className={`superadmin-header-theme-button p-2.5 rounded-xl transition-all active:scale-95 hover:scale-105 ${showSearch ? "shadow-lg" : "shadow-md"}`}
            >
              <Search className="w-[18px] h-[18px]" />
            </button>
          </div>

          {/* LOW STOCK ALERT */}
          <div className="relative" ref={lowStockRef}>
            <button
              type="button"
              onClick={() => { setShowLowStock(p => !p); setShowNotifications(false); }}
              aria-label="Low stock alerts"
              className={`superadmin-header-theme-button relative p-2.5 rounded-xl transition-all active:scale-95 hover:scale-105 ${showLowStock ? "shadow-lg" : "shadow-md"}`}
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
              <div className="absolute right-0 mt-4 w-80 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl z-50 overflow-hidden">

                  {/* Header */}
                  <div className="px-5 py-4 border-b border-[var(--color-border)] flex items-center justify-between bg-[var(--color-light-teal)]/65">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-[var(--color-warning)]" />
                      <h3 className="superadmin-heading text-sm font-black uppercase tracking-tight">Low Stock</h3>
                    </div>
                    <span className="rounded-lg bg-amber-100/90 px-2.5 py-1 text-[10px] font-black uppercase text-amber-800">
                      {lowStockItems.length} Alert{lowStockItems.length !== 1 ? 's' : ''}
                    </span>
                  </div>

                  <div className="max-h-[400px] overflow-y-auto divide-y divide-[var(--color-border)]/60">
                    {lowStockItems.length > 0 ? lowStockItems.map(product => {
                      const stock = parseInt(product.total_stock ?? product.stock ?? 0);
                      const isOut = stock <= 0;
                      const img = getHeaderProductImage(product);
                      return (
                        <button
                          key={product.id}
                          type="button"
                          onClick={() => { navigate('/admin/products/stock'); setShowLowStock(false); }}
                          className="superadmin-header-theme-hover w-full px-4 py-3 flex items-center gap-3 transition-all text-left group"
                        >
                          {/* Product image */}
                          <div className="w-10 h-10 rounded-xl overflow-hidden bg-[var(--color-background)] border border-[var(--color-border)] shrink-0">
                            <img
                              src={img}
                              alt={product.name}
                              className="w-full h-full object-cover"
                              onError={(event) => {
                                event.currentTarget.onerror = null;
                                event.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(product.name || "Product")}&background=E5F8F6&color=00877F`;
                              }}
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="superadmin-heading text-xs font-black truncate">{product.name}</p>
                            <p className="text-[10px] text-[var(--color-text-secondary)] font-bold uppercase tracking-wider truncate mt-0.5">{product.category || product.product_code || '—'}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className={`text-sm font-black ${isOut ? 'text-[var(--color-danger)]' : 'text-amber-600'}`}>
                              {stock}
                            </p>
                            <span className={`text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded ${isOut ? 'bg-rose-50 text-[var(--color-danger)]' : 'bg-amber-100 text-amber-700'
                              }`}>
                              {isOut ? 'Out' : 'Low'}
                            </span>
                          </div>
                        </button>
                      );
                    }) : (
                      <div className="px-6 py-10 text-center">
                        <Package className="mx-auto w-10 h-10 text-[var(--color-border)] mb-3" />
                        <p className="text-[10px] font-black text-[var(--color-text-secondary)] uppercase tracking-widest">All stock healthy</p>
                      </div>
                    )}
                  </div>

                  <Link
                    to="/admin/products/stock"
                    onClick={() => setShowLowStock(false)}
                    className="superadmin-header-accent-text superadmin-header-theme-hover block w-full py-3.5 text-center text-[10px] font-black uppercase tracking-[0.2em] bg-[var(--color-background)] transition-colors border-t border-[var(--color-border)]"
                  >
                    View Full Stock Report →
                  </Link>
                </div>
            )}
          </div>

          {/* NOTIFICATION */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setShowNotifications(p => !p)}
              aria-label="Notifications"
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
              <div className="absolute right-0 mt-4 w-80 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl z-50 overflow-hidden">

                  <div className="px-5 py-4 border-b border-[var(--color-border)] flex items-center justify-between bg-[var(--color-surface)] sticky top-0">
                    <h3 className="superadmin-heading text-sm font-black uppercase tracking-tight">
                      New Orders
                    </h3>
                    <span className="superadmin-header-theme-soft text-[10px] font-black px-2.5 py-1 rounded-lg uppercase">
                      {(notifications.today?.length || 0) + (notifications.earlier?.length || 0)} Pending
                    </span>
                  </div>

                  <div className="max-h-[450px] overflow-y-auto custom-scrollbar">
                    {notifications.today?.length > 0 || notifications.earlier?.length > 0 ? (
                      <div className="divide-y divide-[var(--color-border)]/60">
                        {/* Today Section */}
                        {notifications.today?.length > 0 && (
                          <>
                            <div className="px-5 py-2 bg-[var(--color-background)]/90 sticky top-0 z-10 backdrop-blur-sm">
                              <p className="superadmin-header-accent-text text-[9px] font-black uppercase tracking-[0.2em]">Today's Orders</p>
                            </div>
                            {notifications.today.map((order) => (
                              <button
                                key={order.id}
                                type="button"
                                onClick={() => handleNotificationClick(order.id)}
                                className="superadmin-header-theme-hover w-full px-5 py-4 flex items-start gap-4 transition-all text-left group"
                              >
                                <div className="superadmin-header-theme-soft w-10 h-10 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform shadow-sm">
                                  <ShoppingBag className="w-5 h-5" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between mb-0.5">
                                    <p className="superadmin-heading text-sm font-black tracking-tight">ORD-0{order.id}</p>
                                    <p className="superadmin-header-accent-text text-[12px] font-black">₹{Number(order.total_amount).toLocaleString('en-IN')}</p>
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <p className="text-[10px] text-[var(--color-text-secondary)] font-bold truncate">
                                      {order.customer_name || "New Customer"}
                                    </p>
                                    <span className="superadmin-header-theme-soft text-[9px] font-black px-1.5 py-0.5 rounded uppercase">
                                      {order.status}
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
                            <div className="px-5 py-2 bg-[var(--color-background)]/90 sticky top-0 z-10 backdrop-blur-sm">
                              <p className="text-[9px] font-black text-[var(--color-text-secondary)] uppercase tracking-[0.2em]">Earlier Pending</p>
                            </div>
                            {notifications.earlier.map((order) => (
                              <button
                                key={order.id}
                                type="button"
                                onClick={() => handleNotificationClick(order.id)}
                                className="superadmin-header-theme-hover w-full px-5 py-4 flex items-start gap-4 transition-all text-left group opacity-85 hover:opacity-100"
                              >
                                <div className="w-10 h-10 rounded-xl bg-[var(--color-background)] border border-[var(--color-border)] flex items-center justify-center text-[var(--color-text-secondary)] shrink-0 group-hover:scale-110 transition-transform">
                                  <ShoppingBag className="w-5 h-5" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between mb-0.5">
                                    <p className="superadmin-heading text-sm font-black tracking-tight">#ORD-0{order.id}</p>
                                    <p className="text-[12px] text-[var(--color-text)] font-black">₹{Number(order.total_amount).toLocaleString('en-IN')}</p>
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <p className="text-[10px] text-[var(--color-text-secondary)] font-bold truncate">
                                      {order.customer_name || "New Customer"}
                                    </p>
                                    <span className="text-[9px] bg-[var(--color-background)] text-[var(--color-text-secondary)] font-black px-1.5 py-0.5 rounded uppercase">
                                      {order.status}
                                    </span>
                                  </div>
                                  <p className="text-[8px] text-[var(--color-text-secondary)]/75 font-bold uppercase tracking-widest mt-2 flex items-center justify-between">
                                    <span>{new Date(order.created_at).toLocaleDateString()}</span>
                                    <span>{new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                  </p>
                                </div>

                              </button>
                            ))}
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="px-6 py-12 text-center text-[var(--color-text-secondary)]">
                        <Package className="mx-auto w-12 h-12 text-[var(--color-border)] mb-3" />
                        <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-70">
                          All orders processed
                        </p>
                      </div>
                    )}
                  </div>

                  {(notifications.today?.length > 0 || notifications.earlier?.length > 0) && (
                    <Link
                      to="/admin/orders/new"
                      onClick={() => setShowNotifications(false)}
                      className="superadmin-header-accent-text superadmin-header-theme-hover block w-full py-4 text-center text-[10px] font-black uppercase tracking-[0.2em] bg-[var(--color-background)] transition-colors border-t border-[var(--color-border)]"
                    >
                      View All Manifests
                    </Link>
                  )}
                </div>
            )}
          </div>

          {/* PROFILE */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setShowDropdown(p => !p)}
              aria-expanded={showDropdown}
              className={`flex items-center gap-2.5 px-2.5 py-2 rounded-2xl border transition-all active:scale-95
              ${showDropdown
                ? 'superadmin-header-theme-soft border-[color-mix(in_srgb,var(--color-primary)_30%,transparent)] shadow-md'
                : 'superadmin-header-theme-neutral'}`}
            >
              <div className="superadmin-header-theme-avatar w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black overflow-hidden">
                {user?.profile_image ? (
                  <img src={resolveMediaUrl(user.profile_image)} alt="" className="w-full h-full object-cover" />
                ) : (
                  userName.charAt(0).toUpperCase()
                )}
              </div>

              <div className="hidden md:block text-left leading-tight">
                <p className="superadmin-heading text-xs font-black">
                  {userName}
                </p>
                <p className="superadmin-header-accent-text text-[9px] font-bold uppercase tracking-widest">
                  {userRole}
                </p>
              </div>

              <ChevronDown
                className={`hidden sm:block w-3.5 h-3.5 text-[var(--color-text-secondary)] transition-transform duration-300
                ${showDropdown ? "rotate-180" : ""}`}
              />
            </button>

            {showDropdown && (
              <div className="absolute right-0 mt-4 w-52 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl z-50 p-2 overflow-hidden">

                  <div className="px-3 py-2 border-b border-[var(--color-border)]/70 mb-1">
                    <p className="superadmin-heading text-sm font-bold truncate">
                      {userName}
                    </p>
                    <p className="text-xs text-[var(--color-text-secondary)] truncate">
                      {email}
                    </p>
                  </div>

                  <Link
                    to="/admin/profile"
                    onClick={() => setShowDropdown(false)}
                    className="superadmin-header-theme-hover superadmin-header-theme-link flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition"
                  >
                    <User className="superadmin-header-accent-text w-4 h-4" /> Profile
                  </Link>

                  <Link
                    to="/admin/settings"
                    onClick={() => setShowDropdown(false)}
                    className="superadmin-header-theme-hover superadmin-header-theme-link flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition"
                  >
                    <Settings className="superadmin-header-accent-text w-4 h-4" /> Settings
                  </Link>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-0.5 flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-rose-50 text-sm font-bold text-[var(--color-danger)] w-full transition"
                  >
                    <LogOut className="w-4 h-4" /> Logout
                  </button>
                </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
