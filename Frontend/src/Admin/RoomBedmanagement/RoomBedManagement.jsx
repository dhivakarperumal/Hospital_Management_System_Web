import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BedDouble,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  DoorOpen,
  History,
  LayoutGrid,
  List,
  Pencil,
  Percent,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { AnimatePresence } from "framer-motion";
import { toast } from "react-hot-toast";
import CustomSelect from "../../Components/CustomSelect.jsx";
import api from "../../api";
import BedAssignmentModal from "./BedAssignmentModal.jsx";
import AddBed from "./AddBed";
import AddFloor from "./AddFloor";
import AddRooms from "./AddRooms";

const BED_PAGE_SIZE = 12;
const ALLOCATION_PAGE_SIZE = 8;

const STATUS_BADGE_MAP = {
  available: "superadmin-badge-success",
  occupied: "superadmin-badge-danger",
  reserved: "superadmin-badge-warning",
  maintenance: "superadmin-badge-muted",
};

const BED_CARD_STYLES = {
  available:
    "border-emerald-200/90 bg-gradient-to-br from-white to-emerald-50/80 text-emerald-950 hover:border-emerald-300",
  occupied:
    "border-rose-200/90 bg-gradient-to-br from-white to-rose-50/80 text-rose-950 hover:border-rose-300",
  reserved:
    "border-amber-200/90 bg-gradient-to-br from-white to-amber-50/80 text-amber-950 hover:border-amber-300",
  maintenance:
    "border-slate-200 bg-gradient-to-br from-white to-slate-100/90 text-slate-800 hover:border-slate-300",
};

const MODAL_META = {
  floor: { icon: Building2, title: "Floor", subtitle: "Configure hospital level and status." },
  room: { icon: DoorOpen, title: "Room", subtitle: "Assign room number, ward, and type." },
  bed: { icon: BedDouble, title: "Bed", subtitle: "Manage bed type, daily charge, and status." },
};

const formatDate = (value) => (value
  ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
  : "—");

const formatMoney = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

