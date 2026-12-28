import { Pill } from "lucide-react";
import SectionPage from "../components/SectionPage";

const medicines = [
  ["Paracetamol 500mg", "PCM-500", "Pain relief", "Tablet · 10 / strip", "₹32.00", "Active"],
  ["Amoxicillin 500mg", "AMX-500", "Antibiotic", "Capsule · 10 / strip", "₹86.50", "Active"],
  ["Metformin 850mg", "MET-850", "Diabetes care", "Tablet · 10 / strip", "₹54.00", "Active"],
  ["Cetirizine 10mg", "CTZ-010", "Allergy relief", "Tablet · 10 / strip", "₹28.00", "Active"],
  ["Vitamin D3 60,000 IU", "VD3-060", "Vitamins", "Capsule · 4 / pack", "₹112.00", "Active"],
  ["Azithromycin 500mg", "AZI-500", "Antibiotic", "Tablet · 3 / strip", "₹74.50", "Needs review"],
];

export default function MedicineManagement() {
  return <SectionPage
    title="Medicine Management"
    description="Maintain your medicine catalogue, product details, and dispensing information."
    action={{ label: "Add medicine", onClick: () => window.alert("UI preview only — medicine forms will be connected to the backend later.") }}
    metrics={[
      { label: "Total medicines", value: "216", change: "In your pharmacy catalogue", icon: Pill, tone: "teal" },
      { label: "Active items", value: "208", change: "Available for dispensing", icon: Pill, tone: "blue" },
      { label: "Needs review", value: "8", change: "Check product information", icon: Pill, tone: "amber" },
    ]}
    columns={["Medicine", "SKU", "Category", "Pack size", "Unit price", "Status"]}
    rows={medicines}
  />;
}
