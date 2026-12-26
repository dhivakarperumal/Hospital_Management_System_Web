import { Building2, Phone, Truck } from "lucide-react";
import SectionPage from "../components/SectionPage";

const suppliers = [
  ["MedPlus Distributors", "SUP-001", "Vijay Pharmaceuticals", "+91 98765 43210", "32 orders", "Active"],
  ["Apollo Wholesale", "SUP-002", "Apollo Health Co.", "+91 98765 12340", "24 orders", "Active"],
  ["Sri Lakshmi Pharma", "SUP-003", "Sri Lakshmi & Sons", "+91 98400 11223", "18 orders", "Active"],
  ["HealthBridge Supply", "SUP-004", "HealthBridge India", "+91 98940 56789", "12 orders", "On hold"],
  ["National Medico", "SUP-005", "National Medico Pvt Ltd", "+91 97890 45612", "9 orders", "Active"],
];

export default function Suppliers() {
  return <SectionPage
    title="Suppliers"
    description="Manage supplier contacts and review your purchasing relationships."
    action={{ label: "Add supplier", onClick: () => window.alert("UI preview only — supplier setup will be connected to the backend later.") }}
    metrics={[
      { label: "Total suppliers", value: "18", change: "Saved in your directory", icon: Building2, tone: "blue" },
      { label: "Active partners", value: "15", change: "Available for ordering", icon: Truck, tone: "teal" },
      { label: "Pending review", value: "3", change: "Check supplier details", icon: Phone, tone: "amber" },
    ]}
    columns={["Supplier", "Supplier ID", "Company", "Contact", "Orders", "Status"]}
    rows={suppliers}
  />;
}
