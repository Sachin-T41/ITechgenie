/* ==========================================================================
   ITTechGenie — Training Batch Management System
   Core Business Logic Module (Browser + Node.js Compatible)
   ========================================================================== */

function generateBatchId(existingIds = [], startSeq = 1) {
  let seq = Number(startSeq) || 1;
  let candidate = "";
  do {
    candidate = `ITG-B-${String(seq).padStart(3, "0")}`;
    seq += 1;
  } while (existingIds.includes(candidate));
  return candidate;
}

function generateParticipantId(existingIds = [], startSeq = 1) {
  let seq = Number(startSeq) || 1;
  let candidate = "";
  do {
    candidate = `ITG-P-${String(seq).padStart(3, "0")}`;
    seq += 1;
  } while (existingIds.includes(candidate));
  return candidate;
}

function getBatchStatus(startDate, endDate, referenceDate) {
  const today = referenceDate || new Date().toISOString().slice(0, 10);
  if (today < startDate) return "upcoming";
  if (today > endDate) return "completed";
  return "active";
}

function validateBatchInput(batch, enrolledCount = 0) {
  const courseName = String(batch.courseName || "").trim();
  const trainerName = String(batch.trainerName || "").trim();
  const startDate = String(batch.startDate || "").trim();
  const endDate = String(batch.endDate || "").trim();
  const capacity = Number(batch.capacity);

  if (courseName.length < 3) {
    return { valid: false, error: "Course name must be at least 3 characters." };
  }
  if (trainerName.length < 2) {
    return { valid: false, error: "Trainer name is required." };
  }
  if (!startDate || !endDate) {
    return { valid: false, error: "Start date and end date are required." };
  }
  if (endDate < startDate) {
    return { valid: false, error: "End date must be on or after start date." };
  }
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) {
    return { valid: false, error: "Capacity must be a whole number between 1 and 500." };
  }
  if (capacity < enrolledCount) {
    return {
      valid: false,
      error: `Capacity cannot be less than enrolled participants (${enrolledCount}).`
    };
  }
  return { valid: true, error: null };
}

function validateParticipantInput(participant, existingParticipants = [], editId = null) {
  const name = String(participant.name || "").trim();
  const email = String(participant.email || "").trim().toLowerCase();
  const org = String(participant.org || "").trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (name.length < 2) {
    return { valid: false, error: "Participant full name is required." };
  }
  if (!emailRegex.test(email)) {
    return { valid: false, error: "A valid corporate email address is required." };
  }
  if (!org) {
    return { valid: false, error: "Corporate client or department is required." };
  }

  const emailConflict = existingParticipants.some(
    (p) => String(p.email || "").toLowerCase() === email && p.id !== editId
  );
  if (emailConflict) {
    return { valid: false, error: "A participant with this email is already registered." };
  }

  return { valid: true, error: null };
}

function canAllocateParticipant(batch, participant, enrolledParticipants = []) {
  if (!batch || !participant) {
    return { allowed: false, error: "Valid batch and participant are required." };
  }

  const participantEmail = String(participant.email || "").toLowerCase();
  const isDuplicate = enrolledParticipants.some(
    (p) => p.id === participant.id || String(p.email || "").toLowerCase() === participantEmail
  );
  if (isDuplicate) {
    return { allowed: false, error: "Duplicate participant entry within the same batch is not allowed." };
  }

  if (enrolledParticipants.length >= Number(batch.capacity)) {
    return { allowed: false, error: "Batch has reached maximum capacity." };
  }

  return { allowed: true, error: null };
}

function calculateBatchAttendanceSummary(sessions = []) {
  let present = 0;
  let late = 0;
  let absent = 0;

  sessions.forEach((session) => {
    const records = session && session.records ? session.records : {};
    Object.values(records).forEach((status) => {
      if (status === "present") present += 1;
      else if (status === "late") late += 1;
      else if (status === "absent") absent += 1;
    });
  });

  const totalMarks = present + late + absent;
  const rate = totalMarks > 0 ? Math.round(((present + late) / totalMarks) * 100) : 0;

  return {
    sessionCount: sessions.length,
    present,
    late,
    absent,
    totalMarks,
    rate
  };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    generateBatchId,
    generateParticipantId,
    getBatchStatus,
    validateBatchInput,
    validateParticipantInput,
    canAllocateParticipant,
    calculateBatchAttendanceSummary
  };
}