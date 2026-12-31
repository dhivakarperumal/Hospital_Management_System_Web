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
import { AdminDashboardGate, AdminPortalGate } from "./Admin/AppointmentBooking/AdminPortalGate.jsx";

// Lazy Load Main Components
const Home = React.lazy(() => import("./Components/Home/Home.jsx"));

const Login = React.lazy(() => import("./Components/Auth/Login.jsx"));
const Register = React.lazy(() => import("./Components/Auth/Register.jsx"));

// Lazy Load Admin Components
const AdminPanel = React.lazy(() => import("./Admin/AdminPanel.jsx"));
const Dashboard = React.lazy(() => import("./Admin/Dashboard.jsx"));
const DoctorPanel = React.lazy(() => import("./DoctorAdmin/DoctorPanel.jsx"));
const DoctorDashboard = React.lazy(() => import("./DoctorAdmin/DoctorDashboard.jsx"));
const DoctorProfile = React.lazy(() => import("./ReceptionistAdmin/Settings/Profile.jsx"));
const DoctorSettings = React.lazy(() => import("./Admin/Settings/Settings.jsx"));
const DoctorPatients = React.lazy(() => import("./DoctorAdmin/DoctorPatients/DoctorPatients.jsx"));
const DoctorFollowupAll = React.lazy(() => import("./DoctorAdmin/FollowUp/FollowupAll.jsx"));
const DoctorLabReports = React.lazy(() => import("./DoctorAdmin/DoctorPatients/DoctorLabReports.jsx"));
const DoctorNewConsultation = React.lazy(() => import("./DoctorAdmin/DoctorPatients/DoctorNewConsultation.jsx"));
const DoctorTreatmentManagement = React.lazy(() => import("./DoctorAdmin/DoctorPatients/DoctorTreatmentManagement.jsx"));
const DoctorTreatmentPage = React.lazy(() => import("./DoctorAdmin/DoctorPatients/DoctorTreatmentPage.jsx"));
const DoctorPatientDetails = React.lazy(() => import("./DoctorAdmin/DoctorPatients/DoctorPatientdetails.jsx"));
const DoctorAddPatient = React.lazy(() => import("./DoctorAdmin/Patients/AddPatient.jsx"));
const ReceptionistPanel = React.lazy(() => import("./ReceptionistAdmin/ReceptionistAdminPanel.jsx"));
const ReceptionistDashboard = React.lazy(() => import("./ReceptionistAdmin/ReceptionistDashboard.jsx"));
const ReceptionistProfile = React.lazy(() => import("./ReceptionistAdmin/Settings/Profile.jsx"));
const ReceptionistSettings = React.lazy(() => import("./Admin/Settings/Settings.jsx"));
const ReceptionistAllPatient = React.lazy(() => import("./ReceptionistAdmin/Patients/AllPatient.jsx"));
const ReceptionistPendingPatients = React.lazy(() => import("./ReceptionistAdmin/Patients/PendingPatients.jsx"));
const ReceptionistDischargedPatients = React.lazy(() => import("./ReceptionistAdmin/Patients/CompletedPatient.jsx"));
const ReceptionistAddPatient = React.lazy(() => import("./ReceptionistAdmin/Patients/AddPatient.jsx"));
const ReceptionistPatientDetails = React.lazy(() => import("./ReceptionistAdmin/Patients/PatientDetails.jsx"));
const ReceptionistDoctorManagement = React.lazy(() => import("./ReceptionistAdmin/ReceptionistDoctorManagement.jsx"));
const ReceptionistBilling = React.lazy(() => import("./ReceptionistAdmin/Billing/AllBlling.jsx"));
const ReceptionistAddBilling = React.lazy(() => import("./ReceptionistAdmin/Billing/AddBilling.jsx"));
const PharmacistPanel = React.lazy(() => import("./Pharmacist/PharmacistPanel.jsx"));
const PharmacistDashboard = React.lazy(() => import("./Pharmacist/PharmacistDashboard.jsx"));
const MedicineTypeForm = React.lazy(() => import("./Pharmacist/Medicine/MedicineTypeForm.jsx"));
const CategoryForm = React.lazy(() => import("./Pharmacist/Medicine/CategoryForm.jsx"));
const AddMedicine = React.lazy(() => import("./Pharmacist/Medicine/AddMedicine.jsx"));
const AllMedicines = React.lazy(() => import("./Pharmacist/Medicine/AllMedicines.jsx"));
const MedicineDetails = React.lazy(() => import("./Pharmacist/Medicine/MedicineDetails.jsx"));
const Prescriptions = React.lazy(() => import("./Pharmacist/Prescription/Prescriptions.jsx"));
const PrescriptionDetails = React.lazy(() => import("./Pharmacist/Prescription/PrescriptionDetails.jsx"));
const InventoryManagement = React.lazy(() => import("./Pharmacist/Medicine/InventoryManagement.jsx"));
const ExpiryManagement = React.lazy(() => import("./Pharmacist/Medicine/ExpiryManagement.jsx"));
const PharmacistBilling = React.lazy(() => import("./Pharmacist/PharmacistBilling/PharmacistBilling.jsx"));
const PharmacistReport = React.lazy(() => import("./Pharmacist/PharmacistReport/PharmacistReport.jsx"));
const PharmacistSettings = React.lazy(() => import("./Pharmacist/PharmacistSettings/PharmacistSettings.jsx"));
const PharmacistCodeSettings = React.lazy(() => import("./Pharmacist/PharmacistSettings/PharmacistCodeSettings.jsx"));
const PharmacistReceiptSettings = React.lazy(() => import("./Pharmacist/PharmacistSettings/PharmacistReceiptSettings.jsx"));
const PharmacistProfile = React.lazy(() => import("./Pharmacist/PharmacistProfile/PharmacistProfile.jsx"));
// Lazy Load Lab Technician Components
const LabTechnicianPanel = React.lazy(() => import("./LabTechnician/LabTechnicianPanel.jsx"));
const LabTechnicianDashboard = React.lazy(() => import("./LabTechnician/LabTechnicianDashboard.jsx"));
const LabAssignedTests = React.lazy(() => import("./LabTechnician/LabAssignedTests.jsx"));
const LabTestCatalog = React.lazy(() => import("./LabTechnician/LabTestCatalog.jsx"));
const LabBloodTest = React.lazy(() => import("./LabTechnician/Laboratory/BloodTest.jsx"));
const LabUrineTest = React.lazy(() => import("./LabTechnician/Laboratory/UrineTest.jsx"));
const DiagnosticsScan = React.lazy(() => import("./LabTechnician/Diagnostics/Scan.jsx"));
const DiagnosticsEcg = React.lazy(() => import("./LabTechnician/Diagnostics/Ecg.jsx"));
const DiagnosticsXray = React.lazy(() => import("./LabTechnician/Diagnostics/Xray.jsx"));
const LabTechnicianProfile = React.lazy(() => import("./LabTechnician/LabTechnicianProfile/LabTechnicianProfile.jsx"));
const LabTechnicianSettings = React.lazy(() => import("./LabTechnician/LabTechnicianSettings/LabTechnicianSettings.jsx"));
const LabCodeSettings = React.lazy(() => import("./LabTechnician/LabTechnicianSettings/LabCodeSettings.jsx"));
const LabPatientDeliveryPortal = React.lazy(() => import("./LabTechnician/PatientDeliveryPortal.jsx"));
const AdminSettings = React.lazy(() => import("./Admin/Settings/Settings.jsx"));
const AdminProfile = React.lazy(() => import("./Admin/Settings/Profile.jsx"));
const AdminCodeSettings = React.lazy(() => import("./Admin/Settings/CodeSettings.jsx"));
const AdminLocationSettings = React.lazy(() => import("./Admin/Settings/LocationSettings.jsx"));
const AdminDeliverySettings = React.lazy(() => import("./Admin/Settings/DeliverySettings.jsx"));
const AdminPaymentSettings = React.lazy(() => import("./Admin/Settings/PaymentSettings.jsx"));
const AdminReceiptSettings = React.lazy(() => import("./Admin/Settings/ReceiptSettings.jsx"));
const AdminGstSettings = React.lazy(() => import("./Admin/Settings/GstSettings.jsx"));
const AdminCoupons = React.lazy(() => import("./Admin/Settings/Coupons.jsx"));
const AdminTagOffers = React.lazy(() => import("./Admin/Settings/TagOffers.jsx"));
const AllEmployees = React.lazy(() => import("./Admin/Employees/AllEmployees.jsx"));
const AddEmployees = React.lazy(() => import("./Admin/Employees/AddEmployees.jsx"));
const EmployeesDetails = React.lazy(() => import("./Admin/Employees/EmployeesDetails.jsx"));
const AllPatient = React.lazy(() => import("./Admin/Patients/AllPatient.jsx"));
const AddPatient = React.lazy(() => import("./Admin/Patients/AddPatient.jsx"));
const PatientDetails = React.lazy(() => import("./Admin/Patients/PatientDetails.jsx"));
const AllAppointment = React.lazy(() => import("./Admin/AppointmentBooking/AllAppointment.jsx"));
const AddAppointment = React.lazy(() => import("./Admin/AppointmentBooking/AddAppointment.jsx"));
const FundManagement = React.lazy(() => import("./Admin/Finance/FundManagement.jsx"));
const ExpensesManagement = React.lazy(() => import("./Admin/Finance/ExpensesManagement.jsx"));
const EmployeeSalary = React.lazy(() => import("./Admin/Finance/EmployeeSalary.jsx"));
const AttendancePage = React.lazy(() => import("./Admin/Attendance/AttendancePage.jsx"));
const EmployeeAttendanceSummary = React.lazy(() => import("./Components/Attendance/EmployeeAttendanceSummary.jsx"));
const AdminLeaveManagement = React.lazy(() => import("./Admin/Employees/AdminLeaveManagement.jsx"));
const EmployeeLeaveApply = React.lazy(() => import("./Components/Leave/EmployeeLeaveApply.jsx"));
const AttendanceGate = React.lazy(() => import("./Components/Attendance/AttendanceGate.jsx"));
const AllEquipment = React.lazy(() => import("./Admin/EquipmentManagement/AllEquipment.jsx"));
const AddEquipment = React.lazy(() => import("./Admin/EquipmentManagement/AddEquipment.jsx"));
const EquipmentDetails = React.lazy(() => import("./Admin/EquipmentManagement/EquipmentDetails.jsx"));
const EquipmentCategories = React.lazy(() => import("./Admin/EquipmentManagement/EquipmentCategories.jsx"));
const EquipmentRequests = React.lazy(() => import("./DoctorAdmin/EquipmentRequestManagement/EquipmentRequests.jsx"));
const AddEquipmentRequest = React.lazy(() => import("./DoctorAdmin/EquipmentRequestManagement/AddEquipmentRequest.jsx"));
const EquipmentRequestDetails = React.lazy(() => import("./DoctorAdmin/EquipmentRequestManagement/EquipmentRequestDetails.jsx"));
const RoomBedManagement = React.lazy(() => import("./Admin/RoomBedmanagement/RoomBedManagement.jsx"));
const AdminLabReports = React.lazy(() => import("./Admin/LabReports/LabReports.jsx"));
const AdminPharmacy = React.lazy(() => import("./Admin/Pharmacy/PharmacyDetails.jsx"));
const AdminLabPatientDetails = React.lazy(() => import("./Admin/LabReports/LabPatientDetails.jsx"));
const AdminPharmacyPatientDetails = React.lazy(() => import("./Admin/Pharmacy/PharmacyPatientDetails.jsx"));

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

