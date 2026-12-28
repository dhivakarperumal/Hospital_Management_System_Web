import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, BedDouble, Building2, CheckCircle2, Clock3, DoorOpen, LoaderCircle,
  Pencil, Plus, RefreshCw, Search, Trash2, UserRound, X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../../api";
import AddBed from "./AddBed";
import AddFloor from "./AddFloor";
import AddRooms from "./AddRooms";

const STATUS_STYLES = {
  available: "border-emerald-200 bg-emerald-50 text-emerald-800",
  occupied: "border-rose-200 bg-rose-50 text-rose-800",
  reserved: "border-amber-200 bg-amber-50 text-amber-800",
  maintenance: "border-slate-200 bg-slate-100 text-slate-600",
};

const SUMMARY_CARDS = [
  { key: "totalFloors", label: "Total floors", icon: Building2, tone: "teal" },
  { key: "totalRooms", label: "Total rooms", icon: DoorOpen, tone: "blue" },
  { key: "totalBeds", label: "Total beds", icon: BedDouble, tone: "indigo" },
  { key: "availableBeds", label: "Available", icon: CheckCircle2, tone: "green" },
  { key: "occupiedBeds", label: "Occupied", icon: UserRound, tone: "rose" },
  { key: "reservedBeds", label: "Reserved", icon: Clock3, tone: "amber" },
  { key: "maintenanceBeds", label: "Maintenance", icon: Activity, tone: "slate" },
];

const SUMMARY_TONES = {
  teal: "bg-teal-50 text-teal-700",
  blue: "bg-sky-50 text-sky-700",
  indigo: "bg-indigo-50 text-indigo-700",
  green: "bg-emerald-50 text-emerald-700",
  rose: "bg-rose-50 text-rose-700",
  amber: "bg-amber-50 text-amber-700",
  slate: "bg-slate-100 text-slate-600",
};

const formatDate = (value) => value
  ? new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
  : "—";

