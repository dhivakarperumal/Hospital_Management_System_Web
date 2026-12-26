import { AlertTriangle, Boxes, PackageCheck, PackageX } from "lucide-react";
import { useNavigate } from "react-router-dom";
import SectionPage from "../components/SectionPage";

const inventory = [
  ["Paracetamol 500mg", "PCM-500", "126 strips", "24 strips", "A1 · Shelf 02", "In stock"],
  ["Amoxicillin 500mg", "AMX-500", "18 strips", "24 strips", "A2 · Shelf 04", "Low stock"],
  ["Metformin 850mg", "MET-850", "84 strips", "20 strips", "B1 · Shelf 01", "In stock"],
  ["Cetirizine 10mg", "CTZ-010", "9 strips", "18 strips", "B2 · Shelf 03", "Low stock"],
  ["Vitamin D3 60,000 IU", "VD3-060", "0 packs", "12 packs", "C1 · Shelf 02", "Out of stock"],
  ["Azithromycin 500mg", "AZI-500", "43 strips", "16 strips", "A2 · Shelf 05", "In stock"],
];

export default function InventoryManagement() {
  const navigate = useNavigate();
  return <SectionPage
    title="Inventory Management"
    description="Monitor on-hand quantities, reorder thresholds, and storage locations."
    action={{ label: "Update stock", onClick: () => navigate("/pharmacist/stock-update") }}
    metrics={[
      { label: "Total stock units", value: "1,284", change: "Across 216 medicines", icon: Boxes, tone: "teal" },
      { label: "Low stock items", value: "12", change: "Below reorder level", icon: AlertTriangle, tone: "amber" },
      { label: "Out of stock", value: "4", change: "Replenishment recommended", icon: PackageX, tone: "rose" },
      { label: "Received this month", value: "86", change: "Purchase order line items", icon: PackageCheck, tone: "blue" },
    ]}
    columns={["Medicine", "SKU", "On hand", "Reorder at", "Location", "Status"]}
    rows={inventory}
  />;
}
