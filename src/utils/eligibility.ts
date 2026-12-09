import type {
  AttendanceRecord,
  EligibilityResult,
  HallTicketStatus,
  Student,
} from '../types/campus';

export const THEORY_ATTENDANCE_MIN_PERCENT = 75;
export const CLINICAL_ATTENDANCE_MIN_PERCENT = 100;

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Evaluates RGUHS / INC / KNC exam hall ticket eligibility for a student.
 * Requires >= 75% theory attendance, 100% clinical posting hours, and zero pending fees.
 * Principal Override lifts attendance shortage holds when fee dues are cleared (or flags explicitly).
 */
export function evaluateStudentEligibility(
  student: Student,
  attendance?: AttendanceRecord,
): EligibilityResult {
  const theoryTotal = attendance?.theoryTotal ?? 0;
  const theoryAttended = attendance?.theoryAttended ?? 0;
  const clinicalRequired = attendance?.clinicalHoursRequired ?? 0;
  const clinicalCompleted = attendance?.clinicalHoursCompleted ?? 0;

  const theoryPercent =
    theoryTotal > 0 ? roundOneDecimal((theoryAttended / theoryTotal) * 100) : 100;
  const clinicalPercent =
    clinicalRequired > 0
      ? roundOneDecimal((clinicalCompleted / clinicalRequired) * 100)
      : 100;

  const theoryMet = theoryPercent >= THEORY_ATTENDANCE_MIN_PERCENT;
  const clinicalMet = clinicalPercent >= CLINICAL_ATTENDANCE_MIN_PERCENT;

  const balanceDue = Math.max(0, Math.round(student.totalFeeDue - student.feePaid));
  const feeCleared = balanceDue <= 0;

  const reasons: string[] = [];
  if (!theoryMet) {
    reasons.push(
      `Theory attendance ${theoryPercent}% is below RGUHS minimum (${THEORY_ATTENDANCE_MIN_PERCENT}%).`,
    );
  }
  if (!clinicalMet) {
    reasons.push(
      `Clinical posting completion ${clinicalPercent}% is below INC requirement (${CLINICAL_ATTENDANCE_MIN_PERCENT}%).`,
    );
  }
  if (!feeCleared) {
    reasons.push(`Pending fee balance of ₹${balanceDue.toLocaleString('en-IN')}.`);
  }

  let status: HallTicketStatus = 'Eligible';

  if (!feeCleared) {
    status = 'Hold: Fee Pending';
  } else if (attendance?.principalOverride) {
    status = 'Principal Override';
    if (attendance.overrideReason) {
      reasons.push(`Principal Override: ${attendance.overrideReason}`);
    }
  } else if (!theoryMet || !clinicalMet) {
    status = 'Hold: Attendance Shortage';
  }

  return {
    studentId: student.id,
    theoryPercent,
    clinicalPercent,
    theoryMet,
    clinicalMet,
    feeCleared,
    balanceDue,
    status,
    reasons,
  };
}