const duplicatedAdminPath = window.location.pathname.match(/^\/(admin|superadmin)\/?$/);
const duplicatedAdminHash = window.location.hash.match(/^#(\/(?:admin|superadmin)(?:\/.*)?)$/);
if (duplicatedAdminPath && duplicatedAdminHash) {
  window.history.replaceState(null, "", `/${duplicatedAdminHash[1]}`);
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
    path: "/doctor",
    element: (
      <PrivateRoute allowedRoles={["doctor"]}>
        <AttendanceGate><DoctorPanel /></AttendanceGate>
      </PrivateRoute>
    ),
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <DoctorDashboard /> },
      { path: "profile", element: <DoctorProfile /> },
      { path: "settings", element: <DoctorSettings doctorMode /> },
      { path: "patients", element: <DoctorPatients /> },
      { path: "follow-ups", element: <DoctorFollowupAll /> },
      { path: "patients/add", element: <DoctorAddPatient doctorMode /> },
      { path: "patients/pending", element: <DoctorPatients patientListMode="pending" /> },
      { path: "patients/discharged", element: <DoctorPatients patientListMode="discharged" /> },
      { path: "patients/:id/edit", element: <DoctorAddPatient doctorMode /> },
      { path: "consultations/new", element: <DoctorNewConsultation /> },
      { path: "consultation/patients", element: <DoctorPatients /> },
      { path: "lab-reports", element: <DoctorLabReports /> },
      { path: "treatments", element: <DoctorTreatmentManagement /> },
      { path: "lab-reports", element: <DoctorLabReports /> },
      { path: "attendance/summary", element: <EmployeeAttendanceSummary /> },
      { path: "leaves/apply", element: <EmployeeLeaveApply basePath="/doctor" variant="pharmacist" roleLabel="Doctor" /> },
      { path: "patients/:patientId", element: <DoctorPatientDetails /> },
      { path: "patients/:patientId/treatment", element: <DoctorTreatmentPage /> },
      { path: "equipment-requests", element: <EquipmentRequests /> },
      { path: "equipment-requests/new", element: <AddEquipmentRequest /> },
      { path: "equipment-requests/:id/edit", element: <AddEquipmentRequest /> },
      { path: "equipment-requests/:id", element: <EquipmentRequestDetails /> },
    ],
   },

  {
    path: "/receptionist",
    element: (
      <PrivateRoute allowedRoles={["receptionist"]}>
        <AttendanceGate><ReceptionistPanel /></AttendanceGate>
      </PrivateRoute>
    ),
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <ReceptionistDashboard /> },
      { path: "profile", element: <ReceptionistProfile /> },
      { path: "settings", element: <ReceptionistSettings receptionistMode /> },
      { path: "patients", element: <ReceptionistAllPatient /> },
      { path: "pendingpatients", element: <ReceptionistPendingPatients /> },
      { path: "dischargedpatients", element: <ReceptionistDischargedPatients /> },
      { path: "patients/add", element: <ReceptionistAddPatient /> },
      { path: "patients/:id", element: <ReceptionistPatientDetails /> },
      { path: "patients/:id/edit", element: <ReceptionistAddPatient /> },
      { path: "appointments", element: <AllAppointment basePath="/receptionist/appointments" /> },
      { path: "appointments/add", element: <AddAppointment basePath="/receptionist/appointments" /> },
      { path: "appointments/:id/edit", element: <AddAppointment basePath="/receptionist/appointments" /> },
      { path: "bed-assignment", element: <RoomBedManagement assignmentOnly /> },
      { path: "attendance/summary", element: <EmployeeAttendanceSummary /> },
      { path: "doctors", element: <ReceptionistDoctorManagement /> },
      { path: "billing", element: <ReceptionistBilling /> },
      { path: "billing/new", element: <ReceptionistAddBilling /> },
      { path: "leaves/apply", element: <EmployeeLeaveApply basePath="/receptionist" variant="pharmacist" roleLabel="Receptionist" /> },
    ],
  },
  {
    path: "/admin",
    element: (
      <PrivateRoute allowedRoles={["admin", "employee"]}>
        <AttendanceGate><AdminPortalGate><AdminProvider><AdminPanel /></AdminProvider></AdminPortalGate></AttendanceGate>
      </PrivateRoute>
    ),
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <AdminDashboardGate><Dashboard /></AdminDashboardGate> },
      { path: "employees", element: <AllEmployees /> },
      { path: "employees/add", element: <AddEmployees /> },
      { path: "employees/:id", element: <EmployeesDetails /> },
      { path: "employees/leave", element: <AdminLeaveManagement /> },
      { path: "patients", element: <AllPatient /> },
      { path: "patients/add", element: <AddPatient /> },
      { path: "patients/:id/edit", element: <AddPatient /> },
      { path: "patients/:id", element: <PatientDetails /> },
      { path: "appointments", element: <AllAppointment /> },
      { path: "appointments/add", element: <AddAppointment /> },
      { path: "appointments/:id/edit", element: <AddAppointment /> },
      { path: "finance", element: <Navigate to="/admin/finance/funds" replace /> },
      { path: "finance/funds", element: <FundManagement /> },
      { path: "finance/expenses", element: <ExpensesManagement /> },
      { path: "finance/salary", element: <EmployeeSalary /> },
      { path: "expenses/salary", element: <EmployeeSalary /> },
      { path: "attendance", element: <AttendancePage /> },
      { path: "equipment", element: <AllEquipment /> },
      { path: "equipment/add", element: <AddEquipment /> },
      { path: "equipment/categories", element: <EquipmentCategories /> },
      { path: "equipment/:id/edit", element: <AddEquipment /> },
      { path: "equipment/:id", element: <EquipmentDetails /> },
      { path: "equipment-requests", element: <EquipmentRequests /> },
      { path: "equipment-requests/new", element: <AddEquipmentRequest /> },
      { path: "equipment-requests/:id/edit", element: <AddEquipmentRequest /> },
      { path: "equipment-requests/:id", element: <EquipmentRequestDetails /> },
      { path: "lab-reports", element: <AdminLabReports /> },
      { path: "lab-reports/:patientId", element: <AdminLabPatientDetails /> },
      { path: "pharmacy", element: <AdminPharmacy /> },
      { path: "pharmacy/:patientId", element: <AdminPharmacyPatientDetails /> },
      { path: "room-bed-management", element: <RoomBedManagement /> },
      { path: "settings", element: <AdminSettings /> },
      { path: "settings/location", element: <AdminLocationSettings /> },
      { path: "settings/delivery", element: <AdminDeliverySettings /> },
      { path: "settings/payments", element: <AdminPaymentSettings /> },
      { path: "settings/receipt", element: <AdminReceiptSettings /> },
      { path: "settings/gst", element: <AdminGstSettings /> },
      { path: "settings/codes", element: <AdminCodeSettings backTo="/admin/settings" scope="admin" /> },
      { path: "coupons", element: <AdminCoupons /> },
      { path: "tagoffers", element: <AdminTagOffers /> },
      { path: "profile", element: <AdminProfile /> },
      { path: "settings/profile", element: <AdminProfile /> },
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
      { path: "equipment", element: <AllEquipment basePath="/superadmin/equipment" /> },
      { path: "equipment/add", element: <AddEquipment basePath="/superadmin/equipment" /> },
      { path: "equipment/categories", element: <EquipmentCategories basePath="/superadmin/equipment" /> },
      { path: "equipment/:id/edit", element: <AddEquipment basePath="/superadmin/equipment" /> },
      { path: "equipment/:id", element: <EquipmentDetails basePath="/superadmin/equipment" /> },
      { path: "equipment-requests", element: <EquipmentRequests /> },
      { path: "equipment-requests/new", element: <AddEquipmentRequest /> },
      { path: "equipment-requests/:id/edit", element: <AddEquipmentRequest /> },
      { path: "equipment-requests/:id", element: <EquipmentRequestDetails /> },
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
    element: <AttendanceGate><PharmacistPanel /></AttendanceGate>,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <PharmacistDashboard /> },
      { path: "medicines", element: <Navigate to="/pharmacist/medicines/all" replace /> },
      { path: "medicines/types", element: <MedicineTypeForm /> },
      { path: "medicines/categories", element: <CategoryForm /> },
      { path: "medicines/add", element: <AddMedicine /> },
      { path: "medicines/edit/:id", element: <AddMedicine /> },
      { path: "medicines/all", element: <AllMedicines /> },
      { path: "medicines/:id", element: <MedicineDetails /> },
      { path: "prescriptions", element: <Prescriptions /> },
      { path: "prescriptions/:id", element: <PrescriptionDetails /> },
      { path: "inventory", element: <InventoryManagement /> },
      { path: "stock-update", element: <Navigate to="/pharmacist/inventory" replace /> },
      { path: "expiry", element: <ExpiryManagement /> },
      { path: "sales", element: <PharmacistBilling /> },
      { path: "reports", element: <PharmacistReport /> },
      { path: "attendance/summary", element: <EmployeeAttendanceSummary /> },
      { path: "leaves/apply", element: <EmployeeLeaveApply basePath="/pharmacist" variant="pharmacist" roleLabel="Pharmacist" /> },
      { path: "settings", element: <PharmacistSettings /> },
      { path: "settings/codes", element: <PharmacistCodeSettings /> },
      { path: "settings/receipts", element: <PharmacistReceiptSettings /> },
      { path: "profile", element: <PharmacistProfile /> },
    ],
  },
  {
    path: "/lab-technician",
    element: <AttendanceGate><LabTechnicianPanel /></AttendanceGate>,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <LabTechnicianDashboard /> },
      { path: "test-catalog", element: <LabTestCatalog /> },
      { path: "test-requests", element: <Navigate to="/lab-technician/assigned-tests" replace /> },
      { path: "assigned-tests", element: <LabAssignedTests /> },
      { path: "laboratory", element: <Navigate to="/lab-technician/laboratory/blood-test" replace /> },
      { path: "laboratory/blood-test", element: <LabBloodTest /> },
      { path: "laboratory/urine-test", element: <LabUrineTest /> },
      { path: "diagnostics", element: <Navigate to="/lab-technician/diagnostics/scan" replace /> },
      { path: "diagnostics/scan", element: <DiagnosticsScan /> },
      { path: "diagnostics/ecg", element: <DiagnosticsEcg /> },
      { path: "diagnostics/xray", element: <DiagnosticsXray /> },
      { path: "attendance/summary", element: <EmployeeAttendanceSummary /> },
      { path: "leaves/apply", element: <EmployeeLeaveApply basePath="/lab-technician" variant="pharmacist" roleLabel="Lab Technician" /> },
      { path: "profile", element: <LabTechnicianProfile /> },
      { path: "settings", element: <LabTechnicianSettings /> },
      { path: "settings/codes", element: <LabCodeSettings /> },
    ],
  },
  {
    path: "/lab-reports",
    element: <LabPatientDeliveryPortal />,
    errorElement: <ErrorPage />,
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
