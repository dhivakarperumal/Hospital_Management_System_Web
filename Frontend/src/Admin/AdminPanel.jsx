import { useState, useEffect } from "react";
import { Outlet } from "react-router-dom";
import api from "../api";
import { useAuth } from "../PrivateRouter/AuthContext";
import Sidebar from "./Sidebar";
import Header from "./Header";
import SubscriptionRenewalModal from "./SubscriptionRenewalModal";

const AdminLayout = () => {
    const { user } = useAuth();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [isLargeScreen, setIsLargeScreen] = useState(
        window.innerWidth >= 1024
    );
    const [subscriptionReminder, setSubscriptionReminder] = useState(null);

    useEffect(() => {
        const handleResize = () => {
            const isLg = window.innerWidth >= 1024;
            setIsLargeScreen(isLg);
            if (isLg) setSidebarOpen(false);
        };

        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    useEffect(() => {
        if (String(user?.role || "").toLowerCase() !== "admin") {
            return undefined;
        }

        const controller = new AbortController();
        api.get("/admin/dashboard", { signal: controller.signal })
            .then(({ data }) => {
                const snapshot = data?.data;
                const subscription = snapshot?.subscription;
                if (!snapshot?.branch || !subscription) return;

                const planType = String(snapshot.plan?.type || "").toLowerCase();
                const daysRemaining = subscription.daysRemaining;
                const isExpiringSoon = !subscription.isLifetime
                    && typeof daysRemaining === "number"
                    && Number.isFinite(daysRemaining)
                    && daysRemaining >= 0
                    && daysRemaining <= 3;
                const isTrialPlan = planType === "trial";
                const isExpired = String(subscription.status || "").toLowerCase() === "expired";

                if (isTrialPlan || isExpiringSoon || isExpired) {
                    setSubscriptionReminder(snapshot);
                }
            })
            .catch((error) => {
                if (controller.signal.aborted) return;
                console.error("Could not check hospital subscription status:", error);
            });

        return () => controller.abort();
    }, [user?.role]);

    const reminderSubscription = subscriptionReminder?.subscription;
    const isReminderExpired = String(reminderSubscription?.status || "").toLowerCase() === "expired";
    const reminderDays = reminderSubscription?.daysRemaining;
    const isReminderExpiringSoon = !reminderSubscription?.isLifetime
        && typeof reminderDays === "number"
        && Number.isFinite(reminderDays)
        && reminderDays >= 0
        && reminderDays <= 3;
    const isReminderTrial = String(subscriptionReminder?.plan?.type || "").toLowerCase() === "trial";
    const reminderInfo = subscriptionReminder
        ? {
            plans: [],
            agency: {
                shop_name: subscriptionReminder.branch?.name || "Hospital",
                shop_code: subscriptionReminder.branch?.code,
            },
            subscription: {
                plan_name: subscriptionReminder.plan?.name || "Current plan",
                plan_type: subscriptionReminder.plan?.type,
                plan_id: subscriptionReminder.plan?.id,
                duration: reminderSubscription?.duration,
                end_date: reminderSubscription?.endDate,
                days_remaining: reminderSubscription?.daysRemaining,
                is_lifetime: reminderSubscription?.isLifetime,
            },
            reason: isReminderExpired ? "expired" : "active",
            requiresRenewal: isReminderExpired,
            isExpiringSoon: isReminderExpiringSoon,
            isTrialPlan: isReminderTrial,
        }
        : null;

    return (
        <div className="admin-root flex min-h-screen bg-[var(--color-background)] text-[var(--color-text)]">

            {/* Sidebar */}
            <Sidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
                collapsed={sidebarCollapsed}
                onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
            />

            {/* Main Content */}
            <div
                className={`
          flex flex-col flex-1 min-w-0 min-h-screen
          transition-all duration-300 ease-in-out
          ${isLargeScreen ? (sidebarCollapsed ? "lg:ml-20" : "lg:ml-80") : ""}
        `}
            >
                {/* Header */}
                <Header onMenuClick={() => setSidebarOpen(true)} />

                {/* Page Content */}
                <main className="flex-1 p-4 sm:p-5 lg:p-6 overflow-y-auto">
                    <div className="glass-container">
                        <Outlet />
                    </div>
                </main>

                {/* Footer */}
                <footer className="glass-footer mt-10 border-t border-[var(--color-border)] bg-[var(--color-surface)]/90 px-4 py-4 text-center text-xs font-medium text-[var(--color-text-secondary)]">
                    © {new Date().getFullYear()} Q-Techx Solutions. All rights reserved.
                </footer>

            </div>
            {subscriptionReminder && String(user?.role || "").toLowerCase() === "admin" && (
                <SubscriptionRenewalModal
                    isOpen
                    subscriptionInfo={reminderInfo}
                    onClose={() => setSubscriptionReminder(null)}
                />
            )}
        </div>
    );
};

export default AdminLayout;
