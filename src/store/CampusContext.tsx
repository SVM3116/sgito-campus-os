import React, { createContext, useContext, useEffect, useReducer } from 'react';
import type {
  AttendanceRecord,
  AuditLogEntry,
  CampusState,
  ClinicalLogEntry,
  FeeBreakdown,
  FeeReceipt,
  GrievanceItem,
  HostelOutpass,
  InternalVoucher,
  LanguageMode,
  ModuleId,
  PaymentMode,
  ProgramCode,
  RoleType,
  Student,
  StudentDocumentChecklist,
  WardName,
} from '../types/campus';
import { ROLE_METADATA, SGITO_INSTITUTION, STORAGE_KEY } from '../data/sgitoConfig';
import { createSeedData } from '../data/seedData';
import { sumFeeBreakdown, toIndianCurrencyWords } from '../utils/inrWords';
import { findDuplicateUtr, normalizeUtr, reconcileWithBankFeed } from '../utils/utrGuard';
import { computeVerificationHash } from '../pdf/pdfHelpers';

export interface IssueReceiptPayload {
  studentId: string;
  studentName: string;
  registerNo: string;
  program: ProgramCode;
  academicYear: string;
  otherCollegeName?: string;
  fees: FeeBreakdown;
  paymentMode: PaymentMode;
  utrNumber?: string;
  bankName?: string;
}

export interface AddStudentPayload {
  name: string;
  program: Student['program'];
  academicYear: string;
  quota: Student['quota'];
  keaRank?: string;
  phone: string;
  hostelResident: boolean;
  hostelRoom?: string;
  totalFeeDue: number;
}

type CampusAction =
  | { type: 'SET_ROLE'; role: RoleType }
  | { type: 'SET_LANGUAGE'; language: LanguageMode }
  | { type: 'SET_ACTIVE_MODULE'; moduleId: ModuleId }
  | { type: 'SET_ACTIVE_STUDENT'; studentId: string }
  | { type: 'ISSUE_RECEIPT'; payload: IssueReceiptPayload; id?: string }
  | { type: 'VOID_RECEIPT'; receiptId: string; reason: string }
  | { type: 'RUN_BANK_RECONCILIATION' }
  | { type: 'ADD_STUDENT'; payload: AddStudentPayload }
  | { type: 'TOGGLE_STUDENT_DOC'; studentId: string; docKey: keyof StudentDocumentChecklist }
  | {
      type: 'ADD_CLINICAL_LOG';
      payload: { studentId: string; ward: WardName; dateISO: string; procedureTitle: string; hours: number };
    }
  | { type: 'REVIEW_CLINICAL_LOG'; logId: string; status: 'Approved' | 'Flagged'; remarks?: string }
  | { type: 'VERIFY_VISITING_NOC'; batchId: string; field: 'nocVerified' | 'hepBVerified' }
  | { type: 'ASSIGN_WARD_ROSTER'; postingId: string; ward: WardName }
  | {
      type: 'MARK_ATTENDANCE';
      studentId: string;
      theoryAttendedDelta?: number;
      theoryTotalDelta?: number;
      clinicalHoursDelta?: number;
      theoryAttendedExact?: number;
      theoryTotalExact?: number;
      clinicalHoursExact?: number;
    }
  | {
      type: 'UPDATE_INTERNAL_MARK';
      markId: string;
      theoryScored: number;
      practicalScored: number;
    }
  | { type: 'TOGGLE_HALL_TICKET_OVERRIDE'; studentId: string; reason?: string }
  | {
      type: 'CREATE_VOUCHER';
      payload: {
        type: InternalVoucher['type'];
        payee: string;
        headOfAccount: string;
        amount: number;
        chequeNo?: string;
        description: string;
      };
    }
  | { type: 'ADVANCE_VOUCHER_STATUS'; voucherId: string }
  | {
      type: 'CREATE_OUTPASS';
      payload: {
        studentId: string;
        destination: string;
        reason: string;
        departureISO: string;
        expectedReturnISO: string;
        parentPhone: string;
      };
    }
  | { type: 'REVIEW_OUTPASS'; outpassId: string; decision: 'Approved' | 'Rejected' }
  | { type: 'TOGGLE_BOOK_ISSUE'; bookId: string; studentId?: string }
  | {
      type: 'ADD_GRIEVANCE';
      payload: { category: GrievanceItem['category']; summary: string };
    }
  | { type: 'RESOLVE_GRIEVANCE'; grievanceId: string; resolutionNote: string }
  | { type: 'RESET_DEMO' };

