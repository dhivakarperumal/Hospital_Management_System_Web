import { BarChart3, IndianRupee, PackageSearch, TrendingUp } from "lucide-react";
import SectionPage from "../components/SectionPage";

const reports = [
  ["Sales summary", "Revenue, discounts and transaction totals", "Daily · Weekly · Monthly", "Updated today"],
  ["Medicine movement", "Fast-moving and slow-moving products", "Last 30 days", "Updated today"],
  ["Inventory valuation", "Current stock value by medicine category", "As of today", "Updated today"],
  ["Expiry & wastage", "Expiring batches and recorded stock write-offs", "Last 90 days", "Updated yesterday"],
  ["Supplier performance", "Order fulfilment and supplier lead times", "Last 6 months", "Updated yesterday"],
];

export default function ReportsAnalytics() {
  return <SectionPage
    title="Reports & Analytics"
    description="Explore pharmacy performance, sales trends, and stock movement summaries."
    action={{ label: "Export report", onClick: () => window.print() }}
    metrics={[
      { label: "Sales this month", value: "₹6.42L", change: "+9.2% vs last month", icon: IndianRupee, tone: "teal" },
      { label: "Orders fulfilled", value: "1,248", change: "Across 26 operating days", icon: BarChart3, tone: "blue" },
      { label: "Stock turnover", value: "4.8×", change: "+0.6× this quarter", icon: TrendingUp, tone: "amber" },
      { label: "Inventory value", value: "₹3.86L", change: "Current on-hand stock", icon: PackageSearch, tone: "teal" },
    ]}
    columns={["Report", "Description", "Reporting period", "Availability"]}
    rows={reports}
  />;
}
