import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, FileText, Plus, Trash2, UploadCloud } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import api from "../../api.js";
import { useAuth } from "../../PrivateRouter/AuthContext.jsx";
import { resolveMediaUrl } from "../../utils/media.js";

const REASONS = [
  "Patient care",
  "Replacement",
  "Additional capacity",
  "Maintenance",
  "Emergency",
  "Other",
];
const ALLOWED_FILE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
]);
const EMPTY_ITEM = { equipmentId: "", requestedQuantity: "1" };

function localDateValue() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

export default function AddEquipmentRequest() {
  const { id } = useParams();
  const { role } = useAuth();
  const navigate = useNavigate();
  const basePath = role === "doctor"
    ? "/doctor/equipment-requests"
    : role === "superadmin"
      ? "/superadmin/equipment-requests"
      : "/admin/equipment-requests";
  const isEditing = Boolean(id);
  const [options, setOptions] = useState({ employee: null, departments: [], equipment: [] });
  const [form, setForm] = useState({
    department: "",
    priority: "normal",
    reason: "",
    description: "",
    requiredDate: "",
    items: [{ ...EMPTY_ITEM }],
  });
  const [files, setFiles] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      api.get("/equipment-requests/options", { signal: controller.signal }),
      isEditing
        ? api.get(`/equipment-requests/${id}`, { signal: controller.signal })
        : Promise.resolve(null),
    ])
      .then(([optionsResponse, requestResponse]) => {
        const requestOptions = optionsResponse.data?.data;
        if (!requestOptions) throw new Error("Equipment request options were not returned.");
        setOptions(requestOptions);
        if (!isEditing) {
          setForm((current) => ({
            ...current,
            department: requestOptions.employee?.department || requestOptions.departments?.[0] || "",
          }));
          return;
        }
        const request = requestResponse?.data?.data;
        if (!request) throw new Error("Equipment request was not returned.");
        if (!["pending", "info_requested"].includes(request.status)) {
          throw new Error("Only requests awaiting review can be edited.");
        }
        setForm({
          department: request.department,
          priority: request.priority,
          reason: request.reason,
          description: request.description,
          requiredDate: String(request.requiredDate || "").slice(0, 10),
          items: request.items.map((item) => ({
            equipmentId: item.equipmentId,
            requestedQuantity: String(item.requestedQuantity),
            equipmentName: item.equipmentName,
            categoryName: item.categoryName,
            availableStock: item.availableStock,
          })),
        });
        setDocuments(request.supportingDocuments || []);
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        console.error("Could not load equipment request form:", requestError);
        setError(requestError.response?.data?.message || requestError.message || "Could not load the request form.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id, isEditing]);

  const selectedIds = useMemo(
    () => new Set(form.items.map((item) => item.equipmentId).filter(Boolean)),
    [form.items],
  );

  const updateItem = (index, changes) => {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => (
        itemIndex === index ? { ...item, ...changes } : item
      )),
    }));
  };

  const selectEquipment = (index, equipmentId) => {
    const equipment = options.equipment.find((item) => item.id === equipmentId);
    updateItem(index, equipment
      ? {
        equipmentId,
        equipmentName: equipment.name,
        categoryName: equipment.categoryName,
        availableStock: equipment.availableStock,
        requestedQuantity: "1",
      }
      : { equipmentId: "", equipmentName: "", categoryName: "", availableStock: 0 });
  };

  const addItem = () => {
    if (form.items.length >= 25) return;
    setForm((current) => ({ ...current, items: [...current.items, { ...EMPTY_ITEM }] }));
  };

  const removeItem = (index) => {
    setForm((current) => ({
      ...current,
      items: current.items.length > 1
        ? current.items.filter((_, itemIndex) => itemIndex !== index)
        : current.items,
    }));
  };

  const selectFiles = (event) => {
    const selected = Array.from(event.target.files || []);
    event.target.value = "";
    if (selected.some((file) => file.size > 10 * 1024 * 1024)) {
      toast.error("Each supporting document must be 10 MB or smaller.");
      return;
    }
    if (selected.some((file) => !ALLOWED_FILE_TYPES.has(file.type))) {
      toast.error("Upload an image or PDF document.");
      return;
    }
    if (documents.length + files.length + selected.length > 10) {
      toast.error("A request can include up to 10 supporting documents.");
      return;
    }
    setFiles((current) => [...current, ...selected]);
  };

  const removeFile = (index) => setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index));
  const removeDocument = (index) => setDocuments((current) => current.filter((_, fileIndex) => fileIndex !== index));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    const incompleteItem = form.items.find((item) => (
      !item.equipmentId
      || !Number.isSafeInteger(Number(item.requestedQuantity))
      || Number(item.requestedQuantity) < 1
      || Number(item.requestedQuantity) > Number(item.availableStock)
    ));
    if (incompleteItem) {
      toast.error("Select equipment and request a quantity within the available stock.");
      return;
    }
    if (new Set(form.items.map((item) => item.equipmentId)).size !== form.items.length) {
      toast.error("Each equipment item can only be added once.");
      return;
    }

    setSaving(true);
    try {
      let uploadedDocuments = [];
      if (files.length) {
        const uploadData = new FormData();
        files.forEach((file) => uploadData.append("documents", file));
        const uploadResponse = await api.post("/equipment-requests/uploads", uploadData);
        uploadedDocuments = uploadResponse.data.urls || [];
      }
      const payload = {
        ...form,
        supportingDocuments: [...documents, ...uploadedDocuments],
        items: form.items.map((item) => ({
          equipmentId: item.equipmentId,
          requestedQuantity: Number(item.requestedQuantity),
        })),
      };
      const response = isEditing
        ? await api.put(`/equipment-requests/${id}`, payload)
        : await api.post("/equipment-requests", payload);
      toast.success(response.data.message || "Equipment request saved.");
      navigate(`${basePath}/${response.data.data.id}`);
    } catch (requestError) {
      console.error("Could not save equipment request:", requestError);
      const message = requestError.response?.data?.message || "Could not save the equipment request.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <main className="p-6 text-sm font-semibold text-slate-500">Loading equipment request form...</main>;
  }

  if (error && !options.employee) {
    return (
      <main className="space-y-4 p-6">
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-800">{error}</p>
        <Link to={basePath} className="inline-flex items-center gap-2 text-sm font-bold text-teal-700">
          <ArrowLeft size={16} /> Back to requests
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.18em] text-teal-700">Equipment Management</p>
          <h1 className="mt-1 text-2xl font-black text-slate-900">{isEditing ? "Edit Equipment Request" : "Request Equipment"}</h1>
          <p className="mt-1 text-sm text-slate-500">Choose existing items from your hospital’s Equipment Master.</p>
        </div>
        <Link to={basePath} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50">
          <ArrowLeft size={16} /> Request history
        </Link>
      </header>

      <form onSubmit={submit} className="space-y-6">
        {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-800">{error}</p>}

        <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm font-bold text-slate-700">
            Department *
            <select required value={form.department} onChange={(event) => setForm((current) => ({ ...current, department: event.target.value }))} className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium">
              <option value="">Select department</option>
              {options.departments.map((department) => <option key={department} value={department}>{department}</option>)}
            </select>
          </label>
          <label className="text-sm font-bold text-slate-700">
            Priority *
            <select required value={form.priority} onChange={(event) => setForm((current) => ({ ...current, priority: event.target.value }))} className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium">
              {["low", "normal", "high", "urgent"].map((priority) => <option key={priority} value={priority}>{priority[0].toUpperCase() + priority.slice(1)}</option>)}
            </select>
          </label>
          <label className="text-sm font-bold text-slate-700">
            Request reason *
            <select required value={form.reason} onChange={(event) => setForm((current) => ({ ...current, reason: event.target.value }))} className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium">
              <option value="">Select a reason</option>
              {REASONS.map((reason) => <option key={reason} value={reason}>{reason}</option>)}
            </select>
          </label>
          <label className="text-sm font-bold text-slate-700">
            Required date *
            <input required type="date" min={localDateValue()} value={form.requiredDate} onChange={(event) => setForm((current) => ({ ...current, requiredDate: event.target.value }))} className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium" />
          </label>
          <label className="text-sm font-bold text-slate-700 sm:col-span-2">
            Description *
            <textarea required minLength={1} maxLength={5000} rows={3} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder="Describe the need and intended use." className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium" />
          </label>
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">Equipment items</h2>
              <p className="text-sm text-slate-500">Stock and category are loaded from Equipment Master.</p>
            </div>
            <button type="button" onClick={addItem} disabled={form.items.length >= 25} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-bold text-white disabled:opacity-50">
              <Plus size={16} /> Add item
            </button>
          </div>
          {form.items.map((item, index) => {
            const currentEquipment = options.equipment.find((equipment) => equipment.id === item.equipmentId);
            return (
              <div key={`${item.equipmentId || "new"}-${index}`} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]">
                <label className="text-sm font-bold text-slate-700">
                  Equipment *
                  <select required value={item.equipmentId} onChange={(event) => selectEquipment(index, event.target.value)} className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium">
                    <option value="">Select existing equipment</option>
                    {item.equipmentId && !currentEquipment && (
                      <option value={item.equipmentId}>{item.equipmentName} · {item.categoryName} · unavailable</option>
                    )}
                    {options.equipment.map((equipment) => (
                      <option key={equipment.id} value={equipment.id} disabled={equipment.availableStock < 1 || (selectedIds.has(equipment.id) && equipment.id !== item.equipmentId)}>
                        {equipment.name} · {equipment.categoryName} · available {equipment.availableStock}
                      </option>
                    ))}
                  </select>
                  {item.equipmentId && <span className="mt-1 block text-xs font-medium text-slate-500">{item.categoryName || currentEquipment?.categoryName || "Category unavailable"} · {item.availableStock ?? currentEquipment?.availableStock ?? 0} available</span>}
                </label>
                <label className="text-sm font-bold text-slate-700">
                  Requested quantity *
                  <input required type="number" min="1" max={item.availableStock ?? currentEquipment?.availableStock ?? 0} value={item.requestedQuantity} onChange={(event) => updateItem(index, { requestedQuantity: event.target.value })} className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium" />
                </label>
                <button type="button" onClick={() => removeItem(index)} disabled={form.items.length === 1} aria-label="Remove equipment item" className="self-end inline-flex min-h-11 items-center justify-center rounded-xl border border-rose-200 bg-white px-3 text-rose-700 disabled:opacity-40">
                  <Trash2 size={17} />
                </button>
              </div>
            );
          })}
          {options.equipment.length === 0 && <p className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-800">There is no equipment in Equipment Master for this hospital yet.</p>}
          {options.equipment.length > 0 && options.equipment.every((equipment) => equipment.availableStock < 1) && <p className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-800">Equipment exists in the master, but none is currently available to request.</p>}
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <h2 className="text-lg font-black text-slate-900">Supporting documents</h2>
            <p className="text-sm text-slate-500">Optional: upload up to 10 images or PDFs, 10 MB each.</p>
          </div>
          <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-sm font-bold text-slate-700 hover:border-teal-500">
            <UploadCloud size={22} className="text-teal-700" />
            Choose documents
            <input type="file" accept="image/jpeg,image/png,image/gif,image/webp,application/pdf" multiple onChange={selectFiles} className="sr-only" />
          </label>
          <ul className="space-y-2">
            {documents.map((document, index) => (
              <li key={document} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 p-3 text-sm">
                <a href={resolveMediaUrl(document)} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-2 truncate font-semibold text-teal-700">
                  <FileText size={16} /> {document.split("/").pop()}
                </a>
                <button type="button" onClick={() => removeDocument(index)} className="text-xs font-bold text-rose-700">Remove</button>
              </li>
            ))}
            {files.map((file, index) => (
              <li key={`${file.name}-${file.lastModified}`} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 p-3 text-sm">
                <span className="truncate font-semibold text-slate-700">{file.name}</span>
                <button type="button" onClick={() => removeFile(index)} className="text-xs font-bold text-rose-700">Remove</button>
              </li>
            ))}
          </ul>
        </section>

        <footer className="flex flex-wrap justify-end gap-3">
          <Link to={basePath} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 px-5 text-sm font-bold text-slate-700">Cancel</Link>
          <button type="submit" disabled={saving || options.equipment.length === 0} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-teal-700 px-6 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50">
            {saving ? "Submitting..." : isEditing ? "Save changes" : "Submit request"}
          </button>
        </footer>
      </form>
    </main>
  );
}