import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  FileText,
  LoaderCircle,
  Package,
  Plus,
  Save,
  Send,
  Trash2,
  UploadCloud,
  Wrench,
  X,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import CustomSelect from "../../Components/CustomSelect.jsx";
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

const PRIORITIES = [
  ["low", "Low"],
  ["normal", "Normal"],
  ["high", "High"],
  ["urgent", "Urgent"],
];

const ALLOWED_FILE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
]);

const LABEL_CLASS = "superadmin-profile-label block text-[10.5px] font-extrabold uppercase tracking-[0.09em]";
const INPUT_CLASS =
  "superadmin-profile-input mt-1.5 min-h-11 w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition placeholder:font-normal placeholder:text-[var(--color-text-secondary)]/70 disabled:cursor-not-allowed disabled:opacity-60";

let nextRowKey = 1;
function createEmptyItem() {
  nextRowKey += 1;
  return {
    rowKey: `eq-item-${nextRowKey}`,
    equipmentId: "",
    equipmentName: "",
    requestedQuantity: "1",
    categoryName: "",
    availableStock: 0,
  };
}

function localDateValue() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function SelectField({ value, onChange, children, className = "", ...props }) {
  return (
    <span className="relative mt-1.5 block">
      <CustomSelect
        value={value}
        onChange={onChange}
        className={`superadmin-profile-input min-h-11 w-full cursor-pointer appearance-none rounded-xl border pl-3.5 pr-9 text-sm font-medium outline-none transition disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
        {...props}
      >
        {children}
      </CustomSelect>
      <ChevronDown
        size={15}
        aria-hidden="true"
        className="superadmin-icon-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
      />
    </span>
  );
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
  const portalLabel = role === "doctor"
    ? "Doctor Portal"
    : role === "superadmin"
      ? "Super Admin"
      : "Admin";
  const isEditing = Boolean(id);
  const [options, setOptions] = useState({ employee: null, departments: [], equipment: [] });
  const [form, setForm] = useState(() => ({
    department: "",
    priority: "normal",
    reason: "",
    description: "",
    requiredDate: "",
    items: [createEmptyItem()],
  }));
  const [files, setFiles] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [draggingFiles, setDraggingFiles] = useState(false);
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
          items: request.items.map((item, idx) => ({
            rowKey: `eq-existing-${item.equipmentId || idx}-${Date.now()}`,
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

  const updateItem = (index, changes) => {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => (
        itemIndex === index ? { ...item, ...changes } : item
      )),
    }));
  };

  const enterEquipmentName = (index, equipmentName) => {
    const matches = options.equipment.filter(
      (equipment) => equipment.name.trim().toLocaleLowerCase() === equipmentName.trim().toLocaleLowerCase(),
    );
    if (matches.length === 1) {
      const equipment = matches[0];
      updateItem(index, {
        equipmentId: equipment.id,
        equipmentName,
        categoryName: equipment.categoryName,
        availableStock: equipment.availableStock,
      });
      return;
    }
    updateItem(index, {
      equipmentId: "",
      equipmentName,
      categoryName: "",
      availableStock: 0,
    });
  };

  const addItem = () => {
    if (form.items.length >= 25) return;
    setForm((current) => ({ ...current, items: [...current.items, createEmptyItem()] }));
  };

  const removeItem = (index) => {
    setForm((current) => ({
      ...current,
      items: current.items.length > 1
        ? current.items.filter((_, itemIndex) => itemIndex !== index)
        : current.items,
    }));
  };

  const addSelectedFiles = (fileList) => {
    const selected = Array.from(fileList || []);
    if (!selected.length) return;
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

  const selectFiles = (event) => {
    addSelectedFiles(event.target.files);
    event.target.value = "";
  };

  const removeFile = (index) => setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index));
  const removeDocument = (index) => setDocuments((current) => current.filter((_, fileIndex) => fileIndex !== index));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    const incompleteItem = form.items.find((item) => (
      !item.equipmentName?.trim()
      || !Number.isSafeInteger(Number(item.requestedQuantity))
      || Number(item.requestedQuantity) < 1
      || (item.equipmentId && Number(item.requestedQuantity) > Number(item.availableStock))
    ));
    if (incompleteItem) {
      toast.error("Enter an equipment name and a valid quantity within available master stock.");
      return;
    }
    const itemKeys = form.items.map((item) => (
      item.equipmentId || item.equipmentName.trim().toLocaleLowerCase()
    ));
    if (new Set(itemKeys).size !== form.items.length) {
      toast.error("Each equipment name can only be added once.");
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
          equipmentId: item.equipmentId || null,
          equipmentName: item.equipmentName.trim(),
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

  const totalDocs = documents.length + files.length;

  if (loading) {
    return (
      <div role="status" aria-label="Loading equipment request form" className="space-y-5 pb-8">
        <div className="superadmin-skeleton h-32 animate-pulse rounded-3xl" />
        <div className="superadmin-skeleton h-60 animate-pulse rounded-2xl" />
        <div className="superadmin-skeleton h-56 animate-pulse rounded-2xl" />
      </div>
    );
  }

  if (error && !options.employee) {
    return (
      <div className="space-y-4 pb-8">
        <div
          role="alert"
          className="flex flex-col gap-4 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="flex items-start gap-3">
            <AlertTriangle size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              <span className="block text-sm font-extrabold">Could not open request form</span>
              <span className="mt-1 block text-xs font-medium">{error}</span>
            </span>
          </span>
          <Link
            to={basePath}
            className="superadmin-action-pill inline-flex min-h-10 shrink-0 items-center justify-center gap-2 self-start rounded-xl border px-4 text-xs font-bold transition sm:self-center"
          >
            <ArrowLeft size={15} aria-hidden="true" /> Back to Requests
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-8">
      {/* Hero Banner */}
      <section className="superadmin-profile-hero relative isolate overflow-hidden rounded-3xl border p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="superadmin-profile-hero-ring absolute -right-12 -top-24 -z-10 h-64 w-64 rounded-full border-[28px]"
        />
        <div
          aria-hidden="true"
          className="superadmin-profile-hero-glow-gold absolute -right-2 -top-14 -z-10 h-44 w-44 rounded-full blur-2xl"
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="superadmin-profile-code-icon mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-inner">
              <Wrench size={22} aria-hidden="true" />
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                {portalLabel} · Equipment Management
              </p>
              <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                {isEditing ? "Edit Equipment Request" : "Request Equipment"}
              </h2>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                Type equipment names to request. Matching Equipment Master items load their category and available stock automatically.
              </p>
            </div>
          </div>

          <Link
            to={basePath}
            className="superadmin-hero-secondary-button inline-flex min-h-11 shrink-0 items-center justify-center gap-2 self-start rounded-xl border px-4 py-2.5 text-sm font-bold transition sm:self-center"
          >
            <ArrowLeft size={16} aria-hidden="true" /> Request History
          </Link>
        </div>
      </section>

      <form onSubmit={submit} className="space-y-5">
        {error && (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3.5 text-xs font-semibold text-rose-800 sm:text-sm"
          >
            <AlertTriangle size={17} className="shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Request Details */}
        <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.2)]">
          <header className="superadmin-divider flex flex-col justify-between gap-3 border-b bg-gradient-to-r from-[var(--color-light-teal)]/55 via-white to-[var(--color-light-blue)]/45 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
                <ClipboardList size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="superadmin-heading truncate text-base font-extrabold tracking-tight sm:text-lg">
                  Request Details
                </h2>
                <p className="superadmin-text-muted truncate text-xs font-medium">
                  Specify the department, urgency level, reason, and target date for this request.
                </p>
              </div>
            </div>
            {options.employee?.name && (
              <span className="superadmin-dashboard-badge-accent self-start rounded-full border px-3 py-1 text-[11px] font-bold sm:self-center">
                Requested by {options.employee.name}
              </span>
            )}
          </header>

          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
            <label className={LABEL_CLASS}>
              Department<span className="ml-1 text-rose-600">*</span>
              <SelectField
                required
                value={form.department}
                onChange={(event) => setForm((current) => ({ ...current, department: event.target.value }))}
              >
                <option value="">Select department</option>
                {options.departments.map((department) => (
                  <option key={department} value={department}>{department}</option>
                ))}
              </SelectField>
            </label>

            <label className={LABEL_CLASS}>
              Priority<span className="ml-1 text-rose-600">*</span>
              <SelectField
                required
                value={form.priority}
                onChange={(event) => setForm((current) => ({ ...current, priority: event.target.value }))}
              >
                {PRIORITIES.map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </SelectField>
            </label>

            <label className={LABEL_CLASS}>
              Request Reason<span className="ml-1 text-rose-600">*</span>
              <SelectField
                required
                value={form.reason}
                onChange={(event) => setForm((current) => ({ ...current, reason: event.target.value }))}
              >
                <option value="">Select a reason</option>
                {REASONS.map((reason) => (
                  <option key={reason} value={reason}>{reason}</option>
                ))}
              </SelectField>
            </label>

            <label className={LABEL_CLASS}>
              Required Date<span className="ml-1 text-rose-600">*</span>
              <input
                required
                type="date"
                min={localDateValue()}
                value={form.requiredDate}
                onChange={(event) => setForm((current) => ({ ...current, requiredDate: event.target.value }))}
                className={INPUT_CLASS}
              />
            </label>

            <label className={`${LABEL_CLASS} sm:col-span-2 lg:col-span-4`}>
              <span className="flex items-center justify-between gap-2">
                <span>
                  Description<span className="ml-1 text-rose-600">*</span>
                </span>
                <span className="superadmin-text-subtle font-mono text-[10px] font-semibold normal-case tracking-normal tabular-nums">
                  {form.description.length} / 5000
                </span>
              </span>
              <textarea
                required
                minLength={1}
                maxLength={5000}
                rows={3}
                value={form.description}
                onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                placeholder="Describe the clinical need, location, and intended use..."
                className={`${INPUT_CLASS} min-h-24 resize-y`}
              />
            </label>
          </div>
        </section>

        {/* Equipment Items */}
        <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.2)]">
          <header className="superadmin-divider flex flex-col justify-between gap-3 border-b bg-gradient-to-r from-[var(--color-light-teal)]/55 via-white to-[var(--color-light-blue)]/45 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
                <Package size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="superadmin-heading truncate text-base font-extrabold tracking-tight sm:text-lg">
                  Equipment Items
                </h2>
                <p className="superadmin-text-muted truncate text-xs font-medium">
                  Select from Equipment Master suggestions or type a custom item name for admin review.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="superadmin-dashboard-badge-accent rounded-full border px-3 py-1 text-[11px] font-black tabular-nums">
                {form.items.length} / 25
              </span>
              <button
                type="button"
                onClick={addItem}
                disabled={form.items.length >= 25}
                className="superadmin-dashboard-accent-button inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus size={15} aria-hidden="true" /> Add Item
              </button>
            </div>
          </header>

          <datalist id="equipment-master-list">
            {options.equipment.map((equipment) => (
              <option key={equipment.id} value={equipment.name}>
                {equipment.categoryName || "Uncategorized"} · {equipment.availableStock ?? 0} available
              </option>
            ))}
          </datalist>

          <div className="space-y-3 p-4 sm:p-6">
            {form.items.map((item, index) => {
              const currentEquipment = options.equipment.find((equipment) => equipment.id === item.equipmentId);
              const availableStock = Number(item.availableStock ?? currentEquipment?.availableStock ?? 0);
              const hasName = Boolean(item.equipmentName?.trim());
              const isMatched = Boolean(item.equipmentId);
              const categoryLabel = item.categoryName || currentEquipment?.categoryName || "Uncategorized";
              const outOfStock = isMatched && availableStock <= 0;

              return (
                <article
                  key={item.rowKey || `eq-item-${index}`}
                  className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)]/75 p-4 transition hover:border-[var(--color-primary)]/35"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)]/80 pb-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-0.5 font-mono text-[10px] font-black">
                        Item #{index + 1}
                      </span>
                      {hasName && isMatched && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${
                            outOfStock ? "superadmin-badge-danger" : "superadmin-badge-success"
                          }`}
                        >
                          <CheckCircle2 size={12} aria-hidden="true" />
                          {categoryLabel} · {availableStock} available
                        </span>
                      )}
                      {hasName && !isMatched && (
                        <span className="superadmin-badge-warning inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold">
                          <AlertTriangle size={12} aria-hidden="true" />
                          No master match · Admin review required
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(index)}
                      disabled={form.items.length === 1}
                      aria-label={`Remove equipment item ${index + 1}`}
                      title={form.items.length === 1 ? "At least one item is required" : "Remove item"}
                      className="superadmin-shop-icon-btn-rose cursor-pointer rounded-lg p-1.5 transition disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
                    <label className={LABEL_CLASS}>
                      Equipment Name<span className="ml-1 text-rose-600">*</span>
                      <input
                        required
                        type="text"
                        list="equipment-master-list"
                        maxLength={255}
                        value={item.equipmentName || ""}
                        onChange={(event) => enterEquipmentName(index, event.target.value)}
                        placeholder="Type or choose an equipment name..."
                        className={INPUT_CLASS}
                      />
                    </label>

                    <label className={LABEL_CLASS}>
                      Requested Quantity<span className="ml-1 text-rose-600">*</span>
                      <input
                        required
                        type="number"
                        min="1"
                        max={isMatched ? availableStock : 100000}
                        value={item.requestedQuantity}
                        onChange={(event) => updateItem(index, { requestedQuantity: event.target.value })}
                        className={`${INPUT_CLASS} tabular-nums`}
                      />
                    </label>
                  </div>

                  {hasName && !isMatched && (
                    <p className="mt-2 text-xs font-medium text-amber-700">
                      This item is not yet linked to an active Equipment Master record. Admin must add or activate it before approval and issuance.
                    </p>
                  )}
                  {outOfStock && (
                    <p className="mt-2 text-xs font-semibold text-rose-700">
                      This master item currently has 0 available stock.
                    </p>
                  )}
                </article>
              );
            })}

            {options.equipment.length === 0 && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  No active Equipment Master items are currently available. You can still type an item name for admin review; it cannot be approved or issued until matched to an active master item.
                </span>
              </div>
            )}
          </div>
        </section>

        {/* Supporting Documents */}
        <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.2)]">
          <header className="superadmin-divider flex flex-col justify-between gap-3 border-b bg-gradient-to-r from-[var(--color-light-teal)]/55 via-white to-[var(--color-light-blue)]/45 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
                <UploadCloud size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="superadmin-heading truncate text-base font-extrabold tracking-tight sm:text-lg">
                  Supporting Documents
                </h2>
                <p className="superadmin-text-muted truncate text-xs font-medium">
                  Optional: upload up to 10 images or PDF files (max 10 MB each).
                </p>
              </div>
            </div>
            <span className="superadmin-dashboard-badge-accent self-start rounded-full border px-3 py-1 text-[11px] font-black tabular-nums sm:self-center">
              {totalDocs} / 10 files
            </span>
          </header>

          <div className="space-y-4 p-5 sm:p-6">
            <label
              onDragOver={(event) => {
                event.preventDefault();
                setDraggingFiles(true);
              }}
              onDragLeave={() => setDraggingFiles(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDraggingFiles(false);
                addSelectedFiles(event.dataTransfer.files);
              }}
              className={`flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition ${
                draggingFiles
                  ? "border-[var(--color-primary)] bg-[var(--color-light-teal)]/60"
                  : "border-[var(--color-border)] bg-[var(--color-background)]/75 hover:border-[var(--color-primary)] hover:bg-[var(--color-light-teal)]/35"
              }`}
            >
              <span className="superadmin-empty-icon flex h-12 w-12 items-center justify-center rounded-2xl">
                <UploadCloud size={22} aria-hidden="true" />
              </span>
              <span className="superadmin-heading text-sm font-extrabold">
                Drop files here or click to browse
              </span>
              <span className="superadmin-text-muted text-xs font-medium">
                JPG, PNG, GIF, WEBP, or PDF · up to 10 MB each
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp,application/pdf"
                multiple
                onChange={selectFiles}
                className="sr-only"
              />
            </label>

            {totalDocs > 0 && (
              <ul className="grid gap-2.5 sm:grid-cols-2">
                {documents.map((document, index) => (
                  <li
                    key={document}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5"
                  >
                    <a
                      href={resolveMediaUrl(document)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex min-w-0 items-center gap-2.5 text-xs font-bold text-[var(--color-primary-dark)] hover:underline"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--color-light-teal)] text-[var(--color-primary-dark)]">
                        <FileText size={15} aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate">{document.split("/").pop()}</span>
                        <span className="superadmin-text-muted block text-[10px] font-semibold">Saved attachment</span>
                      </span>
                    </a>
                    <button
                      type="button"
                      onClick={() => removeDocument(index)}
                      aria-label={`Remove ${document.split("/").pop()}`}
                      className="superadmin-shop-icon-btn-rose shrink-0 cursor-pointer rounded-lg p-1.5 transition"
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </li>
                ))}

                {files.map((file, index) => (
                  <li
                    key={`${file.name}-${file.lastModified}-${index}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--color-light-blue)] text-[var(--color-accent-dark)]">
                        <FileText size={15} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="superadmin-heading truncate text-xs font-bold">{file.name}</p>
                        <p className="superadmin-text-muted text-[10px] font-semibold tabular-nums">
                          {formatFileSize(file.size)} · Ready to upload
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(index)}
                      aria-label={`Remove ${file.name}`}
                      className="superadmin-shop-icon-btn-rose shrink-0 cursor-pointer rounded-lg p-1.5 transition"
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Action Footer */}
        <footer className="superadmin-dashboard-section flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="superadmin-text-muted text-xs font-semibold tabular-nums">
            {form.items.length} item{form.items.length === 1 ? "" : "s"}
            {" · "}
            {totalDocs} supporting document{totalDocs === 1 ? "" : "s"}
          </p>
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <Link
              to={basePath}
              className="superadmin-action-pill inline-flex min-h-11 items-center justify-center rounded-xl border px-5 text-sm font-bold transition"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="superadmin-dashboard-accent-button inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-6 text-sm font-extrabold transition hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-50 disabled:hover:translate-y-0"
            >
              {saving ? (
                <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
              ) : isEditing ? (
                <Save size={16} aria-hidden="true" />
              ) : (
                <Send size={16} aria-hidden="true" />
              )}
              {saving ? "Submitting..." : isEditing ? "Save Changes" : "Submit Request"}
            </button>
          </div>
        </footer>
      </form>
    </div>
  );
}
