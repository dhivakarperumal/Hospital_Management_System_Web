import React, { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";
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

const ErrorPage = React.lazy(() => import("./Admin/Pages/ErrorPage.jsx"));

const router = createBrowserRouter([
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
      { path: "expiry", element: <ExpiryManagement /> },
      { path: "sales", element: <SalesBilling /> },
      { path: "suppliers", element: <Suppliers /> },
      { path: "purchase-orders", element: <PurchaseOrders /> },
      { path: "reports", element: <ReportsAnalytics /> },
      { path: "settings", element: <PharmacistSettings /> },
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