export default function RoomBedManagement() {
  const [hospitals, setHospitals] = useState([]);
  const [hospitalId, setHospitalId] = useState("");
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
  const [bedPage, setBedPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState(null);

  const loadData = useCallback(async (selectedHospitalId, nextAllocationPage = 1) => {
    if (!selectedHospitalId) return;
    setLoading(true);
    try {
      const params = { hospitalId: selectedHospitalId };
      const [dashboardResponse, floorsResponse, roomsResponse, bedsResponse, historyResponse] = await Promise.all([
        api.get("/room-beds/dashboard", { params }),
        api.get("/room-beds/floors", { params }),
        api.get("/room-beds/rooms", { params: { ...params, includeInactive: true } }),
        api.get("/room-beds/beds", { params: { ...params, includeInactive: true } }),
        api.get("/room-beds/allocations", { params: { ...params, page: nextAllocationPage, pageSize: 8 } }),
      ]);
      setSummary(dashboardResponse.data.data);
      setFloors(floorsResponse.data.data);
      setRooms(roomsResponse.data.data);
      setBeds(bedsResponse.data.data);
      setAllocations(historyResponse.data.data.allocations);
      setAllocationTotal(historyResponse.data.data.pagination.total);
      setAllocationPage(nextAllocationPage);
    } catch (error) {
      console.error("Could not load bed management data:", error);
      toast.error(error.response?.data?.message || "Could not load the bed management dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api.get("/room-beds/hospitals")
      .then(({ data }) => {
        if (!active) return;
        const availableHospitals = data.data || [];
        setHospitals(availableHospitals);
        const savedHospitalId = availableHospitals[0]?.id || "";
        setHospitalId(savedHospitalId);
        if (savedHospitalId) void loadData(savedHospitalId, 1);
        else setLoading(false);
      })
      .catch((error) => {
        if (!active) return;
        console.error("Could not load hospital choices for bed management:", error);
        toast.error(error.response?.data?.message || "Could not identify your hospital.");
        setLoading(false);
      });
    return () => { active = false; };
  }, [loadData]);

  const changeHospital = (event) => {
    setSelectedFloorId("");
    setSelectedRoomId("");
    setBedPage(1);
    setAllocationPage(1);
    setHospitalId(event.target.value);
    void loadData(event.target.value, 1);
  };

  const selectedFloor = floors.find((floor) => floor.id === selectedFloorId);
  const visibleRooms = useMemo(
    () => rooms.filter((room) => room.floorId === selectedFloorId),
    [rooms, selectedFloorId],
  );
  const visibleBeds = useMemo(() => beds.filter((bed) => (
    (!selectedFloorId || bed.floorId === selectedFloorId)
    && (!selectedRoomId || bed.roomId === selectedRoomId)
    && (!statusFilter || bed.bedStatus === statusFilter)
    && (!search || [
      bed.bedNumber, bed.bedCode, bed.roomNumber, bed.patientName, bed.patientCode,
    ].some((value) => String(value || "").toLowerCase().includes(search.trim().toLowerCase())))
  )), [beds, search, selectedFloorId, selectedRoomId, statusFilter]);
  const bedPageCount = Math.max(1, Math.ceil(visibleBeds.length / 16));
  const pagedBeds = visibleBeds.slice((bedPage - 1) * 16, bedPage * 16);
  const allocationPageCount = Math.max(1, Math.ceil(allocationTotal / 8));

  const refresh = () => loadData(hospitalId, allocationPage);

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

  const openBedEditor = (bed) => setModal({
    type: "bed",
    record: { ...bed, status: bed.bedStatus, dailyCharge: String(bed.dailyCharge ?? 0) },
  });

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-r from-[#073A52] via-[#086D78] to-[#0C9B89] p-6 text-white shadow-lg sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-teal-100">Hospital operations</p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">Floor &amp; Bed Management</h1>
          <p className="mt-2 max-w-xl text-sm text-teal-50/90">Plan rooms, monitor bed occupancy, and keep each admission connected to its bed.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hospitals.length > 1 && (
            <select aria-label="Select hospital" value={hospitalId} onChange={changeHospital}
              className="min-w-48 rounded-xl border border-white/25 bg-white/10 px-3 py-2.5 text-sm font-semibold text-white outline-none [&>option]:text-slate-900">
              {hospitals.map((hospital) => <option key={hospital.id} value={hospital.id}>{hospital.name}</option>)}
            </select>
          )}
          <button type="button" onClick={refresh} disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2.5 text-sm font-bold transition hover:bg-white/20 disabled:opacity-60">
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </header>

      <section aria-label="Bed management summary" className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        {SUMMARY_CARDS.map(({ key, label, icon: Icon, tone }) => (
          <article key={key} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${SUMMARY_TONES[tone]}`}><Icon size={19} /></div>
            <p className="text-2xl font-black text-slate-800">{summary[key] ?? "—"}</p>
            <p className="mt-1 text-xs font-semibold text-slate-500">{label}</p>
          </article>
        ))}
      </section>

      {!hospitalId && !loading && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm font-medium text-amber-800">
          No hospital is linked to your account. Ask an administrator to assign your hospital before managing beds.
        </div>
      )}

      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-extrabold text-slate-800">Hospital floors</h2>
            <p className="mt-1 text-sm text-slate-500">Choose a floor, then a room, to inspect its bed grid.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setModal({
              type: "room",
              record: { floorId: selectedFloor?.status === "active" ? selectedFloorId : "" },
            })}
              disabled={!floors.some((floor) => floor.status === "active")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200 px-4 py-2.5 text-sm font-bold text-teal-800 hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50">
              <DoorOpen size={17} /> Add room
            </button>
            <button type="button" onClick={() => setModal({ type: "floor", record: null })}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-800">
              <Plus size={17} /> Add floor
            </button>
          </div>
        </div>

        <div className="mt-5 flex gap-3 overflow-x-auto pb-2">
          {floors.map((floor) => {
            const active = selectedFloorId === floor.id;
            return (
              <article key={floor.id} className={`min-w-52 rounded-2xl border p-4 transition ${active ? "border-teal-500 bg-teal-50 ring-2 ring-teal-100" : "border-slate-200 bg-slate-50 hover:border-teal-200"}`}>
                <button type="button" onClick={() => { setSelectedFloorId(floor.id); setSelectedRoomId(""); setBedPage(1); }}
                  className="block w-full text-left">
                  <p className="text-xs font-bold uppercase tracking-wider text-teal-700">{floor.floorCode}</p>
                  <h3 className="mt-1 font-extrabold text-slate-800">{floor.floorName}</h3>
                  <p className="mt-1 text-xs text-slate-500">Floor {floor.floorNumber} · {floor.totalRooms} rooms · {floor.totalBeds} beds</p>
                  <p className="mt-2 truncate text-[10px] text-slate-400" title={`Created by ${floor.createdBy || "—"} · Updated by ${floor.updatedBy || "—"}`}>
                    Created {formatDate(floor.createdAt)} · Updated {formatDate(floor.updatedAt)}
                  </p>
                </button>
                <div className="mt-3 flex justify-end gap-1">
                  <button type="button" aria-label={`Edit ${floor.floorName}`} onClick={() => setModal({ type: "floor", record: floor })}
                    className="rounded-lg p-2 text-slate-500 hover:bg-white hover:text-teal-700"><Pencil size={15} /></button>
                  <button type="button" aria-label={`Delete ${floor.floorName}`} onClick={() => deleteRecord("floor", floor)}
                    className="rounded-lg p-2 text-slate-500 hover:bg-white hover:text-rose-700"><Trash2 size={15} /></button>
                </div>
              </article>
            );
          })}
          {!loading && floors.length === 0 && (
            <p className="rounded-2xl border border-dashed border-slate-300 px-5 py-8 text-sm text-slate-500">Create your first floor to start setting up rooms and beds.</p>
          )}
        </div>

        {selectedFloor && (
          <div className="mt-6 border-t border-slate-100 pt-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-base font-extrabold text-slate-800">{selectedFloor.floorName} <span className="font-medium text-slate-400">/ Floor {selectedFloor.floorNumber}</span></h3>
                <p className="mt-1 text-sm text-slate-500">Select a room to show its beds.</p>
              </div>
              <button type="button" onClick={() => setModal({
                type: "room",
                record: { floorId: selectedFloor.status === "active" ? selectedFloorId : "" },
              })}
                disabled={selectedFloor.status !== "active"}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200 px-3.5 py-2 text-sm font-bold text-teal-800 hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50">
                <Plus size={16} /> Add room
              </button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {visibleRooms.map((room) => (
                <article key={room.id} className={`rounded-2xl border p-4 transition ${selectedRoomId === room.id ? "border-sky-400 bg-sky-50 ring-2 ring-sky-100" : "border-slate-200 hover:border-sky-200"}`}>
                  <button type="button" className="w-full text-left" onClick={() => { setSelectedRoomId(room.id); setBedPage(1); }}>
                    <p className="text-xs font-bold uppercase tracking-wider text-sky-700">Room {room.roomNumber} · {room.roomType}</p>
                    <h4 className="mt-1 font-extrabold text-slate-800">{room.roomName}</h4>
                    <p className="mt-1 text-xs text-slate-500">{room.wardName || "No ward assigned"} · {room.totalBeds} beds · {room.availableBeds} available</p>
                  </button>
                  <div className="mt-3 flex items-center justify-between">
                    <button type="button" onClick={() => setModal({ type: "bed", record: { floorId: selectedFloorId, roomId: room.id } })}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold text-teal-700 hover:bg-teal-50"><Plus size={14} /> Add bed</button>
                    <div className="flex gap-1">
                      <button type="button" aria-label={`Edit ${room.roomName}`} onClick={() => setModal({ type: "room", record: room })}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-teal-700"><Pencil size={14} /></button>
                      <button type="button" aria-label={`Delete ${room.roomName}`} onClick={() => deleteRecord("room", room)}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-rose-700"><Trash2 size={14} /></button>
                    </div>
                  </div>
                </article>
              ))}
              {!loading && visibleRooms.length === 0 && <p className="text-sm text-slate-500">No rooms on this floor yet.</p>}
            </div>
          </div>
        )}
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-end">
          <div>
            <h2 className="text-lg font-extrabold text-slate-800">Live bed board</h2>
            <p className="mt-1 text-sm text-slate-500">{selectedRoomId ? `Room ${rooms.find((room) => room.id === selectedRoomId)?.roomNumber || ""}` : selectedFloor ? selectedFloor.floorName : "All rooms"} · {visibleBeds.length} matching beds</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(event) => { setSearch(event.target.value); setBedPage(1); }}
                placeholder="Search bed, room, patient" className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-teal-500 sm:w-64" />
            </label>
            <select aria-label="Filter beds by status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setBedPage(1); }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
              <option value="">All statuses</option>
              {["available", "occupied", "reserved", "maintenance"].map((status) => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}
            </select>
            <button type="button" onClick={() => setModal({ type: "bed", record: selectedFloorId ? { floorId: selectedFloorId } : null })}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800">
              <Plus size={16} /> Add bed
            </button>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold text-slate-600">
          {Object.entries(STATUS_STYLES).map(([status, style]) => (
            <span key={status} className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 ${style}`}>
              <span className="h-2 w-2 rounded-full bg-current" /> {status[0].toUpperCase() + status.slice(1)}
            </span>
          ))}
        </div>
        {loading ? (
          <div className="flex min-h-44 items-center justify-center gap-2 text-sm font-semibold text-slate-500"><LoaderCircle className="animate-spin" size={19} /> Loading beds…</div>
        ) : pagedBeds.length ? (
          <>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
              {pagedBeds.map((bed) => (
                <article key={bed.id} title={`Created by ${bed.createdBy || "—"} · Updated by ${bed.updatedBy || "—"}`}
                  className={`group relative rounded-2xl border p-3.5 transition hover:-translate-y-0.5 hover:shadow-md ${STATUS_STYLES[bed.bedStatus] || STATUS_STYLES.maintenance}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider opacity-70">{bed.bedCode}</p>
                      <h3 className="mt-1 text-lg font-black">Bed {bed.bedNumber}</h3>
                    </div>
                    <BedDouble size={19} />
                  </div>
                  <p className="mt-2 truncate text-xs font-semibold opacity-80">Room {bed.roomNumber} · {bed.bedType}</p>
                  <p className="mt-1 text-[11px] opacity-75">Daily charge {Number(bed.dailyCharge || 0).toLocaleString()}</p>
                  {bed.bedStatus === "occupied" && <p className="mt-2 truncate text-xs font-bold"><UserRound size={13} className="mr-1 inline" />{bed.patientName || "Patient admitted"}</p>}
                  <p className="mt-2 text-[11px] capitalize opacity-70">{bed.bedStatus}</p>
                  <div className="absolute right-2 top-2 hidden gap-1 group-hover:flex group-focus-within:flex">
                    <button type="button" title="Edit bed" aria-label={`Edit bed ${bed.bedNumber}`} onClick={() => openBedEditor(bed)}
                      className="rounded-lg bg-white/80 p-1.5 text-slate-700 hover:bg-white"><Pencil size={13} /></button>
                    <button type="button" title="Delete bed" aria-label={`Delete bed ${bed.bedNumber}`} onClick={() => deleteRecord("bed", bed)}
                      className="rounded-lg bg-white/80 p-1.5 text-rose-700 hover:bg-white"><Trash2 size={13} /></button>
                  </div>
                </article>
              ))}
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-sm text-slate-500">
              <span>Page {bedPage} of {bedPageCount}</span>
              <div className="flex gap-2">
                <button type="button" disabled={bedPage <= 1} onClick={() => setBedPage((page) => page - 1)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40">Previous</button>
                <button type="button" disabled={bedPage >= bedPageCount} onClick={() => setBedPage((page) => page + 1)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40">Next</button>
              </div>
            </div>
          </>
        ) : (
          <div className="mt-5 rounded-2xl border border-dashed border-slate-300 py-12 text-center">
            <BedDouble className="mx-auto text-slate-300" size={32} />
            <p className="mt-2 text-sm font-semibold text-slate-600">No beds match these filters.</p>
            <p className="mt-1 text-xs text-slate-400">Try another room or clear the search and status filter.</p>
          </div>
        )}
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-extrabold text-slate-800">Bed allocation history</h2>
            <p className="mt-1 text-sm text-slate-500">Admission and discharge history for this hospital.</p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">{allocations.length} recent records</span>
        </div>
        <div className="mt-4 divide-y divide-slate-100">
          {allocations.map((allocation) => (
            <article key={allocation.allocationId} className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <p className="truncate font-bold text-slate-800">{allocation.patientName} <span className="font-medium text-slate-400">· {allocation.patientCode || allocation.patientId}</span></p>
                <p className="mt-1 text-xs text-slate-500">{allocation.floorName} / Room {allocation.roomNumber} / Bed {allocation.bedNumber} · Admission {allocation.admissionId}</p>
                <p className="mt-1 text-xs text-slate-400">{formatDate(allocation.allocatedAt)}{allocation.dischargedAt ? ` · Discharged ${formatDate(allocation.dischargedAt)}` : ""}</p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${allocation.status === "active" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>
                  {allocation.status === "active" ? "Inpatient" : "Discharged"}
                </span>
                {allocation.status === "active" && (
                  <button type="button" onClick={() => discharge(allocation)}
                    className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50">Discharge</button>
                )}
              </div>
            </article>
          ))}
          {!loading && allocations.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No patient bed allocations have been recorded yet.</p>}
        </div>
        {allocationPageCount > 1 && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-4 text-sm text-slate-500">
            <span>Page {allocationPage} of {allocationPageCount}</span>
            <div className="flex gap-2">
              <button type="button" disabled={allocationPage <= 1 || loading} onClick={() => loadData(hospitalId, allocationPage - 1)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40">Previous</button>
              <button type="button" disabled={allocationPage >= allocationPageCount || loading} onClick={() => loadData(hospitalId, allocationPage + 1)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </section>

      {modal && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setModal(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="bed-management-modal-title"
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 id="bed-management-modal-title" className="text-lg font-extrabold capitalize text-slate-800">
                  {modal.record?.id ? "Edit" : "Add"} {modal.type}
                </h2>
                <p className="mt-1 text-xs text-slate-500">Changes are saved to the selected hospital.</p>
              </div>
              <button type="button" disabled={saving} onClick={() => setModal(null)} aria-label="Close dialog"
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"><X size={19} /></button>
            </div>
            {modal.type === "floor" && <AddFloor initialValue={modal.record} saving={saving} onCancel={() => setModal(null)} onSubmit={saveRecord} />}
            {modal.type === "room" && <AddRooms initialValue={modal.record} floors={floors} saving={saving} onCancel={() => setModal(null)} onSubmit={saveRecord} />}
            {modal.type === "bed" && (
              <AddBed
                initialValue={modal.record}
                floors={floors}
                rooms={rooms}
                saving={saving}
                onCancel={() => setModal(null)}
                onCreateRoom={() => setModal({
                  type: "room",
                  record: { floorId: modal.record?.floorId || selectedFloorId },
                })}
                onSubmit={saveRecord}
              />
            )}
          </section>
        </div>
      )}
    </div>
  );
}
