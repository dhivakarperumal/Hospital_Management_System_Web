import React, { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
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

const ErrorPage = React.lazy(() => import("./Admin/Pages/ErrorPage.jsx"));

// Lazy Load Super Admin Components
const SuperAdminPanel = React.lazy(() => import("./SuperAdmin/SuperAdminPanel.jsx"));
const SuperDashboard = React.lazy(() => import("./SuperAdmin/SuperDashboard.jsx"));
const AllIceCreamShop = React.lazy(() => import("./SuperAdmin/IceCreamShopmanegement/AllIceCreamShop.jsx"));
const IceCreamShopDetails = React.lazy(() => import("./SuperAdmin/IceCreamShopmanegement/IceCreamShopDetails.jsx"));
const UsersManagements = React.lazy(() => import("./SuperAdmin/Usermanagements/UsersManagements.jsx"));
const Usermanagementdetails = React.lazy(() => import("./SuperAdmin/Usermanagements/Usermanagementdetails.jsx"));
const RevenueReports = React.lazy(() => import("./SuperAdmin/SuperReport/RevenueReports.jsx"));
const SuperProfile = React.lazy(() => import("./SuperAdmin/SuperSettings/SuperProfile.jsx"));
const SuperSettings = React.lazy(() => import("./SuperAdmin/SuperSettings/SuperSettings.jsx"));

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
    path: "/superadmin",
    element: (
      <PrivateRoute allowedRoles={["superadmin"]}>
        <SuperAdminPanel />
      </PrivateRoute>
    ),
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <SuperDashboard /> },
      { path: "branches", element: <AllIceCreamShop /> },
      { path: "branches/:id", element: <IceCreamShopDetails /> },
      { path: "users", element: <UsersManagements /> },
      { path: "users/:id", element: <Usermanagementdetails /> },
      { path: "revenue-reports", element: <RevenueReports /> },
      { path: "profile", element: <SuperProfile /> },
      { path: "settings", element: <SuperSettings /> },
      { path: "materials", element: <AllIceCreamShop /> },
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