function makeAudit(
  state: CampusState,
  action: string,
  summary: string,
): AuditLogEntry {
  const actor = ROLE_METADATA[state.activeRole];
  return {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestampISO: new Date().toISOString(),
    actorRole: state.activeRole,
    actorId: actor.actorId,
    action,
    summary,
  };
}

function nextReceiptNumber(receipts: readonly FeeReceipt[]): string {
  let maxNum = 1140;
  for (const r of receipts) {
    const match = /(\d+)$/.exec(r.receiptNo);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${SGITO_INSTITUTION.receiptPrefix}${maxNum + 1}`;
}

function campusReducer(state: CampusState, action: CampusAction): CampusState {
  switch (action.type) {
    case 'SET_ROLE': {
      const allowed = ROLE_METADATA[action.role].relevantModules;
      const nextModule = allowed.includes(state.activeModule)
        ? state.activeModule
        : ROLE_METADATA[action.role].defaultModule;
      return { ...state, activeRole: action.role, activeModule: nextModule };
    }

    case 'SET_LANGUAGE':
      return { ...state, language: action.language };

    case 'SET_ACTIVE_MODULE':
      return { ...state, activeModule: action.moduleId };

    case 'SET_ACTIVE_STUDENT':
      return { ...state, activeStudentId: action.studentId };

    case 'ISSUE_RECEIPT': {
      const { payload } = action;
      if (
        payload.paymentMode !== 'Cash' &&
        payload.utrNumber &&
        findDuplicateUtr(payload.utrNumber, state.receipts)
      ) {
        return state;
      }

      const totalAmount = sumFeeBreakdown(payload.fees);
      if (totalAmount <= 0) return state;

      const receiptNo = nextReceiptNumber(state.receipts);
      const dateISO = new Date().toISOString();
      const actor = ROLE_METADATA.clerk;
      const normalizedUtr =
        payload.paymentMode === 'Cash' ? undefined : normalizeUtr(payload.utrNumber);
      const reconciliationStatus =
        payload.paymentMode === 'Cash'
          ? 'Cash Desk'
          : payload.paymentMode === 'Online / UPI'
            ? 'Pending Bank Match'
            : 'Verified';

      const newReceipt: FeeReceipt = {
        id: action.id ?? `rcpt-${Date.now()}`,
        receiptNo,
        dateISO,
        studentId: payload.studentId,
        studentName: payload.studentName,
        registerNo: payload.registerNo,
        program: payload.program,
        academicYear: payload.academicYear,
        otherCollegeName: payload.otherCollegeName,
        fees: { ...payload.fees },
        totalAmount,
        amountInWords: toIndianCurrencyWords(totalAmount),
        paymentMode: payload.paymentMode,
        utrNumber: normalizedUtr,
        bankName:
          payload.bankName ||
          (payload.paymentMode === 'Cash' ? 'Institute Cash Counter' : SGITO_INSTITUTION.bankBranch),
        reconciliationStatus,
        receivedByName: actor.actorName,
        receivedByEmpId: actor.actorId,
        status: 'Issued',
        verificationHash: computeVerificationHash(
          `${receiptNo}|${payload.registerNo}|${totalAmount}|${normalizedUtr ?? 'CASH'}`,
        ),
      };

      const nextStudents = state.students.map((stu) =>
        stu.id === payload.studentId
          ? { ...stu, feePaid: stu.feePaid + totalAmount }
          : stu,
      );

      const nextVisiting = state.visitingColleges.map((batch) =>
        batch.id === payload.studentId
          ? { ...batch, linkedReceiptId: newReceipt.id }
          : batch,
      );

      return {
        ...state,
        receipts: [newReceipt, ...state.receipts],
        students: nextStudents,
        visitingColleges: nextVisiting,
        auditLog: [
          makeAudit(
            state,
            'ISSUE_RECEIPT',
            `Issued ${receiptNo} (₹${totalAmount.toLocaleString('en-IN')}) for ${payload.studentName}.`,
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'VOID_RECEIPT': {
      const target = state.receipts.find((r) => r.id === action.receiptId);
      if (!target || target.status === 'Voided') return state;
      const reason = action.reason.trim() || 'Administrative correction';

      const nextReceipts = state.receipts.map((r) =>
        r.id === action.receiptId
          ? {
              ...r,
              status: 'Voided' as const,
              voidReason: reason,
              voidedAtISO: new Date().toISOString(),
            }
          : r,
      );

      const nextStudents = state.students.map((stu) =>
        stu.id === target.studentId
          ? { ...stu, feePaid: Math.max(0, stu.feePaid - target.totalAmount) }
          : stu,
      );

      return {
        ...state,
        receipts: nextReceipts,
        students: nextStudents,
        auditLog: [
          makeAudit(
            state,
            'VOID_RECEIPT',
            `Voided ${target.receiptNo} — Reason: ${reason}`,
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'RUN_BANK_RECONCILIATION': {
      const summary = reconcileWithBankFeed(state.receipts, state.bankStatement);
      return {
        ...state,
        receipts: summary.updatedReceipts,
        bankStatement: summary.updatedBankStatement,
        auditLog: [
          makeAudit(
            state,
            'RECONCILE_UTR',
            `SBI Bank CSV reconciliation matched ${summary.matched.length} receipt(s).`,
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'ADD_STUDENT': {
      const count = state.students.length + 1;
      const newId = `stu-${String(count).padStart(2, '0')}-${Date.now().toString().slice(-3)}`;
      const regPrefix = action.payload.program === 'B.Sc. Nursing' ? '26N' : '26S';
      const registerNo = `${regPrefix}${String(100 + count)}`;
      const admissionNo = `SGITO-ADM-2026-${String(120 + count)}`;
      const newStudent: Student = {
        id: newId,
        registerNo,
        admissionNo,
        name: action.payload.name.trim(),
        program: action.payload.program,
        academicYear: action.payload.academicYear,
        quota: action.payload.quota,
        keaRank: action.payload.keaRank?.trim() || undefined,
        abcId: `ABC-9088-${1000 + count}`,
        phone: action.payload.phone.trim() || '+91 90000 00199',
        hostelResident: action.payload.hostelResident,
        hostelRoom: action.payload.hostelResident
          ? action.payload.hostelRoom?.trim() || 'NH-120'
          : undefined,
        totalFeeDue: Math.max(0, action.payload.totalFeeDue),
        feePaid: 0,
        docs: {
          tenthMarksCard: true,
          twelfthMarksCard: true,
          transferCertificate: false,
          migrationCertificate: false,
          medicalFitness: true,
          hepBImmunization: false,
        },
      };

      const newAttendance: AttendanceRecord = {
        studentId: newId,
        theoryAttended: 36,
        theoryTotal: 40,
        clinicalHoursCompleted: 60,
        clinicalHoursRequired: 60,
        principalOverride: false,
      };

      return {
        ...state,
        students: [newStudent, ...state.students],
        attendance: [newAttendance, ...state.attendance],
        auditLog: [
          makeAudit(
            state,
            'ADMIT_STUDENT',
            `Admitted ${newStudent.name} (${registerNo}, ${newStudent.program} — ${newStudent.academicYear}).`,
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'TOGGLE_STUDENT_DOC': {
      const nextStudents = state.students.map((stu) =>
        stu.id === action.studentId
          ? {
              ...stu,
              docs: {
                ...stu.docs,
                [action.docKey]: !stu.docs[action.docKey],
              },
            }
          : stu,
      );
      return {
        ...state,
        students: nextStudents,
        auditLog: [
          makeAudit(
            state,
            'UPDATE_DOC_CHECKLIST',
            `Updated admission document (${action.docKey}) for student ${action.studentId}.`,
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'ADD_CLINICAL_LOG': {
      const stu = state.students.find((s) => s.id === action.payload.studentId);
      if (!stu) return state;
      const entry: ClinicalLogEntry = {
        id: `log-${Date.now()}`,
        studentId: stu.id,
        studentName: stu.name,
        registerNo: stu.registerNo,
        ward: action.payload.ward,
        dateISO: action.payload.dateISO,
        procedureTitle: action.payload.procedureTitle.trim(),
        hours: Math.max(1, Math.min(12, action.payload.hours)),
        supervisorName: ROLE_METADATA.faculty.actorName,
        status: 'Pending',
      };
      return {
        ...state,
        clinicalLogs: [entry, ...state.clinicalLogs],
        auditLog: [
          makeAudit(
            state,
            'SUBMIT_CLINICAL_LOG',
            `Submitted INC clinical logbook entry (${entry.ward}, ${entry.hours}h) for ${stu.name}.`,
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'REVIEW_CLINICAL_LOG': {
      const nextLogs = state.clinicalLogs.map((log) =>
        log.id === action.logId
          ? { ...log, status: action.status, remarks: action.remarks ?? log.remarks }
          : log,
      );
      const target = state.clinicalLogs.find((l) => l.id === action.logId);
      return {
        ...state,
        clinicalLogs: nextLogs,
        auditLog: [
          makeAudit(
            state,
            'REVIEW_CLINICAL_LOG',
            `${action.status} clinical logbook entry for ${target?.studentName ?? action.logId}.`,
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'VERIFY_VISITING_NOC': {
      const nextVisiting = state.visitingColleges.map((batch) =>
        batch.id === action.batchId
          ? { ...batch, [action.field]: !batch[action.field] }
          : batch,
      );
      return {
        ...state,
        visitingColleges: nextVisiting,
        auditLog: [
          makeAudit(
            state,
            'VISITING_COMPLIANCE_UPDATE',
            `Toggled ${action.field} for visiting batch ${action.batchId}.`,
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'ASSIGN_WARD_ROSTER': {
      const nextPostings = state.clinicalPostings.map((p) =>
        p.id === action.postingId ? { ...p, ward: action.ward } : p,
      );
      return {
        ...state,
        clinicalPostings: nextPostings,
        auditLog: [
          makeAudit(
            state,
            'UPDATE_WARD_ROSTER',
            `Reassigned clinical posting ${action.postingId} to ${action.ward}.`,
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'MARK_ATTENDANCE': {
      const nextAttendance = state.attendance.map((rec) => {
        if (rec.studentId !== action.studentId) return rec;
        const theoryTotal =
          action.theoryTotalExact !== undefined
            ? Math.max(1, action.theoryTotalExact)
            : Math.max(1, rec.theoryTotal + (action.theoryTotalDelta ?? 0));
        const theoryAttended =
          action.theoryAttendedExact !== undefined
            ? Math.max(0, Math.min(theoryTotal, action.theoryAttendedExact))
            : Math.max(0, Math.min(theoryTotal, rec.theoryAttended + (action.theoryAttendedDelta ?? 0)));
        const clinicalHoursCompleted =
          action.clinicalHoursExact !== undefined
            ? Math.max(0, action.clinicalHoursExact)
            : Math.max(0, rec.clinicalHoursCompleted + (action.clinicalHoursDelta ?? 0));
        return {
          ...rec,
          theoryTotal,
          theoryAttended,
          clinicalHoursCompleted,
        };
      });
      return { ...state, attendance: nextAttendance };
    }

    case 'UPDATE_INTERNAL_MARK': {
      const nextMarks = state.internalMarks.map((mk) =>
        mk.id === action.markId
          ? {
              ...mk,
              theoryScored: Math.max(0, Math.min(mk.theoryMax, action.theoryScored)),
              practicalScored: Math.max(0, Math.min(mk.practicalMax, action.practicalScored)),
            }
          : mk,
      );
      return { ...state, internalMarks: nextMarks };
    }

    case 'TOGGLE_HALL_TICKET_OVERRIDE': {
      const nextAtt = state.attendance.map((rec) =>
        rec.studentId === action.studentId
          ? {
              ...rec,
              principalOverride: !rec.principalOverride,
              overrideReason: !rec.principalOverride
                ? action.reason?.trim() || 'Condoned by Principal / Academic Council'
                : undefined,
            }
          : rec,
      );
      const stu = state.students.find((s) => s.id === action.studentId);
      return {
        ...state,
        attendance: nextAtt,
        auditLog: [
          makeAudit(
            state,
            'PRINCIPAL_HALL_TICKET_OVERRIDE',
            `Toggled Exam Hall Ticket Principal Override for ${stu?.name ?? action.studentId}.`,
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'CREATE_VOUCHER': {
      const prefix =
        action.payload.type === 'DC Bill'
          ? 'DC/2026-27/'
          : action.payload.type === 'Hand Voucher'
            ? 'HV/2026-27/'
            : 'CHQ/2026-27/';
      const seq = String(state.vouchers.length + 31).padStart(3, '0');
      const voucher: InternalVoucher = {
        id: `vch-${Date.now()}`,
        voucherNo: `${prefix}${seq}`,
        type: action.payload.type,
        dateISO: new Date().toISOString().slice(0, 10),
        payee: action.payload.payee.trim(),
        headOfAccount: action.payload.headOfAccount.trim(),
        amount: Math.max(1, action.payload.amount),
        chequeNo: action.payload.chequeNo?.trim() || undefined,
        status: 'Submitted',
        description: action.payload.description.trim(),
      };
      return {
        ...state,
        vouchers: [voucher, ...state.vouchers],
        auditLog: [
          makeAudit(
            state,
            'CREATE_VOUCHER',
            `Created ${voucher.type} ${voucher.voucherNo} (₹${voucher.amount.toLocaleString('en-IN')}).`,
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'ADVANCE_VOUCHER_STATUS': {
      const nextVouchers = state.vouchers.map((v) => {
        if (v.id !== action.voucherId) return v;
        if (v.status === 'Submitted') return { ...v, status: 'Accounts Verified' as const };
        if (v.status === 'Accounts Verified')
          return { ...v, status: 'Principal Sanctioned' as const };
        return v;
      });
      const target = nextVouchers.find((v) => v.id === action.voucherId);
      return {
        ...state,
        vouchers: nextVouchers,
        auditLog: [
          makeAudit(
            state,
            'ADVANCE_VOUCHER',
            `Updated ${target?.voucherNo ?? action.voucherId} to ${target?.status}.`,
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'CREATE_OUTPASS': {
      const stu = state.students.find((s) => s.id === action.payload.studentId);
      if (!stu) return state;
      const room = stu.hostelRoom || 'NH-101';
      const op: HostelOutpass = {
        id: `op-${Date.now()}`,
        studentId: stu.id,
        studentName: stu.name,
        roomNo: room,
        destination: action.payload.destination.trim(),
        reason: action.payload.reason.trim(),
        departureISO: action.payload.departureISO,
        expectedReturnISO: action.payload.expectedReturnISO,
        parentPhone: action.payload.parentPhone.trim(),
        parentSmsPreview: `SGITO Hostel Alert: ${stu.name} (${room}) requested Outpass to ${action.payload.destination.trim()}.`,
        status: 'Pending',
      };
      return {
        ...state,
        outpasses: [op, ...state.outpasses],
        auditLog: [
          makeAudit(state, 'CREATE_OUTPASS', `Submitted hostel gate pass for ${stu.name}.`),
          ...state.auditLog,
        ],
      };
    }

    case 'REVIEW_OUTPASS': {
      const actor = ROLE_METADATA[state.activeRole];
      const nextOutpasses = state.outpasses.map((op) =>
        op.id === action.outpassId
          ? {
              ...op,
              status: action.decision,
              reviewedBy: `${actor.actorName} (${actor.actorId})`,
              parentSmsPreview: `SGITO Hostel Alert: ${op.studentName} (${op.roomNo}) Outpass ${action.decision} by ${actor.shortLabel}.`,
            }
          : op,
      );
      return {
        ...state,
        outpasses: nextOutpasses,
        auditLog: [
          makeAudit(
            state,
            'REVIEW_OUTPASS',
            `Marked hostel gate pass ${action.outpassId} as ${action.decision}.`,
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'TOGGLE_BOOK_ISSUE': {
      const nextBooks = state.libraryBooks.map((book) => {
        if (book.id !== action.bookId) return book;
        if (book.status === 'Available') {
          const stu =
            state.students.find((s) => s.id === (action.studentId ?? state.activeStudentId)) ??
            state.students[0];
          const due = new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10);
          return {
            ...book,
            status: 'Issued' as const,
            issuedToStudentId: stu?.id,
            issuedToName: stu?.name,
            dueDateISO: due,
            overdueDays: undefined,
          };
        }
        return {
          ...book,
          status: 'Available' as const,
          issuedToStudentId: undefined,
          issuedToName: undefined,
          dueDateISO: undefined,
          overdueDays: undefined,
        };
      });
      return {
        ...state,
        libraryBooks: nextBooks,
        auditLog: [
          makeAudit(state, 'LIBRARY_CIRCULATION', `Updated book circulation for ${action.bookId}.`),
          ...state.auditLog,
        ],
      };
    }

    case 'ADD_GRIEVANCE': {
      const ticketNo = `GRV-2026-${String(state.grievances.length + 12).padStart(3, '0')}`;
      const grv: GrievanceItem = {
        id: `grv-${Date.now()}`,
        ticketNo,
        category: action.payload.category,
        submittedByRole: state.activeRole,
        summary: action.payload.summary.trim(),
        createdAtISO: new Date().toISOString(),
        status: 'Open',
      };
      return {
        ...state,
        grievances: [grv, ...state.grievances],
        auditLog: [
          makeAudit(state, 'SUBMIT_GRIEVANCE', `Logged grievance ${ticketNo} (${grv.category}).`),
          ...state.auditLog,
        ],
      };
    }

    case 'RESOLVE_GRIEVANCE': {
      const nextGrievances = state.grievances.map((g) =>
        g.id === action.grievanceId
          ? {
              ...g,
              status: 'Resolved' as const,
              resolutionNote: action.resolutionNote.trim() || 'Reviewed and addressed by committee.',
            }
          : g,
      );
      return {
        ...state,
        grievances: nextGrievances,
        auditLog: [
          makeAudit(state, 'RESOLVE_GRIEVANCE', `Resolved grievance ${action.grievanceId}.`),
          ...state.auditLog,
        ],
      };
    }

    case 'RESET_DEMO': {
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.removeItem(STORAGE_KEY);
        } catch {
          // ignore storage exceptions
        }
      }
      return createSeedData();
    }

    default:
      return state;
  }
}

function loadInitialState(): CampusState {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CampusState;
        if (parsed && parsed.version === 1 && Array.isArray(parsed.students)) {
          return parsed;
        }
      }
    } catch {
      // fall back to fresh seed data
    }
  }
  return createSeedData();
}

interface CampusContextValue {
  state: CampusState;
  dispatch: React.Dispatch<CampusAction>;
}

const CampusContext = createContext<CampusContextValue | null>(null);

export function CampusProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(campusReducer, undefined, loadInitialState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota/private mode errors
    }
  }, [state]);

  return (
    <CampusContext.Provider value={{ state, dispatch }}>
      {children}
    </CampusContext.Provider>
  );
}

export function useCampus(): CampusContextValue {
  const ctx = useContext(CampusContext);
  if (!ctx) {
    throw new Error('useCampus must be used inside CampusProvider');
  }
  return ctx;
}
