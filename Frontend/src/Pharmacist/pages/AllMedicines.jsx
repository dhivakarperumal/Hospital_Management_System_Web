import { ClipboardList, Info } from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeading } from "../components/SectionPage";

export default function AllMedicines() {
  return (
    <div className="animate-in fade-in">
      <PageHeading title="All Medicines" description="The medicine list and its columns will be added after you share the table fields." />
      <section className="mx-auto max-w-3xl rounded-2xl border border-slate-200/80 bg-white p-8 text-center shadow-sm shadow-slate-200/40 sm:p-12">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><ClipboardList className="h-7 w-7" /></span>
        <h3 className="mt-5 text-base font-bold text-slate-900">Medicine table fields coming next</h3>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500">No table columns have been added yet. When you share the fields, I can build the medicine list to match your requirements.</p>
        <Link to="/pharmacist/medicines/add" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-teal-700">Open add medicine</Link>
        <div className="mt-8 flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-left">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <p className="text-xs leading-5 text-blue-800">This page is UI-only and currently contains no backend data or table.</p>
        </div>
      </section>
    </div>
  );
}
