const { randomUUID } = require("node:crypto");
const { ASSIGNED_TO_DOCTOR, doctorAssignmentValues } = require("./patientAssignment");

const TREATMENT_STATUSES = [
  "Waiting",
  "Under Consultation",
  "Treatment Started",
  "Lab Test Assigned",
  "Lab Report Pending",
  "Lab Report Completed",
  "Treatment Ongoing",
  "Follow-up Required",
  "Recovered",
  "Referred",
  "Admitted",
  "Discharged",
];

function parseJson(value, fallback = {}) {
  if (value && typeof value === "object") return value;
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function asDate(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
  }
  return String(value).slice(0, 10);
}

function ageFromDate(dateValue) {
  if (!dateValue) return null;
  const date = new Date(`${dateValue}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - date.getFullYear();
  if (now.getMonth() < date.getMonth() ||
      (now.getMonth() === date.getMonth() && now.getDate() < date.getDate())) age -= 1;
  return age >= 0 && age < 150 ? age : null;
}

function createDoctorTreatmentService(pool) {
  async function getDoctor(executor, actorUserId) {
    const [rows] = await executor.execute(
      `SELECT u.user_id, u.hospital_id, u.username,
              COALESCE(NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.last_name)), ''), u.username) AS doctor_name,
              e.designation AS doctor_designation,
              e.professional_specialization AS doctor_specialization,
              e.education AS doctor_education,
              e.professional_registration_number AS doctor_registration_number
       FROM users u
       LEFT JOIN hospital_employees e ON e.user_id = u.id AND e.deleted_at IS NULL
       WHERE u.user_id = ? AND u.status = 'active' AND LOWER(u.role) = 'doctor'
       LIMIT 1`,
      [actorUserId],
    );
    if (!rows[0]) return { error: "The active doctor account was not found.", status: 401 };
    if (!rows[0].hospital_id) {
      return { error: "The doctor account is not associated with a hospital.", status: 403 };
    }
    return rows[0];
  }

  async function findAssignedPatient(executor, doctor, patientId, lockRow = false) {
    const [rows] = await executor.execute(
      `SELECT p.patient_uuid, p.patient_code, p.hospital_id, p.first_name, p.last_name,
              p.mobile_number, p.patient_data, p.clinical_status, p.created_at,
              h.shop_name AS hospital_name,
              h.mobile AS hospital_mobile,
              h.email AS hospital_email,
              h.address AS hospital_address,
              h.city AS hospital_city,
              h.district AS hospital_district,
              h.state AS hospital_state,
              h.pincode AS hospital_pincode,
              h.hospital_logo,
              h.profile_image AS hospital_profile_image
       FROM patients p
       LEFT JOIN hospital_branches h ON h.id = p.hospital_id
       WHERE p.patient_uuid = ? AND p.hospital_id = ? AND ${ASSIGNED_TO_DOCTOR}
       LIMIT 1${lockRow ? " FOR UPDATE" : ""}`,
      [patientId, doctor.hospital_id, ...doctorAssignmentValues(doctor)],
    );
    return rows[0] || null;
  }

  async function findAppointment(executor, doctor, patientId, appointmentId) {
    const [rows] = await executor.execute(
      `SELECT id, appointment_code, appointment_date, appointment_time, status,
              reason_for_visit, symptoms, medical_history, additional_notes
       FROM appointments
       WHERE hospital_id = ? AND patient_id = ? AND doctor_id = ?
         ${appointmentId ? "AND id = ?" : ""}
       ORDER BY appointment_date DESC, appointment_time DESC
       LIMIT 1`,
      appointmentId
        ? [doctor.hospital_id, patientId, doctor.user_id, appointmentId]
        : [doctor.hospital_id, patientId, doctor.user_id],
    );
    return rows[0] || null;
  }

  async function writeVitals(executor, treatmentId, hospitalId, actorUserId, vitals) {
    const values = [
      vitals.systolicPressure,
      vitals.diastolicPressure,
      vitals.pulse,
      vitals.temperatureC,
      vitals.respiratoryRate,
      vitals.oxygenSaturation,
      vitals.heightCm,
      vitals.weightKg,
    ];
    if (values.every((value) => value === null)) {
      await executor.execute(
        "DELETE FROM treatment_vitals WHERE treatment_id = ? AND hospital_id = ?",
        [treatmentId, hospitalId],
      );
      return;
    }
    const [existing] = await executor.execute(
      "SELECT id FROM treatment_vitals WHERE treatment_id = ? AND hospital_id = ? LIMIT 1",
      [treatmentId, hospitalId],
    );
    if (existing[0]) {
      await executor.execute(
        `UPDATE treatment_vitals
         SET systolic_pressure = ?, diastolic_pressure = ?, pulse = ?, temperature_c = ?,
             respiratory_rate = ?, oxygen_saturation = ?, height_cm = ?, weight_kg = ?,
             recorded_at = CURRENT_TIMESTAMP
         WHERE treatment_id = ? AND hospital_id = ?`,
        [...values, treatmentId, hospitalId],
      );
      return;
    }
    await executor.execute(
      `INSERT INTO treatment_vitals (
        id, treatment_id, hospital_id, systolic_pressure, diastolic_pressure, pulse,
        temperature_c, respiratory_rate, oxygen_saturation, height_cm, weight_kg, created_by_user_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [randomUUID(), treatmentId, hospitalId, ...values, actorUserId],
    );
  }

  async function writeDiagnoses(executor, treatmentId, hospitalId, actorUserId, diagnoses) {
    await executor.execute(
      "DELETE FROM treatment_diagnoses WHERE treatment_id = ? AND hospital_id = ?",
      [treatmentId, hospitalId],
    );
    const values = [diagnoses.primary, ...diagnoses.secondary].filter(Boolean);
    for (const [index, diagnosis] of values.entries()) {
      await executor.execute(
        `INSERT INTO treatment_diagnoses (
          id, treatment_id, hospital_id, diagnosis_type, diagnosis_name,
          diagnosis_code, notes, sort_order, created_by_user_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          randomUUID(),
          treatmentId,
          hospitalId,
          index === 0 ? "primary" : "secondary",
          diagnosis.name,
          diagnosis.code,
          diagnosis.notes,
          index,
          actorUserId,
        ],
      );
    }
  }

  async function writePrescription(executor, doctor, actorUserId, patientId, treatmentId, prescription, isDraft) {
    const [existingRows] = await executor.execute(
      `SELECT id FROM doctor_prescriptions
       WHERE hospital_id = ? AND patient_id = ? AND doctor_id = ? AND treatment_id = ?
       ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
      [doctor.hospital_id, patientId, doctor.user_id, treatmentId],
    );
    const existing = existingRows[0];
    if (!prescription && !existing) return null;

    const medicines = prescription?.medicines || [];
    const draftItems = prescription?.draftItems || [];
    const medicineIds = [...new Set(medicines.map((item) => item.medicineId))];
    let medicinesById = new Map();
    if (medicineIds.length) {
      const placeholders = medicineIds.map(() => "?").join(", ");
      const [medicineRows] = await executor.execute(
        `SELECT id, name, generic_name, category, dosage_instruction
         FROM medicines
         WHERE status = 'active' AND (hospital_id IS NULL OR hospital_id = ?)
           AND id IN (${placeholders})`,
        [String(doctor.hospital_id), ...medicineIds],
      );
      medicinesById = new Map(medicineRows.map((medicine) => [String(medicine.id), medicine]));
      if (medicinesById.size !== medicineIds.length) {
        return { error: "One or more selected medicines are unavailable for this hospital.", status: 400 };
      }
    }

    const completeMedicineItems = medicines.map((item, index) => {
      const medicine = medicinesById.get(item.medicineId);
      return {
        medicineId: medicine.id,
        medicineName: medicine.name,
        genericName: medicine.generic_name,
        category: medicine.category,
        strength: item.strength,
        dosage: item.dosage,
        route: item.route,
        frequency: item.frequency,
        foodTiming: item.foodTiming,
        durationDays: item.durationDays,
        startDate: item.startDate,
        endDate: item.endDate,
        quantity: item.quantity,
        instructions: item.instructions,
        sortOrder: index,
      };
    });
    const medicineItems = [
      ...completeMedicineItems,
      ...draftItems.map((item) => ({ ...item, draftIncomplete: true })),
    ];

    let prescriptionId = existing?.id;
    const prescriptionDate = prescription?.date || asDate(new Date());
    const notes = prescription?.notes || null;
    if (prescriptionId) {
      await executor.execute(
        `UPDATE doctor_prescriptions
         SET prescription_date = ?, notes = ?, medicine_items = ?, prescription_status = ?,
             signature_name = ?, updated_by_user_id = ?
         WHERE id = ? AND hospital_id = ? AND patient_id = ? AND doctor_id = ? AND treatment_id = ?`,
        [
          prescriptionDate,
          notes,
          JSON.stringify(medicineItems),
          isDraft ? "draft" : "finalized",
          doctor.doctor_name,
          actorUserId,
          prescriptionId,
          doctor.hospital_id,
          patientId,
          doctor.user_id,
          treatmentId,
        ],
      );
      await executor.execute(
        "DELETE FROM prescription_medicines WHERE prescription_id = ? AND hospital_id = ?",
        [prescriptionId, doctor.hospital_id],
      );
    } else {
      prescriptionId = randomUUID();
      await executor.execute(
        `INSERT INTO doctor_prescriptions (
          id, prescription_code, hospital_id, patient_id, doctor_id, treatment_id,
          prescription_date, prescription_status, notes, signature_name,
          medicine_items, created_by, updated_by_user_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          prescriptionId,
          `DRX-${prescriptionId.toUpperCase()}`,
          doctor.hospital_id,
          patientId,
          doctor.user_id,
          treatmentId,
          prescriptionDate,
          isDraft ? "draft" : "finalized",
          notes,
          doctor.doctor_name,
          JSON.stringify(medicineItems),
          actorUserId,
          actorUserId,
        ],
      );
    }

    for (const item of completeMedicineItems) {
      await executor.execute(
        `INSERT INTO prescription_medicines (
          id, prescription_id, hospital_id, medicine_id, medicine_name, generic_name,
          category, strength, dosage, route, frequency, food_timing, morning, afternoon,
          evening, night, duration_days, start_date, end_date, quantity, special_instructions,
          sort_order, created_by_user_id, updated_by_user_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          randomUUID(),
          prescriptionId,
          doctor.hospital_id,
          item.medicineId,
          item.medicineName,
          item.genericName,
          item.category,
          item.strength,
          item.dosage,
          item.route,
          item.frequency.join(","),
          item.foodTiming,
          item.frequency.includes("morning"),
          item.frequency.includes("afternoon"),
          item.frequency.includes("evening"),
          item.frequency.includes("night"),
          item.durationDays,
          item.startDate,
          item.endDate,
          item.quantity,
          item.instructions,
          item.sortOrder,
          actorUserId,
          actorUserId,
        ],
      );
    }
    return { id: prescriptionId };
  }

  async function writeFollowup(executor, doctor, actorUserId, patientId, treatmentId, followUp) {
    const [rows] = await executor.execute(
      `SELECT id, follow_up_date FROM treatment_followups
       WHERE treatment_id = ? AND hospital_id = ? AND follow_up_status = 'scheduled'
       ORDER BY follow_up_date DESC, id DESC LIMIT 1 FOR UPDATE`,
      [treatmentId, doctor.hospital_id],
    );
    const activeFollowup = rows[0];
    if (!followUp?.date) {
      if (activeFollowup) {
        await executor.execute(
          `UPDATE treatment_followups SET follow_up_status = 'cancelled', updated_by_user_id = ?
           WHERE id = ? AND hospital_id = ?`,
          [actorUserId, activeFollowup.id, doctor.hospital_id],
        );
      }
      return;
    }
    if (activeFollowup && asDate(activeFollowup.follow_up_date) === followUp.date) {
      await executor.execute(
        `UPDATE treatment_followups
         SET follow_up_date = ?, instructions = ?, follow_up_status = 'scheduled', updated_by_user_id = ?
         WHERE id = ? AND hospital_id = ?`,
        [followUp.date, followUp.instructions, actorUserId, activeFollowup.id, doctor.hospital_id],
      );
      return;
    }
    if (activeFollowup) {
      await executor.execute(
        `UPDATE treatment_followups SET follow_up_status = 'cancelled', updated_by_user_id = ?
         WHERE id = ? AND hospital_id = ?`,
        [actorUserId, activeFollowup.id, doctor.hospital_id],
      );
    }
    await executor.execute(
      `INSERT INTO treatment_followups (
        id, treatment_id, hospital_id, patient_id, follow_up_date, instructions,
        created_by_user_id, updated_by_user_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        randomUUID(),
        treatmentId,
        doctor.hospital_id,
        patientId,
        followUp.date,
        followUp.instructions,
        actorUserId,
        actorUserId,
      ],
    );
  }

  async function writeTreatment(executor, doctor, actorUserId, data, existing = null) {
    const patient = await findAssignedPatient(executor, doctor, data.patientId, true);
    if (!patient) return { error: "Select a patient assigned to your doctor account.", status: 404 };
    const appointment = await findAppointment(executor, doctor, data.patientId, data.appointmentId);
    if (data.appointmentId && !appointment) {
      return { error: "The selected appointment is not assigned to this patient and doctor.", status: 400 };
    }
    let treatmentId = existing?.id || null;
    const previousStatus = existing?.treatment_status || null;
    if (existing) {
      await executor.execute(
        `UPDATE treatments
         SET appointment_id = ?, chief_complaints = ?, symptoms = ?, medical_history = ?, allergies = ?,
             examination_findings = ?, treatment_plan = ?, instructions = ?,
             treatment_status = ?, is_draft = ?, updated_by_user_id = ?
         WHERE id = ? AND hospital_id = ? AND patient_id = ? AND doctor_id = ?`,
        [
          appointment?.id || null,
          data.chiefComplaints,
          data.symptoms,
          data.medicalHistory,
          data.allergies,
          data.examinationFindings,
          data.treatmentPlan,
          data.instructions,
          data.status,
          data.isDraft,
          actorUserId,
          treatmentId,
          doctor.hospital_id,
          data.patientId,
          doctor.user_id,
        ],
      );
    } else {
      const [result] = await executor.execute(
        `INSERT INTO treatments (
          hospital_id, patient_id, appointment_id, doctor_id, chief_complaints, symptoms,
          medical_history, allergies, examination_findings, treatment_plan, instructions,
          treatment_status, is_draft, created_by_user_id, updated_by_user_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          doctor.hospital_id,
          data.patientId,
          appointment?.id || null,
          doctor.user_id,
          data.chiefComplaints,
          data.symptoms,
          data.medicalHistory,
          data.allergies,
          data.examinationFindings,
          data.treatmentPlan,
          data.instructions,
          data.status,
          data.isDraft,
          actorUserId,
          actorUserId,
        ],
      );
      treatmentId = result.insertId;
    }

    await writeVitals(executor, treatmentId, doctor.hospital_id, actorUserId, data.vitals);
    await writeDiagnoses(executor, treatmentId, doctor.hospital_id, actorUserId, data.diagnoses);
    const prescriptionResult = await writePrescription(
      executor,
      doctor,
      actorUserId,
      data.patientId,
      treatmentId,
      data.prescription,
      data.isDraft,
    );
    if (prescriptionResult?.error) return prescriptionResult;
    await writeFollowup(
      executor,
      doctor,
      actorUserId,
      data.patientId,
      treatmentId,
      data.followUp,
    );
    if (previousStatus !== data.status) {
      await executor.execute(
        `INSERT INTO treatment_status_history (
          id, treatment_id, hospital_id, patient_id, old_status, new_status, updated_by_user_id, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          randomUUID(),
          treatmentId,
          doctor.hospital_id,
          data.patientId,
          previousStatus,
          data.status,
          actorUserId,
          data.instructions,
        ],
      );
    }
    return { id: treatmentId, patientId: patient.patient_uuid, appointmentId: appointment?.id || null };
  }

  async function readContext(executor, doctor, patient, patientId) {
    const patientData = parseJson(patient.patient_data);
    const birthDate = patientData.dateOfBirth || patientData.date_of_birth || patientData.dob || patientData.birthDate;
    const [appointments] = await executor.execute(
      `SELECT id, appointment_code AS appointmentCode, appointment_date AS appointmentDate,
              appointment_time AS appointmentTime, status, reason_for_visit AS reasonForVisit,
              symptoms, medical_history AS medicalHistory, additional_notes AS additionalNotes
       FROM appointments
       WHERE hospital_id = ? AND patient_id = ? AND doctor_id = ?
       ORDER BY appointment_date DESC, appointment_time DESC`,
      [doctor.hospital_id, patientId, doctor.user_id],
    );
    const [treatments] = await executor.execute(
      `SELECT id, appointment_id AS appointmentId, chief_complaints AS chiefComplaints,
              symptoms, medical_history AS medicalHistory, allergies,
              examination_findings AS examinationFindings, treatment_plan AS treatmentPlan,
              instructions, treatment_status AS status, is_draft AS isDraft, created_at AS createdAt
       FROM treatments
       WHERE hospital_id = ? AND patient_id = ?
       ORDER BY created_at DESC`,
      [doctor.hospital_id, patientId],
    );
    const treatmentIds = treatments.map((item) => item.id);
    let vitals = [];
    let diagnoses = [];
    let statusHistory = [];
    let followups = [];
    if (treatmentIds.length) {
      const ids = treatmentIds.map(() => "?").join(", ");
      [vitals] = await executor.execute(
        `SELECT treatment_id AS treatmentId, systolic_pressure AS systolicPressure,
                diastolic_pressure AS diastolicPressure, pulse, temperature_c AS temperatureC,
                respiratory_rate AS respiratoryRate, oxygen_saturation AS oxygenSaturation,
                height_cm AS heightCm, weight_kg AS weightKg
         FROM treatment_vitals WHERE hospital_id = ? AND treatment_id IN (${ids})`,
        [doctor.hospital_id, ...treatmentIds],
      );
      [diagnoses] = await executor.execute(
        `SELECT treatment_id AS treatmentId, diagnosis_type AS type, diagnosis_name AS name,
                diagnosis_code AS code, notes, sort_order AS sortOrder
         FROM treatment_diagnoses WHERE hospital_id = ? AND treatment_id IN (${ids})
         ORDER BY sort_order`,
        [doctor.hospital_id, ...treatmentIds],
      );
      [statusHistory] = await executor.execute(
        `SELECT treatment_id AS treatmentId, old_status AS oldStatus, new_status AS newStatus,
                updated_by_user_id AS updatedByUserId, notes, created_at AS createdAt
         FROM treatment_status_history WHERE hospital_id = ? AND treatment_id IN (${ids})
         ORDER BY created_at DESC`,
        [doctor.hospital_id, ...treatmentIds],
      );
      [followups] = await executor.execute(
        `SELECT id, treatment_id AS treatmentId, follow_up_date AS followUpDate,
                instructions, follow_up_status AS status
         FROM treatment_followups WHERE hospital_id = ? AND treatment_id IN (${ids})
         ORDER BY follow_up_date DESC`,
        [doctor.hospital_id, ...treatmentIds],
      );
    }
    const [prescriptionRows] = await executor.execute(
      `SELECT id, prescription_code AS prescriptionCode, treatment_id AS treatmentId,
              prescription_date AS date, prescription_status AS status, notes, signature_name AS signatureName,
              medicine_items AS medicineItems, created_at AS createdAt
       FROM doctor_prescriptions
       WHERE hospital_id = ? AND patient_id = ?
       ORDER BY prescription_date DESC, created_at DESC`,
      [doctor.hospital_id, patientId],
    );
    const prescriptionIds = prescriptionRows.map((item) => item.id);
    let normalizedMedicines = [];
    if (prescriptionIds.length) {
      [normalizedMedicines] = await executor.execute(
        `SELECT prescription_id AS prescriptionId, medicine_id AS medicineId, medicine_name AS medicineName,
                generic_name AS genericName, category, strength, dosage, route, frequency, food_timing AS foodTiming,
                morning, afternoon, evening, night, duration_days AS durationDays, start_date AS startDate,
                end_date AS endDate, quantity, special_instructions AS instructions, sort_order AS sortOrder
         FROM prescription_medicines
         WHERE hospital_id = ? AND prescription_id IN (${prescriptionIds.map(() => "?").join(", ")})
         ORDER BY sort_order`,
        [doctor.hospital_id, ...prescriptionIds],
      );
    }
    const prescriptions = prescriptionRows.map((prescription) => {
      const items = normalizedMedicines.filter((item) => item.prescriptionId === prescription.id);
      const legacyItems = parseJson(prescription.medicineItems, []);
      const incompleteItems = Array.isArray(legacyItems)
        ? legacyItems
          .filter((item) => item && item.draftIncomplete)
          .map(({ draftIncomplete, ...item }) => item)
        : [];
      const legacyCompleteItems = Array.isArray(legacyItems)
        ? legacyItems.filter((item) => !item?.draftIncomplete)
        : [];
      return {
        ...prescription,
        date: asDate(prescription.date),
        medicines: items.length
          ? [
            ...items.map((item) => ({
              ...item,
              frequency: String(item.frequency || "").split(",").filter(Boolean),
              startDate: asDate(item.startDate),
              endDate: asDate(item.endDate),
            })),
            ...incompleteItems,
          ]
          : [...legacyCompleteItems, ...incompleteItems],
      };
    });
    const [labReports] = await executor.execute(
      `SELECT r.id, r.report_file AS reportFile, r.result_summary AS resultSummary,
              r.uploaded_at AS uploadedAt, r.doctor_review_status AS reviewStatus,
              r.doctor_comments AS doctorComments, i.status,
              c.test_name AS testName, d.name AS department
       FROM lab_test_reports r
       INNER JOIN lab_test_assignment_items i
         ON i.id = r.assignment_item_id AND i.hospital_id = r.hospital_id
       INNER JOIN lab_test_assignments a
         ON a.id = i.assignment_id AND a.hospital_id = i.hospital_id
       INNER JOIN lab_test_catalog c
         ON c.id = i.lab_test_id AND c.hospital_id = i.hospital_id
       INNER JOIN lab_test_departments d
         ON d.id = i.lab_department_id AND d.hospital_id = i.hospital_id
       WHERE r.hospital_id = ? AND r.patient_id = ? AND a.doctor_id = ?
       ORDER BY r.uploaded_at DESC`,
      [doctor.hospital_id, patientId, doctor.user_id],
    );

    const vitalsByTreatment = new Map(vitals.map((item) => [String(item.treatmentId), item]));
    const diagnosesByTreatment = new Map();
    for (const diagnosis of diagnoses) {
      const key = String(diagnosis.treatmentId);
      const list = diagnosesByTreatment.get(key) || [];
      list.push(diagnosis);
      diagnosesByTreatment.set(key, list);
    }
    const statusByTreatment = new Map();
    for (const item of statusHistory) {
      const key = String(item.treatmentId);
      const list = statusByTreatment.get(key) || [];
      list.push(item);
      statusByTreatment.set(key, list);
    }
    const followupsByTreatment = new Map();
    for (const item of followups) {
      const key = String(item.treatmentId);
      const list = followupsByTreatment.get(key) || [];
      list.push({ ...item, followUpDate: asDate(item.followUpDate) });
      followupsByTreatment.set(key, list);
    }
    const treatmentHistory = treatments.map((treatment) => ({
      ...treatment,
      isDraft: Boolean(treatment.isDraft),
      vitals: vitalsByTreatment.get(String(treatment.id)) || null,
      diagnoses: diagnosesByTreatment.get(String(treatment.id)) || [],
      statusHistory: statusByTreatment.get(String(treatment.id)) || [],
      followups: followupsByTreatment.get(String(treatment.id)) || [],
    }));

    return {
      patient: {
        id: patient.patient_uuid,
        patientCode: patient.patient_code,
        firstName: patient.first_name,
        lastName: patient.last_name,
        mobileNumber: patient.mobile_number,
        gender: patientData.gender || patientData.sex || "",
        age: ageFromDate(birthDate),
        dateOfBirth: birthDate || null,
        bloodGroup: patientData.bloodGroup || patientData.blood_group || "",
        allergies: patientData.allergies || "",
        medicalHistory: patientData.medicalHistory || patientData.medical_history || "",
        status: patient.clinical_status,
        hospitalName: patient.hospital_name,
      },
      doctor: {
        id: doctor.user_id,
        name: doctor.doctor_name,
        designation: doctor.doctor_designation || "",
        specialization: doctor.doctor_specialization || "",
        education: parseJson(doctor.doctor_education, []),
        registrationNumber: doctor.doctor_registration_number || "",
      },
      hospital: {
        name: patient.hospital_name || "",
        mobile: patient.hospital_mobile || "",
        email: patient.hospital_email || "",
        address: [
          patient.hospital_address,
          patient.hospital_city,
          patient.hospital_district,
          patient.hospital_state,
          patient.hospital_pincode,
        ].filter(Boolean).join(", "),
        logo: patient.hospital_logo || patient.hospital_profile_image || "",
      },
      appointment: appointments[0] || null,
      appointments,
      treatments: treatmentHistory,
      prescriptions,
      labReports,
    };
  }

  async function save(actorUserId, data, treatmentId = null) {
    const connection = await pool.getConnection();
    let transactionStarted = false;
    try {
      await connection.beginTransaction();
      transactionStarted = true;
      const doctor = await getDoctor(connection, actorUserId);
      if (doctor.error) {
        await connection.rollback();
        transactionStarted = false;
        return doctor;
      }
      let existing = null;
      if (treatmentId) {
        const [rows] = await connection.execute(
          `SELECT id, patient_id, treatment_status
           FROM treatments
           WHERE id = ? AND hospital_id = ? AND doctor_id = ?
           LIMIT 1 FOR UPDATE`,
          [treatmentId, doctor.hospital_id, doctor.user_id],
        );
        existing = rows[0] || null;
        if (!existing || existing.patient_id !== data.patientId) {
          await connection.rollback();
          transactionStarted = false;
          return { error: "This treatment record is not available to your doctor account.", status: 404 };
        }
      }
      const result = await writeTreatment(connection, doctor, actorUserId, data, existing);
      if (result.error) {
        await connection.rollback();
        transactionStarted = false;
        return result;
      }
      await connection.commit();
      transactionStarted = false;
      return { treatment: result };
    } catch (error) {
      if (transactionStarted) await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  return {
    statuses: TREATMENT_STATUSES,

    async todayAppointments(actorUserId) {
      const doctor = await getDoctor(pool, actorUserId);
      if (doctor.error) return doctor;
      const [appointments] = await pool.execute(
        `SELECT a.id AS id, a.appointment_code AS appointmentCode,
                DATE_FORMAT(a.appointment_date, '%Y-%m-%d') AS appointmentDate,
                TIME_FORMAT(a.appointment_time, '%H:%i') AS appointmentTime,
                a.status, p.clinical_status AS clinicalStatus, a.consultation_type AS consultationType,
                a.reason_for_visit AS reasonForVisit, a.symptoms,
                p.patient_uuid AS patientId, p.patient_code AS patientCode,
                p.first_name AS firstName, p.last_name AS lastName,
                p.mobile_number AS mobileNumber
         FROM appointments a
         INNER JOIN patients p
           ON p.patient_uuid = a.patient_id AND p.hospital_id = a.hospital_id
         WHERE a.hospital_id = ? AND a.branch_id = ? AND a.doctor_id = ?
           AND a.appointment_date = CURRENT_DATE
           AND a.status NOT IN ('Cancelled', 'No-Show', 'Completed')
         UNION ALL
         SELECT NULL AS id, NULL AS appointmentCode,
                DATE_FORMAT(
                  COALESCE(
                    STR_TO_DATE(JSON_UNQUOTE(JSON_EXTRACT(p.patient_data, '$.appointmentDate')), '%Y-%m-%d'),
                    p.created_at
                  ),
                  '%Y-%m-%d'
                ) AS appointmentDate,
                NULLIF(JSON_UNQUOTE(JSON_EXTRACT(p.patient_data, '$.appointmentTime')), '') AS appointmentTime,
                p.clinical_status AS status, p.clinical_status AS clinicalStatus, NULL AS consultationType,
                NULLIF(JSON_UNQUOTE(JSON_EXTRACT(p.patient_data, '$.chiefComplaint')), '') AS reasonForVisit,
                NULL AS symptoms,
                p.patient_uuid AS patientId, p.patient_code AS patientCode,
                p.first_name AS firstName, p.last_name AS lastName,
                p.mobile_number AS mobileNumber
         FROM patients p
         WHERE p.hospital_id = ?
           AND ${ASSIGNED_TO_DOCTOR}
           AND (
             STR_TO_DATE(
               JSON_UNQUOTE(JSON_EXTRACT(p.patient_data, '$.appointmentDate')),
               '%Y-%m-%d'
             ) = CURRENT_DATE
             OR DATE(p.created_at) = CURRENT_DATE
           )
           AND NOT EXISTS (
             SELECT 1 FROM appointments a
             WHERE a.hospital_id = p.hospital_id AND a.patient_id = p.patient_uuid
               AND a.doctor_id = ? AND a.appointment_date = CURRENT_DATE
               AND a.status NOT IN ('Cancelled', 'No-Show', 'Completed')
           )
         ORDER BY appointmentTime, firstName, lastName`,
        [
          doctor.hospital_id,
          doctor.hospital_id,
          doctor.user_id,
          doctor.hospital_id,
          ...doctorAssignmentValues(doctor),
          doctor.user_id,
        ],
      );
      return { appointments };
    },

    async context(actorUserId, patientId) {
      const doctor = await getDoctor(pool, actorUserId);
      if (doctor.error) return doctor;
      const patient = await findAssignedPatient(pool, doctor, patientId);
      if (!patient) return { error: "This patient is not assigned to your doctor account.", status: 404 };
      return readContext(pool, doctor, patient, patientId);
    },

    async create(actorUserId, data) {
      return save(actorUserId, data);
    },

    async update(actorUserId, treatmentId, data) {
      return save(actorUserId, data, treatmentId);
    },
  };
}

module.exports = { createDoctorTreatmentService, TREATMENT_STATUSES };
