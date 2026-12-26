import { ClipboardList, PackageCheck, Truck } from "lucide-react";
import SectionPage from "../components/SectionPage";

const orders = [
  ["PO-2026-084", "MedPlus Distributors", "18 Dec 2026", "₹18,450.00", "12 items", "In transit"],
  ["PO-2026-083", "Apollo Wholesale", "17 Dec 2026", "₹32,180.00", "24 items", "Partially received"],
  ["PO-2026-082", "Sri Lakshmi Pharma", "15 Dec 2026", "₹8,740.00", "8 items", "Received"],
  ["PO-2026-081", "National Medico", "13 Dec 2026", "₹12,960.00", "10 items", "Received"],
  ["PO-2026-080", "HealthBridge Supply", "11 Dec 2026", "₹6,320.00", "6 items", "Cancelled"],
];

export default function PurchaseOrders() {
  return <SectionPage
    title="Purchase Orders"
    description="Create replenishment orders and track each delivery through to receipt."
    action={{ label: "Create purchase order", onClick: () => window.alert("UI preview only — purchase orders will be connected to the backend later.") }}
    metrics={[
      { label: "Open orders", value: "4", change: "Awaiting delivery or receipt", icon: ClipboardList, tone: "blue" },
      { label: "In transit", value: "2", change: "Supplier delivery underway", icon: Truck, tone: "amber" },
      { label: "Received this month", value: "16", change: "Orders completed", icon: PackageCheck, tone: "teal" },
    ]}
    columns={["Order number", "Supplier", "Order date", "Total", "Line items", "Status"]}
    rows={orders}
  />;
}