function BedStatusBadge({ status }) {
  const key = String(status || "maintenance").toLowerCase();
  const label = key.charAt(0).toUpperCase() + key.slice(1);
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold ${
        STATUS_BADGE_MAP[key] || STATUS_BADGE_MAP.maintenance
      }`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {label}
    </span>
  );
}

function StatCard({ label, value, suffix = "", note, icon: Icon, theme }) {
  const themes = {
    teal: {
      card: "superadmin-stat-card-purple",
      icon: "superadmin-metric-forest",
      note: "superadmin-stat-note-purple",
      dot: "superadmin-metric-dot-forest",
      glow: "superadmin-metric-glow-forest",
      bar: "superadmin-stat-bar-purple",
    },
    amber: {
      card: "superadmin-stat-card-amber",
      icon: "superadmin-metric-blue",
      note: "superadmin-stat-note-amber",
      dot: "superadmin-metric-dot-blue",
      glow: "superadmin-metric-glow-blue",
      bar: "superadmin-stat-bar-amber",
    },
    emerald: {
      card: "superadmin-stat-card-emerald",
      icon: "superadmin-metric-gold",
      note: "superadmin-stat-note-emerald",
      dot: "superadmin-metric-dot-gold",
      glow: "superadmin-metric-glow-gold",
      bar: "superadmin-stat-bar-emerald",
    },
    rose: {
      card: "superadmin-stat-card-rose",
      icon: "superadmin-metric-rust",
      note: "superadmin-stat-note-rose",
      dot: "superadmin-metric-dot-rust",
      glow: "superadmin-metric-glow-rust",
      bar: "superadmin-stat-bar-rose",
    },
    blue: {
      card: "border-[color-mix(in_srgb,var(--color-metric-blue)_26%,transparent)] bg-gradient-to-br from-[var(--color-surface)] to-[var(--color-light-blue)]",
      icon: "superadmin-metric-slate",
      note: "border-[color-mix(in_srgb,var(--color-metric-blue)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-metric-blue)_10%,transparent)] text-[var(--color-accent-dark)]",
      dot: "superadmin-metric-dot-slate",
      glow: "superadmin-metric-glow-slate",
      bar: "bg-[var(--color-metric-blue)]",
    },
    indigo: {
      card: "border-[color-mix(in_srgb,var(--color-metric-indigo)_24%,transparent)] bg-gradient-to-br from-[var(--color-surface)] to-[color-mix(in_srgb,var(--color-metric-indigo)_9%,#FFFFFF)]",
      icon: "superadmin-metric-indigo",
      note: "border-[color-mix(in_srgb,var(--color-metric-indigo)_28%,transparent)] bg-[color-mix(in_srgb,var(--color-metric-indigo)_10%,transparent)] text-[#3730A3]",
      dot: "superadmin-metric-dot-indigo",
      glow: "superadmin-metric-glow-indigo",
      bar: "bg-[var(--color-metric-indigo)]",
    },
    orange: {
      card: "border-[color-mix(in_srgb,var(--color-metric-orange)_26%,transparent)] bg-gradient-to-br from-[var(--color-surface)] to-[color-mix(in_srgb,var(--color-metric-orange)_9%,#FFFFFF)]",
      icon: "superadmin-metric-teal",
      note: "border-[color-mix(in_srgb,var(--color-metric-orange)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-metric-orange)_10%,transparent)] text-[#C2410C]",
      dot: "superadmin-metric-dot-teal",
      glow: "superadmin-metric-glow-teal",
      bar: "bg-[var(--color-metric-orange)]",
    },
    violet: {
      card: "border-[color-mix(in_srgb,var(--color-metric-violet)_24%,transparent)] bg-gradient-to-br from-[var(--color-surface)] to-[color-mix(in_srgb,var(--color-metric-violet)_9%,#FFFFFF)]",
      icon: "superadmin-metric-burgundy",
      note: "border-[color-mix(in_srgb,var(--color-metric-violet)_28%,transparent)] bg-[color-mix(in_srgb,var(--color-metric-violet)_10%,transparent)] text-[#6D28D9]",
      dot: "superadmin-metric-dot-burgundy",
      glow: "superadmin-metric-glow-burgundy",
      bar: "bg-[var(--color-metric-violet)]",
    },
  };
  const colors = themes[theme];

  return (
    <article
      className={`group relative isolate flex min-h-32 flex-col justify-between overflow-hidden rounded-2xl border p-5 shadow-[0_10px_28px_color-mix(in_srgb,var(--color-primary-dark)_6%,transparent)] transition duration-200 hover:-translate-y-1 hover:shadow-xl ${colors.card}`}
    >
      <span
        aria-hidden="true"
        className={`absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl transition duration-300 group-hover:scale-125 ${colors.glow}`}
      />
      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="superadmin-text-subtle truncate text-[11px] font-extrabold uppercase tracking-[0.12em]">
            {label}
          </p>
          <p className="superadmin-heading mt-2 text-3xl font-black leading-none tracking-tight tabular-nums">
            {value === undefined || value === null ? "—" : `${Number(value).toLocaleString("en-IN")}${suffix}`}
          </p>
        </div>
        <span className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${colors.icon}`}>
          <Icon size={21} strokeWidth={2} aria-hidden="true" />
        </span>
      </div>
      <div className="relative mt-4 flex items-center justify-between gap-2">
        <p className={`inline-flex max-w-full items-center gap-1.5 truncate rounded-full border px-2.5 py-1 text-[11px] font-bold ${colors.note}`}>
          <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${colors.dot}`} />
          <span className="truncate">{note}</span>
        </p>
        <span className="flex shrink-0 items-end gap-0.5 opacity-65" aria-hidden="true">
          <span className={`h-2 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-3.5 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-2.5 w-1 rounded-full ${colors.bar}`} />
          <span className={`h-4 w-1 rounded-full ${colors.bar}`} />
        </span>
      </div>
    </article>
  );
}

function BedAllocationHistory({
  allocations,
  allocationTotal,
  allocationPage,
  allocationPageCount,
  loading,
  onDischarge,
  onPageChange,
}) {
  return (
    <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.2)]">
      <header className="superadmin-divider flex flex-col justify-between gap-3 border-b bg-gradient-to-r from-[var(--color-light-teal)]/55 via-white to-[var(--color-light-blue)]/45 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
            <History size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="superadmin-heading truncate text-base font-extrabold tracking-tight sm:text-lg">
              Bed Allocation History
            </h2>
            <p className="superadmin-text-muted truncate text-xs font-medium">
              Admission and discharge records for this hospital.
            </p>
          </div>
        </div>
        <span className="superadmin-dashboard-badge-accent self-start rounded-full border px-3 py-1 text-[11px] font-black tabular-nums sm:self-center">
          {allocationTotal} total record{allocationTotal === 1 ? "" : "s"}
        </span>
      </header>

      {allocations.length > 0 ? (
        <div className="p-4 sm:p-5">
          <div className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[0_8px_24px_-20px_rgba(8,43,89,0.22)]">
            <div className="overflow-x-auto overscroll-x-contain">
              <table className="w-full min-w-[820px] table-auto border-separate border-spacing-0 text-left text-sm">
                <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                  <tr>
                    <th className="rounded-tl-2xl border-b border-white/10 px-4 py-4">Patient</th>
                    <th className="border-b border-white/10 px-4 py-4">Location</th>
                    <th className="whitespace-nowrap border-b border-white/10 px-4 py-4">Admission ID</th>
                    <th className="border-b border-white/10 px-4 py-4">Timeline</th>
                    <th className="whitespace-nowrap border-b border-white/10 px-4 py-4">Status</th>
                    <th className="whitespace-nowrap rounded-tr-2xl border-b border-white/10 px-4 py-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {allocations.map((allocation) => {
                    const isActive = allocation.status === "active";
                    return (
                      <tr key={allocation.allocationId} className="superadmin-table-row group/row transition-colors">
                        <td className="border-b border-[var(--color-border)] px-4 py-3.5 group-last/row:border-b-0 group-last/row:first:rounded-bl-2xl">
                          <p className="superadmin-heading truncate font-extrabold">{allocation.patientName}</p>
                          <p className="superadmin-text-muted truncate font-mono text-[11px]">
                            {allocation.patientCode || allocation.patientId}
                          </p>
                        </td>
                        <td className="border-b border-[var(--color-border)] px-4 py-3.5 group-last/row:border-b-0">
                          <p className="superadmin-heading whitespace-nowrap font-semibold">
                            {allocation.floorName} · Room {allocation.roomNumber}
                          </p>
                          <p className="superadmin-text-muted text-xs">Bed {allocation.bedNumber}</p>
                        </td>
                        <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 group-last/row:border-b-0">
                          <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-1 font-mono text-[11px] font-black">
                            {allocation.admissionId}
                          </span>
                        </td>
                        <td className="border-b border-[var(--color-border)] px-4 py-3.5 text-xs group-last/row:border-b-0">
                          <p className="superadmin-text-body whitespace-nowrap font-semibold">
                            Admitted {formatDate(allocation.admissionDateTime || allocation.allocatedAt)}
                          </p>
                          {allocation.dischargedAt && (
                            <p className="superadmin-text-muted whitespace-nowrap">
                              Discharged {formatDate(allocation.dischargedAt)}
                            </p>
                          )}
                        </td>
                        <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 group-last/row:border-b-0">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                              isActive ? "superadmin-badge-danger" : "superadmin-badge-success"
                            }`}
                          >
                            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
                            {isActive ? "Inpatient" : "Discharged"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 text-right group-last/row:border-b-0 group-last/row:last:rounded-br-2xl">
                          {isActive ? (
                            <button
                              type="button"
                              onClick={() => onDischarge(allocation)}
                              className="superadmin-shop-btn-reject inline-flex cursor-pointer items-center rounded-xl border px-3 py-1.5 text-xs font-bold transition"
                            >
                              Discharge
                            </button>
                          ) : (
                            <span className="superadmin-text-subtle text-xs font-medium">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : !loading ? (
        <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
          <span className="superadmin-empty-icon flex h-12 w-12 items-center justify-center rounded-2xl">
            <History size={22} aria-hidden="true" />
          </span>
          <p className="superadmin-heading mt-3 text-sm font-extrabold">No allocations recorded yet</p>
          <p className="superadmin-text-muted mt-1 text-xs">
            Patient admissions and discharges will appear here automatically.
          </p>
        </div>
      ) : null}

      {allocationPageCount > 1 && (
        <footer className="superadmin-table-toolbar flex items-center justify-between gap-3 border-t px-4 py-3 sm:px-5">
          <span className="superadmin-text-muted text-xs font-semibold">
            Page {allocationPage} of {allocationPageCount}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous allocation page"
              disabled={allocationPage <= 1 || loading}
              onClick={() => onPageChange(allocationPage - 1)}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Next allocation page"
              disabled={allocationPage >= allocationPageCount || loading}
              onClick={() => onPageChange(allocationPage + 1)}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          </div>
        </footer>
      )}
    </section>
  );
}

