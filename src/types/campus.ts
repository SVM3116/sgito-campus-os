// Frozen Domain Contracts — SGITO & Sanjay Gandhi College of Nursing Digital Campus OS
// Top of the acyclic dependency DAG: ZERO internal or external imports.

export type RoleType = 'principal' | 'clerk' | 'faculty' | 'student' | 'visiting';

export type LanguageMode = 'en' | 'bilingual';

export type ModuleId =
  | 'command-center'
  | 'admissions'
  | 'fees'
  | 'clinical'
  | 'attendance'
  | 'accounts'
  | 'hostel'
  | 'compliance';

export type ProgramCode =
  | 'B.Sc. Nursing'
  | 'B.Sc. AHSc'
  | 'BPT'
  | 'MPT'
  | 'M.S Ortho'
  | 'Fellowship'
  | 'Other College (Clinical Posting)';

export type RegularProgramCode = Exclude<ProgramCode, 'Other College (Clinical Posting)'>;

export interface StudentDocumentChecklist {
  tenthMarksCard: boolean;
  twelfthMarksCard: boolean;
  transferCertificate: boolean;
  migrationCertificate: boolean;
  medicalFitness: boolean;
  hepBImmunization: boolean;
}

export interface Student {
  id: string;
  registerNo: string;          // Fictional RGUHS register no., e.g. '26N0101'
  admissionNo: string;         // Fictional admission no., e.g. 'SGITO-ADM-2026-001'
  name: string;
  program: RegularProgramCode;
  academicYear: string;        // e.g. '1st Year', '2nd Year', '3rd Year', '4th Year', 'PG Yr 1'
  quota: 'KEA Govt' | 'KEA Pvt' | 'Management' | 'In-Service';
  keaRank?: string;            // Optional KEA allotment / rank note for Module 2 admission modal
  abcId: string;               // Fictional Academic Bank of Credits ID
  phone: string;               // Fictional '+91 90000 001xx'
  email?: string;              // Optional fictional contact email
  hostelResident: boolean;
  hostelRoom?: string;
  totalFeeDue: number;
  feePaid: number;             // Updated alongside receipts; balanceDue = Math.max(0, totalFeeDue - feePaid)
  docs: StudentDocumentChecklist;
}

export interface FeeBreakdown {
  admission: number;
  tuition: number;
  examination: number;
  clinicalPosting: number;
  university: number;
  miscellaneous: number;
}

export type PaymentMode = 'Online / UPI' | 'Cash' | 'DD' | 'POS / Card' | 'Cheque';

export type ReconciliationStatus = 'Verified' | 'Pending Bank Match' | 'Cash Desk';

export type ReceiptStatus = 'Issued' | 'Voided';

export interface FeeReceipt {
  id: string;
  receiptNo: string;           // FY format, e.g. 'SGITO/2026-27/1142'
  dateISO: string;             // e.g. '2026-12-09T10:15:00Z'
  studentId: string;           // Student.id or VisitingCollegeBatch.id
  studentName: string;
  registerNo: string;
  program: ProgramCode;
  academicYear: string;
  otherCollegeName?: string;
  fees: FeeBreakdown;
  totalAmount: number;
  amountInWords: string;
  paymentMode: PaymentMode;
  utrNumber?: string;
  bankName?: string;
  reconciliationStatus: ReconciliationStatus;
  receivedByName: string;
  receivedByEmpId: string;
  status: ReceiptStatus;
  voidReason?: string;
  voidedAtISO?: string;
  verificationHash: string;
}

export interface BankStatementRow {
  id: string;
  txnDateISO: string;
  utrNumber: string;
  remitterLabel: string;
  amount: number;
  branch: string;              // e.g. 'SBI NIMHANS Branch'
  matchedReceiptId?: string;
}

export type WardName =
  | 'Trauma & Emergency'
  | 'Orthopaedics Ward A'
  | 'Orthopaedics Ward B'
  | 'Surgical ICU'
  | 'Operation Theatre (OT)'
  | 'Physiotherapy & Rehab'
  | 'Community Health';

export interface ClinicalPosting {
  id: string;
  batchName: string;
  program: ProgramCode;
  ward: WardName;
  supervisorName: string;
  supervisorEmpId: string;
  startDate: string;
  endDate: string;
  studentIds: string[];
  requiredHours: number;
}

