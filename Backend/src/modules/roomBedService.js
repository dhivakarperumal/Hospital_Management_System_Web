const { randomUUID } = require("node:crypto");

const FLOOR_STATUSES = new Set(["active", "inactive"]);
const BED_STATUSES = new Set(["available", "occupied", "reserved", "maintenance"]);
const ROOM_TYPES = new Set(["General", "Private", "ICU", "Emergency", "Deluxe"]);
const BED_TYPES = ROOM_TYPES;

function serviceError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function requiredText(value, label, maxLength = 120) {
  const text = String(value || "").trim();
  if (!text) throw serviceError(`${label} is required.`);
  if (text.length > maxLength) throw serviceError(`${label} must be ${maxLength} characters or fewer.`);
  return text;
}

function optionalText(value, maxLength, label) {
  const text = String(value || "").trim();
  if (text.length > maxLength) throw serviceError(`${label} must be ${maxLength} characters or fewer.`);
  return text || null;
}

function uuidValue(value, label) {
  const uuid = String(value || "").trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uuid)) {
    throw serviceError(`${label} is invalid.`);
  }
  return uuid;
}

function positiveInteger(value, label) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1) throw serviceError(`${label} must be a positive whole number.`);
  return number;
}

function normalizeAdmissionDateTime(value) {
  const dateTime = String(value || "").trim();
  if (!dateTime) return null;
  const zonedMatch = dateTime.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:?\d{2})$/i);
  if (zonedMatch) {
    const parsedZonedDate = new Date(dateTime);
    if (Number.isNaN(parsedZonedDate.getTime())) {
      throw serviceError("Admission date and time are invalid.");
    }
    return parsedZonedDate.toISOString().slice(0, 19).replace("T", " ");
  }

  const match = dateTime.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?$/);
  if (!match) throw serviceError("Admission date and time are invalid.");
  const [, year, month, day, hour, minute, second = "00"] = match;
  const parsed = new Date(Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
  ));
  if (
    parsed.getUTCFullYear() !== Number(year)
    || parsed.getUTCMonth() !== Number(month) - 1
    || parsed.getUTCDate() !== Number(day)
    || Number(hour) > 23
    || Number(minute) > 59
    || Number(second) > 59
  ) {
    throw serviceError("Admission date and time are invalid.");
  }
  return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
}

function normalizeStatus(value, allowed, label, fallback) {
  const status = String(value || fallback).trim().toLowerCase();
  if (!allowed.has(status)) throw serviceError(`Choose a valid ${label}.`);
  return status;
}

function normalizeFloor(body) {
  return {
    floorName: requiredText(body.floorName, "Floor name"),
    floorNumber: requiredText(body.floorNumber, "Floor number", 32),
    description: optionalText(body.description, 1000, "Description"),
    status: normalizeStatus(body.status, FLOOR_STATUSES, "floor status", "active"),
  };
}

function normalizeRoom(body) {
  const roomType = String(body.roomType || "General").trim();
  if (!ROOM_TYPES.has(roomType)) throw serviceError("Choose a valid room type.");
  return {
    floorId: uuidValue(body.floorId, "Floor"),
    roomNumber: requiredText(body.roomNumber, "Room number", 32),
    roomName: requiredText(body.roomName, "Room name"),
    wardName: optionalText(body.wardName, 120, "Ward name"),
    roomType,
    description: optionalText(body.description, 1000, "Description"),
    status: normalizeStatus(body.status, FLOOR_STATUSES, "room status", "active"),
  };
}

function normalizeBed(body) {
  const bedType = String(body.bedType || "General").trim();
  if (!BED_TYPES.has(bedType)) throw serviceError("Choose a valid bed type.");
  const dailyCharge = Number(body.dailyCharge ?? 0);
  if (!Number.isFinite(dailyCharge) || dailyCharge < 0 || dailyCharge > 99999999) {
    throw serviceError("Daily bed charge must be a valid non-negative amount.");
  }
  return {
    floorId: uuidValue(body.floorId, "Floor"),
    roomId: uuidValue(body.roomId, "Room"),
    bedNumber: requiredText(body.bedNumber, "Bed number", 32),
    bedType,
    dailyCharge,
    status: normalizeStatus(body.status, BED_STATUSES, "bed status", "available"),
    description: optionalText(body.description, 1000, "Description"),
  };
}

