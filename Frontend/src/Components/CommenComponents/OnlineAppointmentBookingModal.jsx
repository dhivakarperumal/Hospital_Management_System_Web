import { useEffect, useState } from "react";
import { CalendarDays, CheckCircle2, Clock3, MapPin, Stethoscope, X } from "lucide-react";
import { Link } from "react-router-dom";
import api from "../../api";

function localDateValue() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function OnlineAppointmentBookingModal({ user, onClose }) {
  const isPatientAccount = String(user?.role || "").toLowerCase() === "customer";
  const [hospitals, setHospitals] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [slots, setSlots] = useState([]);
  const [hospitalId, setHospitalId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [date, setDate] = useState(localDateValue);
  const [time, setTime] = useState("");
  const [slotRefresh, setSlotRefresh] = useState(0);
  const [reason, setReason] = useState("");
  const [hospitalsLoading, setHospitalsLoading] = useState(isPatientAccount);
  const [departmentsLoading, setDepartmentsLoading] = useState(false);
  const [doctorsLoading, setDoctorsLoading] = useState(false);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [booking, setBooking] = useState(null);

  useEffect(() => {
    if (!isPatientAccount) return undefined;
    const controller = new AbortController();
    api.get("/customer/appointment-booking/hospitals", { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data?.hospitals)) throw new TypeError("Hospital list response is invalid.");
        setHospitals(data.hospitals);
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.response?.data?.message || "Could not load available hospitals.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setHospitalsLoading(false);
      });
    return () => controller.abort();
  }, [isPatientAccount]);

  useEffect(() => {
    if (!hospitalId) return undefined;
    const controller = new AbortController();
    api.get("/customer/appointment-booking/departments", {
      params: { hospitalId },
      signal: controller.signal,
    })
      .then(({ data }) => {
        if (!Array.isArray(data?.departments)) throw new TypeError("Department list response is invalid.");
        setDepartments(data.departments);
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.response?.data?.message || "Could not load hospital departments.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setDepartmentsLoading(false);
      });
    return () => controller.abort();
  }, [hospitalId]);

  useEffect(() => {
    if (!hospitalId || !departmentId) return undefined;
    const controller = new AbortController();
    api.get("/customer/appointment-booking/doctors", {
      params: { hospitalId, departmentId },
      signal: controller.signal,
    })
      .then(({ data }) => {
        if (!Array.isArray(data?.doctors)) throw new TypeError("Doctor list response is invalid.");
        setDoctors(data.doctors);
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.response?.data?.message || "Could not load doctors for this department.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setDoctorsLoading(false);
      });
    return () => controller.abort();
  }, [departmentId, hospitalId]);

  useEffect(() => {
    if (!hospitalId || !departmentId || !doctorId || !date) return undefined;
    const controller = new AbortController();
    api.get("/customer/appointment-booking/slots", {
      params: { hospitalId, departmentId, doctorId, date },
      signal: controller.signal,
    })
      .then(({ data }) => {
        if (!Array.isArray(data?.slots)) throw new TypeError("Appointment slot response is invalid.");
        setSlots(data.slots);
        setTime("");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.response?.data?.message || "Could not load available appointment times.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setSlotsLoading(false);
      });
    return () => controller.abort();
  }, [date, departmentId, doctorId, hospitalId, slotRefresh]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, submitting]);

  const changeHospital = (value) => {
    setHospitalId(value);
    setDepartmentId("");
    setDoctorId("");
    setDepartments([]);
    setDoctors([]);
    setSlots([]);
    setTime("");
    setError("");
    if (value) setDepartmentsLoading(true);
  };

  const changeDepartment = (value) => {
    setDepartmentId(value);
    setDoctorId("");
    setDoctors([]);
    setSlots([]);
    setTime("");
    setError("");
    if (value) setDoctorsLoading(true);
  };

  const changeDoctorOrDate = (nextDoctorId, nextDate) => {
    setDoctorId(nextDoctorId);
    setDate(nextDate);
    setSlots([]);
    setTime("");
    setError("");
    if (hospitalId && departmentId && nextDoctorId && nextDate) setSlotsLoading(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!hospitalId || !departmentId || !doctorId || !date || !time || !reason.trim()) {
      setError("Choose a hospital, department, doctor, date, time, and enter a visit reason.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const { data } = await api.post("/customer/appointments", {
        hospitalId,
        departmentId,
        doctorId,
        appointmentDate: date,
        appointmentTime: time,
        reasonForVisit: reason.trim(),
      });
      if (!data?.appointment?.appointment_code) {
        throw new TypeError("Appointment confirmation response is invalid.");
      }
      setBooking(data.appointment);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not book the appointment.");
      if (requestError.response?.status === 409) {
        setTime("");
        setSlotsLoading(true);
        setSlotRefresh((refresh) => refresh + 1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const selectedHospital = hospitals.find((hospital) => String(hospital.id) === String(hospitalId));
  const selectedDoctor = doctors.find((doctor) => String(doctor.id) === String(doctorId));
  const inputClass = "mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400";

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="online-appointment-title"
        className="max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl"
      >
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-orange-100 bg-white px-5 py-4 sm:px-7">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-orange-600">Online booking</p>
            <h2 id="online-appointment-title" className="mt-1 text-xl font-black text-slate-900 sm:text-2xl">
              {booking ? "Appointment booked" : "Book an appointment"}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {booking ? "Your appointment has been reserved." : "Choose a hospital, specialist, and available time."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close appointment booking"
            className="rounded-xl p-2 text-slate-500 transition hover:bg-orange-50 hover:text-orange-700 disabled:opacity-50"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        {!isPatientAccount ? (
          <div className="px-5 py-10 text-center sm:px-8">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-orange-600">
              <Stethoscope size={25} aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-lg font-bold text-slate-900">Sign in with your patient account</h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
              Online appointment booking requires a customer account with your name, email, and phone number.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/login" onClick={onClose} className="rounded-xl bg-orange-600 px-5 py-3 text-sm font-bold text-white hover:bg-orange-700">
                Sign in
              </Link>
              <Link to="/register" onClick={onClose} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">
                Create account
              </Link>
            </div>
          </div>
        ) : booking ? (
          <div className="px-5 py-8 sm:px-8">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
              <CheckCircle2 size={38} className="mx-auto text-emerald-600" aria-hidden="true" />
              <h3 className="mt-3 text-lg font-extrabold text-emerald-900">Booking confirmed</h3>
              <p className="mt-1 text-sm text-emerald-800">Appointment ID: <strong>{booking.appointment_code}</strong></p>
            </div>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              {[
                ["Hospital", booking.branch_name || selectedHospital?.name],
                ["Doctor", booking.doctor_name || selectedDoctor?.name],
                ["Date", formatDate(booking.appointment_date)],
                ["Time", String(booking.appointment_time || "").slice(0, 5)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-slate-200 p-4">
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</dt>
                  <dd className="mt-1 text-sm font-bold text-slate-800">{value || "—"}</dd>
                </div>
              ))}
            </dl>
            <button type="button" onClick={onClose} className="mt-6 w-full rounded-xl bg-orange-600 px-5 py-3 text-sm font-bold text-white hover:bg-orange-700">
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-5 px-5 py-5 sm:px-7 sm:py-6">
            <div className="rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-600">
              Booking for <strong className="text-slate-800">{user.name || user.username}</strong>
              <span className="mx-1.5">·</span>{user.phone || "No phone on profile"}
            </div>

            {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">{error}</p>}

            <label className="block">
              <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <MapPin size={13} aria-hidden="true" /> Hospital
              </span>
              <select required value={hospitalId} onChange={(event) => changeHospital(event.target.value)} className={inputClass} disabled={hospitalsLoading}>
                <option value="">{hospitalsLoading ? "Loading hospitals..." : "Choose a hospital"}</option>
                {hospitals.map((hospital) => (
                  <option key={hospital.id} value={hospital.id}>
                    {[hospital.name, hospital.city, hospital.state].filter(Boolean).join(" · ")}
                  </option>
                ))}
              </select>
              {!hospitalsLoading && !hospitals.length && !error && (
                <span className="mt-1 block text-xs text-slate-500">No hospitals are currently accepting online bookings.</span>
              )}
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Department</span>
                <select required value={departmentId} onChange={(event) => changeDepartment(event.target.value)} className={inputClass} disabled={!hospitalId || departmentsLoading}>
                  <option value="">{departmentsLoading ? "Loading departments..." : "Choose department"}</option>
                  {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <Stethoscope size={13} aria-hidden="true" /> Doctor
                </span>
                <select required value={doctorId} onChange={(event) => changeDoctorOrDate(event.target.value, date)} className={inputClass} disabled={!departmentId || doctorsLoading}>
                  <option value="">{doctorsLoading ? "Loading doctors..." : "Choose doctor"}</option>
                  {doctors.map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>
                      {[doctor.name, doctor.specialization || doctor.department].filter(Boolean).join(" · ")}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block">
              <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <CalendarDays size={13} aria-hidden="true" /> Appointment date
              </span>
              <input
                type="date"
                required
                min={localDateValue()}
                value={date}
                onChange={(event) => changeDoctorOrDate(doctorId, event.target.value)}
                className={inputClass}
              />
            </label>

            <fieldset>
              <legend className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <Clock3 size={13} aria-hidden="true" /> Available time
              </legend>
              {!doctorId ? (
                <p className="mt-2 text-xs text-slate-500">Select a doctor to see available appointment times.</p>
              ) : slotsLoading ? (
                <p role="status" className="mt-2 text-xs text-slate-500">Loading available times...</p>
              ) : slots.length ? (
                <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {slots.map((slot) => (
                    <button
                      key={slot.time}
                      type="button"
                      aria-pressed={time === slot.time}
                      onClick={() => setTime(slot.time)}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                        time === slot.time
                          ? "border-orange-500 bg-orange-600 text-white"
                          : "border-slate-200 text-slate-700 hover:border-orange-300 hover:bg-orange-50"
                      }`}
                    >
                      {slot.time}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-500">No available times for this date. Try another date.</p>
              )}
            </fieldset>

            <label className="block">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Reason for visit</span>
              <textarea
                required
                maxLength={500}
                rows={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Briefly describe why you need an appointment"
                className={`${inputClass} resize-y`}
              />
              <span className="mt-1 block text-right text-[10px] text-slate-400">{reason.length}/500</span>
            </label>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button type="button" onClick={onClose} disabled={submitting} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                Cancel
              </button>
              <button type="submit" disabled={submitting || hospitalsLoading} className="rounded-xl bg-orange-600 px-5 py-3 text-sm font-bold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60">
                {submitting ? "Booking..." : "Confirm appointment"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
