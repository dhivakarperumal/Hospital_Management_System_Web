import React, { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { createHashRouter, Navigate, RouterProvider } from "react-router-dom";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { AuthProvider } from "./PrivateRouter/AuthContext.jsx";
import { StoreProvider } from "./PrivateRouter/StoreContext.jsx";
import PrivateRoute from "./PrivateRouter/PrivateRouter.jsx";
import { AdminProvider } from "./PrivateRouter/AdminContext.jsx";
import { Toaster } from "react-hot-toast";
import Loader from "./Components/CommenComponents/Loader.jsx";

// Lazy Load Main Components
const Home = React.lazy(() => import("./Components/Home/Home.jsx"));

const Login = React.lazy(() => import("./Components/Auth/Login.jsx"));
const Register = React.lazy(() => import("./Components/Auth/Register.jsx"));

// Lazy Load Admin Components
const AdminPanel = React.lazy(() => import("./Admin/AdminPanel.jsx"));
const Dashboard = React.lazy(() => import("./Admin/Dashboard.jsx"));
const PharmacistPanel = React.lazy(() => import("./Pharmacist/PharmacistPanel.jsx"));
const PharmacistDashboard = React.lazy(() => import("./Pharmacist/pages/Dashboard.jsx"));
const MedicineTypeForm = React.lazy(() => import("./Pharmacist/pages/MedicineTypeForm.jsx"));
const CategoryForm = React.lazy(() => import("./Pharmacist/pages/CategoryForm.jsx"));
const AddMedicine = React.lazy(() => import("./Pharmacist/pages/AddMedicine.jsx"));
const AllMedicines = React.lazy(() => import("./Pharmacist/pages/AllMedicines.jsx"));
const Prescriptions = React.lazy(() => import("./Pharmacist/pages/Prescriptions.jsx"));
const InventoryManagement = React.lazy(() => import("./Pharmacist/pages/InventoryManagement.jsx"));
const ExpiryManagement = React.lazy(() => import("./Pharmacist/pages/ExpiryManagement.jsx"));
const SalesBilling = React.lazy(() => import("./Pharmacist/pages/SalesBilling.jsx"));
const Suppliers = React.lazy(() => import("./Pharmacist/pages/Suppliers.jsx"));
const PurchaseOrders = React.lazy(() => import("./Pharmacist/pages/PurchaseOrders.jsx"));
const ReportsAnalytics = React.lazy(() => import("./Pharmacist/pages/ReportsAnalytics.jsx"));
const PharmacistSettings = React.lazy(() => import("./Pharmacist/pages/Settings.jsx"));
const PharmacistProfile = React.lazy(() => import("./Pharmacist/pages/Profile.jsx"));
const AdminSettings = React.lazy(() => import("./Admin/Settings/Settings.jsx"));
const AdminProfile = React.lazy(() => import("./Admin/Settings/Profile.jsx"));
const AdminCodeSettings = React.lazy(() => import("./Admin/Settings/CodeSettings.jsx"));
const AllEmployees = React.lazy(() => import("./Admin/Employees/AllEmployees.jsx"));
const AddEmployees = React.lazy(() => import("./Admin/Employees/AddEmployees.jsx"));

const ErrorPage = React.lazy(() => import("./Admin/Pages/ErrorPage.jsx"));

// Lazy Load Super Admin Components
const SuperAdminPanel = React.lazy(() => import("./SuperAdmin/SuperAdminPanel.jsx"));
const SuperDashboard = React.lazy(() => import("./SuperAdmin/SuperDashboard.jsx"));
const AllHospital = React.lazy(() => import("./SuperAdmin/Hospitalmanegement/AllHospital.jsx"));
const HospitalDetails = React.lazy(() => import("./SuperAdmin/Hospitalmanegement/HospitalDetails.jsx"));
const UsersManagements = React.lazy(() => import("./SuperAdmin/Usermanagements/UsersManagements.jsx"));
const Usermanagementdetails = React.lazy(() => import("./SuperAdmin/Usermanagements/Usermanagementdetails.jsx"));
const AllSubscriptionPlan = React.lazy(() => import("./SuperAdmin/SubscriptionPlans/AllSubscriptionPlan.jsx"));
const PaymentManagement = React.lazy(() => import("./SuperAdmin/Paymentmanegement/Payment.jsx"));
const TrailPayment = React.lazy(() => import("./SuperAdmin/Paymentmanegement/TrailPayment.jsx"));
const Expriedpayment = React.lazy(() => import("./SuperAdmin/Paymentmanegement/Expriedpayment.jsx"));
const TodayExperied = React.lazy(() => import("./SuperAdmin/Paymentmanegement/TodayExperied.jsx"));
const RevenueReports = React.lazy(() => import("./SuperAdmin/SuperReport/RevenueReports.jsx"));
const SuperProfile = React.lazy(() => import("./SuperAdmin/SuperSettings/SuperProfile.jsx"));
const SuperSettings = React.lazy(() => import("./SuperAdmin/SuperSettings/SuperSettings.jsx"));
const CodeSettings = React.lazy(() => import("./Admin/Settings/CodeSettings.jsx"));

if (
  window.location.pathname !== "/" &&
  window.location.pathname !== "" &&
  window.location.hash.startsWith("#/superadmin")
) {
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname.replace(/\/superadmin\/?$/, "")}/${window.location.hash}`,
  );
}

const router = createHashRouter([
  {
    path: "/",
    element: <App />,
    errorElement: <ErrorPage />,
    children: [
      { path: "/", element: <Home /> },
      

    ],
  },
  { path: "/login", element: <Login /> },
  { path: "/register", element: <Register /> },
  {
    path: "/admin",
    element: (
      <PrivateRoute allowedRoles={["admin"]}>
        <AdminProvider>
          <AdminPanel />
        </AdminProvider>
      </PrivateRoute>
    ),
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: "employees", element: <AllEmployees /> },
      { path: "employees/add", element: <AddEmployees /> },
      { path: "settings", element: <AdminSettings /> },
      { path: "profile", element: <AdminProfile /> },
      { path: "code-settings", element: <AdminCodeSettings backTo="/admin/settings" scope="admin" /> },
     
    ],
  },
  {
    path: "/superadmin",
    element: (
      <PrivateRoute allowedRoles={["superadmin"]}>
        <SuperAdminPanel />
      </PrivateRoute>
    ),
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <SuperDashboard /> },
      { path: "branches", element: <AllHospital /> },
      { path: "branches/:id", element: <HospitalDetails /> },
      { path: "users", element: <UsersManagements /> },
      { path: "users/:id", element: <Usermanagementdetails /> },
      { path: "subscription-plans", element: <AllSubscriptionPlan /> },
      { path: "payments", element: <PaymentManagement /> },
      { path: "payments/trial-agencies", element: <TrailPayment /> },
      { path: "payments/expired-agencies", element: <Expriedpayment /> },
      { path: "payments/today-expired", element: <TodayExperied /> },
      { path: "revenue-reports", element: <RevenueReports /> },
      { path: "profile", element: <SuperProfile /> },
      { path: "settings", element: <SuperSettings /> },
      { path: "code-settings", element: <CodeSettings backTo="/superadmin/settings" scope="superadmin" /> },
      { path: "materials", element: <AllHospital /> },
    ],
  },
  {
    path: "/pharmacist",
    element: <PharmacistPanel />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <PharmacistDashboard /> },
      { path: "medicines", element: <Navigate to="/pharmacist/medicines/all" replace /> },
      { path: "medicines/types", element: <MedicineTypeForm /> },
      { path: "medicines/categories", element: <CategoryForm /> },
      { path: "medicines/add", element: <AddMedicine /> },
      { path: "medicines/all", element: <AllMedicines /> },
      { path: "prescriptions", element: <Prescriptions /> },
      { path: "inventory", element: <InventoryManagement /> },
      { path: "stock-update", element: <Navigate to="/pharmacist/inventory" replace /> },
      { path: "expiry", element: <ExpiryManagement /> },
      { path: "sales", element: <SalesBilling /> },
      { path: "suppliers", element: <Suppliers /> },
      { path: "purchase-orders", element: <PurchaseOrders /> },
      { path: "reports", element: <ReportsAnalytics /> },
      { path: "settings", element: <PharmacistSettings /> },
      { path: "profile", element: <PharmacistProfile /> },
    ],
  },
]);

createRoot(document.getElementById("root")).render(
  <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}>
    <AuthProvider>
      <StoreProvider>
        <Toaster position="top-left" reverseOrder={false} />
        <React.Suspense fallback={<Loader />}>
          <RouterProvider router={router} />
        </React.Suspense>
      </StoreProvider>
    </AuthProvider>
  </GoogleOAuthProvider>
);
