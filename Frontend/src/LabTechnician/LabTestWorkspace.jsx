import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  ClipboardList,
  Clock3,
  Droplets,
  Eye,
  FileCheck2,
  FileUp,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { Link } from "react-router-dom";
import api from "../api";
import FormModal from "../Pharmacist/FormModal";
import {
  CollectSampleModal,
  HandoverReportModal,
  LabPaymentModal,
} from "./LabWorkflowModals";
import {
  createDiagnosticDetails,
  createDiagnosticPaymentDetails,
  formatDiagnosticDetails,
  getDiagnosticKind,
  getDiagnosticLabel,
  parseDiagnosticSummary,
} from "./diagnosticWorkflowUtils";
import DiagnosticAcquisitionFields from "./DiagnosticAcquisitionFields";
import DiagnosticPaymentFields from "./DiagnosticPaymentFields";
import {
  CustomFilterSelect,
  GlassMetric,
  PageSizePicker,
} from "../Pharmacist/Medicine/CatalogueUI";

const STATUS_BADGE_MAP = {
  completed: { label: "Completed", className: "bg-[#e0f7ee] text-[#0f7a4f]", dot: "bg-[#00A99D]" },
  "report uploaded": { label: "Report Uploaded", className: "bg-[#e0f7ee] text-[#0f7a4f]", dot: "bg-[#00877F]" },
  "reviewed by doctor": { label: "Reviewed", className: "bg-[#e0f7ee] text-[#0f7a4f]", dot: "bg-[#16a36a]" },
  "handed over": { label: "Handed Over", className: "bg-[#e0f7ee] text-[#0f7a4f]", dot: "bg-[#00877F]" },
  in_progress: { label: "In Progress", className: "bg-[#e3f5fc] text-[#087EBD]", dot: "bg-[#087EBD]" },
  processing: { label: "Processing", className: "bg-[#e3f5fc] text-[#087EBD]", dot: "bg-[#087EBD]" },
  "sample collected": { label: "Sample Collected", className: "bg-[#e3f5fc] text-[#087EBD]", dot: "bg-[#087EBD]" },
  accepted: { label: "Accepted", className: "bg-[#e3f5fc] text-[#087EBD]", dot: "bg-[#087EBD]" },
  pending: { label: "Pending", className: "bg-[#eaf1fa] text-[#082B59]", dot: "bg-[#082B59]" },
  assigned: { label: "Assigned", className: "bg-[#eaf1fa] text-[#082B59]", dot: "bg-[#082B59]" },
  rejected: { label: "Rejected", className: "bg-rose-50 text-rose-700", dot: "bg-rose-500" },
  cancelled: { label: "Cancelled", className: "bg-slate-100 text-slate-600", dot: "bg-slate-400" },
};

