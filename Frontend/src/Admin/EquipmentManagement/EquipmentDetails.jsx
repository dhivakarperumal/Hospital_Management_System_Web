import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CalendarClock, ChevronLeft, LoaderCircle, Pencil, Wrench } from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";

function Info({ label, value }) {
  return <div className="min-w-0"><p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">{label}</p><p className="mt-1 break-words text-sm font-semibold text-slate-800">{value || "—"}</p></div>;
}

function Block({ title, children }) {
  return <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><h2 className="mb-4 text-sm font-extrabold text-slate-900">{title}</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div></section>;
}

export default function EquipmentDetails({ basePath = "/admin/equipment" }) {
  const { id } = useParams();
  const [equipment, setEquipment] = useState(null);
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [equipmentResponse, historyResponse] = await Promise.all([
          api.get(`/equipment/${id}`),
          api.get(`/equipment/${id}/history`),
        ]);
        if (active) {
          setEquipment(equipmentResponse.data?.data);
          setHistory(historyResponse.data?.data);
        }
      } catch (requestError) {
        if (active) setError(requestError.response?.data?.message || "Equipment details could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [id]);

  if (loading) return <div className="flex min-h-64 items-center justify-center text-sm font-semibold text-slate-500"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" />Loading equipment details...</div>;
  if (error || !equipment) return <div className="space-y-4"><Link to={basePath} className="inline-flex items-center gap-2 text-sm font-bold text-teal-700"><ChevronLeft className="h-4 w-4" />Equipment list</Link><p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-800">{error || "Equipment was not found."}</p></div>;

  const historyItems = [
    ...(history?.auditLogs || []).map((item) => ({ ...item, kind: item.action, date: item.updatedAt, detail: item.changes ? JSON.stringify(item.changes) : "" })),
    ...(history?.allocations || []).map((item) => ({ ...item, kind: "Allocation", date: item.updatedAt, detail: [item.department, item.buildingBlock, item.floor, item.roomNumber].filter(Boolean).join(" · ") })),
    ...(history?.maintenance || []).map((item) => ({ ...item, kind: "Maintenance", date: item.serviceDate, detail: item.description })),
    ...(history?.services || []).map((item) => ({ ...item, kind: item.type || "Service", date: item.serviceDate, detail: item.description })),
  ].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="rounded-3xl bg-gradient-to-r from-[#082B59] via-[#086A83] to-[#009F96] p-5 text-white shadow-lg sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15"><Wrench className="h-5 w-5" /></span><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-100">{equipment.equipmentCode}</p><h1 className="mt-1 text-xl font-extrabold sm:text-2xl">{equipment.name}</h1><p className="mt-1 text-sm text-white/75">{equipment.categoryName} · {equipment.manufacturer || "Manufacturer not provided"}</p></div></div>
          <div className="flex gap-2"><Link to={basePath} className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/20"><ChevronLeft className="h-4 w-4" />List</Link><Link to={`${basePath}/${id}/edit`} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-extrabold text-[#082B59] hover:bg-teal-50"><Pencil className="h-4 w-4" />Edit</Link></div>
        </div>
      </header>

      <Block title="Basic equipment information">
        <Info label="Equipment ID" value={equipment.equipmentCode} /><Info label="Hospital" value={equipment.hospitalName} /><Info label="Type" value={equipment.equipmentType} /><Info label="Category" value={equipment.categoryName} /><Info label="Subcategory" value={equipment.subcategoryName} /><Info label="Manufacturer" value={equipment.manufacturer} /><Info label="Model" value={equipment.modelNumber} /><Info label="Serial number" value={equipment.serialNumber} /><Info label="Quantity" value={equipment.quantity} /><Info label="Condition" value={equipment.equipmentCondition} /><Info label="Status" value={equipment.equipmentStatus} /><Info label="Critical equipment" value={equipment.isCritical ? "Yes" : "No"} /><Info label="Description" value={equipment.description} />
        {equipment.imageUrl && <div className="sm:col-span-2 lg:col-span-3"><p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">Equipment image</p><img src={resolveMediaUrl(equipment.imageUrl)} alt={equipment.name} className="max-h-64 rounded-xl border border-slate-200 object-contain" /></div>}
      </Block>

      <Block title="Purchase information">
        <Info label="Purchase date" value={equipment.purchase.purchaseDate} /><Info label="Purchase order" value={equipment.purchase.purchaseOrderNumber} /><Info label="Supplier" value={equipment.purchase.supplierName} /><Info label="Invoice number" value={equipment.purchase.invoiceNumber} /><Info label="Purchase price" value={equipment.purchase.purchasePrice == null ? "" : `₹${Number(equipment.purchase.purchasePrice).toLocaleString("en-IN")}`} /><Info label="GST" value={`${equipment.purchase.gstPercentage || 0}% · ₹${Number(equipment.purchase.gstAmount || 0).toLocaleString("en-IN")}`} /><Info label="Total amount" value={`₹${Number(equipment.purchase.totalAmount || 0).toLocaleString("en-IN")}`} /><Info label="Payment status" value={equipment.purchase.paymentStatus} /><Info label="Installation date" value={equipment.purchase.installationDate} />
      </Block>

      <Block title="Hospital allocation">
        <Info label="Department" value={equipment.allocation.department} /><Info label="Building / block" value={equipment.allocation.buildingBlock} /><Info label="Floor" value={equipment.allocation.floor} /><Info label="Room" value={equipment.allocation.roomNumber} /><Info label="Assigned employee" value={equipment.allocation.employeeName || equipment.allocation.employeeId} /><Info label="Allocation date" value={equipment.allocation.allocationDate} /><Info label="Allocation remarks" value={equipment.allocation.remarks} />
      </Block>

      <Block title="Technical specifications">
        <Info label="Power supply" value={equipment.powerSupply} /><Info label="Power consumption" value={equipment.powerConsumption} /><Info label="Capacity" value={equipment.equipmentCapacity} /><Info label="Operating system" value={equipment.operatingSystem} /><Info label="Manufacturer contact" value={equipment.manufacturerContact} /><Info label="Service provider" value={equipment.serviceProvider} /><Info label="Specifications" value={equipment.technicalSpecifications} />
      </Block>

      <Block title="Warranty">
        <Info label="Type" value={equipment.warranty.warrantyType} /><Info label="Period" value={equipment.warranty.warrantyPeriodMonths ? `${equipment.warranty.warrantyPeriodMonths} months` : ""} /><Info label="Start date" value={equipment.warranty.warrantyStartDate} /><Info label="End date" value={equipment.warranty.warrantyEndDate} /><Info label="Warranty status" value={equipment.warranty.status} />
        {equipment.warranty.certificateUrl && <a className="text-sm font-bold text-teal-700 underline" href={resolveMediaUrl(equipment.warranty.certificateUrl)} target="_blank" rel="noreferrer">Open warranty certificate</a>}
      </Block>

      <Block title="Maintenance & calibration">
        <Info label="Maintenance required" value={equipment.maintenance.required ? "Yes" : "No"} /><Info label="Maintenance frequency" value={equipment.maintenance.frequency} /><Info label="Last maintenance" value={equipment.maintenance.lastDate} /><Info label="Next maintenance" value={equipment.maintenance.nextDate} /><Info label="Calibration required" value={equipment.calibration.required ? "Yes" : "No"} /><Info label="Calibration frequency" value={equipment.calibration.frequency} /><Info label="Last calibration" value={equipment.calibration.lastDate} /><Info label="Next calibration" value={equipment.calibration.nextDate} />
      </Block>

      <Block title="Equipment documents">
        {equipment.documents.length ? equipment.documents.map((document) => <a key={document.id} href={resolveMediaUrl(document.url)} target="_blank" rel="noreferrer" className="truncate text-sm font-bold text-teal-700 underline">{document.name}</a>) : <p className="text-sm text-slate-500">No supporting documents.</p>}
        <Info label="Remarks" value={equipment.remarks} />
      </Block>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-extrabold text-slate-900"><CalendarClock className="h-4 w-4 text-teal-700" />Equipment history</h2>
        {historyItems.length ? <ol className="space-y-3">{historyItems.map((item, index) => <li key={`${item.id}-${index}`} className="flex gap-3 border-l-2 border-teal-100 pb-2 pl-4"><span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-teal-600" /><div className="min-w-0"><p className="text-sm font-bold capitalize text-slate-800">{item.kind}</p><p className="mt-0.5 break-words text-xs text-slate-500">{item.detail || "Equipment record updated"} · {item.date ? new Date(item.date).toLocaleString() : "Date unavailable"}</p></div></li>)}</ol> : <p className="text-sm text-slate-500">No history entries yet.</p>}
      </section>
    </div>
  );
}
