const { randomUUID } = require("node:crypto");
const { recordExternalLedgerEntry } = require("./financeService");

const STATUSES = ["Booked", "Confirmed", "Checked-In", "Waiting", "In Consultation", "Completed", "Cancelled", "No-Show", "Rescheduled"];
const APPOINTMENT_TYPES = ["In-Person", "Video Consultation", "Follow-up"];
const BOOKING_SOURCES = ["Reception", "Website", "Mobile App", "Phone Call", "Walk-in"];
const CONSULTATION_TYPES = ["New Consultation", "Review Consultation", "Emergency"];
const PAYMENT_METHODS = ["Cash", "UPI", "Card", "Online", "Insurance", "Pay Later"];
const PAYMENT_STATUSES = ["Paid", "Pending", "Partial"];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DEFAULT_DEPARTMENTS = [
  "General Medicine", "Cardiology", "Neurology", "Orthopaedics", "Dermatology",
  "Paediatrics", "Gynaecology", "ENT", "Ophthalmology", "Dental", "Oncology",
  "Emergency", "Radiology", "Physiotherapy",
];

function parseJson(value, fallback = []) {
  if (Array.isArray(value) || (value && typeof value === "object")) return value;
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function appointmentJsonArray(value, field) {
  const records = parseJson(value, []);
  if (!Array.isArray(records)) {
    throw new Error(`Appointment ${field} data must be a JSON array.`);
  }
  return records;
}

function dateIsValid(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || "")) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

function dateValue(value) {
  if (value instanceof Date) {
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
  }
  return String(value || "").slice(0, 10);
}

function normalizeMoney(value, field) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > 100000000) {
    const error = new Error(`${field} must be a non-negative amount.`);
    error.status = 400;
    throw error;
  }
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function validateAppointment(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    const error = new Error("Appointment details are required.");
    error.status = 400;
    throw error;
  }
  const patientId = String(body.patientId || "").trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(patientId)) {
    const error = new Error("Select a registered patient.");
    error.status = 400;
    throw error;
  }
  if (!String(body.doctorId || "").trim() || !String(body.departmentId || "").trim()) {
    const error = new Error("Select a department and doctor.");
    error.status = 400;
    throw error;
  }
  if (!dateIsValid(body.appointmentDate) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(body.appointmentTime || ""))) {
    const error = new Error("Choose a valid appointment date and available time.");
    error.status = 400;
    throw error;
  }
  const requiredText = [
    ["reasonForVisit", "Reason for visit"],
    ["appointmentType", "Appointment type"],
    ["bookingSource", "Booking source"],
    ["consultationType", "Consultation type"],
  ];
  for (const [field, label] of requiredText) {
    if (!String(body[field] || "").trim()) {
      const error = new Error(`${label} is required.`);
      error.status = 400;
      throw error;
    }
  }
  if (!APPOINTMENT_TYPES.includes(body.appointmentType) ||
      !BOOKING_SOURCES.includes(body.bookingSource) ||
      !CONSULTATION_TYPES.includes(body.consultationType) ||
      !PAYMENT_METHODS.includes(body.paymentMethod || "Pay Later") ||
      !PAYMENT_STATUSES.includes(body.paymentStatus || "Pending")) {
    const error = new Error("One or more appointment or payment options are invalid.");
    error.status = 400;
    throw error;
  }
  return {
    ...body,
    patientId,
    doctorId: String(body.doctorId).trim(),
    departmentId: String(body.departmentId).trim().slice(0, 191),
    appointmentTime: `${body.appointmentTime}:00`,
    slotDuration: Math.max(5, Math.min(240, Math.floor(Number(body.slotDuration) || 30))),
    consultationFee: normalizeMoney(body.consultationFee ?? 0, "Consultation fee"),
    discount: normalizeMoney(body.discount ?? 0, "Discount"),
    tax: normalizeMoney(body.tax ?? 0, "Tax"),
    totalAmount: normalizeMoney(body.totalAmount ?? 0, "Total amount"),
  };
}