export default function RoomBedManagement({ assignmentOnly = false }) {
  const [hospitals, setHospitals] = useState([]);
  const [hospitalId, setHospitalId] = useState("");
  const [hospitalError, setHospitalError] = useState("");
  const [summary, setSummary] = useState({});
  const [floors, setFloors] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [beds, setBeds] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [allocationTotal, setAllocationTotal] = useState(0);
  const [allocationPage, setAllocationPage] = useState(1);
  const [selectedFloorId, setSelectedFloorId] = useState("");
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [bedViewMode, setBedViewMode] = useState("grid");
  const [bedPage, setBedPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState(null);
  const [bedAssignmentOpen, setBedAssignmentOpen] = useState(false);
  const loadRequestRef = useRef(0);
  const hospitalRequestRef = useRef(0);

  const loadData = useCallback(async (selectedHospitalId, nextAllocationPage = 1) => {
    if (!selectedHospitalId) return;
    const requestId = ++loadRequestRef.current;
    setLoading(true);
    try {
      const params = { hospitalId: selectedHospitalId };
      const [dashboardResponse, floorsResponse, roomsResponse, bedsResponse, historyResponse] = await Promise.all([
        api.get("/room-beds/dashboard", { params }),
        api.get("/room-beds/floors", { params }),
        api.get("/room-beds/rooms", { params: { ...params, includeInactive: true } }),
        api.get("/room-beds/beds", { params: { ...params, includeInactive: true } }),
        api.get("/room-beds/allocations", { params: { ...params, page: nextAllocationPage, pageSize: ALLOCATION_PAGE_SIZE } }),
      ]);
      if (requestId !== loadRequestRef.current) return;
      const totalAllocations = historyResponse.data.data.pagination?.total || 0;
      const maxAllocationPage = Math.max(1, Math.ceil(totalAllocations / ALLOCATION_PAGE_SIZE));
      let nextAllocations = historyResponse.data.data.allocations || [];
      let resolvedAllocationPage = nextAllocationPage;
      if (nextAllocationPage > maxAllocationPage && totalAllocations > 0) {
        const clampedHistory = await api.get("/room-beds/allocations", {
          params: { ...params, page: maxAllocationPage, pageSize: ALLOCATION_PAGE_SIZE },
        });
        if (requestId !== loadRequestRef.current) return;
        nextAllocations = clampedHistory.data.data.allocations || [];
        resolvedAllocationPage = maxAllocationPage;
      }
      setSummary(dashboardResponse.data.data || {});
      setFloors(floorsResponse.data.data || []);
      setRooms(roomsResponse.data.data || []);
      setBeds(bedsResponse.data.data || []);
      setAllocations(nextAllocations);
      setAllocationTotal(totalAllocations);
      setAllocationPage(resolvedAllocationPage);
    } catch (error) {
      if (requestId !== loadRequestRef.current) return;
      console.error("Could not load bed management data:", error);
      if (error.response?.status !== 401) {
        toast.error(error.response?.data?.message || "Could not load the bed management dashboard.");
      }
    } finally {
      if (requestId === loadRequestRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const loadHospitals = useCallback(async () => {
    const requestId = ++hospitalRequestRef.current;
    setLoading(true);
    setHospitalError("");
    try {
      const { data } = await api.get("/room-beds/hospitals");
      if (requestId !== hospitalRequestRef.current) return;
      const availableHospitals = data.data || [];
      setHospitals(availableHospitals);
      const savedHospitalId = availableHospitals[0]?.id || "";
      setHospitalId(savedHospitalId);
      if (savedHospitalId) await loadData(savedHospitalId, 1);
      else setLoading(false);
    } catch (error) {
      if (requestId !== hospitalRequestRef.current) return;
      console.error("Could not load hospital choices for bed management:", error);
      const message = error.response?.data?.message || "Could not identify your hospital.";
      setHospitalError(message);
      setHospitals([]);
      setHospitalId("");
      setLoading(false);
      if (error.response?.status !== 401) {
        toast.error(message);
      }
    }
  }, [loadData]);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      void loadHospitals();
    }, 0);
    return () => {
      window.clearTimeout(timerId);
      hospitalRequestRef.current += 1;
      loadRequestRef.current += 1;
    };
  }, [loadHospitals]);

  useEffect(() => {
    if (!modal) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !saving) setModal(null);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [modal, saving]);

  const changeHospital = (event) => {
    setSelectedFloorId("");
    setSelectedRoomId("");
    setSummary({});
    setFloors([]);
    setRooms([]);
    setBeds([]);
    setAllocations([]);
    setAllocationTotal(0);
    setBedPage(1);
    setAllocationPage(1);
    setHospitalId(event.target.value);
    void loadData(event.target.value, 1);
  };

  const selectedFloor = floors.find((floor) => floor.id === selectedFloorId);
  const selectedRoom = rooms.find((room) => room.id === selectedRoomId);
  const visibleRooms = useMemo(
    () => rooms.filter((room) => room.floorId === selectedFloorId),
    [rooms, selectedFloorId],
  );
  const visibleBeds = useMemo(
    () => beds.filter((bed) => (
      (!selectedFloorId || bed.floorId === selectedFloorId)
      && (!selectedRoomId || bed.roomId === selectedRoomId)
      && (!statusFilter || bed.bedStatus === statusFilter)
      && (!search || [
        bed.bedNumber, bed.bedCode, bed.roomNumber, bed.patientName, bed.patientCode, bed.bedType,
      ].some((value) => String(value || "").toLowerCase().includes(search.trim().toLowerCase())))
    )),
    [beds, search, selectedFloorId, selectedRoomId, statusFilter],
  );

  const bedPageCount = Math.max(1, Math.ceil(visibleBeds.length / BED_PAGE_SIZE));
  const currentBedPage = Math.min(bedPage, bedPageCount);
  const pagedBeds = visibleBeds.slice((currentBedPage - 1) * BED_PAGE_SIZE, currentBedPage * BED_PAGE_SIZE);
  const firstVisibleBed = pagedBeds.length ? (currentBedPage - 1) * BED_PAGE_SIZE + 1 : 0;
  const lastVisibleBed = pagedBeds.length ? firstVisibleBed + pagedBeds.length - 1 : 0;
  const allocationPageCount = Math.max(1, Math.ceil(allocationTotal / ALLOCATION_PAGE_SIZE));
  const hasBedFilters = Boolean(search.trim() || statusFilter || selectedFloorId || selectedRoomId);

  const totalBedsCount = Number(summary.totalBeds || 0);
  const availableBedsCount = Number(summary.availableBeds || 0);
  const occupiedBedsCount = Number(summary.occupiedBeds || 0);
  const reservedBedsCount = Number(summary.reservedBeds || 0);
  const maintenanceBedsCount = Number(summary.maintenanceBeds || 0);
  const occupancyRate = totalBedsCount > 0 ? Math.round((occupiedBedsCount / totalBedsCount) * 100) : 0;
  const capacitySegments = [
    { key: "available", label: "Available", count: availableBedsCount, bar: "bg-emerald-500", dot: "bg-emerald-500", badge: "superadmin-badge-success" },
    { key: "occupied", label: "Occupied", count: occupiedBedsCount, bar: "bg-rose-500", dot: "bg-rose-500", badge: "superadmin-badge-danger" },
    { key: "reserved", label: "Reserved", count: reservedBedsCount, bar: "bg-amber-400", dot: "bg-amber-400", badge: "superadmin-badge-warning" },
    { key: "maintenance", label: "Maintenance", count: maintenanceBedsCount, bar: "bg-slate-400", dot: "bg-slate-400", badge: "superadmin-badge-muted" },
  ];

  const refresh = () => loadData(hospitalId, allocationPage);

  const clearBedFilters = () => {
    setSearch("");
    setStatusFilter("");
    setSelectedFloorId("");
    setSelectedRoomId("");
    setBedPage(1);
  };

  const saveRecord = async (form) => {
    const type = modal.type;
    const id = modal.record?.id;
    const endpoint = `/room-beds/${type === "floor" ? "floors" : type === "room" ? "rooms" : "beds"}`;
    setSaving(true);
    try {
      if (id) await api.put(`${endpoint}/${id}`, { ...form, hospitalId });
      else await api.post(endpoint, { ...form, hospitalId });
      toast.success(`${type[0].toUpperCase()}${type.slice(1)} ${id ? "updated" : "created"} successfully.`);
      setModal(null);
      await loadData(hospitalId, allocationPage);
    } catch (error) {
      console.error(`Could not save ${type}:`, error);
      toast.error(error.response?.data?.message || `Could not save this ${type}.`);
    } finally {
      setSaving(false);
    }
  };

  const deleteRecord = async (type, record) => {
    const label = type === "floor" ? record.floorName : type === "room" ? record.roomName : `Bed ${record.bedNumber}`;
    if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;
    try {
      await api.delete(`/room-beds/${type === "floor" ? "floors" : type === "room" ? "rooms" : "beds"}/${record.id}`, {
        params: { hospitalId },
      });
      toast.success(`${type[0].toUpperCase()}${type.slice(1)} deleted.`);
      if (type === "floor" && selectedFloorId === record.id) {
        setSelectedFloorId("");
        setSelectedRoomId("");
      }
      if (type === "room" && selectedRoomId === record.id) setSelectedRoomId("");
      await loadData(hospitalId, allocationPage);
    } catch (error) {
      console.error(`Could not delete ${type}:`, error);
      toast.error(error.response?.data?.message || `Could not delete this ${type}.`);
    }
  };

  const discharge = async (allocation) => {
    if (!window.confirm(`Discharge ${allocation.patientName} from bed ${allocation.bedNumber}?`)) return;
    try {
      await api.post(`/room-beds/allocations/${allocation.allocationId}/discharge`, null, { params: { hospitalId } });
      toast.success("Patient discharged and bed marked available.");
      await loadData(hospitalId, allocationPage);
    } catch (error) {
      console.error("Could not discharge patient from bed:", error);
      toast.error(error.response?.data?.message || "Could not discharge this patient.");
    }
  };

  const assignBed = async (assignment) => {
    await api.post("/room-beds/allocations", assignment);
    toast.success("Bed assigned successfully.");
    await loadData(hospitalId, allocationPage);
  };

  const openBedEditor = (bed) => setModal({
    type: "bed",
    record: { ...bed, status: bed.bedStatus, dailyCharge: String(bed.dailyCharge ?? 0) },
  });

  const modalMeta = modal ? MODAL_META[modal.type] : null;
  const ModalIcon = modalMeta?.icon;
  const hasActiveFloor = floors.some((floor) => floor.status === "active");

  const bedAssignmentModal = (
    <AnimatePresence>
      {bedAssignmentOpen && (
        <BedAssignmentModal
          floors={floors}
          rooms={rooms}
          beds={beds}
          hospitalId={hospitalId}
          onClose={() => setBedAssignmentOpen(false)}
          onAssign={assignBed}
        />
      )}
    </AnimatePresence>
  );
  const bedAllocationHistory = (
    <BedAllocationHistory
      allocations={allocations}
      allocationTotal={allocationTotal}
      allocationPage={allocationPage}
      allocationPageCount={allocationPageCount}
      loading={loading}
      onDischarge={discharge}
      onPageChange={(page) => loadData(hospitalId, page)}
    />
  );

  const summaryCardsSection = (
    <section aria-label="Bed management summary" className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Floors"
          value={summary.totalFloors}
          note="Hospital levels"
          icon={Building2}
          theme="teal"
        />
        <StatCard
          label="Total Rooms"
          value={summary.totalRooms}
          note="Across all floors"
          icon={DoorOpen}
          theme="blue"
        />
        <StatCard
          label="Total Beds"
          value={summary.totalBeds}
          note="Registered bed capacity"
          icon={BedDouble}
          theme="indigo"
        />
        <StatCard
          label="Available"
          value={summary.availableBeds}
          note="Ready for admission"
          icon={CheckCircle2}
          theme="emerald"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Occupied"
          value={summary.occupiedBeds}
          note="Active inpatients"
          icon={UserRound}
          theme="rose"
        />
        <StatCard
          label="Reserved"
          value={summary.reservedBeds}
          note="Held for admission"
          icon={Clock3}
          theme="amber"
        />
        <StatCard
          label="Maintenance"
          value={summary.maintenanceBeds}
          note="Under servicing"
          icon={Activity}
          theme="violet"
        />
        <StatCard
          label="Occupancy Rate"
          value={hospitalId ? occupancyRate : null}
          suffix="%"
          note={
            !hospitalId
              ? "Connect a hospital to view occupancy"
              : totalBedsCount > 0
                ? `${occupiedBedsCount} of ${totalBedsCount} beds occupied`
                : "No beds registered yet"
          }
          icon={Percent}
          theme="orange"
        />
      </div>
    </section>
  );

  if (assignmentOnly) {
    return (
      <div className="space-y-5 pb-6">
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
                <BedDouble size={22} aria-hidden="true" />
              </span>
              <div>
                <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                  Receptionist · Inpatient Care
                </p>
                <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                  Bed Assignment
                </h2>
                <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                  Assign a patient to an available bed and review live ward capacity across the hospital.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
              <button
                type="button"
                onClick={refresh}
                disabled={loading || !hospitalId}
                className="superadmin-hero-secondary-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-60"
              >
                <RefreshCw size={15} className={loading ? "animate-spin" : ""} aria-hidden="true" />
                Refresh
              </button>
              <button
                type="button"
                disabled={loading || !hospitalId}
                onClick={() => setBedAssignmentOpen(true)}
                className="superadmin-dashboard-accent-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
              >
                <BedDouble size={16} aria-hidden="true" /> Assign Bed
              </button>
            </div>
          </div>
        </section>

        {/* KPI Summary Cards — 2 balanced rows of 4 */}
        {summaryCardsSection}

        {loading && (
          <div role="status" className="superadmin-shop-info-card flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold">
            <RefreshCw size={16} className="animate-spin" aria-hidden="true" />
            Loading ward and bed availability…
          </div>
        )}
        {hospitalError && !loading && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-semibold text-rose-800 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="flex items-center gap-2.5">
              <AlertTriangle size={18} className="shrink-0" aria-hidden="true" />
              <span>{hospitalError}</span>
            </span>
            <button
              type="button"
              onClick={() => void loadHospitals()}
              className="inline-flex min-h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-xl border border-rose-300 bg-white px-3.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100 sm:self-center"
            >
              <RefreshCw size={13} aria-hidden="true" /> Retry
            </button>
          </div>
        )}
        {!hospitalError && !hospitalId && !loading && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-semibold text-amber-800">
            No hospital is linked to your account. Ask an administrator to assign your hospital before assigning beds.
          </div>
        )}
        {!loading && hospitalId && (
          <section className="superadmin-dashboard-section overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.16)]">
            <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
                  <Activity size={18} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="superadmin-heading truncate text-sm font-extrabold sm:text-base">
                    Ward Capacity Breakdown
                  </h3>
                  <p className="superadmin-text-muted mt-0.5 truncate text-xs font-medium">
                    {availableBedsCount.toLocaleString("en-IN")} available of {totalBedsCount.toLocaleString("en-IN")} beds across {floors.length} ward{floors.length === 1 ? "" : "s"} and {rooms.length} room{rooms.length === 1 ? "" : "s"}.
                  </p>
                </div>
              </div>
              <span className="superadmin-dashboard-badge-accent inline-flex shrink-0 self-start rounded-full border px-3 py-1 text-[11px] font-black tabular-nums sm:self-center">
                {occupancyRate}% occupied
              </span>
            </div>

            <div className="border-t border-[var(--color-border)]/70 bg-[var(--color-background)]/60 px-5 py-4">
              <div
                role="img"
                aria-label={
                  totalBedsCount > 0
                    ? capacitySegments.map((segment) => `${segment.label}: ${segment.count}`).join(", ")
                    : "No beds registered yet"
                }
                className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200/80"
              >
                {totalBedsCount > 0 && capacitySegments.map((segment) => {
                  const pct = (segment.count / totalBedsCount) * 100;
                  if (pct <= 0) return null;
                  return (
                    <span
                      key={segment.key}
                      title={`${segment.label}: ${segment.count} (${Math.round(pct)}%)`}
                      style={{ width: `${pct}%` }}
                      className={`${segment.bar} h-full transition-all duration-300 first:rounded-l-full last:rounded-r-full`}
                    />
                  );
                })}
              </div>

              <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                {capacitySegments.map((segment) => {
                  const pct = totalBedsCount > 0 ? Math.round((segment.count / totalBedsCount) * 100) : 0;
                  return (
                    <span
                      key={segment.key}
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-bold tabular-nums ${segment.badge}`}
                    >
                      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${segment.dot}`} />
                      <span>{segment.label}</span>
                      <span className="font-black">{segment.count.toLocaleString("en-IN")}</span>
                      <span className="opacity-75">({pct}%)</span>
                    </span>
                  );
                })}
              </div>
            </div>
          </section>
        )}
        {bedAllocationHistory}
        {bedAssignmentModal}
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-6">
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
              <BedDouble size={22} aria-hidden="true" />
            </span>
            <div>
              <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                Admin · Q Techx Hospital
              </p>
              <h2 className="superadmin-profile-hero-name mt-1 text-xl font-black tracking-tight sm:text-2xl">
                Room &amp; Bed Management
              </h2>
              <p className="superadmin-profile-hero-email mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
                Organize hospital floors, rooms, live bed occupancy, and inpatient allocations from one place.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
            {hospitals.length > 1 && (
              <div className="relative">
                <select
                  aria-label="Select hospital"
                  value={hospitalId}
                  onChange={changeHospital}
                  className="min-h-11 min-w-44 cursor-pointer appearance-none rounded-xl border border-white/25 bg-white/10 pl-3.5 pr-9 text-xs font-bold text-white outline-none backdrop-blur [&>option]:text-slate-900"
                >
                  {hospitals.map((hospital) => (
                    <option key={hospital.id} value={hospital.id}>{hospital.name}</option>
                  ))}
                </select>
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-white/80"
                />
              </div>
            )}
            <button
              type="button"
              onClick={refresh}
              disabled={loading || !hospitalId}
              className="superadmin-hero-secondary-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} aria-hidden="true" />
              Refresh
            </button>
            <button
              type="button"
              disabled={loading || !hospitalId}
              onClick={() => setBedAssignmentOpen(true)}
              className="superadmin-hero-secondary-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-50"
            >
              <BedDouble size={16} aria-hidden="true" /> Bed Assignment
            </button>
            <button
              type="button"
              disabled={!hospitalId}
              onClick={() => setModal({ type: "floor", record: null })}
              className="superadmin-dashboard-accent-button inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
            >
              <Plus size={17} aria-hidden="true" /> Add Floor
            </button>
          </div>
        </div>
      </section>

      {/* KPI Summary Cards — 2 balanced rows of 4 */}
      {summaryCardsSection}

      {hospitalError && !loading && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-semibold text-rose-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="flex items-center gap-2.5">
            <AlertTriangle size={18} className="shrink-0" aria-hidden="true" />
            <span>{hospitalError}</span>
          </span>
          <button
            type="button"
            onClick={() => void loadHospitals()}
            className="inline-flex min-h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-xl border border-rose-300 bg-white px-3.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100 sm:self-center"
          >
            <RefreshCw size={13} aria-hidden="true" /> Retry
          </button>
        </div>
      )}

      {!hospitalError && !hospitalId && !loading && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-semibold text-amber-800">
          No hospital is linked to your account. Ask an administrator to assign your hospital before managing beds.
        </div>
      )}

      {/* Hospital Floors & Rooms */}
      <section className="superadmin-dashboard-section overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.16)]">
        <header className="superadmin-divider flex flex-col justify-between gap-3 border-b bg-gradient-to-r from-[var(--color-light-teal)]/55 via-white to-[var(--color-light-blue)]/45 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
              <Building2 size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="superadmin-heading truncate text-base font-extrabold tracking-tight sm:text-lg">
                Hospital Floors &amp; Rooms
              </h2>
              <p className="superadmin-text-muted truncate text-xs font-medium">
                Select a floor to inspect its rooms, then select a room to filter the live bed board.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(selectedFloorId || selectedRoomId) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedFloorId("");
                  setSelectedRoomId("");
                  setBedPage(1);
                }}
                className="superadmin-shop-btn-reject inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition"
              >
                <RotateCcw size={13} aria-hidden="true" /> Show All
              </button>
            )}
            <button
              type="button"
              onClick={() => setModal({
                type: "room",
                record: { floorId: selectedFloor?.status === "active" ? selectedFloorId : "" },
              })}
              disabled={!hasActiveFloor}
              className="superadmin-action-pill inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50"
            >
              <DoorOpen size={15} aria-hidden="true" /> Add Room
            </button>
            <button
              type="button"
              disabled={!hospitalId}
              onClick={() => setModal({ type: "floor", record: null })}
              className="superadmin-dashboard-accent-button inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={15} aria-hidden="true" /> Add Floor
            </button>
          </div>
        </header>

        <div className="p-4 sm:p-6">
          {floors.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {floors.map((floor) => {
                const active = selectedFloorId === floor.id;
                const isFloorActive = floor.status === "active";
                return (
                  <article
                    key={floor.id}
                    className={`superadmin-shop-grid-card group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5 ${
                      active
                        ? "border-[var(--color-primary)] bg-[var(--color-light-teal)]/55 ring-2 ring-[var(--color-primary)]/20"
                        : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFloorId(active ? "" : floor.id);
                        setSelectedRoomId("");
                        setBedPage(1);
                      }}
                      className="block w-full cursor-pointer text-left"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-0.5 font-mono text-[10px] font-black tracking-wide">
                          {floor.floorCode}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold capitalize ${
                            isFloorActive ? "superadmin-badge-success" : "superadmin-badge-muted"
                          }`}
                        >
                          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
                          {floor.status}
                        </span>
                      </div>

                      <h3 className="superadmin-heading mt-2.5 truncate text-base font-black">
                        {floor.floorName}
                      </h3>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                        <span className="superadmin-table-pill rounded-full border px-2 py-0.5">
                          Floor {floor.floorNumber}
                        </span>
                        <span className="superadmin-table-pill rounded-full border px-2 py-0.5">
                          {floor.totalRooms} rooms
                        </span>
                        <span className="superadmin-table-pill rounded-full border px-2 py-0.5">
                          {floor.totalBeds} beds
                        </span>
                      </div>
                    </button>

                    <div className="superadmin-divider mt-3 flex items-center justify-between gap-2 border-t pt-2.5">
                      <span
                        className="superadmin-text-subtle truncate text-[10px] font-medium"
                        title={`Created by ${floor.createdBy || "—"} · Updated by ${floor.updatedBy || "—"}`}
                      >
                        Updated {formatDate(floor.updatedAt)}
                      </span>
                      <div className="superadmin-shop-view-shell inline-flex shrink-0 items-center gap-0.5 rounded-xl border p-0.5">
                        <button
                          type="button"
                          aria-label={`Edit ${floor.floorName}`}
                          title={`Edit ${floor.floorName}`}
                          onClick={() => setModal({ type: "floor", record: floor })}
                          className="superadmin-shop-icon-btn-blue cursor-pointer rounded-lg p-1.5 transition"
                        >
                          <Pencil size={14} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${floor.floorName}`}
                          title={`Delete ${floor.floorName}`}
                          onClick={() => deleteRecord("floor", floor)}
                          className="superadmin-shop-icon-btn-rose cursor-pointer rounded-lg p-1.5 transition"
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : !loading ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-background)] px-6 py-10 text-center">
              <span className="superadmin-empty-icon flex h-12 w-12 items-center justify-center rounded-2xl">
                <Building2 size={22} aria-hidden="true" />
              </span>
              <p className="superadmin-heading mt-3 text-sm font-extrabold">No floors configured yet</p>
              <p className="superadmin-text-muted mt-1 text-xs">
                Create your first hospital floor to start adding rooms and beds.
              </p>
              <button
                type="button"
                disabled={!hospitalId}
                onClick={() => setModal({ type: "floor", record: null })}
                className="superadmin-dashboard-accent-button mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus size={14} aria-hidden="true" /> Add Floor
              </button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((skeleton) => (
                <div key={skeleton} className="superadmin-skeleton h-32 animate-pulse rounded-2xl" />
              ))}
            </div>
          )}

          {/* Selected Floor Rooms */}
          {selectedFloor && (
            <div className="mt-6 border-t border-[var(--color-border)]/70 pt-5">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h3 className="superadmin-heading text-base font-extrabold">
                    {selectedFloor.floorName}
                    <span className="superadmin-text-muted ml-2 text-xs font-semibold">
                      Floor {selectedFloor.floorNumber} · {visibleRooms.length} room{visibleRooms.length === 1 ? "" : "s"}
                    </span>
                  </h3>
                  <p className="superadmin-text-muted mt-0.5 text-xs">
                    Click any room card to filter the bed board below.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModal({
                    type: "room",
                    record: { floorId: selectedFloor.status === "active" ? selectedFloorId : "" },
                  })}
                  disabled={selectedFloor.status !== "active"}
                  className="superadmin-action-pill inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus size={14} aria-hidden="true" /> Add Room to Floor
                </button>
              </div>

              {visibleRooms.length > 0 ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {visibleRooms.map((room) => {
                    const isSelectedRoom = selectedRoomId === room.id;
                    return (
                      <article
                        key={room.id}
                        className={`superadmin-shop-info-card flex flex-col justify-between rounded-2xl border p-4 transition ${
                          isSelectedRoom
                            ? "border-[var(--color-accent)] bg-[var(--color-light-blue)]/70 ring-2 ring-[var(--color-accent)]/20"
                            : "hover:border-[var(--color-primary)]/40"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedRoomId(isSelectedRoom ? "" : room.id);
                            setBedPage(1);
                          }}
                          className="w-full cursor-pointer text-left"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="superadmin-dashboard-badge-accent rounded-md border px-2 py-0.5 font-mono text-[10px] font-black uppercase">
                              Room {room.roomNumber}
                            </span>
                            <span className="superadmin-table-pill rounded-full border px-2 py-0.5 text-[10px] font-bold">
                              {room.roomType}
                            </span>
                          </div>
                          <h4 className="superadmin-heading mt-2 truncate text-sm font-extrabold">
                            {room.roomName}
                          </h4>
                          <p className="superadmin-text-muted mt-0.5 truncate text-xs">
                            {room.wardName || "No ward assigned"}
                          </p>
                          <p className="mt-2 text-[11px] font-bold text-[var(--color-primary-dark)]">
                            {room.totalBeds} beds · {room.availableBeds} available
                          </p>
                        </button>

                        <div className="superadmin-divider mt-3 flex items-center justify-between gap-2 border-t pt-2.5">
                          <button
                            type="button"
                            disabled={selectedFloor.status !== "active" || room.status !== "active"}
                            title={
                              selectedFloor.status !== "active" || room.status !== "active"
                                ? "Activate the floor and room before adding beds"
                                : `Add bed to Room ${room.roomNumber}`
                            }
                            onClick={() => setModal({
                              type: "bed",
                              record: { floorId: selectedFloorId, roomId: room.id },
                            })}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--color-light-teal)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--color-primary-dark)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Plus size={13} aria-hidden="true" /> Add Bed
                          </button>
                          <div className="superadmin-shop-view-shell inline-flex items-center gap-0.5 rounded-xl border p-0.5">
                            <button
                              type="button"
                              aria-label={`Edit ${room.roomName}`}
                              title={`Edit ${room.roomName}`}
                              onClick={() => setModal({ type: "room", record: room })}
                              className="superadmin-shop-icon-btn-blue cursor-pointer rounded-lg p-1.5 transition"
                            >
                              <Pencil size={13} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${room.roomName}`}
                              title={`Delete ${room.roomName}`}
                              onClick={() => deleteRecord("room", room)}
                              className="superadmin-shop-icon-btn-rose cursor-pointer rounded-lg p-1.5 transition"
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <p className="superadmin-shop-info-card mt-4 rounded-xl border border-dashed px-4 py-6 text-center text-xs font-medium text-[var(--color-text-secondary)]">
                  No rooms added to this floor yet.
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Live Bed Board */}
      <section className="superadmin-table-wrapper overflow-hidden rounded-2xl border shadow-[0_12px_32px_-22px_rgba(8,43,89,0.2)]">
        <header className="superadmin-divider space-y-3 border-b bg-gradient-to-r from-[var(--color-light-teal)]/55 via-white to-[var(--color-light-blue)]/45 p-4 sm:px-6 sm:py-4">
          <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
            <div className="flex min-w-0 items-center gap-3">
              <span className="superadmin-profile-tab-icon-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm">
                <BedDouble size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="superadmin-heading truncate text-base font-extrabold tracking-tight sm:text-lg">
                  Live Bed Board
                </h2>
                <p className="superadmin-text-muted truncate text-xs font-medium">
                  {selectedRoom
                    ? `Room ${selectedRoom.roomNumber} (${selectedRoom.roomName})`
                    : selectedFloor
                      ? selectedFloor.floorName
                      : "All rooms"}
                  {" "}· {visibleBeds.length} matching bed{visibleBeds.length === 1 ? "" : "s"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 lg:justify-end">
              {Object.keys(STATUS_BADGE_MAP).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => {
                    setStatusFilter((current) => (current === status ? "" : status));
                    setBedPage(1);
                  }}
                  className={`cursor-pointer rounded-full border px-2.5 py-1 text-[10px] font-bold transition ${
                    statusFilter === status
                      ? "ring-2 ring-[var(--color-primary)]/30"
                      : "opacity-85 hover:opacity-100"
                  } ${STATUS_BADGE_MAP[status]}`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
                    {status[0].toUpperCase() + status.slice(1)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <label className="relative w-full min-w-0 lg:max-w-sm">
              <span className="sr-only">Search beds</span>
              <Search
                size={16}
                className="superadmin-icon-muted pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setBedPage(1);
                }}
                placeholder="Search bed code, room, type, or patient..."
                className="superadmin-profile-input min-h-10 w-full rounded-xl border pl-10 pr-3.5 text-sm outline-none transition"
              />
            </label>

            <div className="flex flex-wrap items-center gap-2 lg:ml-auto lg:justify-end">
              <span className="superadmin-text-subtle inline-flex items-center gap-1.5 pr-1 text-[11px] font-bold uppercase tracking-wide">
                <SlidersHorizontal size={14} aria-hidden="true" /> Filters
              </span>

              <div className="relative">
                <CustomSelect
                  aria-label="Filter beds by status"
                  value={statusFilter}
                  onChange={(event) => {
                    setStatusFilter(event.target.value);
                    setBedPage(1);
                  }}
                  className="superadmin-profile-input min-h-10 min-w-[145px] cursor-pointer appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none transition"
                >
                  <option value="">All statuses</option>
                  {["available", "occupied", "reserved", "maintenance"].map((status) => (
                    <option key={status} value={status}>
                      {status[0].toUpperCase() + status.slice(1)}
                    </option>
                  ))}
                </CustomSelect>
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className="superadmin-icon-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                />
              </div>

              {hasBedFilters && (
                <button
                  type="button"
                  onClick={clearBedFilters}
                  className="superadmin-shop-btn-reject inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition"
                >
                  <RotateCcw size={13} aria-hidden="true" /> Reset
                </button>
              )}

              <div className="superadmin-shop-view-shell inline-flex rounded-xl border p-1">
                <button
                  type="button"
                  title="Grid view"
                  aria-label="Bed board grid view"
                  aria-pressed={bedViewMode === "grid"}
                  onClick={() => setBedViewMode("grid")}
                  className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition ${
                    bedViewMode === "grid"
                      ? "superadmin-shop-view-active"
                      : "superadmin-text-subtle hover:text-[var(--color-primary)]"
                  }`}
                >
                  <LayoutGrid size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  title="Table view"
                  aria-label="Bed board table view"
                  aria-pressed={bedViewMode === "table"}
                  onClick={() => setBedViewMode("table")}
                  className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition ${
                    bedViewMode === "table"
                      ? "superadmin-shop-view-active"
                      : "superadmin-text-subtle hover:text-[var(--color-primary)]"
                  }`}
                >
                  <List size={15} aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                disabled={!hospitalId}
                onClick={() => setModal({
                  type: "bed",
                  record: selectedFloor?.status === "active"
                    ? {
                      floorId: selectedFloorId,
                      roomId: selectedRoom?.status === "active" ? selectedRoomId : "",
                    }
                    : null,
                })}
                className="superadmin-dashboard-accent-button inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus size={15} aria-hidden="true" /> Add Bed
              </button>
            </div>
          </div>
        </header>

        {loading ? (
          <div className="grid gap-3 p-5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4" aria-label="Loading beds" role="status">
            {[1, 2, 3, 4].map((skeleton) => (
              <div key={skeleton} className="superadmin-skeleton h-32 animate-pulse rounded-2xl" />
            ))}
          </div>
        ) : pagedBeds.length === 0 ? (
          <div className="flex min-h-60 flex-col items-center justify-center px-5 py-12 text-center">
            <span className="superadmin-empty-icon flex h-14 w-14 items-center justify-center rounded-2xl">
              <BedDouble size={24} aria-hidden="true" />
            </span>
            <h3 className="superadmin-heading mt-4 text-sm font-extrabold">
              {hasBedFilters ? "No beds match these filters" : "No beds added yet"}
            </h3>
            <p className="superadmin-text-muted mt-1 max-w-sm text-xs leading-5">
              {hasBedFilters
                ? "Try selecting another floor or room, or reset the search and status filter."
                : "Add beds to your rooms to monitor real-time hospital occupancy."}
            </p>
            {hasBedFilters ? (
              <button
                type="button"
                onClick={clearBedFilters}
                className="superadmin-action-pill mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition"
              >
                <RotateCcw size={14} aria-hidden="true" /> Clear filters
              </button>
            ) : (
              <button
                type="button"
                disabled={!hospitalId}
                onClick={() => setModal({ type: "bed", record: null })}
                className="superadmin-dashboard-accent-button mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus size={15} aria-hidden="true" /> Add Bed
              </button>
            )}
          </div>
        ) : bedViewMode === "grid" ? (
          <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 sm:p-5">
            {pagedBeds.map((bed) => (
              <article
                key={bed.id}
                title={`Created by ${bed.createdBy || "—"} · Updated by ${bed.updatedBy || "—"}`}
                className={`flex flex-col justify-between rounded-2xl border p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                  BED_CARD_STYLES[bed.bedStatus] || BED_CARD_STYLES.maintenance
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-flex rounded-md border border-current/15 bg-white/75 px-2 py-0.5 font-mono text-[10px] font-black tracking-wide">
                        {bed.bedCode}
                      </span>
                      <h3 className="mt-1.5 truncate text-lg font-black leading-tight">
                        Bed {bed.bedNumber}
                      </h3>
                    </div>
                    <BedStatusBadge status={bed.bedStatus} />
                  </div>

                  <p className="mt-2 truncate text-xs font-semibold opacity-80">
                    Room {bed.roomNumber} · {bed.bedType}
                  </p>
                  <p className="mt-1 text-xs font-bold opacity-80 tabular-nums">
                    {formatMoney(bed.dailyCharge)} / day
                  </p>

                  {bed.bedStatus === "occupied" && (
                    <p className="mt-2.5 inline-flex max-w-full items-center gap-1.5 truncate rounded-xl border border-rose-200/80 bg-white/80 px-2.5 py-1 text-xs font-bold text-rose-800">
                      <UserRound size={13} className="shrink-0" aria-hidden="true" />
                      <span className="truncate">{bed.patientName || "Patient admitted"}</span>
                    </p>
                  )}
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-current/10 pt-2.5">
                  <span className="truncate text-[10px] font-semibold opacity-65">
                    {bed.floorName || "Assigned floor"}
                  </span>
                  <div className="inline-flex shrink-0 items-center gap-0.5 rounded-xl border border-current/10 bg-white/85 p-0.5 shadow-xs">
                    <button
                      type="button"
                      title="Edit bed"
                      aria-label={`Edit bed ${bed.bedNumber}`}
                      onClick={() => openBedEditor(bed)}
                      className="superadmin-shop-icon-btn-blue cursor-pointer rounded-lg p-1.5 transition"
                    >
                      <Pencil size={13} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      title="Delete bed"
                      aria-label={`Delete bed ${bed.bedNumber}`}
                      onClick={() => deleteRecord("bed", bed)}
                      className="superadmin-shop-icon-btn-rose cursor-pointer rounded-lg p-1.5 transition"
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[820px] table-auto border-separate border-spacing-0 text-left text-sm">
              <thead className="superadmin-table-header-dark text-[10px] font-extrabold uppercase tracking-[0.08em]">
                <tr>
                  <th className="whitespace-nowrap px-4 py-4">Bed Code</th>
                  <th className="px-4 py-4">Bed</th>
                  <th className="px-4 py-4">Room / Type</th>
                  <th className="whitespace-nowrap px-4 py-4">Daily Charge</th>
                  <th className="px-4 py-4">Patient</th>
                  <th className="whitespace-nowrap px-4 py-4">Status</th>
                  <th className="whitespace-nowrap px-4 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedBeds.map((bed) => (
                  <tr key={bed.id} className="superadmin-table-row group/row transition-colors">
                    <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 group-last/row:border-b-0">
                      <span className="superadmin-table-cell-accent inline-flex rounded-md border px-2 py-1 font-mono text-[11px] font-black">
                        {bed.bedCode}
                      </span>
                    </td>
                    <td className="border-b border-[var(--color-border)] px-4 py-3.5 group-last/row:border-b-0">
                      <p className="superadmin-heading font-extrabold">Bed {bed.bedNumber}</p>
                    </td>
                    <td className="border-b border-[var(--color-border)] px-4 py-3.5 group-last/row:border-b-0">
                      <p className="superadmin-heading whitespace-nowrap font-semibold">Room {bed.roomNumber}</p>
                      <p className="superadmin-text-muted text-xs">{bed.bedType}</p>
                    </td>
                    <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 font-bold tabular-nums group-last/row:border-b-0">
                      {formatMoney(bed.dailyCharge)}
                    </td>
                    <td className="border-b border-[var(--color-border)] px-4 py-3.5 group-last/row:border-b-0">
                      <p className="superadmin-text-body truncate text-xs font-semibold">
                        {bed.bedStatus === "occupied" ? (bed.patientName || "Patient admitted") : "—"}
                      </p>
                    </td>
                    <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 group-last/row:border-b-0">
                      <BedStatusBadge status={bed.bedStatus} />
                    </td>
                    <td className="whitespace-nowrap border-b border-[var(--color-border)] px-4 py-3.5 text-right group-last/row:border-b-0">
                      <div className="superadmin-shop-view-shell inline-flex items-center gap-0.5 rounded-xl border p-1">
                        <button
                          type="button"
                          title="Edit bed"
                          aria-label={`Edit bed ${bed.bedNumber}`}
                          onClick={() => openBedEditor(bed)}
                          className="superadmin-shop-icon-btn-blue cursor-pointer rounded-lg p-2 transition"
                        >
                          <Pencil size={15} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          title="Delete bed"
                          aria-label={`Delete bed ${bed.bedNumber}`}
                          onClick={() => deleteRecord("bed", bed)}
                          className="superadmin-shop-icon-btn-rose cursor-pointer rounded-lg p-2 transition"
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <footer className="superadmin-table-toolbar flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="superadmin-text-muted text-xs">
            Showing <span className="superadmin-heading font-bold">{firstVisibleBed}–{lastVisibleBed}</span> of{" "}
            <span className="superadmin-heading font-bold">{visibleBeds.length}</span> beds
          </p>
          <div className="flex items-center gap-2">
            <span className="superadmin-text-muted mr-1 text-xs font-semibold">
              Page {currentBedPage} of {bedPageCount}
            </span>
            <button
              type="button"
              aria-label="Previous bed page"
              disabled={currentBedPage <= 1}
              onClick={() => setBedPage((value) => Math.max(1, value - 1))}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Next bed page"
              disabled={currentBedPage >= bedPageCount}
              onClick={() => setBedPage((value) => Math.min(bedPageCount, value + 1))}
              className="superadmin-table-action inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          </div>
        </footer>
      </section>

      {bedAllocationHistory}

      {/* Blurred Modal for Floor / Room / Bed */}
      {modal && (
        <div
          className="superadmin-modal-backdrop fixed inset-0 z-[130] flex items-center justify-center overflow-y-auto p-4 backdrop-blur-md"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) setModal(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="bed-management-modal-title"
            className="superadmin-modal-shell max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl"
          >
            <div className="superadmin-profile-hero relative isolate overflow-hidden px-6 py-5">
              <div
                aria-hidden="true"
                className="superadmin-profile-hero-ring absolute -right-10 -top-20 -z-10 h-44 w-44 rounded-full border-[22px]"
              />
              <button
                type="button"
                disabled={saving}
                onClick={() => setModal(null)}
                aria-label="Close dialog"
                className="superadmin-modal-close absolute right-4 top-4 cursor-pointer rounded-full p-2 transition disabled:opacity-50"
              >
                <X size={18} aria-hidden="true" />
              </button>
              <div className="flex items-center gap-3">
                <span className="superadmin-profile-code-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
                  {ModalIcon && <ModalIcon size={20} aria-hidden="true" />}
                </span>
                <div>
                  <p className="superadmin-dashboard-accent text-[10px] font-black uppercase tracking-[0.2em]">
                    Room &amp; Bed Setup
                  </p>
                  <h2
                    id="bed-management-modal-title"
                    className="superadmin-profile-hero-name text-lg font-black"
                  >
                    {modal.record?.id ? "Edit" : "Add"} {modalMeta?.title}
                  </h2>
                  <p className="superadmin-profile-hero-email text-xs">
                    {modalMeta?.subtitle}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              {modal.type === "floor" && (
                <AddFloor
                  initialValue={modal.record}
                  saving={saving}
                  onCancel={() => setModal(null)}
                  onSubmit={saveRecord}
                />
              )}
              {modal.type === "room" && (
                <AddRooms
                  initialValue={modal.record}
                  floors={floors}
                  saving={saving}
                  onCancel={() => setModal(null)}
                  onSubmit={saveRecord}
                />
              )}
              {modal.type === "bed" && (
                <AddBed
                  initialValue={modal.record}
                  floors={floors}
                  rooms={rooms}
                  saving={saving}
                  onCancel={() => setModal(null)}
                  onCreateRoom={() => setModal({
                    type: "room",
                    record: {
                      floorId: floors.some((floor) => floor.id === (modal.record?.floorId || selectedFloorId) && floor.status === "active")
                        ? (modal.record?.floorId || selectedFloorId)
                        : "",
                    },
                  })}
                  onSubmit={saveRecord}
                />
              )}
            </div>
          </section>
        </div>
      )}
      {bedAssignmentModal}
    </div>
  );
}
