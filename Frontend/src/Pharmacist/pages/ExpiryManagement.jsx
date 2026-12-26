import { CalendarClock, CircleAlert, PackageX } from "lucide-react";
import SectionPage from "../components/SectionPage";

const batches = [
  ["Amoxicillin 500mg", "BATCH-AM24-18", "48 strips", "15 Jan 2027", "20 days", "Critical"],
  ["Cetirizine 10mg", "BATCH-CT23-42", "22 strips", "08 Feb 2027", "44 days", "Expiring soon"],
  ["Vitamin D3 60,000 IU", "BATCH-VD25-07", "16 packs", "21 Feb 2027", "57 days", "Expiring soon"],
  ["Paracetamol 500mg", "BATCH-PC24-31", "12 strips", "12 Mar 2027", "76 days", "Expiring soon"],
  ["Metformin 850mg", "BATCH-ME24-12", "30 strips", "04 Apr 2027", "99 days", "Monitor"],
  ["Azithromycin 500mg", "BATCH-AZ25-09", "8 strips", "28 Apr 2027", "123 days", "Monitor"],
];

export default function ExpiryManagement() {
  return <SectionPage
    title="Expiry Management"
    description="Track batch expiry dates and identify stock that needs timely review."
    action={{ label: "Expiry report", onClick: () => window.print() }}
    metrics={[
      { label: "Expiring in 30 days", value: "2", change: "Prioritise for review", icon: CircleAlert, tone: "rose" },
      { label: "Expiring in 90 days", value: "6", change: "Across 4 medicine types", icon: CalendarClock, tone: "amber" },
      { label: "Expired batches", value: "0", change: "No expired stock recorded", icon: PackageX, tone: "teal" },
    ]}
    columns={["Medicine", "Batch number", "Quantity", "Expiry date", "Time left", "Priority"]}
    rows={batches}
  />;
}
