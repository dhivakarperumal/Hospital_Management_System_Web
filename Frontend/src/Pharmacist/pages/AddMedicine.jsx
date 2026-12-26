import { ClipboardList, Info } from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeading } from "../components/SectionPage";

export default function AddMedicine() {
  return (
    <div className="animate-in fade-in">
      <PageHeading title="Add Medicine" description="Medicine entry fields will be designed once you provide the medicine form requirements." />
      <section className="mx-auto max-w-3xl rounded-2xl border border-slate-200/80 bg-white p-8 text-center shadow-sm shadow-slate-200/40 sm:p-12">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-700"><ClipboardList className="h-7 w-7" /></span>
        <h3 className="mt-5 text-base font-bold text-slate-900">Medicine form fields are not configured yet</h3>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500">The Medicine Type and Category forms are ready. Share the fields you want for an individual medicine and I can build this form to match.</p>
        <Link to="/pharmacist/medicines/types" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-teal-700">Go to medicine type</Link>
        <div className="mt-8 flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-left">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <p className="text-xs leading-5 text-blue-800">This is a UI-only page. No medicine data is saved or sent to a backend.</p>
        </div>
      </section>
    </div>
  );
}