function createAppointmentService(pool, adminCodeSettingsService = null) {
  const postLedgerEntry = (executor, payload) => recordExternalLedgerEntry(executor, payload, adminCodeSettingsService);
  async function getActor(actorUserId) {
    const [rows] = await pool.execute(
      "SELECT id, user_id, hospital_id FROM users WHERE user_id = ? LIMIT 1",
      [actorUserId],
    );
    if (!rows[0]) {
      const error = new Error("The authenticated user account was not found.");
      error.status = 401;
      throw error;
    }
    if (!rows[0].hospital_id) {
      const error = new Error("Your account is not associated with an authorized hospital branch.");
      error.status = 403;
      throw error;
    }
    return rows[0];
  }

  async function getBranch(executor, hospitalId) {
    const [rows] = await executor.execute(
      "SELECT id, hospital_uuid, shop_name, departments, working_days, opening_time, closing_time FROM hospital_branches WHERE id = ? LIMIT 1",
      [hospitalId],
    );
    if (!rows[0]) {
      const error = new Error("The authorized hospital branch was not found.");
      error.status = 403;
      throw error;
    }
    return rows[0];
  }

  async function getBookableBranch(executor, hospitalId) {
    const id = Number(hospitalId);
    if (!Number.isSafeInteger(id) || id < 1) {
      const error = new Error("Select a valid hospital.");
      error.status = 400;
      throw error;
    }
    const [rows] = await executor.execute(
      `SELECT id, hospital_uuid, shop_name, departments, working_days, opening_time, closing_time
       FROM hospital_branches
       WHERE id = ? AND status = 'active' AND approval_status = 'approved'
       LIMIT 1`,
      [id],
    );
    if (!rows[0]) {
      const error = new Error("The selected hospital is not available for online booking.");
      error.status = 404;
      throw error;
    }
    return rows[0];
  }

  async function getCustomer(actorUserId) {
    const [rows] = await pool.execute(
      `SELECT user_id, username, email, phone, role, status
       FROM users WHERE user_id = ? LIMIT 1`,
      [actorUserId],
    );
    const customer = rows[0];
    if (!customer || customer.status !== "active") {
      const error = new Error("Your customer account is unavailable. Sign in again.");
      error.status = 401;
      throw error;
    }
    if (String(customer.role).toLowerCase() !== "customer") {
      const error = new Error("Sign in with a patient account to book online.");
      error.status = 403;
      throw error;
    }
    if (!String(customer.username || "").trim() || !String(customer.phone || "").trim() ||
        !String(customer.email || "").trim()) {
      const error = new Error("Add your name, phone number, and email to your account before booking.");
      error.status = 400;
      throw error;
    }
    return customer;
  }

  async function getDoctor(executor, hospitalId, doctorId, departmentId) {
    const [rows] = await executor.execute(
      `SELECT u.user_id AS doctor_id, e.first_name, e.last_name, e.department,
              e.designation, e.professional_specialization
       FROM hospital_employees e
       INNER JOIN users u ON u.id = e.user_id
       WHERE u.hospital_id = ? AND u.status = 'active' AND e.account_status = 'active'
         AND u.user_id = ?
         AND (LOWER(TRIM(e.department)) = LOWER(TRIM(?))
           OR LOWER(TRIM(e.professional_specialization)) = LOWER(TRIM(?))
           OR JSON_SEARCH(e.education, 'one', ?, NULL, '$[*].specialization') IS NOT NULL)
         AND (LOWER(e.designation) LIKE '%doctor%' OR LOWER(e.role) = 'doctor'
           OR LOWER(e.login_role) = 'doctor' OR e.professional_registration_number IS NOT NULL)
       LIMIT 1`,
      [hospitalId, doctorId, departmentId, departmentId, departmentId],
    );
    if (!rows[0]) {
      const error = new Error("The selected doctor is not active in this hospital department.");
      error.status = 400;
      throw error;
    }
    return rows[0];
  }

  async function getSchedule(executor, branch, doctorId, date) {
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    const [rows] = await executor.execute(
      "SELECT starts_at, ends_at, slot_duration FROM doctor_schedules WHERE branch_id = ? AND doctor_id = ? AND weekday = ? LIMIT 1",
      [branch.id, doctorId, weekday],
    );
    if (rows[0]) return rows[0];
    const [configured] = await executor.execute(
      "SELECT id FROM doctor_schedules WHERE branch_id = ? AND doctor_id = ? LIMIT 1",
      [branch.id, doctorId],
    );
    if (configured.length) return null;

    const workingDays = parseJson(branch.working_days, []);
    const normalizedDays = workingDays.map((day) => String(day).toLowerCase());
    const dayName = DAY_NAMES[weekday].toLowerCase();
    const isWorkingDay = normalizedDays.length
      ? normalizedDays.some((day) => day === dayName || day === String(weekday))
      : weekday >= 1 && weekday <= 6;
    if (!isWorkingDay) return null;
    return {
      starts_at: branch.opening_time || "09:00:00",
      ends_at: branch.closing_time || "17:00:00",
      slot_duration: 30,
    };
  }

  async function readAvailability(executor, branch, doctorId, date) {
    const doctorSchedule = await getSchedule(executor, branch, doctorId, date);
    if (!doctorSchedule) return { slots: [], slotDuration: 30 };
    const duration = Number(doctorSchedule.slot_duration || 30);
    const starts = String(doctorSchedule.starts_at).slice(0, 5);
    const ends = String(doctorSchedule.ends_at).slice(0, 5);
    const startMinutes = Number(starts.slice(0, 2)) * 60 + Number(starts.slice(3, 5));
    const endMinutes = Number(ends.slice(0, 2)) * 60 + Number(ends.slice(3, 5));
    if (startMinutes >= endMinutes) return { slots: [], slotDuration: duration };

    const [reserved] = await executor.execute(
      `SELECT appointment_time AS start_time, 'booked' AS status
       FROM appointments
       WHERE doctor_id = ? AND appointment_date = ? AND status <> 'Cancelled'`,
      [doctorId, date],
    );
    const reservedByTime = new Map(reserved.map((slot) => [String(slot.start_time).slice(0, 5), slot.status]));
    const now = new Date();
    const localDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const localTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const slots = [];
    for (let minutes = startMinutes; minutes + duration <= endMinutes; minutes += duration) {
      const time = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
      const heldStatus = reservedByTime.get(time);
      const expired = date < localDate || (date === localDate && time <= localTime);
      slots.push({
        time,
        session: minutes < 12 * 60 ? "Morning" : minutes >= 16 * 60 ? "Evening" : "Afternoon",
        status: heldStatus === "blocked" ? "Blocked" : heldStatus === "booked" ? "Booked" : expired ? "Expired" : "Available",
      });
    }
    return { slots, slotDuration: duration };
  }

  function ensureFutureSlot(date, time) {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    if (date < today || (date === today && time.slice(0, 5) <= `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`)) {
      const error = new Error("Choose an appointment time in the future.");
      error.status = 400;
      throw error;
    }
  }

  async function appendAppointmentJson(executor, appointmentId, column, value) {
    const columns = new Set(["status_history", "payment_history", "notifications"]);
    if (!columns.has(column)) throw new Error("Unsupported appointment JSON column.");
    const [rows] = await executor.execute(
      `SELECT ${column} FROM appointments WHERE id = ? LIMIT 1 FOR UPDATE`,
      [appointmentId],
    );
    if (!rows[0]) {
      const error = new Error("Appointment was not found.");
      error.status = 404;
      throw error;
    }
    const records = appointmentJsonArray(rows[0][column], column);
    records.push(value);
    await executor.execute(
      `UPDATE appointments SET ${column} = ? WHERE id = ?`,
      [JSON.stringify(records), appointmentId],
    );
  }

  function stripAppointmentJson(appointment) {
    const result = { ...appointment };
    delete result.slot_data;
    delete result.status_history;
    delete result.payment_history;
    delete result.notifications;
    return result;
  }

  async function insertHistory(executor, appointmentId, status, actorId, notes = null) {
    await appendAppointmentJson(executor, appointmentId, "status_history", {
      id: randomUUID(),
      status,
      notes,
      updated_by: actorId,
      updated_at: new Date(),
    });
  }

  async function createNotifications(executor, appointmentId, patient, appointment, actorId) {
    const message = `Appointment ${appointment.appointment_code} is booked for ${appointment.appointment_date} at ${String(appointment.appointment_time).slice(0, 5)}.`;
    const notifications = [
      ["in_app", "confirmation", patient.mobile_number, message, "pending", null],
      ["sms", "confirmation", patient.mobile_number, message, "not_configured", null],
      ["whatsapp", "confirmation", patient.mobile_number, message, "not_configured", null],
      ["in_app", "reminder", patient.mobile_number, `Reminder: appointment ${appointment.appointment_code} on ${appointment.appointment_date} at ${String(appointment.appointment_time).slice(0, 5)}.`, "pending", "reminder"],
      ["sms", "reminder", patient.mobile_number, `Reminder: appointment ${appointment.appointment_code} on ${appointment.appointment_date} at ${String(appointment.appointment_time).slice(0, 5)}.`, "not_configured", "reminder"],
      ["whatsapp", "reminder", patient.mobile_number, `Reminder: appointment ${appointment.appointment_code} on ${appointment.appointment_date} at ${String(appointment.appointment_time).slice(0, 5)}.`, "not_configured", "reminder"],
    ];
    const day = dateValue(appointment.appointment_date);
    const reminderDate = new Date(`${day}T00:00:00.000Z`);
    reminderDate.setUTCDate(reminderDate.getUTCDate() - 1);
    const previousDay = reminderDate.toISOString().slice(0, 10);
    const appointmentTime = String(appointment.appointment_time).slice(0, 8);
    for (const [channel, type, recipient, content, status, scheduleType] of notifications) {
      await appendAppointmentJson(executor, appointmentId, "notifications", {
        id: randomUUID(),
        channel,
        notification_type: type,
        recipient: recipient || null,
        message: content,
        delivery_status: status,
        scheduled_for: scheduleType === "reminder" ? `${previousDay} ${appointmentTime}` : null,
        sent_at: null,
        created_by: actorId,
        created_at: new Date(),
      });
    }
  }

  async function insertPayment(executor, appointmentId, appointment, actorId) {
    const paymentId = randomUUID();
    const now = new Date();
    await appendAppointmentJson(executor, appointmentId, "payment_history", {
      id: paymentId,
      amount: appointment.total_amount,
      payment_method: appointment.payment_method,
      payment_status: appointment.payment_status,
      transaction_reference: appointment.transaction_reference,
      created_by: actorId,
      updated_by: actorId,
      created_at: now,
      updated_at: now,
    });

    const statusLower = String(appointment.payment_status || "").toLowerCase();
    const amount = Number(appointment.total_amount || 0);
    if (amount > 0 && ["paid", "partial", "refunded"].includes(statusLower)) {
      const [metaRows] = await executor.execute(
        `SELECT a.hospital_id, a.appointment_code, a.appointment_date,
                b.shop_name AS hospital_name,
                CONCAT(p.first_name, ' ', p.last_name) AS patient_name
         FROM appointments a
         INNER JOIN hospital_branches b ON b.id = a.branch_id
         LEFT JOIN patients p ON p.patient_uuid = a.patient_id
         WHERE a.id = ? LIMIT 1`,
        [appointmentId],
      );
      const meta = metaRows[0];
      if (meta?.hospital_id) {
        await postLedgerEntry(executor, {
          hospitalId: meta.hospital_id,
          hospitalName: meta.hospital_name,
          sourceModule: "doctor",
          sourceId: paymentId,
          sourceReference: meta.appointment_code || appointmentId,
          entryType: statusLower === "refunded" ? "debit" : "credit",
          category: statusLower === "refunded" ? "Consultation Refund" : "Consultation Fee",
          title: statusLower === "refunded"
            ? `Consultation refund (${meta.appointment_code || "APT"})`
            : `Consultation fee (${meta.appointment_code || "APT"})`,
          partyName: meta.patient_name || null,
          amount,
          paymentMethod: appointment.payment_method || null,
          paymentStatus: statusLower,
          transactionReference: appointment.transaction_reference || null,
          entryDate: meta.appointment_date ? String(meta.appointment_date).slice(0, 10) : undefined,
          actorId,
        });
      }
    }
  }

  const appointmentSelect = `
    SELECT a.*, p.patient_code, CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
           p.mobile_number AS patient_mobile, p.email AS patient_email, p.patient_data,
           b.shop_name AS branch_name, u.user_id AS doctor_id,
           CONCAT(e.first_name, ' ', COALESCE(e.last_name, '')) AS doctor_name,
           e.professional_specialization AS doctor_specialization
    FROM appointments a
    INNER JOIN patients p ON p.patient_uuid = a.patient_id
    INNER JOIN hospital_branches b ON b.id = a.branch_id
    LEFT JOIN users u ON u.user_id = a.doctor_id
    LEFT JOIN hospital_employees e ON e.user_id = u.id`;

  async function getById(executor, appointmentId, hospitalId) {
    const [rows] = await executor.execute(
      `${appointmentSelect} WHERE a.id = ? AND a.hospital_id = ? LIMIT 1`,
      [appointmentId, hospitalId],
    );
    if (!rows[0]) return null;
    const history = appointmentJsonArray(rows[0].status_history, "status_history")
      .sort((left, right) => String(left.updated_at).localeCompare(String(right.updated_at)))
      .map(({ status, notes, updated_by, updated_at }) => ({ status, notes, updated_by, updated_at }));
    const payments = appointmentJsonArray(rows[0].payment_history, "payment_history")
      .sort((left, right) => String(right.created_at).localeCompare(String(left.created_at)))
      .map(({ id, amount, payment_method, payment_status, transaction_reference, created_at }) => ({
        id, amount, payment_method, payment_status, transaction_reference, created_at,
      }));
    const notifications = appointmentJsonArray(rows[0].notifications, "notifications")
      .sort((left, right) => String(right.created_at).localeCompare(String(left.created_at)))
      .map(({ id, channel, notification_type, delivery_status, scheduled_for, sent_at, created_at }) => ({
        id, channel, notification_type, delivery_status, scheduled_for, sent_at, created_at,
      }));
    const slot = appointmentJsonArray(rows[0].slot_data, "slot_data")[0];
    return {
      ...stripAppointmentJson(rows[0]),
      history,
      payments,
      notifications,
      slot: slot
        ? { booking_date: slot.booking_date, start_time: slot.start_time, status: slot.status }
        : null,
    };
  }

  async function insertSlot(executor, branchId, hospitalId, doctorId, appointmentId, date, time, actorId) {
    await executor.execute(
      `UPDATE appointments SET slot_data = ?
       WHERE id = ? AND hospital_id = ? AND branch_id = ?`,
      [
        JSON.stringify([{
          id: randomUUID(),
          hospital_id: hospitalId,
          branch_id: branchId,
          doctor_id: doctorId,
          appointment_id: appointmentId,
          booking_date: date,
          start_time: time,
          status: "booked",
          created_by: actorId,
          created_at: new Date(),
        }]),
        appointmentId,
        hospitalId,
        branchId,
      ],
    );
  }

  async function getListQuery(actor, filters, countOnly = false) {
    const values = [actor.hospital_id, actor.hospital_id];
    const clauses = ["a.hospital_id = ?", "a.branch_id = ?"];
    const search = String(filters.search || "").trim().slice(0, 100);
    if (search) {
      clauses.push("(a.appointment_code LIKE ? OR CONCAT(p.first_name, ' ', p.last_name) LIKE ? OR p.mobile_number LIKE ?)");
      values.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    for (const [param, expression] of [
      ["department", "a.department_id = ?"],
      ["doctor", "a.doctor_id = ?"],
      ["date", "a.appointment_date = ?"],
      ["status", "a.status = ?"],
      ["paymentStatus", "a.payment_status = ?"],
      ["bookingSource", "a.booking_source = ?"],
    ]) {
      if (filters[param]) {
        clauses.push(expression);
        values.push(String(filters[param]));
      }
    }
    const where = clauses.join(" AND ");
    const query = countOnly
      ? `SELECT COUNT(*) AS total FROM appointments a INNER JOIN patients p ON p.patient_uuid = a.patient_id WHERE ${where}`
      : `${appointmentSelect} WHERE ${where} ORDER BY a.appointment_date DESC, a.appointment_time DESC LIMIT ? OFFSET ?`;
    return { query, values, countOnly };
  }

  return {
    async onlineHospitals() {
      const [rows] = await pool.execute(
        `SELECT id, shop_name AS name, city, state
         FROM hospital_branches
         WHERE status = 'active' AND approval_status = 'approved'
         ORDER BY shop_name`,
      );
      return rows;
    },

    async onlineDepartments(hospitalId) {
      const branch = await getBookableBranch(pool, hospitalId);
      const departments = new Set(
        parseJson(branch.departments, [])
          .map((item) => String(item?.name || item).trim())
          .filter(Boolean),
      );
      const [rows] = await pool.execute(
        `SELECT DISTINCT e.department
         FROM hospital_employees e
         INNER JOIN users u ON u.id = e.user_id
         WHERE u.hospital_id = ? AND u.status = 'active' AND e.account_status = 'active'
           AND e.department IS NOT NULL AND e.department <> ''
           AND (LOWER(e.designation) LIKE '%doctor%' OR LOWER(e.role) = 'doctor'
             OR LOWER(e.login_role) = 'doctor' OR e.professional_registration_number IS NOT NULL)`,
        [branch.id],
      );
      rows.forEach((row) => departments.add(String(row.department).trim()));
      return [...departments]
        .filter(Boolean)
        .sort((left, right) => left.localeCompare(right))
        .map((name) => ({ id: name, name }));
    },

    async onlineDoctors(hospitalId, departmentId) {
      const branch = await getBookableBranch(pool, hospitalId);
      const department = String(departmentId || "").trim();
      if (!department) {
        const error = new Error("Select a department.");
        error.status = 400;
        throw error;
      }
      const [rows] = await pool.execute(
        `SELECT DISTINCT u.user_id AS id,
                CONCAT(e.first_name, ' ', COALESCE(e.last_name, '')) AS name,
                e.department, e.professional_specialization AS specialization, e.designation
         FROM hospital_employees e
         INNER JOIN users u ON u.id = e.user_id
         WHERE u.hospital_id = ? AND u.status = 'active' AND e.account_status = 'active'
           AND (LOWER(TRIM(e.department)) = LOWER(TRIM(?))
             OR LOWER(TRIM(e.professional_specialization)) = LOWER(TRIM(?))
             OR JSON_SEARCH(e.education, 'one', ?, NULL, '$[*].specialization') IS NOT NULL)
           AND (LOWER(e.designation) LIKE '%doctor%' OR LOWER(e.role) = 'doctor'
             OR LOWER(e.login_role) = 'doctor' OR e.professional_registration_number IS NOT NULL)
         ORDER BY e.first_name, e.last_name`,
        [branch.id, department, department, department],
      );
      return rows;
    },

    async onlineSlots({ hospitalId, doctorId, departmentId, date }) {
      const branch = await getBookableBranch(pool, hospitalId);
      const doctor = String(doctorId || "").trim();
      const department = String(departmentId || "").trim();
      if (!doctor || !department || !dateIsValid(date)) {
        const error = new Error("Select a hospital, department, doctor, and valid appointment date.");
        error.status = 400;
        throw error;
      }
      await getDoctor(pool, branch.id, doctor, department);
      const availability = await readAvailability(pool, branch, doctor, date);
      return {
        slotDuration: availability.slotDuration,
        slots: availability.slots.filter((slot) => slot.status === "Available"),
      };
    },

    async createOnline(body, actorUserId) {
      const customer = await getCustomer(actorUserId);
      const hospitalId = Number(body?.hospitalId);
      const departmentId = String(body?.departmentId || "").trim();
      const doctorId = String(body?.doctorId || "").trim();
      const appointmentDate = String(body?.appointmentDate || "").trim();
      const appointmentTime = String(body?.appointmentTime || "").trim();
      const reasonForVisit = String(body?.reasonForVisit || "").trim();
      if (!Number.isSafeInteger(hospitalId) || hospitalId < 1 || !departmentId || !doctorId ||
          !dateIsValid(appointmentDate) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(appointmentTime) ||
          !reasonForVisit || reasonForVisit.length > 500) {
        const error = new Error("Complete the hospital, department, doctor, date, time, and visit reason.");
        error.status = 400;
        throw error;
      }

      const [firstName, ...lastNameParts] = String(customer.username).trim().split(/\s+/);
      const lastName = lastNameParts.join(" ") || "";
      const phone = String(customer.phone).trim();
      const email = String(customer.email).trim().toLowerCase();
      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        await connection.execute("SELECT id FROM hospital_branches WHERE id = ? FOR UPDATE", [hospitalId]);
        const branch = await getBookableBranch(connection, hospitalId);
        ensureFutureSlot(appointmentDate, `${appointmentTime}:00`);
        await getDoctor(connection, hospitalId, doctorId, departmentId);
        const availability = await readAvailability(connection, branch, doctorId, appointmentDate);
        const slot = availability.slots.find((item) => item.time === appointmentTime);
        if (!slot || slot.status !== "Available") {
          const error = new Error("That appointment time is no longer available. Refresh the slots and choose another.");
          error.status = 409;
          throw error;
        }

        const [existingPatients] = await connection.execute(
          `SELECT patient_uuid, patient_code, barcode_value, receipt_number, mobile_number, email
           FROM patients
           WHERE hospital_id = ?
             AND JSON_UNQUOTE(JSON_EXTRACT(patient_data, '$.customerUserId')) = ?
           LIMIT 1 FOR UPDATE`,
          [hospitalId, customer.user_id],
        );
        let patient = existingPatients[0];
        if (!patient) {
          const patientUuid = randomUUID();
          const patientData = {
            patientUuid,
            patientType: "New Patient",
            firstName,
            lastName,
            mobileNumber: phone,
            email,
            customerUserId: customer.user_id,
            registeredBy: customer.user_id,
            registeredByName: customer.username,
            hospitalId,
          };
          const [patientResult] = await connection.execute(
            `INSERT INTO patients (
              patient_uuid, hospital_id, registered_by, created_by, updated_by, patient_type,
              first_name, last_name, mobile_number, email, patient_data
            ) VALUES (?, ?, ?, ?, ?, 'New Patient', ?, ?, ?, ?, ?)`,
            [
              patientUuid,
              hospitalId,
              customer.user_id,
              customer.user_id,
              customer.user_id,
              firstName,
              lastName,
              phone,
              email,
              JSON.stringify(patientData),
            ],
          );
          const patientId = Number(patientResult.insertId);
          const patientCode = adminCodeSettingsService
            ? await adminCodeSettingsService.generateNextCode(
              connection,
              branch.hospital_uuid,
              "patient",
              { table: "patients", column: "patient_code" },
            )
            : `PAT${String(patientId).padStart(5, "0")}`;
          const receiptNumber = `RCT${String(patientId).padStart(3, "0")}`;
          const finalPatientData = {
            ...patientData,
            patientId: patientCode,
            barcodeValue: patientCode,
            receiptNumber,
          };
          await connection.execute(
            "UPDATE patients SET patient_code = ?, barcode_value = ?, receipt_number = ?, patient_data = ? WHERE id = ?",
            [patientCode, patientCode, receiptNumber, JSON.stringify(finalPatientData), patientId],
          );
          patient = {
            patient_uuid: patientUuid,
            patient_code: patientCode,
            barcode_value: patientCode,
            receipt_number: receiptNumber,
            mobile_number: phone,
            email,
          };
        }

        const appointmentCode = adminCodeSettingsService
          ? await adminCodeSettingsService.generateNextCode(
            connection,
            branch.hospital_uuid,
            "appointment",
            { table: "appointments", column: "appointment_code" },
          )
          : await (async () => {
            const [[sequence]] = await connection.execute(
              "SELECT COALESCE(MAX(CAST(SUBSTRING(appointment_code, 4) AS UNSIGNED)), 0) + 1 AS next_code FROM appointments WHERE hospital_id = ?",
              [hospitalId],
            );
            return `APT${String(sequence.next_code).padStart(6, "0")}`;
          })();
        const fields = {
          appointment_code: appointmentCode,
          hospital_id: hospitalId,
          branch_id: branch.id,
          patient_id: patient.patient_uuid,
          doctor_id: doctorId,
          department_id: departmentId,
          appointment_type: "In-Person",
          booking_source: "Website",
          consultation_type: "New Consultation",
          appointment_date: appointmentDate,
          appointment_time: `${appointmentTime}:00`,
          slot_duration: availability.slotDuration,
          consultation_fee: 0,
          discount: 0,
          tax: 0,
          total_amount: 0,
          payment_method: "Pay Later",
          payment_status: "Pending",
          transaction_reference: null,
          reason_for_visit: reasonForVisit,
          symptoms: null,
          medical_history: null,
          additional_notes: null,
          status: "Booked",
          created_by: customer.user_id,
          updated_by: customer.user_id,
        };
        const [appointmentResult] = await connection.execute(
          `INSERT INTO appointments (${Object.keys(fields).join(", ")})
           VALUES (${Object.keys(fields).map(() => "?").join(", ")})`,
          Object.values(fields),
        );
        const appointmentId = appointmentResult.insertId;
        await insertSlot(
          connection,
          branch.id,
          hospitalId,
          doctorId,
          appointmentId,
          appointmentDate,
          fields.appointment_time,
          customer.user_id,
        );
        await insertHistory(connection, appointmentId, "Booked", customer.user_id, "Booked online by patient");
        await insertPayment(connection, appointmentId, fields, customer.user_id);
        await createNotifications(connection, appointmentId, patient, fields, customer.user_id);
        await connection.commit();
        transactionStarted = false;
        return getById(pool, appointmentId, hospitalId);
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        if (error.code === "ER_DUP_ENTRY") {
          const conflict = new Error("That doctor and time slot has just been booked. Choose another slot.");
          conflict.status = 409;
          throw conflict;
        }
        throw error;
      } finally {
        connection.release();
      }
    },

    async context(actorUserId) {
      const actor = await getActor(actorUserId);
      const branch = await getBranch(pool, actor.hospital_id);
      return { id: branch.id, name: branch.shop_name };
    },

    async departments(actorUserId) {
      const actor = await getActor(actorUserId);
      const branch = await getBranch(pool, actor.hospital_id);
      const values = new Set(parseJson(branch.departments, []).map((item) => String(item?.name || item).trim()).filter(Boolean));
      const [staffDepartments] = await pool.execute(
        `SELECT DISTINCT e.department FROM hospital_employees e
         INNER JOIN users u ON u.id = e.user_id
         WHERE u.hospital_id = ? AND e.department IS NOT NULL AND e.department <> ''
         AND (LOWER(e.designation) LIKE '%doctor%' OR LOWER(e.role) = 'doctor'
           OR LOWER(e.login_role) = 'doctor' OR e.professional_registration_number IS NOT NULL)`,
        [actor.hospital_id],
      );
      staffDepartments.forEach((row) => values.add(row.department));
      if (values.size === 0) DEFAULT_DEPARTMENTS.forEach((name) => values.add(name));
      return [...values].sort((a, b) => a.localeCompare(b)).map((name) => ({ id: name, name }));
    },

    async doctors(actorUserId, departmentId = "") {
      const actor = await getActor(actorUserId);
      await getBranch(pool, actor.hospital_id);
      const [rows] = await pool.execute(
        `SELECT u.user_id AS id, CONCAT(e.first_name, ' ', COALESCE(e.last_name, '')) AS name,
                e.department, e.professional_specialization AS specialization, e.education,
                e.designation
         FROM hospital_employees e
         INNER JOIN users u ON u.id = e.user_id
         WHERE u.hospital_id = ? AND u.status = 'active' AND e.account_status = 'active'
           AND e.employment_status = 'Active' AND e.deleted_at IS NULL
           AND (? = '' OR LOWER(TRIM(e.department)) = LOWER(TRIM(?))
             OR LOWER(TRIM(e.professional_specialization)) = LOWER(TRIM(?))
             OR JSON_SEARCH(e.education, 'one', ?, NULL, '$[*].specialization') IS NOT NULL)
           AND (LOWER(TRIM(e.role)) = 'doctor' OR LOWER(TRIM(e.login_role)) = 'doctor'
             OR LOWER(TRIM(u.role)) = 'doctor')
         ORDER BY e.first_name, e.last_name`,
        [
          actor.hospital_id,
          String(departmentId),
          String(departmentId),
          String(departmentId),
          String(departmentId),
        ],
      );
      return rows.map(({ education, ...doctor }) => doctor);
    },

    async availableSlots(actorUserId, { doctorId, date }) {
      const actor = await getActor(actorUserId);
      if (!dateIsValid(date) || !doctorId) {
        const error = new Error("A valid appointment date and doctor are required.");
        error.status = 400;
        throw error;
      }
      const branch = await getBranch(pool, actor.hospital_id);
      const [doctors] = await pool.execute(
        `SELECT e.department FROM hospital_employees e INNER JOIN users u ON u.id = e.user_id
         WHERE u.hospital_id = ? AND u.user_id = ? AND e.account_status = 'active'
         AND (LOWER(e.designation) LIKE '%doctor%' OR LOWER(e.role) = 'doctor'
           OR LOWER(e.login_role) = 'doctor' OR e.professional_registration_number IS NOT NULL) LIMIT 1`,
        [actor.hospital_id, doctorId],
      );
      if (!doctors[0]) {
        const error = new Error("The selected doctor is not active in this hospital.");
        error.status = 400;
        throw error;
      }
      const availability = await readAvailability(pool, branch, doctorId, date);
      return {
        ...availability,
        summary: {
          available: availability.slots.filter((slot) => slot.status === "Available").length,
          booked: availability.slots.filter((slot) => slot.status === "Booked").length,
          blocked: availability.slots.filter((slot) => slot.status === "Blocked").length,
        },
      };
    },

    async schedules(actorUserId, doctorId) {
      const actor = await getActor(actorUserId);
      if (!doctorId) {
        const error = new Error("A doctor is required.");
        error.status = 400;
        throw error;
      }
      const [doctorRows] = await pool.execute(
        "SELECT department FROM hospital_employees e INNER JOIN users u ON u.id = e.user_id WHERE u.hospital_id = ? AND u.user_id = ? LIMIT 1",
        [actor.hospital_id, doctorId],
      );
      if (!doctorRows[0]) {
        const error = new Error("The selected doctor was not found in this hospital.");
        error.status = 404;
        throw error;
      }
      await getDoctor(pool, actor.hospital_id, doctorId, doctorRows[0].department);
      const [rows] = await pool.execute(
        "SELECT weekday, starts_at, ends_at, slot_duration FROM doctor_schedules WHERE branch_id = ? AND doctor_id = ? ORDER BY weekday",
        [actor.hospital_id, doctorId],
      );
      return rows;
    },

    async saveSchedules(actorUserId, body) {
      const actor = await getActor(actorUserId);
      const doctorId = String(body?.doctorId || "").trim();
      const schedules = body?.schedules;
      if (!doctorId || !Array.isArray(schedules) || schedules.length < 1 || schedules.length > 7) {
        const error = new Error("Select a doctor and provide at least one working day.");
        error.status = 400;
        throw error;
      }
      const seenDays = new Set();
      for (const schedule of schedules) {
        const start = String(schedule.startsAt || "");
        const end = String(schedule.endsAt || "");
        const weekday = Number(schedule.weekday);
        const duration = Number(schedule.slotDuration);
        const timeValid = (value) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
        if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6 || seenDays.has(weekday) ||
            !timeValid(start) || !timeValid(end) || start >= end ||
            !Number.isInteger(duration) || duration < 5 || duration > 240) {
          const error = new Error("Each schedule needs a unique weekday, valid hours and a slot duration from 5 to 240 minutes.");
          error.status = 400;
          throw error;
        }
        seenDays.add(weekday);
      }

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const branch = await getBranch(connection, actor.hospital_id);
        await connection.execute("SELECT id FROM hospital_branches WHERE id = ? FOR UPDATE", [branch.id]);
        const [doctorRows] = await connection.execute(
          `SELECT e.department FROM hospital_employees e INNER JOIN users u ON u.id = e.user_id
           WHERE u.hospital_id = ? AND u.user_id = ? AND e.account_status = 'active'
             AND (LOWER(e.designation) LIKE '%doctor%' OR LOWER(e.role) = 'doctor'
               OR LOWER(e.login_role) = 'doctor' OR e.professional_registration_number IS NOT NULL)
           LIMIT 1`,
          [actor.hospital_id, doctorId],
        );
        if (!doctorRows[0]) {
          const error = new Error("The selected doctor is not active in this hospital.");
          error.status = 400;
          throw error;
        }
        await connection.execute(
          "DELETE FROM doctor_schedules WHERE hospital_id = ? AND branch_id = ? AND doctor_id = ?",
          [actor.hospital_id, branch.id, doctorId],
        );
        for (const schedule of schedules) {
          await connection.execute(
            `INSERT INTO doctor_schedules
             (id, hospital_id, branch_id, doctor_id, department_id, weekday, starts_at, ends_at, slot_duration, created_by, updated_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              randomUUID(), actor.hospital_id, branch.id, doctorId, doctorRows[0].department,
              Number(schedule.weekday), `${schedule.startsAt}:00`, `${schedule.endsAt}:00`,
              Number(schedule.slotDuration), actor.user_id, actor.user_id,
            ],
          );
        }
        await connection.commit();
        return { saved: schedules.length };
      } catch (error) {
        await connection.rollback();
        if (error.code === "ER_DUP_ENTRY") {
          const conflict = new Error("A schedule already exists for one of the selected weekdays.");
          conflict.status = 409;
          throw conflict;
        }
        throw error;
      } finally {
        connection.release();
      }
    },

    async list(actorUserId, filters = {}) {
      const actor = await getActor(actorUserId);
      const page = Math.max(1, Math.floor(Number(filters.page) || 1));
      const pageSize = Math.min(100, Math.max(1, Math.floor(Number(filters.pageSize) || 10)));
      const queryFilters = { ...filters, search: filters.search || filters.appointmentId || filters.patientName || filters.mobile };
      const { query, values } = await getListQuery(actor, queryFilters);
      const [appointments] = await pool.execute(query, [...values, pageSize, (page - 1) * pageSize]);
      const count = await getListQuery(actor, queryFilters, true);
      const [[totalRow]] = await pool.execute(count.query, count.values);
      return {
        appointments: appointments.map(stripAppointmentJson),
        pagination: { page, pageSize, total: Number(totalRow.total), totalPages: Math.max(1, Math.ceil(Number(totalRow.total) / pageSize)) },
      };
    },

    async get(appointmentId, actorUserId) {
      const actor = await getActor(actorUserId);
      return getById(pool, appointmentId, actor.hospital_id);
    },

    async create(body, actorUserId) {
      const appointment = validateAppointment(body);
      ensureFutureSlot(appointment.appointmentDate, appointment.appointmentTime);
      const actor = await getActor(actorUserId);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const branch = await getBranch(connection, actor.hospital_id);
        await connection.execute("SELECT id FROM hospital_branches WHERE id = ? FOR UPDATE", [branch.id]);
        const [patients] = await connection.execute(
          "SELECT id, patient_uuid, mobile_number FROM patients WHERE patient_uuid = ? AND hospital_id = ? LIMIT 1",
          [appointment.patientId, actor.hospital_id],
        );
        if (!patients[0]) {
          const error = new Error("The selected patient does not belong to this hospital.");
          error.status = 400;
          throw error;
        }
        await getDoctor(connection, actor.hospital_id, appointment.doctorId, appointment.departmentId);
        const availability = await readAvailability(connection, branch, appointment.doctorId, appointment.appointmentDate);
        const slot = availability.slots.find((item) => item.time === appointment.appointmentTime.slice(0, 5));
        if (!slot || slot.status !== "Available") {
          const error = new Error("That time slot is no longer available. Refresh the schedule and choose another.");
          error.status = 409;
          throw error;
        }
        const code = adminCodeSettingsService
          ? await adminCodeSettingsService.generateNextCode(
            connection,
            branch.hospital_uuid,
            "appointment",
            { table: "appointments", column: "appointment_code" },
          )
          : await (async () => {
            const [[sequence]] = await connection.execute(
              "SELECT COALESCE(MAX(CAST(SUBSTRING(appointment_code, 4) AS UNSIGNED)), 0) + 1 AS next_code FROM appointments WHERE hospital_id = ?",
              [actor.hospital_id],
            );
            return `APT${String(sequence.next_code).padStart(6, "0")}`;
          })();
        const status = "Booked";
        const total = Math.max(0, appointment.consultationFee - appointment.discount + appointment.tax);
        const paymentStatus = appointment.paymentStatus;
        const fields = {
          appointment_code: code, hospital_id: actor.hospital_id, branch_id: branch.id,
          patient_id: appointment.patientId, doctor_id: appointment.doctorId,
          department_id: appointment.departmentId, appointment_type: appointment.appointmentType,
          booking_source: appointment.bookingSource, consultation_type: appointment.consultationType,
          appointment_date: appointment.appointmentDate, appointment_time: appointment.appointmentTime,
          slot_duration: availability.slotDuration, consultation_fee: appointment.consultationFee,
          discount: appointment.discount, tax: appointment.tax, total_amount: total,
          payment_method: appointment.paymentMethod || "Pay Later", payment_status: paymentStatus,
          transaction_reference: String(appointment.transactionReference || "").trim() || null,
          reason_for_visit: String(appointment.reasonForVisit).trim().slice(0, 500),
          symptoms: String(appointment.symptoms || "").trim() || null,
          medical_history: String(appointment.medicalHistory || "").trim() || null,
          additional_notes: String(appointment.additionalNotes || "").trim() || null,
          status, created_by: actor.user_id, updated_by: actor.user_id,
        };
        const columns = Object.keys(fields);
        const [appointmentResult] = await connection.execute(
          `INSERT INTO appointments (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`,
          Object.values(fields),
        );
        const id = appointmentResult.insertId;
        await insertSlot(connection, branch.id, actor.hospital_id, appointment.doctorId, id, appointment.appointmentDate, appointment.appointmentTime, actor.user_id);
        await insertHistory(connection, id, status, actor.user_id, "Appointment booked");
        await insertPayment(connection, id, {
          total_amount: total,
          payment_method: fields.payment_method,
          payment_status: paymentStatus,
          transaction_reference: fields.transaction_reference,
        }, actor.user_id);
        await createNotifications(connection, id, patients[0], fields, actor.user_id);
        await connection.commit();
        return getById(pool, id, actor.hospital_id);
      } catch (error) {
        await connection.rollback();
        if (error.code === "ER_DUP_ENTRY") {
          const conflict = new Error("That doctor and time slot has just been booked. Choose another slot.");
          conflict.status = 409;
          throw conflict;
        }
        throw error;
      } finally {
        connection.release();
      }
    },

    async update(appointmentId, body, actorUserId) {
      const appointment = validateAppointment(body);
      const actor = await getActor(actorUserId);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [currentRows] = await connection.execute(
          "SELECT * FROM appointments WHERE id = ? AND hospital_id = ? LIMIT 1 FOR UPDATE",
          [appointmentId, actor.hospital_id],
        );
        const current = currentRows[0];
        if (!current) {
          await connection.rollback();
          return null;
        }
        await connection.execute("SELECT id FROM hospital_branches WHERE id = ? FOR UPDATE", [current.branch_id]);
        const branch = await getBranch(connection, actor.hospital_id);
        const [patients] = await connection.execute(
          "SELECT id FROM patients WHERE patient_uuid = ? AND hospital_id = ? LIMIT 1",
          [appointment.patientId, actor.hospital_id],
        );
        if (!patients[0]) {
          const error = new Error("The selected patient does not belong to this hospital.");
          error.status = 400;
          throw error;
        }
        await getDoctor(connection, actor.hospital_id, appointment.doctorId, appointment.departmentId);
        const timeChanged = dateValue(current.appointment_date) !== appointment.appointmentDate ||
          String(current.appointment_time).slice(0, 5) !== appointment.appointmentTime.slice(0, 5) ||
          current.doctor_id !== appointment.doctorId;
        let duration = Number(current.slot_duration);
        if (timeChanged) {
          ensureFutureSlot(appointment.appointmentDate, appointment.appointmentTime);
          const availability = await readAvailability(connection, branch, appointment.doctorId, appointment.appointmentDate);
          const selectedSlot = availability.slots.find((item) => item.time === appointment.appointmentTime.slice(0, 5));
          if (!selectedSlot || selectedSlot.status !== "Available") {
            const error = new Error("That time slot is no longer available. Refresh the schedule and choose another.");
            error.status = 409;
            throw error;
          }
          duration = availability.slotDuration;
          await connection.execute(
            "UPDATE appointments SET slot_data = JSON_ARRAY() WHERE id = ? AND hospital_id = ?",
            [appointmentId, actor.hospital_id],
          );
          await insertSlot(connection, current.branch_id, actor.hospital_id, appointment.doctorId, appointmentId, appointment.appointmentDate, appointment.appointmentTime, actor.user_id);
        }
        const total = Math.max(0, appointment.consultationFee - appointment.discount + appointment.tax);
        const newStatus = timeChanged ? "Rescheduled" : current.status;
        await connection.execute(
          `UPDATE appointments SET patient_id = ?, doctor_id = ?, department_id = ?,
           appointment_type = ?, booking_source = ?, consultation_type = ?,
           appointment_date = ?, appointment_time = ?, slot_duration = ?,
           consultation_fee = ?, discount = ?, tax = ?, total_amount = ?,
           payment_method = ?, payment_status = ?, transaction_reference = ?,
           reason_for_visit = ?, symptoms = ?, medical_history = ?, additional_notes = ?,
           status = ?, updated_by = ? WHERE id = ? AND hospital_id = ?`,
          [
            appointment.patientId, appointment.doctorId, appointment.departmentId, appointment.appointmentType,
            appointment.bookingSource, appointment.consultationType, appointment.appointmentDate, appointment.appointmentTime,
            duration, appointment.consultationFee, appointment.discount, appointment.tax, total, appointment.paymentMethod || "Pay Later",
            appointment.paymentStatus || "Pending", String(appointment.transactionReference || "").trim() || null,
            String(appointment.reasonForVisit).trim().slice(0, 500), String(appointment.symptoms || "").trim() || null,
            String(appointment.medicalHistory || "").trim() || null, String(appointment.additionalNotes || "").trim() || null,
            newStatus, actor.user_id, appointmentId, actor.hospital_id,
          ],
        );
        if (timeChanged) await insertHistory(connection, appointmentId, newStatus, actor.user_id, "Appointment rescheduled");
        const transactionReference = String(appointment.transactionReference || "").trim() || null;
        if (Number(current.total_amount) !== total ||
            current.payment_method !== (appointment.paymentMethod || "Pay Later") ||
            current.payment_status !== (appointment.paymentStatus || "Pending") ||
            current.transaction_reference !== transactionReference) {
          await insertPayment(connection, appointmentId, {
            total_amount: total, payment_method: appointment.paymentMethod || "Pay Later",
            payment_status: appointment.paymentStatus || "Pending",
            transaction_reference: transactionReference,
          }, actor.user_id);
        }
        await connection.commit();
        return getById(pool, appointmentId, actor.hospital_id);
      } catch (error) {
        await connection.rollback();
        if (error.code === "ER_DUP_ENTRY") {
          const conflict = new Error("That doctor and time slot has just been booked. Choose another slot.");
          conflict.status = 409;
          throw conflict;
        }
        throw error;
      } finally {
        connection.release();
      }
    },

    async setStatus(appointmentId, status, actorUserId, notes = "") {
      if (!STATUSES.includes(status)) {
        const error = new Error("Invalid appointment status.");
        error.status = 400;
        throw error;
      }
      const actor = await getActor(actorUserId);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [rows] = await connection.execute(
          "SELECT id, status FROM appointments WHERE id = ? AND hospital_id = ? LIMIT 1 FOR UPDATE",
          [appointmentId, actor.hospital_id],
        );
        if (!rows[0]) {
          await connection.rollback();
          return null;
        }
        if (rows[0].status === "Completed" || rows[0].status === "Cancelled") {
          const error = new Error(`A ${rows[0].status.toLowerCase()} appointment cannot be changed.`);
          error.status = 409;
          throw error;
        }
        await connection.execute(
          `UPDATE appointments
           SET status = ?, slot_data = IF(? = 'Cancelled', JSON_ARRAY(), slot_data), updated_by = ?
           WHERE id = ? AND hospital_id = ?`,
          [status, status, actor.user_id, appointmentId, actor.hospital_id],
        );
        await insertHistory(connection, appointmentId, status, actor.user_id, String(notes || "").trim().slice(0, 500) || null);
        await connection.commit();
        return getById(pool, appointmentId, actor.hospital_id);
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async dashboard(actorUserId) {
      const actor = await getActor(actorUserId);
      const [[summary]] = await pool.execute(
        `SELECT COUNT(*) AS total,
          SUM(appointment_date = CURRENT_DATE AND status <> 'Cancelled') AS today,
          SUM(appointment_date > CURRENT_DATE AND status NOT IN ('Cancelled','Completed','No-Show')) AS upcoming,
          SUM(status = 'Confirmed') AS confirmed,
          SUM(status IN ('Checked-In','Waiting','In Consultation')) AS waiting,
          SUM(status = 'Completed') AS completed,
          SUM(status = 'Cancelled') AS cancelled,
          SUM(status = 'No-Show') AS no_show
         FROM appointments WHERE hospital_id = ? AND branch_id = ?`,
        [actor.hospital_id, actor.hospital_id],
      );
      return Object.fromEntries(Object.entries(summary).map(([key, value]) => [key, Number(value || 0)]));
    },

    async today(actorUserId) {
      const actor = await getActor(actorUserId);
      const [appointments] = await pool.execute(
        `${appointmentSelect} WHERE a.hospital_id = ? AND a.branch_id = ? AND a.appointment_date = CURRENT_DATE
         ORDER BY a.appointment_time ASC`,
        [actor.hospital_id, actor.hospital_id],
      );
      return appointments.map(stripAppointmentJson);
    },

    async remove(appointmentId, actorUserId) {
      const result = await this.setStatus(appointmentId, "Cancelled", actorUserId, "Appointment cancelled");
      return result ? { cancelled: true, appointment: result } : null;
    },
  };
}

module.exports = { createAppointmentService, STATUSES };