export interface ClinicalLogEntry {
  id: string;
  studentId: string;
  studentName: string;
  registerNo: string;
  ward: WardName;
  dateISO: string;
  procedureTitle: string;
  hours: number;
  supervisorName: string;
  status: 'Pending' | 'Approved' | 'Flagged';
  remarks?: string;
}

export interface VisitingCollegeBatch {
  id: string;
  collegeName: string;
  coordinatorName: string;
  program: string;             // e.g. 'B.Sc. Nursing (3rd Year Visiting)'
  studentCount: number;
  leadStudentName: string;
  leadRegisterNo: string;
  assignedWard: WardName;
  startDate: string;
  endDate: string;
  totalHours: number;
  nocVerified: boolean;
  hepBVerified: boolean;
  linkedReceiptId?: string;
  certificateId: string;       // e.g. 'SGITO-CPC-2026-01'
}

export interface AttendanceRecord {
  studentId: string;
  theoryAttended: number;
  theoryTotal: number;
  clinicalHoursCompleted: number;
  clinicalHoursRequired: number;
  principalOverride: boolean;
  overrideReason?: string;
}

export interface InternalMark {
  id: string;
  studentId: string;
  subjectCode: string;
  subjectName: string;
  theoryMax: number;
  theoryScored: number;
  practicalMax: number;
  practicalScored: number;
}

export type HallTicketStatus =
  | 'Eligible'
  | 'Hold: Attendance Shortage'
  | 'Hold: Fee Pending'
  | 'Principal Override';

export interface EligibilityResult {
  studentId: string;
  theoryPercent: number;       // 0..100 rounded to 1 decimal
  clinicalPercent: number;     // 0..100 rounded to 1 decimal
  theoryMet: boolean;          // >= 75
  clinicalMet: boolean;        // >= 100
  feeCleared: boolean;         // balanceDue <= 0
  balanceDue: number;
  status: HallTicketStatus;
  reasons: string[];
}

export interface InternalVoucher {
  id: string;
  voucherNo: string;           // e.g. 'DC/2026-27/014', 'HV/2026-27/029', 'CHQ/2026-27/008'
  type: 'DC Bill' | 'Hand Voucher' | 'Cheque';
  dateISO: string;
  payee: string;
  headOfAccount: string;
  amount: number;
  chequeNo?: string;
  status: 'Submitted' | 'Accounts Verified' | 'Principal Sanctioned';
  description: string;
}

export interface HostelOutpass {
  id: string;
  studentId: string;
  studentName: string;
  roomNo: string;
  destination?: string;        // Optional destination city/address for Module 7 form
  reason: string;
  departureISO: string;
  expectedReturnISO: string;
  parentPhone: string;
  parentSmsPreview: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reviewedBy?: string;
}

export interface LibraryBook {
  id: string;
  accessionNo: string;
  title: string;
  author: string;
  category: 'Nursing' | 'Orthopaedics' | 'Physiotherapy' | 'Anatomy';
  status: 'Available' | 'Issued' | 'Overdue';
  issuedToStudentId?: string;
  issuedToName?: string;
  dueDateISO?: string;
  overdueDays?: number;
}

export interface LabEquipment {
  id: string;
  assetCode: string;
  name: string;
  labName: string;
  quantity: number;
  condition: 'Operational' | 'Maintenance Due';
  lastCalibrationDate: string;
}

export interface GrievanceItem {
  id: string;
  ticketNo: string;
  category: 'Anti-Ragging' | 'Academic' | 'Hostel' | 'Clinical Duty';
  submittedByRole: RoleType;
  summary: string;
  createdAtISO: string;
  status: 'Open' | 'Resolved';
  resolutionNote?: string;
}

export interface AuditLogEntry {
  id: string;
  timestampISO: string;
  actorRole: RoleType;
  actorId: string;
  action: string;
  summary: string;
}

export interface CampusState {
  version: 1;
  activeRole: RoleType;
  language: LanguageMode;
  activeModule: ModuleId;
  activeStudentId: string;
  activeVisitingId: string;
  students: Student[];
  receipts: FeeReceipt[];
  bankStatement: BankStatementRow[];
  clinicalPostings: ClinicalPosting[];
  clinicalLogs: ClinicalLogEntry[];
  visitingColleges: VisitingCollegeBatch[];
  attendance: AttendanceRecord[];
  internalMarks: InternalMark[];
  vouchers: InternalVoucher[];
  outpasses: HostelOutpass[];
  libraryBooks: LibraryBook[];
  labEquipment: LabEquipment[];
  grievances: GrievanceItem[];
  auditLog: AuditLogEntry[];
}