function currentHospital(access, requestedHospitalId) {
  const requested = requestedHospitalId ? uuidValue(requestedHospitalId, "Hospital") : null;
  if (access.isSuperAdmin) return requested;
  if (!access.hospitalId) throw serviceError("Your account is not associated with a hospital.", 403);
  if (requested && requested !== access.hospitalId) {
    throw serviceError("You cannot access another hospital's bed management data.", 403);
  }
  return access.hospitalId;
}

async function ensureHospital(pool, hospitalId) {
  if (!hospitalId) throw serviceError("Select a hospital to manage beds.", 400);
  const [rows] = await pool.execute(
    "SELECT hospital_uuid FROM hospital_branches WHERE hospital_uuid = ? LIMIT 1",
    [hospitalId],
  );
  if (!rows[0]) throw serviceError("Hospital was not found.", 404);
  return hospitalId;
}

async function allocateBedOnConnection(connection, {
  hospitalId,
  patientId,
  floorId,
  roomId,
  bedId,
  actorUserId,
  admissionDateTime,
  reasonForAdmission,
  additionalNotes,
}) {
  const normalizedHospitalId = uuidValue(hospitalId, "Hospital");
  const normalizedPatientId = uuidValue(patientId, "Patient");
  const normalizedFloorId = uuidValue(floorId, "Floor");
  const normalizedRoomId = uuidValue(roomId, "Room");
  const normalizedBedId = uuidValue(bedId, "Bed");
  const normalizedAdmissionDateTime = normalizeAdmissionDateTime(admissionDateTime);
  const normalizedReason = optionalText(reasonForAdmission, 500, "Reason for admission");
  const normalizedNotes = optionalText(additionalNotes, 2000, "Additional notes");
  const [patients] = await connection.execute(
    "SELECT patient_uuid FROM patients WHERE patient_uuid = ? AND hospital_id = (SELECT id FROM hospital_branches WHERE hospital_uuid = ?) LIMIT 1",
    [normalizedPatientId, normalizedHospitalId],
  );
  if (!patients[0]) throw serviceError("Patient was not found in this hospital.", 404);

  const [beds] = await connection.execute(
    `SELECT b.id, b.bed_status, b.daily_charge, f.status AS floor_status, r.status AS room_status
     FROM hospital_beds b
     JOIN hospital_floors f ON f.id = b.floor_id AND f.hospital_id = b.hospital_id
     JOIN hospital_rooms r ON r.id = b.room_id AND r.floor_id = b.floor_id AND r.hospital_id = b.hospital_id
     WHERE b.id = ? AND b.hospital_id = ? AND b.floor_id = ? AND b.room_id = ?
     FOR UPDATE`,
    [normalizedBedId, normalizedHospitalId, normalizedFloorId, normalizedRoomId],
  );
  if (!beds[0]) throw serviceError("The selected bed does not belong to this hospital, floor, and room.", 400);
  if (beds[0].floor_status !== "active" || beds[0].room_status !== "active") {
    throw serviceError("The selected floor or room is inactive and cannot accept a patient.", 409);
  }
  if (beds[0].bed_status !== "available") {
    throw serviceError("This bed is no longer available. Refresh the bed list and choose another.", 409);
  }

  const [activeAllocations] = await connection.execute(
    "SELECT id FROM bed_allocations WHERE hospital_id = ? AND patient_id = ? AND allocation_status = 'active' LIMIT 1 FOR UPDATE",
    [normalizedHospitalId, normalizedPatientId],
  );
  if (activeAllocations[0]) throw serviceError("This patient already has an active bed allocation.", 409);

  const allocationId = randomUUID();
  const admissionId = randomUUID();
  try {
    await connection.execute(
      `INSERT INTO bed_allocations (
        id, hospital_id, patient_id, admission_id, floor_id, room_id, bed_id,
        admission_datetime, daily_charge, reason_for_admission, additional_notes,
        allocation_status, created_by, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), ?, ?, ?, 'active', ?, ?)`,
      [
        allocationId,
        normalizedHospitalId,
        normalizedPatientId,
        admissionId,
        normalizedFloorId,
        normalizedRoomId,
        normalizedBedId,
        normalizedAdmissionDateTime,
        Number(beds[0].daily_charge) || 0,
        normalizedReason,
        normalizedNotes,
        actorUserId,
        actorUserId,
      ],
    );
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      throw serviceError("This patient or bed already has an active allocation.", 409);
    }
    throw error;
  }
  const [result] = await connection.execute(
    `UPDATE hospital_beds SET bed_status = 'occupied', updated_by = ?
     WHERE id = ? AND hospital_id = ? AND bed_status = 'available'`,
    [actorUserId, normalizedBedId, normalizedHospitalId],
  );
  if (result.affectedRows !== 1) throw serviceError("This bed is no longer available.", 409);
  return {
    allocationId,
    admissionId,
    patientId: normalizedPatientId,
    floorId: normalizedFloorId,
    roomId: normalizedRoomId,
    bedId: normalizedBedId,
    admissionDateTime: normalizedAdmissionDateTime,
    dailyCharge: Number(beds[0].daily_charge) || 0,
    reasonForAdmission: normalizedReason,
    additionalNotes: normalizedNotes,
  };
}

