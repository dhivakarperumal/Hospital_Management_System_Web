import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../PrivateRouter/AuthContext.jsx";

export function AdminPortalGate({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (
    user?.role !== "admin"
    && !location.pathname.startsWith("/admin/appointments")
    && !location.pathname.startsWith("/admin/equipment")
  ) {
    return <Navigate to="/admin/appointments" replace />;
  }
  return children;
}

export function AdminDashboardGate({ children }) {
  const { user } = useAuth();
  return user?.role === "admin" ? children : <Navigate to="/admin/appointments" replace />;
}
