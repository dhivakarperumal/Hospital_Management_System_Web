import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, Pencil, Plus, Trash2, Users as UsersIcon } from "lucide-react";
import api from "../../api";

export default function AllEmployees() {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/admin/employees")
      .then(({ data }) => setEmployees(Array.isArray(data?.employees) ? data.employees : []))
      .catch((requestError) => {
        console.error("Could not load employees:", requestError);
        setError(requestError.response?.data?.message || "Could not load employees. Please try again.");
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="space-y-5 pb-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-[#051B3A] via-[#082B59] to-[#00877F] p-6 text-white">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-white/10"><UsersIcon /></span>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#5FE3D4]">Hospital Employee Management</p>
            <h1 className="mt-1 text-2xl font-black">All Employees</h1>
          </div>
        </div>
        <button type="button" onClick={() => navigate("/admin/employees/add")} className="inline-flex items-center gap-2 rounded-xl bg-[#00A99D] px-4 py-2.5 text-sm font-extrabold"><Plus size={16} /> Add Employee</button>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {loading ? (
          <p className="p-10 text-center text-sm text-slate-500">Loading employees...</p>
        ) : error ? (
          <p role="alert" className="p-10 text-center text-sm font-medium text-rose-700">{error}</p>
        ) : employees.length === 0 ? (
          <div className="p-12 text-center">
            <UsersIcon className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 font-bold text-slate-700">No employees found</p>
            <button type="button" onClick={() => navigate("/admin/employees/add")} className="mt-4 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white">Add First Employee</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                <tr><th className="px-4 py-3">Employee</th><th className="px-4 py-3">Employee Code</th><th className="px-4 py-3">Department</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-center">Actions</th></tr>
              </thead>
              <tbody>{employees.map((employee) => (
                <tr key={employee.id} className="border-t border-slate-100">
                  <td className="px-4 py-3 font-bold text-slate-800">{employee.first_name} {employee.last_name}</td>
                  <td className="px-4 py-3">{employee.employee_code}</td>
                  <td className="px-4 py-3">{employee.department || "—"}</td>
                  <td className="px-4 py-3">{employee.account_status || "active"}</td>
                  <td className="px-4 py-3"><div className="flex justify-center gap-1"><button title="View" className="rounded-lg p-2 text-slate-500"><Eye size={15} /></button><button title="Edit" className="rounded-lg p-2 text-teal-700"><Pencil size={15} /></button><button title="Delete" className="rounded-lg p-2 text-rose-600"><Trash2 size={15} /></button></div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