function createRoomBedService(pool, adminCodeSettingsService = null) {
  async function hospitalFor(access, requested) {
    return ensureHospital(pool, currentHospital(access, requested));
  }

  async function getRecord(table, id, hospitalId) {
    const [rows] = await pool.execute(`SELECT id FROM ${table} WHERE id = ? AND hospital_id = ? LIMIT 1`, [id, hospitalId]);
    return Boolean(rows[0]);
  }

  async function assertUniqueConflict(error, message) {
    if (error.code === "ER_DUP_ENTRY") throw serviceError(message, 409);
    throw error;
  }

  return {
    async hospitals(access) {
      if (!access.isSuperAdmin) {
        const [rows] = await pool.execute(
          "SELECT hospital_uuid AS id, shop_name AS name FROM hospital_branches WHERE hospital_uuid = ?",
          [access.hospitalId],
        );
        return rows;
      }
      const [rows] = await pool.execute(
        `SELECT hospital_uuid AS id, shop_name AS name FROM hospital_branches
         WHERE hospital_uuid IS NOT NULL AND hospital_uuid <> '' ORDER BY shop_name`,
      );
      return rows;
    },

    async dashboard(access, requestedHospitalId) {
      const hospitalId = await hospitalFor(access, requestedHospitalId);
      const [[summary]] = await pool.execute(
        `SELECT
           (SELECT COUNT(*) FROM hospital_floors WHERE hospital_id = ?) AS totalFloors,
           (SELECT COUNT(*) FROM hospital_rooms WHERE hospital_id = ?) AS totalRooms,
           COUNT(*) AS totalBeds,
           COALESCE(SUM(bed_status = 'available'), 0) AS availableBeds,
           COALESCE(SUM(bed_status = 'occupied'), 0) AS occupiedBeds,
           COALESCE(SUM(bed_status = 'reserved'), 0) AS reservedBeds,
           COALESCE(SUM(bed_status = 'maintenance'), 0) AS maintenanceBeds
         FROM hospital_beds WHERE hospital_id = ?`,
        [hospitalId, hospitalId, hospitalId],
      );
      return Object.fromEntries(Object.entries(summary).map(([key, value]) => [key, Number(value) || 0]));
    },

    async listFloors(access, requestedHospitalId) {
      const hospitalId = await hospitalFor(access, requestedHospitalId);
      const [rows] = await pool.execute(
        `SELECT f.id, f.floor_code AS floorCode, f.floor_name AS floorName, f.floor_number AS floorNumber,
                f.description, f.status, f.created_by AS createdBy, f.created_at AS createdAt,
                f.updated_by AS updatedBy, f.updated_at AS updatedAt, COUNT(DISTINCT r.id) AS totalRooms,
                COUNT(DISTINCT b.id) AS totalBeds
         FROM hospital_floors f
         LEFT JOIN hospital_rooms r ON r.floor_id = f.id AND r.hospital_id = f.hospital_id
         LEFT JOIN hospital_beds b ON b.room_id = r.id AND b.hospital_id = f.hospital_id
         WHERE f.hospital_id = ?
         GROUP BY f.id ORDER BY f.floor_number, f.floor_name`,
        [hospitalId],
      );
      return rows;
    },

    async createFloor(access, body) {
      const hospitalId = await hospitalFor(access, body.hospitalId);
      const floor = normalizeFloor(body);
      const id = randomUUID();
      try {
        const [result] = await pool.execute(
          `INSERT INTO hospital_floors (id, hospital_id, floor_name, floor_number, description, status, created_by, updated_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, hospitalId, floor.floorName, floor.floorNumber, floor.description, floor.status, access.userId, access.userId],
        );
        const floorCode = `FLR${String(result.insertId).padStart(3, "0")}`;
        await pool.execute("UPDATE hospital_floors SET floor_code = ? WHERE id = ?", [floorCode, id]);
        return { id, floorCode, ...floor };
      } catch (error) {
        return assertUniqueConflict(error, "A floor with this floor number already exists in this hospital.");
      }
    },

    async updateFloor(access, id, body) {
      const hospitalId = await hospitalFor(access, body.hospitalId);
      const floorId = uuidValue(id, "Floor");
      const floor = normalizeFloor(body);
      if (!(await getRecord("hospital_floors", floorId, hospitalId))) return null;
      try {
        await pool.execute(
          `UPDATE hospital_floors SET floor_name = ?, floor_number = ?, description = ?, status = ?, updated_by = ?
           WHERE id = ? AND hospital_id = ?`,
          [floor.floorName, floor.floorNumber, floor.description, floor.status, access.userId, floorId, hospitalId],
        );
        return { id: floorId, ...floor };
      } catch (error) {
        return assertUniqueConflict(error, "A floor with this floor number already exists in this hospital.");
      }
    },

    async deleteFloor(access, id, requestedHospitalId) {
      const hospitalId = await hospitalFor(access, requestedHospitalId);
      const floorId = uuidValue(id, "Floor");
      const [allocations] = await pool.execute(
        "SELECT id FROM bed_allocations WHERE hospital_id = ? AND floor_id = ? LIMIT 1",
        [hospitalId, floorId],
      );
      if (allocations[0]) throw serviceError("This floor has bed allocation history and cannot be deleted.", 409);
      const [rooms] = await pool.execute(
        "SELECT id FROM hospital_rooms WHERE hospital_id = ? AND floor_id = ? LIMIT 1",
        [hospitalId, floorId],
      );
      if (rooms[0]) throw serviceError("Remove this floor's rooms before deleting the floor.", 409);
      const [result] = await pool.execute(
        "DELETE FROM hospital_floors WHERE id = ? AND hospital_id = ?",
        [floorId, hospitalId],
      );
      if (result.affectedRows) return true;
      return null;
    },

    async listRooms(access, { hospitalId: requestedHospitalId, floorId, includeInactive = false } = {}) {
      const hospitalId = await hospitalFor(access, requestedHospitalId);
      const normalizedFloor = floorId ? uuidValue(floorId, "Floor") : null;
      const [rows] = await pool.execute(
        `SELECT r.id, r.floor_id AS floorId, r.hospital_id AS hospitalId, r.room_code AS roomCode,
                r.room_number AS roomNumber, r.room_name AS roomName, r.ward_name AS wardName,
                r.room_type AS roomType, r.description, r.status, COUNT(b.id) AS totalBeds,
                COUNT(CASE WHEN b.bed_status = 'available' THEN 1 END) AS availableBeds,
                COUNT(CASE WHEN b.bed_status = 'occupied' THEN 1 END) AS occupiedBeds
         FROM hospital_rooms r
         LEFT JOIN hospital_beds b ON b.room_id = r.id AND b.hospital_id = r.hospital_id
         WHERE r.hospital_id = ? AND (? IS NULL OR r.floor_id = ?)
           AND (? = 1 OR r.status = 'active')
         GROUP BY r.id ORDER BY r.room_number`,
        [hospitalId, normalizedFloor, normalizedFloor, includeInactive ? 1 : 0],
      );
      return rows;
    },

    async createRoom(access, body) {
      const hospitalId = await hospitalFor(access, body.hospitalId);
      const room = normalizeRoom(body);
      const [floors] = await pool.execute(
        "SELECT id FROM hospital_floors WHERE id = ? AND hospital_id = ? AND status = 'active' LIMIT 1",
        [room.floorId, hospitalId],
      );
      if (!floors[0]) {
        throw serviceError("Select a floor belonging to this hospital.", 400);
      }
      const id = randomUUID();
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [result] = await connection.execute(
          `INSERT INTO hospital_rooms (
            id, hospital_id, floor_id, room_number, room_name, ward_name, room_type,
            description, status, created_by, updated_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, hospitalId, room.floorId, room.roomNumber, room.roomName, room.wardName, room.roomType,
            room.description, room.status, access.userId, access.userId],
        );
        const roomCode = adminCodeSettingsService && !access.isSuperAdmin
          ? await adminCodeSettingsService.generateNextCode(
            connection,
            hospitalId,
            "room",
            { table: "hospital_rooms", column: "room_code" },
          )
          : `ROM${String(result.insertId).padStart(3, "0")}`;
        await connection.execute("UPDATE hospital_rooms SET room_code = ? WHERE id = ?", [roomCode, id]);
        await connection.commit();
        return { id, roomCode, hospitalId, ...room };
      } catch (error) {
        await connection.rollback();
        return assertUniqueConflict(error, "A room with this number already exists on the selected floor.");
      } finally {
        connection.release();
      }
    },

    async updateRoom(access, id, body) {
      const hospitalId = await hospitalFor(access, body.hospitalId);
      const roomId = uuidValue(id, "Room");
      const room = normalizeRoom(body);
      if (!(await getRecord("hospital_rooms", roomId, hospitalId))) return null;
      const [currentRoom] = await pool.execute(
        "SELECT floor_id FROM hospital_rooms WHERE id = ? AND hospital_id = ?",
        [roomId, hospitalId],
      );
      const [targetFloor] = await pool.execute(
        "SELECT status FROM hospital_floors WHERE id = ? AND hospital_id = ?",
        [room.floorId, hospitalId],
      );
      if (!targetFloor[0] || (targetFloor[0].status !== "active" && currentRoom[0]?.floor_id !== room.floorId)) {
        throw serviceError("Select an active floor belonging to this hospital.", 400);
      }
      const [allocations] = await pool.execute(
        "SELECT id FROM bed_allocations WHERE hospital_id = ? AND room_id = ? AND allocation_status = 'active' LIMIT 1",
        [hospitalId, roomId],
      );
      if (allocations[0] && currentRoom[0]?.floor_id !== room.floorId) {
        throw serviceError("A room with an active patient allocation cannot be moved to another floor.", 409);
      }
      if (currentRoom[0]?.floor_id !== room.floorId) {
        const [beds] = await pool.execute(
          "SELECT id FROM hospital_beds WHERE room_id = ? AND hospital_id = ? LIMIT 1",
          [roomId, hospitalId],
        );
        if (beds[0]) throw serviceError("A room with beds cannot be moved to another floor.", 409);
      }
      try {
        await pool.execute(
          `UPDATE hospital_rooms SET floor_id = ?, room_number = ?, room_name = ?, ward_name = ?,
             room_type = ?, description = ?, status = ?, updated_by = ?
           WHERE id = ? AND hospital_id = ?`,
          [room.floorId, room.roomNumber, room.roomName, room.wardName, room.roomType, room.description,
            room.status, access.userId, roomId, hospitalId],
        );
        return { id: roomId, hospitalId, ...room };
      } catch (error) {
        return assertUniqueConflict(error, "A room with this number already exists on the selected floor.");
      }
    },

    async deleteRoom(access, id, requestedHospitalId) {
      const hospitalId = await hospitalFor(access, requestedHospitalId);
      const roomId = uuidValue(id, "Room");
      const [allocations] = await pool.execute(
        "SELECT id FROM bed_allocations WHERE hospital_id = ? AND room_id = ? LIMIT 1",
        [hospitalId, roomId],
      );
      if (allocations[0]) throw serviceError("This room has bed allocation history and cannot be deleted.", 409);
      const [beds] = await pool.execute(
        "SELECT id FROM hospital_beds WHERE hospital_id = ? AND room_id = ? LIMIT 1",
        [hospitalId, roomId],
      );
      if (beds[0]) throw serviceError("Remove this room's beds before deleting the room.", 409);
      const [result] = await pool.execute("DELETE FROM hospital_rooms WHERE id = ? AND hospital_id = ?", [roomId, hospitalId]);
      return result.affectedRows > 0;
    },

    async listBeds(access, {
      hospitalId: requestedHospitalId, floorId, roomId, status, search = "", includeInactive = false,
    } = {}) {
      const hospitalId = await hospitalFor(access, requestedHospitalId);
      const normalizedFloor = floorId ? uuidValue(floorId, "Floor") : null;
      const normalizedRoom = roomId ? uuidValue(roomId, "Room") : null;
      const normalizedStatus = status ? normalizeStatus(status, BED_STATUSES, "bed status") : null;
      const searchTerm = `%${String(search || "").trim().slice(0, 100)}%`;
      const [rows] = await pool.execute(
        `SELECT b.id, b.floor_id AS floorId, b.room_id AS roomId, b.hospital_id AS hospitalId,
                b.bed_code AS bedCode, b.bed_number AS bedNumber, b.bed_type AS bedType,
                b.daily_charge AS dailyCharge, b.bed_status AS bedStatus, b.description,
                b.created_by AS createdBy, b.created_at AS createdAt, b.updated_by AS updatedBy,
                b.updated_at AS updatedAt, f.floor_name AS floorName, f.floor_number AS floorNumber,
                r.room_number AS roomNumber, r.room_name AS roomName,
                CONCAT_WS(' ', NULLIF(TRIM(p.first_name), ''), NULLIF(TRIM(p.last_name), '')) AS patientName, p.patient_code AS patientCode,
                a.id AS allocationId, a.admission_id AS admissionId
         FROM hospital_beds b
         INNER JOIN hospital_floors f ON f.id = b.floor_id AND f.hospital_id = b.hospital_id
         INNER JOIN hospital_rooms r ON r.id = b.room_id AND r.floor_id = b.floor_id AND r.hospital_id = b.hospital_id
         LEFT JOIN bed_allocations a ON a.bed_id = b.id AND a.hospital_id = b.hospital_id AND a.allocation_status = 'active'
         LEFT JOIN patients p ON p.patient_uuid = a.patient_id AND p.hospital_id = (SELECT id FROM hospital_branches WHERE hospital_uuid = b.hospital_id)
         WHERE b.hospital_id = ? AND (? IS NULL OR b.floor_id = ?) AND (? IS NULL OR b.room_id = ?)
           AND (? IS NULL OR b.bed_status = ?) AND (? = 1 OR r.status = 'active')
           AND (? = 1 OR b.bed_number LIKE ? OR b.bed_code LIKE ? OR r.room_number LIKE ? OR p.first_name LIKE ? OR p.last_name LIKE ?)
         ORDER BY f.floor_number, r.room_number, b.bed_number`,
        [hospitalId, normalizedFloor, normalizedFloor, normalizedRoom, normalizedRoom, normalizedStatus, normalizedStatus,
          includeInactive ? 1 : 0, searchTerm === "%%" ? 1 : 0, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm],
      );
      return rows;
    },

    async createBed(access, body) {
      const hospitalId = await hospitalFor(access, body.hospitalId);
      const bed = normalizeBed(body);
      if (bed.status === "occupied") throw serviceError("A bed can only become occupied through patient allocation.");
      const [rooms] = await pool.execute(
        `SELECT r.id FROM hospital_rooms r
         JOIN hospital_floors f ON f.id = r.floor_id AND f.hospital_id = r.hospital_id
         WHERE r.id = ? AND r.floor_id = ? AND r.hospital_id = ?
           AND r.status = 'active' AND f.status = 'active' LIMIT 1`,
        [bed.roomId, bed.floorId, hospitalId],
      );
      if (!rooms[0]) throw serviceError("Select a room belonging to the selected floor and hospital.", 400);
      const id = randomUUID();
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [result] = await connection.execute(
          `INSERT INTO hospital_beds (
            id, hospital_id, floor_id, room_id, bed_number, bed_type, daily_charge,
            bed_status, description, created_by, updated_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, hospitalId, bed.floorId, bed.roomId, bed.bedNumber, bed.bedType, bed.dailyCharge,
            bed.status, bed.description, access.userId, access.userId],
        );
        const bedCode = adminCodeSettingsService && !access.isSuperAdmin
          ? await adminCodeSettingsService.generateNextCode(
            connection,
            hospitalId,
            "bed",
            { table: "hospital_beds", column: "bed_code" },
          )
          : `BED${String(result.insertId).padStart(3, "0")}`;
        await connection.execute("UPDATE hospital_beds SET bed_code = ? WHERE id = ?", [bedCode, id]);
        await connection.commit();
        return { id, bedCode, hospitalId, ...bed, bedStatus: bed.status };
      } catch (error) {
        await connection.rollback();
        return assertUniqueConflict(error, "A bed with this number already exists in the selected room.");
      } finally {
        connection.release();
      }
    },

    async updateBed(access, id, body) {
      const hospitalId = await hospitalFor(access, body.hospitalId);
      const bedId = uuidValue(id, "Bed");
      const bed = normalizeBed(body);
      const [existing] = await pool.execute(
        "SELECT bed_status, floor_id, room_id FROM hospital_beds WHERE id = ? AND hospital_id = ? LIMIT 1",
        [bedId, hospitalId],
      );
      if (!existing[0]) return null;
      const [rooms] = await pool.execute(
        `SELECT r.id FROM hospital_rooms r
         JOIN hospital_floors f ON f.id = r.floor_id AND f.hospital_id = r.hospital_id
         WHERE r.id = ? AND r.floor_id = ? AND r.hospital_id = ?
           AND (r.status = 'active' OR r.id = ?)
           AND (f.status = 'active' OR f.id = ?) LIMIT 1`,
        [bed.roomId, bed.floorId, hospitalId, existing[0].room_id, existing[0].floor_id],
      );
      if (!rooms[0]) throw serviceError("Select a room belonging to the selected floor and hospital.", 400);
      const locationChanged = existing[0].floor_id !== bed.floorId || existing[0].room_id !== bed.roomId;
      if (locationChanged) {
        const [allocations] = await pool.execute(
          "SELECT id FROM bed_allocations WHERE hospital_id = ? AND bed_id = ? LIMIT 1",
          [hospitalId, bedId],
        );
        if (allocations[0]) throw serviceError("A bed with allocation history cannot be moved to another room or floor.", 409);
      }
      if (existing[0].bed_status === "occupied" && bed.status !== "occupied") {
        throw serviceError("Discharge the patient before changing the status of an occupied bed.", 409);
      }
      if (existing[0].bed_status !== "occupied" && bed.status === "occupied") {
        throw serviceError("Beds become occupied only through patient allocation.", 400);
      }
      try {
        await pool.execute(
          `UPDATE hospital_beds SET floor_id = ?, room_id = ?, bed_number = ?, bed_type = ?,
             daily_charge = ?, bed_status = ?, description = ?, updated_by = ?
           WHERE id = ? AND hospital_id = ?`,
          [bed.floorId, bed.roomId, bed.bedNumber, bed.bedType, bed.dailyCharge, bed.status,
            bed.description, access.userId, bedId, hospitalId],
        );
        return { id: bedId, hospitalId, ...bed, bedStatus: bed.status };
      } catch (error) {
        return assertUniqueConflict(error, "A bed with this number already exists in the selected room.");
      }
    },

    async deleteBed(access, id, requestedHospitalId) {
      const hospitalId = await hospitalFor(access, requestedHospitalId);
      const bedId = uuidValue(id, "Bed");
      const [allocations] = await pool.execute(
        "SELECT id FROM bed_allocations WHERE hospital_id = ? AND bed_id = ? LIMIT 1",
        [hospitalId, bedId],
      );
      if (allocations[0]) throw serviceError("This bed has allocation history and cannot be deleted.", 409);
      const [result] = await pool.execute("DELETE FROM hospital_beds WHERE id = ? AND hospital_id = ?", [bedId, hospitalId]);
      return result.affectedRows > 0;
    },

    async allocate(access, body) {
      const hospitalId = await hospitalFor(access, body.hospitalId);
      const patientId = uuidValue(body.patientId, "Patient");
      if (!String(body.admissionDateTime || "").trim()) {
        throw serviceError("Admission date and time are required.");
      }
      const reasonForAdmission = requiredText(body.reasonForAdmission, "Reason for admission", 500);
      const additionalNotes = optionalText(body.additionalNotes, 2000, "Additional notes");
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const allocation = await allocateBedOnConnection(connection, {
          hospitalId,
          patientId,
          floorId: body.floorId,
          roomId: body.roomId,
          bedId: body.bedId,
          actorUserId: access.userId,
          admissionDateTime: body.admissionDateTime,
          reasonForAdmission,
          additionalNotes,
        });
        const [patients] = await connection.execute(
          "SELECT patient_data FROM patients WHERE patient_uuid = ? LIMIT 1",
          [patientId],
        );
        const patientData = typeof patients[0].patient_data === "string"
          ? JSON.parse(patients[0].patient_data)
          : patients[0].patient_data;
        await connection.execute(
          "UPDATE patients SET patient_data = ?, updated_by = ? WHERE patient_uuid = ?",
          [JSON.stringify({
            ...patientData,
            visitType: "IPD (Inpatient)",
            admissionId: allocation.admissionId,
            bedAllocationId: allocation.allocationId,
            floorId: body.floorId,
            roomId: body.roomId,
            bedId: body.bedId,
            admissionDateTime: allocation.admissionDateTime,
            dailyCharge: allocation.dailyCharge,
            reasonForAdmission: allocation.reasonForAdmission,
            additionalNotes: allocation.additionalNotes,
            updatedBy: access.userId,
          }), access.userId, patientId],
        );
        await connection.commit();
        return allocation;
      } catch (error) {
        await connection.rollback();
        if (error.code === "ER_DUP_ENTRY") throw serviceError("This patient or bed already has an active allocation.", 409);
        throw error;
      } finally {
        connection.release();
      }
    },

    async discharge(access, allocationId, requestedHospitalId) {
      const hospitalId = await hospitalFor(access, requestedHospitalId);
      const id = uuidValue(allocationId, "Allocation");
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [allocations] = await connection.execute(
          `SELECT id, bed_id FROM bed_allocations
           WHERE id = ? AND hospital_id = ? AND allocation_status = 'active' FOR UPDATE`,
          [id, hospitalId],
        );
        if (!allocations[0]) {
          await connection.rollback();
          return null;
        }
        await connection.execute(
          `UPDATE bed_allocations SET allocation_status = 'discharged', discharged_at = CURRENT_TIMESTAMP,
             discharged_by = ?, updated_by = ? WHERE id = ? AND hospital_id = ?`,
          [access.userId, access.userId, id, hospitalId],
        );
        await connection.execute(
          `UPDATE hospital_beds SET bed_status = 'available', updated_by = ?
           WHERE id = ? AND hospital_id = ? AND bed_status = 'occupied'`,
          [access.userId, allocations[0].bed_id, hospitalId],
        );
        await connection.commit();
        return true;
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },

    async history(access, { hospitalId: requestedHospitalId, patientId, page = 1, pageSize = 10 } = {}) {
      const hospitalId = await hospitalFor(access, requestedHospitalId);
      const normalizedPatient = patientId ? uuidValue(patientId, "Patient") : null;
      const normalizedPage = Math.max(1, Number.parseInt(page, 10) || 1);
      const normalizedSize = Math.min(100, Math.max(1, Number.parseInt(pageSize, 10) || 10));
      const [rows] = await pool.execute(
        `SELECT a.id AS allocationId, a.admission_id AS admissionId, a.patient_id AS patientId,
                a.floor_id AS floorId, a.room_id AS roomId, a.bed_id AS bedId,
                a.allocation_status AS status, a.allocated_at AS allocatedAt,
                a.admission_datetime AS admissionDateTime, a.daily_charge AS dailyCharge,
                a.reason_for_admission AS reasonForAdmission, a.additional_notes AS additionalNotes,
                a.discharged_at AS dischargedAt,
                a.created_by AS createdBy, a.discharged_by AS dischargedBy,
                CONCAT_WS(' ', NULLIF(TRIM(p.first_name), ''), NULLIF(TRIM(p.last_name), '')) AS patientName, p.patient_code AS patientCode,
                f.floor_name AS floorName, f.floor_number AS floorNumber,
                r.room_number AS roomNumber, r.room_name AS roomName, b.bed_number AS bedNumber,
                b.bed_code AS bedCode
         FROM bed_allocations a
         JOIN patients p ON p.patient_uuid = a.patient_id AND p.hospital_id = (SELECT id FROM hospital_branches WHERE hospital_uuid = a.hospital_id)
         JOIN hospital_floors f ON f.id = a.floor_id AND f.hospital_id = a.hospital_id
         JOIN hospital_rooms r ON r.id = a.room_id AND r.floor_id = a.floor_id AND r.hospital_id = a.hospital_id
         JOIN hospital_beds b ON b.id = a.bed_id AND b.room_id = a.room_id AND b.hospital_id = a.hospital_id
         WHERE a.hospital_id = ? AND (? IS NULL OR a.patient_id = ?)
         ORDER BY a.allocated_at DESC LIMIT ? OFFSET ?`,
        [hospitalId, normalizedPatient, normalizedPatient, normalizedSize, (normalizedPage - 1) * normalizedSize],
      );
      const [[count]] = await pool.execute(
        "SELECT COUNT(*) AS total FROM bed_allocations WHERE hospital_id = ? AND (? IS NULL OR patient_id = ?)",
        [hospitalId, normalizedPatient, normalizedPatient],
      );
      return {
        allocations: rows,
        pagination: { page: normalizedPage, pageSize: normalizedSize, total: Number(count.total) },
      };
    },
  };
}

module.exports = { createRoomBedService, allocateBedOnConnection };
