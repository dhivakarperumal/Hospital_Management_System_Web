const ASSIGNED_TO_DOCTOR = `(
  JSON_UNQUOTE(JSON_EXTRACT(p.patient_data, '$.doctorId')) = ?
  OR (
    NULLIF(JSON_UNQUOTE(JSON_EXTRACT(p.patient_data, '$.doctorId')), '') IS NULL
    AND LOWER(TRIM(JSON_UNQUOTE(JSON_EXTRACT(p.patient_data, '$.doctorName')))) = LOWER(?)
  )
  OR EXISTS (
    SELECT 1 FROM appointments a
    WHERE a.hospital_id = p.hospital_id
      AND a.patient_id = p.patient_uuid
      AND a.doctor_id = ?
  )
)`;

function doctorAssignmentValues(doctor) {
  return [doctor.user_id, doctor.doctor_name, doctor.user_id];
}

module.exports = { ASSIGNED_TO_DOCTOR, doctorAssignmentValues };
