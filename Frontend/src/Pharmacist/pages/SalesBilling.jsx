import { useState } from "react";
import { IndianRupee, ReceiptText, ShoppingBag, WalletCards } from "lucide-react";
import { DataTable, MetricCard, PageHeading } from "../components/SectionPage";

const transactions = [
  ["INV-10842", "Amelia Wilson", "10:42 AM", "UPI", "₹1,248.00", "Paid"],
  ["INV-10841", "Walk-in customer", "10:28 AM", "Cash", "₹386.50", "Paid"],
  ["INV-10840", "Noah Martin", "10:05 AM", "Card", "₹2,140.00", "Paid"],
  ["INV-10839", "Sophia Lee", "09:48 AM", "UPI", "₹680.00", "Paid"],
];

export default function SalesBilling() {
  const [notice, setNotice] = useState("");
  return (
    <div className="animate-in fade-in">
      <PageHeading title="Sales & Billing" description="Create a counter sale and keep track of today's billing activity." />
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Today's revenue" value="₹24,680" change="+12.8% from yesterday" icon={IndianRupee} tone="teal" />
        <MetricCard label="Transactions" value="46" change="Today's completed sales" icon={ReceiptText} tone="blue" />
        <MetricCard label="Average bill" value="₹536.52" change="Across today's sales" icon={ShoppingBag} tone="amber" />
        <MetricCard label="UPI & card" value="72%" change="Payment mix today" icon={WalletCards} tone="teal" />
      </div>
      <div className="mb-6 grid grid-cols-1 gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
          <h3 className="text-sm font-bold text-slate-800">New counter sale</h3>
          <p className="mt-1 text-xs text-slate-500">Enter the items to prepare a billing preview.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-600 sm:col-span-2">Search medicine<input placeholder="Type a medicine name or SKU..." className="mt-2 h-10 w-full rounded-lg border border-slate-200 px-3 text-xs font-normal outline-none placeholder:text-slate-400 focus:border-teal-500" /></label>
            <label className="text-xs font-semibold text-slate-600">Customer<input placeholder="Walk-in customer" className="mt-2 h-10 w-full rounded-lg border border-slate-200 px-3 text-xs font-normal outline-none placeholder:text-slate-400 focus:border-teal-500" /></label>
            <label className="text-xs font-semibold text-slate-600">Payment method<select className="mt-2 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-normal text-slate-600 outline-none focus:border-teal-500"><option>UPI</option><option>Cash</option><option>Card</option></select></label>
          </div>
          <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-7 text-center text-xs text-slate-500">Add medicines to see sale line items here.</div>
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4"><span className="text-xs font-semibold text-slate-600">Estimated total</span><span className="text-lg font-bold text-slate-900">₹0.00</span></div>
          <button onClick={() => setNotice("This is a UI preview. Billing will be connected to the backend later.")} className="mt-4 w-full rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-teal-700">Complete sale</button>
          {notice && <p role="status" className="mt-3 text-center text-xs text-teal-700">{notice}</p>}
        </section>
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
          <h3 className="text-sm font-bold text-slate-800">Payment breakdown</h3><p className="mt-1 text-xs text-slate-500">Today's collection by payment method</p>
          <div className="mt-7 space-y-5">
            {[["UPI", "₹13,760", 56, "bg-teal-500"], ["Card", "₹4,936", 20, "bg-blue-500"], ["Cash", "₹5,984", 24, "bg-amber-400"]].map(([label, amount, width, color]) => (
              <div key={label}><div className="mb-2 flex justify-between text-xs"><span className="font-medium text-slate-600">{label}</span><span className="font-semibold text-slate-800">{amount}</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${color}`} style={{ width: `${width}%` }} /></div></div>
            ))}
          </div>
          <div className="mt-8 rounded-xl bg-teal-50 p-4"><p className="text-[10px] font-semibold uppercase tracking-wider text-teal-700">Total collected</p><p className="mt-1 text-2xl font-bold text-slate-900">₹24,680.50</p></div>
        </section>
      </div>
      <DataTable columns={["Invoice", "Customer", "Time", "Payment", "Amount", "Status"]} rows={transactions} searchPlaceholder="Search invoices..." />
    </div>
  );
}
