import { ClipboardCheck, Clock3, FileText } from "lucide-react";
import SectionPage from "../components/SectionPage";

const prescriptions = [
  ["RX-2048", "Amelia Wilson", "Dr. S. Patel", "Today, 10:42 AM", "3 items", "Ready to dispense"],
  ["RX-2047", "Noah Martin", "Dr. R. Kumar", "Today, 10:31 AM", "2 items", "Awaiting review"],
  ["RX-2046", "Olivia Thomas", "Dr. M. Joseph", "Today, 10:18 AM", "5 items", "Processing"],
  ["RX-2045", "Ethan Brown", "Dr. S. Patel", "Today, 10:05 AM", "1 item", "Awaiting review"],
  ["RX-2044", "Sophia Lee", "Dr. A. Nair", "Today, 09:48 AM", "4 items", "Dispensed"],
  ["RX-2043", "Mason Clark", "Dr. R. Kumar", "Today, 09:26 AM", "2 items", "Dispensed"],
];

export default function Prescriptions() {
  return <SectionPage
    title="Prescriptions"
    description="Review incoming prescriptions, verify medication details, and track dispensing status."
    action={{ label: "New prescription", onClick: () => window.alert("UI preview only — prescription entry will be connected to the backend later.") }}
    metrics={[
      { label: "Today's prescriptions", value: "38", change: "Across all channels", icon: FileText, tone: "blue" },
      { label: "Awaiting review", value: "8", change: "Requires pharmacist review", icon: Clock3, tone: "amber" },
      { label: "Dispensed today", value: "24", change: "Ready for collection", icon: ClipboardCheck, tone: "teal" },
    ]}
    columns={["Prescription", "Patient", "Prescribing doctor", "Received", "Items", "Status"]}
    rows={prescriptions}
  />;
}