function StatusBadge({ status }) {
  const key = String(status || "pending").toLowerCase();
  const style = STATUS_BADGE_MAP[key] || {
    label: status || "Pending",
    className: "bg-[#eaf1fa] text-[#082B59]",
    dot: "bg-[#082B59]",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold ${style.className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function nowLocalInput() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
}

function DetailField({ label, value, className = "" }) {
  return (
    <div className={`rounded-xl border border-[#082B59]/10 bg-white/90 p-3.5 ${className}`}>
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-1 whitespace-pre-wrap break-words text-xs font-semibold text-[#082B59]">
        {value === null || value === undefined || value === "" ? "—" : value}
      </p>
    </div>
  );
}

export default function LabTestWorkspace({
  sectionLabel,
  title,
  subtitle,
  icon: Icon,
  addButtonLabel,
  collectSampleButtonLabel,
  codeLabel = "Test ID",
  specimenLabel = "Test Name",
  sampleType = "",
  showHero = false,
}) {
  const [doctorRequests, setDoctorRequests] = useState([]);
  const [localRecords, setLocalRecords] = useState([]);
  const [backendTests, setBackendTests] = useState([]);
  const [hospitalPatients, setHospitalPatients] = useState([]);
  const [hospitalDoctors, setHospitalDoctors] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [selectedDoctorId, setSelectedDoctorId] = useState("");
  const [hospitalOptionsError, setHospitalOptionsError] = useState("");
  const [catalogTypeLoaded, setCatalogTypeLoaded] = useState("");
  const [catalogError, setCatalogError] = useState(null);
  const [loadingRequests, setLoadingRequests] = useState(Boolean(sampleType));
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [viewingRecord, setViewingRecord] = useState(null);
  const [collectingRecord, setCollectingRecord] = useState(null);
  const [handoverRecord, setHandoverRecord] = useState(null);
  const [uploadingRecord, setUploadingRecord] = useState(null);
  const [paymentGate, setPaymentGate] = useState(null);
  const paymentSubmittedRef = useRef(false);
  const [reportFile, setReportFile] = useState(null);
  const [reportSummary, setReportSummary] = useState("");
  const [diagnosticDetails, setDiagnosticDetails] = useState(createDiagnosticDetails(null));
  const [diagnosticPayment, setDiagnosticPayment] = useState(createDiagnosticPaymentDetails(null));
  const [resultDate, setResultDate] = useState(nowLocalInput());
  const [savingReport, setSavingReport] = useState(false);
  const [updatingRecordId, setUpdatingRecordId] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [form, setForm] = useState({
    patientId: "",
    patientName: "",
    doctorId: "",
    doctorName: "",
    parameter: "",
    notes: "",
  });
  const resolvedOptions = useMemo(() => backendTests.map((test) => ({
    ...test,
    label: [
      test.testName,
      test.shortForm && `(${test.shortForm})`,
    ].filter(Boolean).join(" · "),
  })), [backendTests]);
  const selectedCatalogTest = resolvedOptions.find((test) => test.testName === form.parameter)
    || resolvedOptions[0]
    || null;
  const selectedTestName = selectedCatalogTest?.testName || "";
  const loadingCatalog = Boolean(sampleType && catalogTypeLoaded !== sampleType);
  const catalogErrorMessage = catalogError?.sampleType === sampleType ? catalogError.message : "";
  const diagnosticKind = getDiagnosticKind(sampleType);
  const diagnosticLabel = getDiagnosticLabel(diagnosticKind);
  const viewingDiagnosticKind = getDiagnosticKind(viewingRecord?.sampleType);
  const viewingDiagnosticDetails = parseDiagnosticSummary(
    viewingRecord?.resultSummary || viewingRecord?.sampleResultSummary,
  );

  useEffect(() => {
    if (!sampleType) return undefined;
    const controller = new AbortController();
    api.get("/lab-tests/catalog", {
      params: { testType: sampleType },
      signal: controller.signal,
    })
      .then(({ data }) => {
        if (!Array.isArray(data?.tests)) {
          throw new TypeError("Lab test catalog response is invalid.");
        }
        setBackendTests(data.tests);
        setCatalogError(null);
        setCatalogTypeLoaded(sampleType);
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setBackendTests([]);
        setCatalogError({
          sampleType,
          message: requestError.response?.data?.message || "Could not load backend lab tests.",
        });
        setCatalogTypeLoaded(sampleType);
      });
    return () => controller.abort();
  }, [sampleType]);

  useEffect(() => {
    if (!isAddOpen) return undefined;
    const controller = new AbortController();
    Promise.all([
      api.get("/lab-tests/hospital/patients", { signal: controller.signal }),
      api.get("/lab-tests/hospital/doctors", { signal: controller.signal }),
    ])
      .then(([patientResponse, doctorResponse]) => {
        if (!Array.isArray(patientResponse.data?.patients) || !Array.isArray(doctorResponse.data?.doctors)) {
          throw new TypeError("Hospital patient/doctor response is invalid.");
        }
        setHospitalPatients(patientResponse.data.patients);
        setHospitalDoctors(doctorResponse.data.doctors);
        setHospitalOptionsError("");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        console.error("Could not load hospital patient/doctor options:", requestError);
        setHospitalOptionsError(requestError.response?.data?.message || "Could not load hospital patients and doctors.");
      });
    return () => controller.abort();
  }, [isAddOpen]);

  useEffect(() => {
    if (!sampleType) return undefined;
    let active = true;
    api.get("/lab-tests/employee/assigned", {
      params: { sampleType, page: 1, pageSize: 100 },
    })
      .then(({ data }) => {
        if (!active) return;
        const rows = Array.isArray(data?.assignments) ? data.assignments : [];
        const mapped = rows.map((item) => ({
          ...item,
          id: `req-${item.id}`,
          itemId: item.id,
          code: `REQ-${String(item.id).padStart(4, "0")}`,
          patientId: item.patientId || "—",
          patientName: [item.patientFirstName, item.patientLastName].filter(Boolean).join(" ") || "Patient",
          doctorId: item.doctorId || "—",
          doctorName: item.doctorName || "—",
          parameter: item.testName || title,
          notes: item.additionalNotes || item.instructions || "",
          resultSummary: item.reportSummary || item.sampleResultSummary || "",
          status: item.handoverStatus === "Handed Over"
            ? "Handed Over"
            : item.status || "Assigned",
          priority: item.priority || "Normal",
          requestedAt: formatDate(item.assignedAt || item.dueDate),
          source: "doctor",
        }));
        setDoctorRequests(mapped);
      })
      .catch(() => {
        if (active) setDoctorRequests([]);
      })
      .finally(() => {
        if (active) setLoadingRequests(false);
      });
    return () => {
      active = false;
    };
  }, [sampleType, title, refreshTick]);

  const groupedDoctorRequests = useMemo(() => {
    if (String(sampleType).toLowerCase() !== "blood") return doctorRequests;

    const statusRank = {
      Assigned: 0,
      Accepted: 1,
      "Sample Collected": 2,
      Processing: 3,
      Completed: 4,
      "Report Uploaded": 5,
      "Reviewed by Doctor": 6,
      Rejected: 7,
      Cancelled: 8,
    };
    const groups = new Map();

    doctorRequests.forEach((item) => {
      const patientKey = String(item.patientId || "").trim().toLowerCase();
      if (!patientKey || patientKey === "—") return groups.set(item.id, [item]);
      if (!groups.has(patientKey)) groups.set(patientKey, []);
      groups.get(patientKey).push(item);
    });

    return Array.from(groups.values()).flatMap((items) => {
      if (items.length === 1) return [{ ...items[0], itemIds: [items[0].itemId] }];
      const first = items[0];
      const testFees = items.map((item) => ({
        itemId: item.itemId,
        amount: item.testFee === null || item.testFee === undefined ? null : Number(item.testFee),
      }));
      const hasCompleteTestFees = testFees.every((testFee) =>
        testFee.amount !== null && Number.isFinite(testFee.amount)
      );
      const totalTestFee = hasCompleteTestFees
        ? testFees.reduce((total, testFee) => total + Math.round(testFee.amount * 100), 0) / 100
        : null;
      const earliestStatus = items
        .map((item) => item.status)
        .reduce((earliest, status) =>
          (statusRank[status] ?? 99) < (statusRank[earliest] ?? 99) ? status : earliest,
        );
      return [{
        ...first,
        id: `blood-patient-${first.patientId}`,
        code: `BLD-${String(first.itemId).padStart(4, "0")}`,
        itemId: first.itemId,
        itemIds: items.map((item) => item.itemId),
        testFees,
        testFee: totalTestFee,
        parameter: items.map((item) => item.parameter).filter(Boolean).join(", "),
        status: earliestStatus,
        requestedAt: items
          .map((item) => item.requestedAt)
          .find(Boolean) || first.requestedAt,
        groupedTests: items.map((item) => ({
          itemId: item.itemId,
          code: item.code,
          name: item.parameter,
          reportId: item.reportId,
          reportUploadedAt: item.reportUploadedAt,
          status: item.status,
          priority: item.priority,
          department: item.department,
          dueDate: item.dueDate,
          requestedAt: item.requestedAt,
          containerId: item.containerId,
          containerType: item.containerType,
          sampleVolumeMl: item.sampleVolumeMl,
          collectedAt: item.collectedAt,
          resultDate: item.resultDate,
          resultSummary: item.resultSummary || item.sampleResultSummary,
          doctorReviewStatus: item.doctorReviewStatus,
          doctorComments: item.doctorComments,
          storageLocation: item.storageLocation,
          collectionSite: item.collectionSite,
          reportAmount: item.reportAmount,
          paymentStatus: item.paymentStatus,
          amountPaid: item.amountPaid,
          paymentMethod: item.paymentMethod,
          paymentReference: item.paymentReference,
          paymentDate: item.paymentDate,
          handoverStatus: item.handoverStatus,
          handedOverAt: item.handedOverAt,
          handoverMode: item.handoverMode,
          receivedByName: item.receivedByName,
          receivedByRelation: item.receivedByRelation,
          receivedByMobile: item.receivedByMobile,
        })),
      }];
    });
  }, [doctorRequests, sampleType]);

  const records = useMemo(
    () => [...groupedDoctorRequests, ...localRecords],
    [groupedDoctorRequests, localRecords],
  );

  const filteredRecords = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return records.filter((item) => {
      const matchesQuery = !normalized || [
        item.code,
        item.patientName,
        item.patientId,
        item.doctorId,
        item.doctorName,
        item.parameter,
      ].some((value) => String(value || "").toLowerCase().includes(normalized));
      const key = String(item.status || "").toLowerCase();
      const matchesStatus = statusFilter === "all"
        || (statusFilter === "pending" && ["pending", "assigned"].includes(key))
        || (statusFilter === "in_progress" && ["in_progress", "accepted", "sample collected", "processing"].includes(key))
        || (statusFilter === "completed" && ["completed", "report uploaded", "reviewed by doctor"].includes(key));
      return matchesQuery && matchesStatus;
    });
  }, [query, records, statusFilter]);

  const completedCount = records.filter((item) =>
    ["completed", "report uploaded", "reviewed by doctor"].includes(String(item.status || "").toLowerCase()),
  ).length;
  const inProgressCount = records.filter((item) =>
    ["in_progress", "accepted", "sample collected", "processing"].includes(String(item.status || "").toLowerCase()),
  ).length;
  const pendingCount = records.filter((item) =>
    ["pending", "assigned"].includes(String(item.status || "").toLowerCase()),
  ).length;

  const pageCount = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const pageRecords = filteredRecords.slice((safePage - 1) * pageSize, safePage * pageSize);
  const firstRecord = filteredRecords.length ? (safePage - 1) * pageSize + 1 : 0;
  const lastRecord = Math.min(safePage * pageSize, filteredRecords.length);

  const openAddModal = () => {
    setSelectedPatientId("");
    setSelectedDoctorId("");
    setForm({
      patientId: "",
      patientName: "",
      doctorId: "",
      doctorName: "",
      parameter: resolvedOptions[0]?.testName || "",
      notes: "",
    });
    setIsAddOpen(true);
  };

  const chooseHospitalPatient = (patientId) => {
    setSelectedPatientId(patientId);
    const patient = hospitalPatients.find((option) => String(option.id) === patientId);
    if (!patient) {
      setSelectedDoctorId("");
      setForm((current) => ({
        ...current,
        patientId: "",
        patientName: "",
        doctorId: "",
        doctorName: "",
      }));
      return;
    }
    const patientName = [patient.firstName, patient.middleName, patient.lastName]
      .filter(Boolean)
      .join(" ");
    const doctor = hospitalDoctors.find(
      (option) => String(option.id) === String(patient.doctorId || ""),
    );
    setSelectedDoctorId(doctor ? String(doctor.id) : "");
    setForm((current) => ({
      ...current,
      patientId: patient.patientId || patient.patientUuid || "",
      patientName,
      doctorId: doctor?.id || patient.doctorId || "",
      doctorName: doctor?.name || patient.doctorName || "",
    }));
  };

  const chooseHospitalDoctor = (doctorId) => {
    setSelectedDoctorId(doctorId);
    const doctor = hospitalDoctors.find((option) => String(option.id) === doctorId);
    setForm((current) => ({
      ...current,
      doctorId: doctor?.id || "",
      doctorName: doctor?.name || "",
    }));
  };

  const handleCreateDraft = (event) => {
    event.preventDefault();
    if (!selectedCatalogTest) {
      toast.error("Select a test from the backend catalog.");
      return;
    }
    const nextNumber = String(localRecords.length + 1).padStart(4, "0");
    const prefix = title.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "LAB";
    const nextRecord = {
      id: `local-${Date.now()}`,
      code: `${prefix}-${nextNumber}`,
      patientName: form.patientName.trim(),
      patientId: form.patientId.trim() || "—",
      doctorId: form.doctorId.trim() || "—",
      doctorName: form.doctorName.trim() || "—",
      sampleType,
      parameter: selectedCatalogTest.testName,
      testCode: selectedCatalogTest.testCode,
      shortForm: selectedCatalogTest.shortForm,
      serialNumber: selectedCatalogTest.serialNumber,
      notes: form.notes.trim(),
      status: "pending",
      requestedAt: new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
      source: "manual",
    };

    setLocalRecords((current) => [nextRecord, ...current]);
    setIsAddOpen(false);
    setCurrentPage(1);
  };

  const openReportUpload = (record, paymentApproved = false) => {
    if (!diagnosticKind && !paymentApproved) {
      const itemIds = record.itemIds?.length ? record.itemIds : [record.itemId];
      const unpaidItems = itemIds.map((itemId, index) => {
        const groupedTest = record.groupedTests?.[index];
        return {
          id: itemId,
          testName: groupedTest?.name || record.parameter,
          containerId: groupedTest?.containerId || record.containerId,
          reportAmount: groupedTest ? groupedTest.reportAmount : record.reportAmount,
          paymentStatus: groupedTest ? groupedTest.paymentStatus : record.paymentStatus,
          amountPaid: groupedTest ? groupedTest.amountPaid : record.amountPaid,
        };
      }).filter((item) => item.paymentStatus !== "Paid");
      if (unpaidItems.length) {
        setPaymentGate({ record, unpaidItems, index: 0 });
        return;
      }
    }
    setUploadingRecord(record);
    setReportFile(null);
    setReportSummary("");
    const details = createDiagnosticDetails(record);
    setDiagnosticDetails({
      ...details,
      diagnosticTiming: diagnosticKind
        ? (details.diagnosticTiming || nowLocalInput())
        : details.diagnosticTiming,
    });
    setDiagnosticPayment(createDiagnosticPaymentDetails(record));
    setResultDate(nowLocalInput());
  };

  const paymentGateSaved = (sampleRecord) => {
    if (!paymentGate) return;
    paymentSubmittedRef.current = true;
    const paid = sampleRecord?.paymentStatus === "Paid";
    if (!paid) {
      setPaymentGate((current) => current ? { ...current } : current);
      return;
    }
    const nextIndex = paymentGate.index + 1;
    if (nextIndex < paymentGate.unpaidItems.length) {
      setPaymentGate({ ...paymentGate, index: nextIndex });
      return;
    }
    const record = paymentGate.record;
    setPaymentGate(null);
    setLoadingRequests(true);
    setRefreshTick((tick) => tick + 1);
    openReportUpload(record, true);
  };

  const updateDiagnosticStatus = async (record, status) => {
    setUpdatingRecordId(record.id);
    try {
      await api.put(`/lab-tests/${record.itemId}/status`, { status });
      toast.success(`${record.parameter} ${status.toLowerCase()}.`);
      setLoadingRequests(true);
      setRefreshTick((tick) => tick + 1);
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || "Could not update the diagnostic status.");
    } finally {
      setUpdatingRecordId(null);
    }
  };

  const updateBloodStatus = async (record, status) => {
    const itemIds = record.itemIds?.length ? record.itemIds : [record.itemId];
    setUpdatingRecordId(record.id);
    try {
      for (const itemId of itemIds) {
        await api.put(`/lab-tests/${itemId}/status`, { status });
      }
      toast.success(itemIds.length > 1
        ? `${itemIds.length} blood tests ${status.toLowerCase()}.`
        : `${record.parameter} ${status.toLowerCase()}.`);
      setLoadingRequests(true);
      setRefreshTick((tick) => tick + 1);
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || "Could not update the blood test status.");
    } finally {
      setUpdatingRecordId(null);
    }
  };

  const uploadPdfReport = async (event) => {
    event.preventDefault();
    if (!uploadingRecord || !reportFile) {
      toast.error("Choose a PDF report to upload.");
      return;
    }
    const formData = new FormData();
    formData.append("report", reportFile);
    const acquisitionSummary = formatDiagnosticDetails(diagnosticKind, diagnosticDetails);
    formData.append("resultSummary", [acquisitionSummary, reportSummary.trim()].filter(Boolean).join("\n\n"));
    formData.append("resultDate", resultDate);
    const itemIds = uploadingRecord.itemIds?.length
      ? uploadingRecord.itemIds
      : [uploadingRecord.itemId];
    if (diagnosticKind) {
      formData.append("reportAmount", diagnosticPayment.reportAmount);
      formData.append("amountPaid", diagnosticPayment.amountPaid);
      formData.append("paymentMethod", diagnosticPayment.paymentMethod);
      formData.append("paymentReference", diagnosticPayment.paymentReference);
    } else {
      formData.append("itemIds", JSON.stringify(itemIds));
    }
    setSavingReport(true);
    try {
      const reportUrl = diagnosticKind
        ? `/lab-tests/${uploadingRecord.itemId}/report`
        : "/lab-tests/report-group";
      await api.post(reportUrl, formData);
      toast.success("PDF report uploaded securely.");
      const handoverItemIds = uploadingRecord.itemIds?.length
        ? uploadingRecord.itemIds
        : [uploadingRecord.itemId];
      setHandoverRecord({
        ...uploadingRecord,
        id: handoverItemIds[0],
        itemIds: handoverItemIds,
      });
      setUploadingRecord(null);
      setLoadingRequests(true);
      setRefreshTick((tick) => tick + 1);
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || "Could not upload the PDF report.");
    } finally {
      setSavingReport(false);
    }
  };

  const renderDiagnosticAction = (record) => {
    const status = String(record.status || "").toLowerCase();
    const nextAction = status === "assigned"
      ? { label: "Accept Assignment", status: "Accepted" }
      : ["accepted", "sample collected"].includes(status)
        ? { label: `Start ${diagnosticLabel}`, status: "Processing" }
        : status === "processing"
          ? { label: `Complete ${diagnosticLabel}`, status: "Completed" }
          : null;
    if (!nextAction) return null;

    return (
      <button
        aria-label={`${nextAction.label} for ${record.code}`}
        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-[#087EBD] bg-white px-2 text-[10px] font-semibold text-[#087EBD] transition hover:bg-[#087EBD] hover:text-white disabled:cursor-wait disabled:opacity-50"
        disabled={updatingRecordId === record.id}
        onClick={() => void updateDiagnosticStatus(record, nextAction.status)}
        title={nextAction.label}
        type="button"
      >
        <CheckCircle2 className="h-3.5 w-3.5" />
        {updatingRecordId === record.id ? "Updating…" : nextAction.label}
      </button>
    );
  };

  const renderBloodAction = (record) => {
    if (record.handoverStatus === "Handed Over") return null;
    const status = String(record.status || "").toLowerCase();
    const nextAction = status === "assigned"
      ? { label: "Accept Assignment", status: "Accepted" }
      : status === "accepted"
        ? { label: "Collect Sample", action: "collect" }
        : status === "sample collected"
          ? { label: "Start Processing", status: "Processing" }
          : status === "processing"
            ? { label: "Complete Test", status: "Completed" }
            : status === "completed"
              ? { label: "Upload PDF Report", action: "upload" }
              : ["report uploaded", "reviewed by doctor"].includes(status)
                ? { label: "Hand Over Report", action: "handover" }
                : null;
    if (!nextAction) return null;

    const onClick = () => {
      if (nextAction.action === "collect") {
        setCollectingRecord({ ...record, id: record.itemId });
      } else if (nextAction.action === "upload") {
        openReportUpload(record);
      } else if (nextAction.action === "handover") {
        setHandoverRecord({ ...record, id: record.itemId });
      } else {
        void updateBloodStatus(record, nextAction.status);
      }
    };

    return (
      <button
        aria-label={`${nextAction.label} for ${record.code}`}
        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-[#087EBD] bg-white px-2 text-[10px] font-semibold text-[#087EBD] transition hover:bg-[#087EBD] hover:text-white disabled:cursor-wait disabled:opacity-50"
        disabled={updatingRecordId === record.id}
        onClick={onClick}
        title={nextAction.label}
        type="button"
      >
        <CheckCircle2 className="h-3.5 w-3.5" />
        {updatingRecordId === record.id ? "Updating…" : nextAction.label}
      </button>
    );
  };

  return (
    <div className="animate-in fade-in space-y-5">
      {showHero && (
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#08243e] via-[#0b4961] to-[#00877f] px-6 py-7 text-white shadow-xl shadow-teal-950/10">
          <div className="absolute -right-12 -top-16 h-44 w-44 rounded-full border border-white/10 bg-white/5" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/70">{sectionLabel} workspace</p>
              <h1 className="mt-2 text-2xl font-black sm:text-3xl">{title}</h1>
              <p className="mt-2 max-w-2xl text-sm text-white/75">{subtitle}</p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-bold">
              <Icon className="h-4 w-4" /> {sectionLabel}
            </span>
          </div>
        </section>
      )}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassMetric
          icon={ClipboardList}
          label={`Total ${title}`}
          tone="teal"
          trend={loadingCatalog ? "Loading test catalog" : `${resolvedOptions.length} configured tests`}
          value={records.length}
        />
        <GlassMetric
          icon={Clock3}
          label="Pending"
          tone="blue"
          trend="Awaiting processing"
          value={pendingCount}
        />
        <GlassMetric
          icon={Activity}
          label="In Progress"
          tone="cyan"
          trend="Currently being processed"
          value={inProgressCount}
        />
        <GlassMetric
          icon={CheckCircle2}
          label="Completed"
          tone="navyTeal"
          trend="Reports ready"
          value={completedCount}
        />
      </section>

      <section
        className="relative z-20 rounded-[20px] border border-white/90 p-4 ring-1 ring-[#00877F]/15 backdrop-blur-md sm:p-5"
        style={{
          background: "linear-gradient(135deg, rgba(232,241,252,0.48) 0%, rgba(255,255,255,0.97) 50%, rgba(215,245,240,0.58) 100%)",
          boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 6px 18px -10px rgba(0, 135, 127, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
            <label className="flex h-10 w-full min-w-[220px] items-center gap-2.5 rounded-full border border-slate-200/80 bg-white/95 px-4 shadow-[0_2px_8px_-4px_rgba(8,43,89,0.09)] transition focus-within:border-[#00877F] focus-within:ring-4 focus-within:ring-[#00A99D]/15 sm:w-72">
              <Search className="h-4 w-4 shrink-0 text-[#00877F]" strokeWidth={2} />
              <input
                aria-label={`Search ${title}`}
                className="w-full bg-transparent text-xs font-medium text-slate-700 outline-none placeholder:text-slate-400"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search ID, patient, doctor, test..."
                value={query}
              />
              {query && (
                <button
                  aria-label="Clear search"
                  className="cursor-pointer text-slate-400 hover:text-[#082B59]"
                  onClick={() => {
                    setQuery("");
                    setCurrentPage(1);
                  }}
                  type="button"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </label>

            <CustomFilterSelect
              icon={Activity}
              label="Status"
              onChange={(nextValue) => {
                setStatusFilter(nextValue);
                setCurrentPage(1);
              }}
              options={[
                { value: "all", label: "All Status" },
                { value: "pending", label: "Pending / Assigned" },
                { value: "in_progress", label: "In Progress" },
                { value: "completed", label: "Completed" },
              ]}
              value={statusFilter}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sampleType && (
              <button
                className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#082B59]/25 bg-white px-4 text-xs font-semibold text-[#082B59] transition hover:bg-[#eef4fb]"
                onClick={() => {
                  setLoadingRequests(true);
                  setRefreshTick((t) => t + 1);
                }}
                type="button"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingRequests ? "animate-spin" : ""}`} />
                Refresh
              </button>
            )}
            <button
              className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-5 text-xs font-semibold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389]"
              onClick={openAddModal}
              type="button"
            >
              <Plus className="h-4 w-4" strokeWidth={2.2} />
              {addButtonLabel}
            </button>
          </div>
        </div>
      </section>

      <section
        className="relative z-10 rounded-[20px] border border-white/90 bg-white/95 ring-1 ring-[#00877F]/15 backdrop-blur-md"
        style={{
          boxShadow: "0 14px 32px -20px rgba(8, 43, 89, 0.18), 0 4px 14px -6px rgba(0, 135, 127, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
        }}
      >
        <div className="flex flex-col justify-between gap-3 rounded-t-[20px] px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/90 bg-gradient-to-br from-[#dcf6f2] to-[#bcece5] text-[#007a73] shadow-[0_6px_12px_-6px_rgba(0,135,127,0.35)]">
              <Icon className="h-5 w-5" strokeWidth={2} />
            </span>
            <div>
              <div className="flex flex-wrap items-baseline gap-2">
                <h3 className="text-[15px] font-bold tracking-tight text-[#082B59]">{title} Records</h3>
                <span className="text-xs font-medium text-slate-500">({filteredRecords.length} records)</span>
              </div>
              <p className="text-[11px] text-slate-500">{subtitle}</p>
            </div>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#087EBD]/25 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#082B59]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#087EBD]" />
            {sectionLabel}
          </span>
        </div>

        <div className="px-4 pb-4 sm:px-5">
          <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-[0_6px_18px_-14px_rgba(8,43,89,0.22)]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] border-separate border-spacing-0 text-left">
                <thead className="bg-[#082B59]">
                  <tr>
                    {[
                      { label: codeLabel, sortable: true },
                      { label: "Patient ID", sortable: true },
                      { label: "Patient Name", sortable: true },
                      { label: "Doctor ID", sortable: false },
                      { label: "Doctor Name", sortable: false },
                      { label: specimenLabel, sortable: false },
                      { label: "Date", sortable: true },
                      { label: "Status", sortable: false },
                      { label: "Action", sortable: false },
                    ].map(({ label, sortable }) => (
                      <th
                        className="whitespace-nowrap border-b-[3px] border-[#00A99D] px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.07em] text-white first:rounded-tl-2xl last:rounded-tr-2xl sm:px-4"
                        key={label}
                      >
                        <span className="inline-flex items-center gap-1">
                          {label}
                          {sortable && <ChevronsUpDown className="h-3 w-3 text-[#5FE3D4]" strokeWidth={2} />}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pageRecords.map((record) => (
                    <tr className="group transition hover:bg-[#f2f6fb]" key={record.id}>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 font-mono text-[11px] font-bold text-[#00877F] group-last:border-b-0">
                        {record.code}
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 font-mono text-[11px] font-semibold text-[#082B59] group-last:border-b-0">
                        {record.patientId}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-3.5 text-xs font-bold text-[#082B59] group-last:border-b-0">
                        {record.patientName}
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 font-mono text-[11px] text-slate-600 group-last:border-b-0">
                        {record.doctorId}
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs font-medium text-slate-700 group-last:border-b-0">
                        {record.doctorName}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-3.5 text-xs font-semibold text-[#00877F] group-last:border-b-0">
                        {record.parameter}
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 text-xs text-slate-600 group-last:border-b-0">
                        {record.requestedAt}
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0">
                        <StatusBadge status={record.status} />
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3.5 group-last:border-b-0">
                        <div className="flex items-center gap-1.5">
                          <button
                            aria-label={`View ${record.code}`}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#00877F] bg-[#00877F] text-white transition hover:bg-white hover:text-[#00877F]"
                            onClick={() => setViewingRecord(record)}
                            title="View details"
                            type="button"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          {record.source === "doctor" && (
                            <>
                              {diagnosticKind
                                ? renderDiagnosticAction(record)
                                : sampleType === "Blood"
                                  ? renderBloodAction(record)
                                  : (
                                    <button
                                      aria-label={`Collect sample for ${record.code}`}
                                      className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#087EBD] bg-white text-[#087EBD] transition hover:bg-[#087EBD] hover:text-white ${collectSampleButtonLabel ? "px-2" : "w-8"}`}
                                      onClick={() => setCollectingRecord({ ...record, id: record.itemId })}
                                      title="Collect sample (mL / Container ID)"
                                      type="button"
                                    >
                                      <Droplets className="h-3.5 w-3.5" />
                                      {collectSampleButtonLabel && (
                                        <span className="whitespace-nowrap text-[11px] font-semibold">{collectSampleButtonLabel}</span>
                                      )}
                                    </button>
                                  )}
                              {sampleType !== "Blood" && String(record.status).toLowerCase() === "completed" && (
                                <button
                                  aria-label={`Upload PDF report for ${record.code}`}
                                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-violet-600 bg-violet-600 text-white transition hover:bg-white hover:text-violet-700"
                                  onClick={() => openReportUpload(record)}
                                  title="Upload PDF report"
                                  type="button"
                                >
                                  <FileUp className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {sampleType !== "Blood"
                                && ["report uploaded", "reviewed by doctor"].includes(String(record.status).toLowerCase()) && (
                                <button
                                  aria-label={`Handover report for ${record.code}`}
                                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#00877F] bg-white text-[#00877F] transition hover:bg-[#00877F] hover:text-white"
                                  onClick={() => setHandoverRecord({ ...record, id: record.itemId })}
                                  title="Hand over to patient"
                                  type="button"
                                >
                                  <FileCheck2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!pageRecords.length && (
                    <tr>
                      <td className="px-5 py-12 text-center text-sm text-slate-500" colSpan={9}>
                        {loadingRequests
                          ? `Loading ${title.toLowerCase()} requests…`
                          : records.length
                            ? `No ${title.toLowerCase()} records match your search or filter.`
                            : `No ${title.toLowerCase()} requests yet. Doctor-assigned ${title.toLowerCase()} orders appear here automatically.`}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-b-[20px] border-t border-slate-100 px-4 py-3.5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <span className="font-medium">
            Showing {firstRecord}–{lastRecord} of {filteredRecords.length} records
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              aria-label="Previous page"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={safePage === 1}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              type="button"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-gradient-to-r from-[#00877F] to-[#00A99D] px-2.5 text-xs font-bold text-white shadow-sm">
              {safePage}
            </span>
            <span className="px-0.5 text-xs font-medium text-slate-500">of {pageCount}</span>
            <button
              aria-label="Next page"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={safePage >= pageCount}
              onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}
              type="button"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <PageSizePicker
              onChange={(nextSize) => {
                setPageSize(nextSize);
                setCurrentPage(1);
              }}
              value={pageSize}
            />
          </div>
        </div>
      </section>

      {isAddOpen && (
        <FormModal
          className="max-w-3xl"
          footer={(
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                className="h-10 cursor-pointer rounded-full border border-slate-200/90 bg-white px-5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                onClick={() => setIsAddOpen(false)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="h-10 cursor-pointer rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-6 text-xs font-bold text-white shadow-[0_8px_18px_-8px_rgba(0,135,127,0.6)] transition hover:from-[#00736C] hover:to-[#009389] disabled:cursor-not-allowed disabled:opacity-50"
                disabled={loadingCatalog || resolvedOptions.length === 0}
                form="lab-record-create-form"
                type="submit"
              >
                Save Record
              </button>
            </div>
          )}
          icon={Icon}
          kicker={sectionLabel}
          onClose={() => setIsAddOpen(false)}
          subtitle="Create a manual test entry for this laboratory workspace."
          title={addButtonLabel}
        >
          <form className="space-y-4 p-5 sm:p-6" id="lab-record-create-form" onSubmit={handleCreateDraft}>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#082B59] sm:col-span-2">
                Hospital Patient<span className="ml-1 text-[#00877F]">*</span>
                <select
                  className="mt-1.5 h-10 w-full cursor-pointer rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm text-slate-800 outline-none focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                  onChange={(event) => chooseHospitalPatient(event.target.value)}
                  required
                  value={selectedPatientId}
                >
                  <option value="">Choose a hospital patient</option>
                  {hospitalPatients.map((patient) => (
                    <option key={patient.id} value={patient.id}>
                      {[patient.patientId, [patient.firstName, patient.middleName, patient.lastName].filter(Boolean).join(" "), patient.department].filter(Boolean).join(" · ")}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-[#082B59]">
                Patient ID
                <input readOnly className="mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-slate-50 px-3.5 text-sm text-slate-700" value={form.patientId} />
              </label>
              <label className="block text-xs font-semibold text-[#082B59]">
                Patient Name
                <input readOnly className="mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-slate-50 px-3.5 text-sm text-slate-700" value={form.patientName} />
              </label>
              <label className="block text-xs font-semibold text-[#082B59] sm:col-span-2">
                Referred by Doctor
                <select
                  className="mt-1.5 h-10 w-full cursor-pointer rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm text-slate-800 outline-none focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                  onChange={(event) => chooseHospitalDoctor(event.target.value)}
                  value={selectedDoctorId}
                >
                  <option value="">Choose a hospital doctor</option>
                  {hospitalDoctors.map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>
                      {[doctor.name, doctor.department].filter(Boolean).join(" · ")}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-[#082B59]">
                Doctor ID
                <input readOnly className="mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-slate-50 px-3.5 text-sm text-slate-700" value={form.doctorId} />
              </label>
              <label className="block text-xs font-semibold text-[#082B59]">
                Doctor Name
                <input readOnly className="mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-slate-50 px-3.5 text-sm text-slate-700" value={form.doctorName} />
              </label>
            </div>
            {hospitalOptionsError && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                {hospitalOptionsError}
              </p>
            )}
            {loadingCatalog ? (
              <p className="rounded-xl bg-[#eaf1fa] p-3 text-xs font-medium text-[#082B59]" role="status">
                Loading tests from your hospital catalog…
              </p>
            ) : catalogErrorMessage ? (
              <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700" role="alert">
                {catalogErrorMessage}
              </p>
            ) : resolvedOptions.length > 0 ? (
              <label className="block text-xs font-semibold text-[#082B59]">
                {specimenLabel}
                <select
                  className="mt-1.5 h-10 w-full cursor-pointer rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                  onChange={(event) => setForm((current) => ({ ...current, parameter: event.target.value }))}
                  required
                  value={selectedTestName}
                >
                  {resolvedOptions.map((option) => (
                    <option key={option.id} value={option.testName}>{option.label}</option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="rounded-xl bg-[#eaf1fa] p-3 text-xs font-medium text-[#082B59]">
                No {sampleType} tests are configured for this hospital.{" "}
                <Link className="font-bold text-[#00877F] underline" to="/lab-technician/test-catalog">
                  Add a test to the catalog
                </Link>
                .
              </p>
            )}
            <label className="block text-xs font-semibold text-[#082B59]">
              Clinical Notes
              <textarea
                className="mt-1.5 min-h-24 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                placeholder="Add sample notes or observations..."
                value={form.notes}
              />
            </label>
          </form>
        </FormModal>
      )}

      {viewingRecord && (
        <FormModal
          className="max-w-3xl"
          footer={(
            <div className="flex justify-end">
              <button
                className="h-10 cursor-pointer rounded-full border border-[#082B59]/25 bg-white px-5 text-xs font-semibold text-[#082B59] transition hover:bg-[#eef4fb]"
                onClick={() => setViewingRecord(null)}
                type="button"
              >
                Close
              </button>
            </div>
          )}
          icon={Icon}
          kicker={sectionLabel}
          onClose={() => setViewingRecord(null)}
          subtitle={viewingRecord.requestedAt}
          title={viewingRecord.code}
        >
          <div className="max-h-[70vh] space-y-4 overflow-y-auto p-5 text-sm sm:p-6">
            <section>
              <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#00877F]">Patient &amp; Request</h4>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <DetailField label="Patient ID" value={viewingRecord.patientId} />
                <DetailField label="Patient Name" value={viewingRecord.patientName} />
                <DetailField label="Doctor ID" value={viewingRecord.doctorId} />
                <DetailField label="Doctor Name" value={viewingRecord.doctorName} />
                <DetailField label="Department" value={viewingRecord.department} />
                <DetailField label="Test Category" value={viewingRecord.sampleType} />
                <DetailField label="Test Name(s)" value={viewingRecord.parameter} className="sm:col-span-2" />
                {viewingRecord.source === "manual" && (
                  <>
                    <DetailField label="Test Code" value={viewingRecord.testCode} />
                    <DetailField label="Short Form" value={viewingRecord.shortForm} />
                    <DetailField label="Serial Number" value={viewingRecord.serialNumber} />
                  </>
                )}
                <DetailField label="Status" value={<StatusBadge status={viewingRecord.status} />} />
                <DetailField label="Priority" value={viewingRecord.priority} />
                <DetailField label="Assigned Date" value={formatDateTime(viewingRecord.assignedAt)} />
                <DetailField label="Required Date" value={formatDate(viewingRecord.dueDate)} />
              </div>
            </section>

            {viewingRecord.groupedTests?.length > 1 && (
              <section>
                <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#00877F]">Grouped Blood Tests</h4>
                <div className="space-y-2">
                  {viewingRecord.groupedTests.map((test) => (
                    <div className="rounded-xl border border-[#082B59]/10 bg-white/90 p-3.5" key={test.code}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[#082B59]">{test.name}</p>
                        <StatusBadge status={test.status} />
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {test.code} · Priority: {test.priority || "—"} · Required: {formatDate(test.dueDate)}
                      </p>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        <DetailField label="Container ID / Type" value={[test.containerId, test.containerType].filter(Boolean).join(" / ")} />
                        <DetailField label="Sample Volume" value={test.sampleVolumeMl ? `${test.sampleVolumeMl} mL` : ""} />
                        <DetailField label="Collected" value={formatDateTime(test.collectedAt)} />
                        <DetailField label="Result Date" value={formatDateTime(test.resultDate)} />
                        <DetailField label="Report PDF" value={test.reportId ? `Uploaded ${formatDateTime(test.reportUploadedAt)}` : ""} />
                        <DetailField label="Doctor Review" value={test.doctorReviewStatus} />
                        <DetailField label="Result Summary" value={test.resultSummary} className="sm:col-span-2" />
                        <DetailField label="Doctor Comments" value={test.doctorComments} className="sm:col-span-2" />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {viewingDiagnosticKind ? (
              <section>
                <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#00877F]">Diagnostic Study &amp; Result</h4>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <DetailField label="Performed / Result Date & Time" value={formatDateTime(viewingRecord.resultDate)} />
                  <DetailField
                    label="Report PDF"
                    value={viewingRecord.reportId ? `Uploaded ${formatDateTime(viewingRecord.reportUploadedAt)}` : ""}
                  />
                  {viewingDiagnosticKind === "scan" && (
                    <>
                      <DetailField label="Modality" value={viewingDiagnosticDetails.modality} />
                      <DetailField label="Body Region" value={viewingDiagnosticDetails.bodyRegion} />
                      <DetailField label="Study / PACS Reference" value={viewingDiagnosticDetails.studyReference} />
                    </>
                  )}
                  {viewingDiagnosticKind === "xray" && (
                    <>
                      <DetailField label="Body Region" value={viewingDiagnosticDetails.bodyRegion} />
                      <DetailField label="View / Projection" value={viewingDiagnosticDetails.projection} />
                      <DetailField label="Study / PACS Reference" value={viewingDiagnosticDetails.studyReference} />
                    </>
                  )}
                  {viewingDiagnosticKind === "ecg" && (
                    <>
                      <DetailField label="ECG Type" value={viewingDiagnosticDetails.ecgType} />
                      <DetailField label="Acquisition Quality" value={viewingDiagnosticDetails.acquisitionQuality} />
                      <DetailField label="Tracing Reference" value={viewingDiagnosticDetails.studyReference} />
                    </>
                  )}
                  {viewingDiagnosticDetails.additionalSummary && (
                    <DetailField label="Additional Report Summary" value={viewingDiagnosticDetails.additionalSummary} className="sm:col-span-2" />
                  )}
                  <DetailField label="Report Review Status" value={viewingRecord.doctorReviewStatus} />
                  <DetailField label="Doctor Comments" value={viewingRecord.doctorComments} className="sm:col-span-2" />
                </div>
              </section>
            ) : (
              <section>
                <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#00877F]">Specimen &amp; Result</h4>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <DetailField label="Container / Tube ID" value={viewingRecord.containerId} />
                  <DetailField label="Container / Tube Type" value={viewingRecord.containerType} />
                  <DetailField
                    label="Sample Volume"
                    value={viewingRecord.sampleVolumeMl ? `${viewingRecord.sampleVolumeMl} mL` : ""}
                  />
                  <DetailField label="Collected Date & Time" value={formatDateTime(viewingRecord.collectedAt)} />
                  <DetailField label="Result Date & Time" value={formatDateTime(viewingRecord.resultDate)} />
                  <DetailField label="Storage Location / Rack" value={viewingRecord.storageLocation} />
                  <DetailField label="Collection Site / Method" value={viewingRecord.collectionSite} />
                  <DetailField label="Result Summary" value={viewingRecord.resultSummary || viewingRecord.sampleResultSummary} className="sm:col-span-2" />
                  <DetailField label="Critical Result" value={viewingRecord.isCriticalValue ? "Yes" : "No"} />
                  <DetailField
                    label="Report PDF"
                    value={viewingRecord.reportId ? `Uploaded ${formatDateTime(viewingRecord.reportUploadedAt)}` : ""}
                  />
                  <DetailField label="Report Review Status" value={viewingRecord.doctorReviewStatus} />
                  <DetailField label="Doctor Comments" value={viewingRecord.doctorComments} className="sm:col-span-2" />
                </div>
              </section>
            )}

            {viewingDiagnosticKind ? (
              <section>
                <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#00877F]">Payment</h4>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <DetailField label="Test Fee" value={viewingRecord.reportAmount != null ? `₹${viewingRecord.reportAmount}` : ""} />
                  <DetailField label="Payment Status" value={viewingRecord.paymentStatus} />
                  <DetailField label="Amount Collected" value={viewingRecord.amountPaid != null ? `₹${viewingRecord.amountPaid}` : ""} />
                  <DetailField label="Payment Method" value={viewingRecord.paymentMethod} />
                  <DetailField label="Payment Reference" value={viewingRecord.paymentReference} />
                  <DetailField label="Payment Date" value={formatDateTime(viewingRecord.paymentDate)} />
                </div>
              </section>
            ) : (
              <section>
                <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#00877F]">Payment &amp; Handover</h4>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <DetailField label="Test Fee" value={viewingRecord.reportAmount != null ? `₹${viewingRecord.reportAmount}` : ""} />
                  <DetailField label="Payment Status" value={viewingRecord.paymentStatus} />
                  <DetailField label="Amount Paid" value={viewingRecord.amountPaid != null ? `₹${viewingRecord.amountPaid}` : ""} />
                  <DetailField label="Payment Method" value={viewingRecord.paymentMethod} />
                  <DetailField label="Payment Reference" value={viewingRecord.paymentReference} />
                  <DetailField label="Payment Date" value={formatDateTime(viewingRecord.paymentDate)} />
                  <DetailField label="Handover Status" value={viewingRecord.handoverStatus} />
                  <DetailField label="Handover Date & Time" value={formatDateTime(viewingRecord.handedOverAt)} />
                  <DetailField label="Handover Mode" value={viewingRecord.handoverMode} />
                  <DetailField label="Received By" value={viewingRecord.receivedByName} />
                  <DetailField label="Receiver Relationship" value={viewingRecord.receivedByRelation} />
                  <DetailField label="Receiver Mobile" value={viewingRecord.receivedByMobile} />
                </div>
              </section>
            )}

            <DetailField label="Clinical Notes / Instructions" value={viewingRecord.notes || viewingRecord.instructions} />
          </div>
        </FormModal>
      )}

      {collectingRecord && (
        <CollectSampleModal
          item={collectingRecord}
          onClose={() => setCollectingRecord(null)}
          onSaved={() => {
            setLoadingRequests(true);
            setRefreshTick((t) => t + 1);
          }}
        />
      )}
      {uploadingRecord && (
        <FormModal
          className="max-w-xl"
          footer={(
            <div className="flex justify-end gap-2.5">
              <button
                className="h-10 cursor-pointer rounded-full border border-slate-200 bg-white px-5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                disabled={savingReport}
                onClick={() => setUploadingRecord(null)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-violet-700 px-5 text-xs font-bold text-white hover:bg-violet-800 disabled:opacity-50"
                disabled={savingReport || !reportFile}
                form="lab-pdf-report-form"
                type="submit"
              >
                <FileUp className="h-4 w-4" />
                {savingReport ? "Uploading…" : "Upload PDF"}
              </button>
            </div>
          )}
          icon={FileUp}
          kicker="Secure Report Upload"
          onClose={() => setUploadingRecord(null)}
          subtitle={`${uploadingRecord.patientName} · ${uploadingRecord.patientId}`}
          title={uploadingRecord.parameter}
        >
          <form className="space-y-4 p-5 sm:p-6" id="lab-pdf-report-form" onSubmit={uploadPdfReport}>
            <DiagnosticAcquisitionFields
              details={diagnosticDetails}
              onChange={setDiagnosticDetails}
              sampleType={sampleType}
            />
            <label className="block text-xs font-semibold text-[#082B59]">
              Result Date &amp; Time <span className="text-rose-500">*</span>
              <input
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 text-sm text-[#082B59] outline-none focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                onChange={(event) => setResultDate(event.target.value)}
                required
                type="datetime-local"
                value={resultDate}
              />
            </label>
            <label className="block text-xs font-semibold text-[#082B59]">
              {getDiagnosticKind(sampleType) ? "Diagnostic report or tracing PDF" : "Lab Report PDF"} <span className="text-rose-500">*</span>
              <input
                accept="application/pdf,.pdf"
                className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-violet-700 file:px-3 file:py-2 file:text-xs file:font-bold file:text-white"
                onChange={(event) => setReportFile(event.target.files?.[0] || null)}
                required
                type="file"
              />
              <span className="mt-1 block text-[10px] font-normal text-slate-400">PDF only · maximum 10 MB</span>
            </label>
            {diagnosticKind && (
              <DiagnosticPaymentFields details={diagnosticPayment} onChange={setDiagnosticPayment} />
            )}
            <label className="block text-xs font-semibold text-[#082B59]">
              {getDiagnosticKind(sampleType) ? "Additional report summary" : "Result Summary"}
              <textarea
                className="mt-1.5 min-h-24 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none transition focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15"
                maxLength={getDiagnosticKind(sampleType) ? 4000 : undefined}
                onChange={(event) => setReportSummary(event.target.value)}
                placeholder="Summary visible to the doctor and patient..."
                value={reportSummary}
              />
            </label>
          </form>
        </FormModal>
      )}
      {handoverRecord && (
        <HandoverReportModal
          item={handoverRecord}
          onClose={() => setHandoverRecord(null)}
          onSaved={() => {
            setLoadingRequests(true);
            setRefreshTick((t) => t + 1);
          }}
        />
      )}
      {paymentGate && (
        <LabPaymentModal
          item={paymentGate.unpaidItems[paymentGate.index]}
          onClose={() => {
            if (paymentSubmittedRef.current) {
              paymentSubmittedRef.current = false;
              return;
            }
            setPaymentGate(null);
          }}
          onSaved={paymentGateSaved}
        />
      )}
    </div>
  );
}
