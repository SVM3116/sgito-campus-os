import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  DoorOpen,
  FileSpreadsheet,
  GraduationCap,
  Lock,
  QrCode,
  ReceiptIndianRupee,
  ShieldCheck,
} from 'lucide-react';
import {
  COURSE_CONFIGS,
  ROLE_METADATA,
  SGITO_INSTITUTION,
  formatBilingualText,
} from '../data/sgitoConfig';
import { useCampus } from '../store/CampusContext';
import { evaluateStudentEligibility } from '../utils/eligibility';
import { formatINR } from '../utils/inrWords';

interface CommandCenterProps {
  onOpenVerifyQr: (initialQuery?: string) => void;
}

export function CommandCenter({ onOpenVerifyQr }: CommandCenterProps) {
  const { state, dispatch } = useCampus();
  const roleMeta = ROLE_METADATA[state.activeRole];
  const role = state.activeRole;

  const activeStudent =
    state.students.find((s) => s.id === state.activeStudentId) ?? state.students[0];
  const activeStudentElig = activeStudent
    ? evaluateStudentEligibility(
        activeStudent,
        state.attendance.find((a) => a.studentId === activeStudent.id),
      )
    : null;
  const activeVisiting =
    state.visitingColleges.find((v) => v.id === state.activeVisitingId) ??
    state.visitingColleges[0];

  // =========================================================================
  // ROLE 1: STUDENT — 100% Scoped Personal Portal (Zero Institutional Totals)
  // =========================================================================
  if (role === 'student' && activeStudent && activeStudentElig) {
    const myReceipts = state.receipts.filter(
      (r) => r.studentId === activeStudent.id && r.status === 'Issued',
    );
    const myLogs = state.clinicalLogs.filter((l) => l.studentId === activeStudent.id);
    const myOutpasses = state.outpasses.filter((o) => o.studentId === activeStudent.id);
    const myBooks = state.libraryBooks.filter(
      (b) => b.issuedToStudentId === activeStudent.id,
    );
    const myPosting = state.clinicalPostings.find((p) =>
      p.studentIds.includes(activeStudent.id),
    );

    return (
      <div className="space-y-6">
        <section className="rounded-2xl bg-gradient-to-r from-[#0f2744] to-[#0d7377] text-white p-5 sm:p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold text-teal-100">
                <Lock className="w-3 h-3" />
                <span>Personal Student Portal • {activeStudent.registerNo}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                Welcome, {activeStudent.name}
              </h2>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                {activeStudent.program} • {activeStudent.academicYear} •{' '}
                {activeStudent.hostelResident
                  ? `Hostel Room ${activeStudent.hostelRoom}`
                  : 'Day Scholar'}{' '}
                — Showing only your personal academic, fee, and clinical records.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => dispatch({ type: 'SET_ACTIVE_MODULE', moduleId: 'fees' })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white text-[#0f2744] hover:bg-slate-100 px-3.5 py-2 text-xs font-bold transition cursor-pointer shadow-xs"
              >
                <ReceiptIndianRupee className="w-4 h-4 text-[#0d7377]" />
                <span>My Fee Receipts ({myReceipts.length})</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onOpenVerifyQr(myReceipts[0]?.verificationHash ?? '')
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white px-3.5 py-2 text-xs font-semibold transition cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                <span>Verify My Receipt QR</span>
              </button>
            </div>
          </div>
        </section>

        {/* 4 Personal KPIs ONLY */}
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>My Fee Paid ({SGITO_INSTITUTION.financialYear})</span>
              <ReceiptIndianRupee className="w-4 h-4 text-[#0d7377]" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-[#0f2744]">
              {formatINR(activeStudent.feePaid)}
            </div>
            <div className="mt-1 text-[11px] text-emerald-700 font-semibold">
              Balance Due: {formatINR(activeStudentElig.balanceDue)}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>My Theory Attendance</span>
              <ClipboardCheck className="w-4 h-4 text-[#0d7377]" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-[#0f2744]">
              {activeStudentElig.theoryPercent}%
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              RGUHS Minimum Required: 75%
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>My Clinical Hours</span>
              <Activity className="w-4 h-4 text-[#0d7377]" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-[#0f2744]">
              {activeStudentElig.clinicalPercent}%
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Current Ward: {myPosting?.ward ?? 'Trauma & Emergency'}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Exam Hall Ticket Status</span>
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
            </div>
            <div className="mt-2 text-lg font-extrabold text-emerald-700">
              {activeStudentElig.status}
            </div>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_ACTIVE_MODULE', moduleId: 'attendance' })}
              className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#0d7377] hover:underline cursor-pointer"
            >
              <span>Download Hall Ticket</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </section>

        {/* Personal Status Lists */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-3 text-xs">
            <h3 className="text-sm font-bold text-[#0f2744]">My Recent Submissions &amp; Campus Status</h3>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3 bg-slate-50/70">
                <div className="flex items-center gap-2.5">
                  <Activity className="w-4 h-4 text-[#0d7377] shrink-0" />
                  <div>
                    <div className="font-bold text-slate-900">
                      My Clinical Logbook ({myLogs.length} entries)
                    </div>
                    <div className="text-slate-500">
                      {myLogs.filter((l) => l.status === 'Pending').length} awaiting supervisor sign-off
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'SET_ACTIVE_MODULE', moduleId: 'clinical' })}
                  className="rounded-lg bg-white border border-slate-300 px-2.5 py-1 font-semibold text-[#0f2744] cursor-pointer"
                >
                  Open Logbook
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3 bg-slate-50/70">
                <div className="flex items-center gap-2.5">
                  <DoorOpen className="w-4 h-4 text-[#0d7377] shrink-0" />
                  <div>
                    <div className="font-bold text-slate-900">
                      My Hostel Gate Pass ({myOutpasses.length})
                    </div>
                    <div className="text-slate-500">
                      Latest status: {myOutpasses[0]?.status ?? 'None'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'SET_ACTIVE_MODULE', moduleId: 'hostel' })}
                  className="rounded-lg bg-white border border-slate-300 px-2.5 py-1 font-semibold text-[#0f2744] cursor-pointer"
                >
                  Gate Pass
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3 bg-slate-50/70">
                <div className="flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4 text-[#0d7377] shrink-0" />
                  <div>
                    <div className="font-bold text-slate-900">
                      Library Books Issued to Me ({myBooks.length})
                    </div>
                    <div className="text-slate-500">
                      {myBooks[0] ? `${myBooks[0].title} (Due ${myBooks[0].dueDateISO})` : 'No active issues'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'SET_ACTIVE_MODULE', moduleId: 'hostel' })}
                  className="rounded-lg bg-white border border-slate-300 px-2.5 py-1 font-semibold text-[#0f2744] cursor-pointer"
                >
                  View Books
                </button>
              </div>
            </div>
          </section>

          <section className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-3 text-xs">
            <h3 className="text-sm font-bold text-[#0f2744]">My Fee Receipts</h3>
            {myReceipts.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="font-bold text-[#0f2744]">{r.receiptNo}</div>
                  <div className="text-[11px] text-slate-500">
                    {r.dateISO.slice(0, 10)} • {r.paymentMode} • {r.reconciliationStatus}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-extrabold text-[#0d7377]">{formatINR(r.totalAmount)}</div>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'SET_ACTIVE_MODULE', moduleId: 'fees' })}
                    className="text-[11px] font-semibold text-[#0f2744] hover:underline cursor-pointer"
                  >
                    Download QR PDF →
                  </button>
                </div>
              </div>
            ))}
          </section>
        </div>
      </div>
    );
  }

  // =========================================================================
  // ROLE 2: VISITING STUDENT — 100% Scoped External Clinical Batch View
  // =========================================================================
  if (role === 'visiting' && activeVisiting) {
    const myBatchReceipt = state.receipts.find(
      (r) => r.id === activeVisiting.linkedReceiptId || r.studentId === activeVisiting.id,
    );

    return (
      <div className="space-y-6">
        <section className="rounded-2xl bg-gradient-to-r from-[#0f2744] to-[#0d7377] text-white p-5 sm:p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold text-teal-100">
                <Lock className="w-3 h-3" />
                <span>External Visiting Batch Portal • {activeVisiting.certificateId}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                {activeVisiting.collegeName}
              </h2>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                {activeVisiting.program} • {activeVisiting.studentCount} Visiting Students •
                Lead: {activeVisiting.leadStudentName} ({activeVisiting.leadRegisterNo})
              </p>
            </div>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_ACTIVE_MODULE', moduleId: 'clinical' })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white text-[#0f2744] hover:bg-slate-100 px-3.5 py-2 text-xs font-bold transition cursor-pointer shadow-xs"
            >
              <span>Download Posting Certificate PDF</span>
              <ArrowRight className="w-4 h-4 text-[#0d7377]" />
            </button>
          </div>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
            <div className="text-slate-500 font-medium">Assigned Hospital Ward</div>
            <div className="mt-1.5 text-lg font-extrabold text-[#0f2744]">
              {activeVisiting.assignedWard}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {activeVisiting.startDate} to {activeVisiting.endDate} ({activeVisiting.totalHours} hrs)
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
            <div className="text-slate-500 font-medium">NOC &amp; Immunization</div>
            <div className="mt-1.5 text-lg font-extrabold text-emerald-700">
              {activeVisiting.nocVerified && activeVisiting.hepBVerified
                ? 'All Clearances Verified'
                : 'Verification Pending'}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              NOC: {activeVisiting.nocVerified ? 'Verified' : 'Pending'} • Hep-B:{' '}
              {activeVisiting.hepBVerified ? 'Verified' : 'Pending'}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
            <div className="text-slate-500 font-medium">My Posting Fee Receipt</div>
            <div className="mt-1.5 text-lg font-extrabold text-[#0d7377]">
              {myBatchReceipt ? formatINR(myBatchReceipt.totalAmount) : 'Pending'}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {myBatchReceipt ? `${myBatchReceipt.receiptNo} (${myBatchReceipt.reconciliationStatus})` : 'Contact Accounts Desk'}
            </div>
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // STAFF / ADMIN ROLES: Principal, Accounts Clerk, Clinical Faculty
  // =========================================================================
  const issuedReceipts = state.receipts.filter((r) => r.status === 'Issued');
  const totalCollected = issuedReceipts.reduce((sum, r) => sum + r.totalAmount, 0);
  const pendingBankMatches = issuedReceipts.filter(
    (r) => r.reconciliationStatus === 'Pending Bank Match',
  );
  const voidedCount = state.receipts.filter((r) => r.status === 'Voided').length;

  const eligibilityList = state.students.map((stu) => ({
    student: stu,
    elig: evaluateStudentEligibility(
      stu,
      state.attendance.find((a) => a.studentId === stu.id),
    ),
  }));
  const shortageStudents = eligibilityList.filter(
    (item) => !item.elig.theoryMet || !item.elig.clinicalMet,
  );
  const totalSanctionedIntake = COURSE_CONFIGS.reduce(
    (sum, c) => sum + c.sanctionedIntake,
    0,
  );

  const pendingLogs = state.clinicalLogs.filter((l) => l.status === 'Pending');
  const pendingOutpasses = state.outpasses.filter((o) => o.status === 'Pending');
  const pendingVouchers = state.vouchers.filter(
    (v) => v.status !== 'Principal Sanctioned',
  );
  const openGrievances = state.grievances.filter((g) => g.status === 'Open');

  const showFinanceMetrics = role === 'principal' || role === 'clerk';
  const showClinicalMetrics = role === 'principal' || role === 'faculty';

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-r from-[#0f2744] to-[#0d7377] text-white p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold text-teal-100">
              <span>{SGITO_INSTITUTION.financialYear}</span>
              <span>•</span>
              <span>{formatBilingualText(roleMeta.label, state.language)} View</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              {state.language === 'bilingual'
                ? 'SGITO & College of Nursing Command Center • ಸಂಜಯ ಗಾಂಧಿ ಸಂಸ್ಥೆ ಕಮಾಂಡ್ ಸೆಂಟರ್'
                : 'SGITO & College of Nursing Command Center'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              {roleMeta.description}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {showFinanceMetrics && (
              <button
                type="button"
                onClick={() => dispatch({ type: 'SET_ACTIVE_MODULE', moduleId: 'fees' })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white text-[#0f2744] hover:bg-slate-100 px-3.5 py-2 text-xs font-bold transition cursor-pointer shadow-xs"
              >
                <ReceiptIndianRupee className="w-4 h-4 text-[#0d7377]" />
                <span>Issue Digital Receipt</span>
              </button>
            )}
            {role === 'faculty' && (
              <button
                type="button"
                onClick={() => dispatch({ type: 'SET_ACTIVE_MODULE', moduleId: 'clinical' })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white text-[#0f2744] hover:bg-slate-100 px-3.5 py-2 text-xs font-bold transition cursor-pointer shadow-xs"
              >
                <Activity className="w-4 h-4 text-[#0d7377]" />
                <span>Review Clinical Logbooks</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenVerifyQr()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white px-3.5 py-2 text-xs font-semibold transition cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              <span>Verify QR Hash</span>
            </button>
          </div>
        </div>
      </section>

      {/* Role-Filtered KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {showFinanceMetrics && (
          <>
            <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>Fee Collected ({SGITO_INSTITUTION.financialYear})</span>
                <ReceiptIndianRupee className="w-4 h-4 text-[#0d7377]" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-[#0f2744]">
                {formatINR(totalCollected)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {issuedReceipts.length} active receipts • {voidedCount} voided (logged)
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>Pending Bank UTR Matches</span>
                <AlertTriangle className="w-4 h-4 text-amber-600" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-[#0f2744]">
                {pendingBankMatches.length} UTRs
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                SBI NIMHANS Branch CSV ready to reconcile
              </div>
            </div>
          </>
        )}

        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Enrolled Sample Cohort</span>
            <GraduationCap className="w-4 h-4 text-[#0d7377]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#0f2744]">
            {state.students.length} Students
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            6 SGITO courses ({totalSanctionedIntake} total intake) + {state.visitingColleges.length} visiting batches
          </div>
        </div>

        {showClinicalMetrics && (
          <>
            <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>INC / RGUHS Attendance Alerts</span>
                <ClipboardCheck className="w-4 h-4 text-rose-600" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-[#0f2744]">
                {shortageStudents.length} Shortage(s)
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                &lt;75% Theory or &lt;100% Clinical hours flagged
              </div>
            </div>

            {role === 'faculty' && (
              <>
                <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                    <span>Pending Logbook Sign-offs</span>
                    <Activity className="w-4 h-4 text-amber-600" />
                  </div>
                  <div className="mt-2 text-2xl font-extrabold text-[#0f2744]">
                    {pendingLogs.length} Entries
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    INC/KNC ward procedures awaiting verification
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                    <span>Active Hospital Ward Batches</span>
                    <ShieldCheck className="w-4 h-4 text-[#0d7377]" />
                  </div>
                  <div className="mt-2 text-2xl font-extrabold text-[#0f2744]">
                    {state.clinicalPostings.length} Rotations
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Plus {state.visitingColleges.length} visiting college postings
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {role === 'clerk' && (
          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>DC Bills &amp; Vouchers</span>
              <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-[#0f2744]">
              {pendingVouchers.length} Pending
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              FY 2026-27 internal accounts pipeline
            </div>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0f2744]">Operational Action Queue</h3>
            <span className="text-[11px] text-slate-500">Scoped to {roleMeta.shortLabel}</span>
          </div>

          <div className="space-y-2.5 text-xs">
            {showFinanceMetrics && (
              <>
                <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3 bg-slate-50/70">
                  <div className="flex items-center gap-2.5">
                    <ReceiptIndianRupee className="w-4 h-4 text-amber-600 shrink-0" />
                    <div>
                      <div className="font-bold text-slate-900">
                        {pendingBankMatches.length} Pending Bank UTR Reconciliation(s)
                      </div>
                      <div className="text-slate-500">Match UPI UTRs against SBI statement CSV</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'SET_ACTIVE_MODULE', moduleId: 'fees' })}
                    className="rounded-lg bg-white border border-slate-300 hover:bg-slate-100 px-2.5 py-1 font-semibold text-[#0f2744] cursor-pointer"
                  >
                    Open Fees
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3 bg-slate-50/70">
                  <div className="flex items-center gap-2.5">
                    <FileSpreadsheet className="w-4 h-4 text-indigo-600 shrink-0" />
                    <div>
                      <div className="font-bold text-slate-900">
                        {pendingVouchers.length} DC Bill / Hand Voucher(s) in Pipeline
                      </div>
                      <div className="text-slate-500">Awaiting Accounts verification or Principal sanction</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'SET_ACTIVE_MODULE', moduleId: 'accounts' })}
                    className="rounded-lg bg-white border border-slate-300 hover:bg-slate-100 px-2.5 py-1 font-semibold text-[#0f2744] cursor-pointer"
                  >
                    Open Accounts
                  </button>
                </div>
              </>
            )}

            {showClinicalMetrics && (
              <>
                <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3 bg-slate-50/70">
                  <div className="flex items-center gap-2.5">
                    <Activity className="w-4 h-4 text-[#0d7377] shrink-0" />
                    <div>
                      <div className="font-bold text-slate-900">
                        {pendingLogs.length} Clinical Logbook Sign-Off(s)
                      </div>
                      <div className="text-slate-500">INC/KNC procedures awaiting supervisor approval</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'SET_ACTIVE_MODULE', moduleId: 'clinical' })}
                    className="rounded-lg bg-white border border-slate-300 hover:bg-slate-100 px-2.5 py-1 font-semibold text-[#0f2744] cursor-pointer"
                  >
                    Review Logs
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3 bg-slate-50/70">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                    <div>
                      <div className="font-bold text-slate-900">
                        {pendingOutpasses.length} Hostel Gate Pass &amp; {openGrievances.length} Grievance(s)
                      </div>
                      <div className="text-slate-500">Campus welfare &amp; parent SMS alerts</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'SET_ACTIVE_MODULE', moduleId: 'hostel' })}
                    className="rounded-lg bg-white border border-slate-300 hover:bg-slate-100 px-2.5 py-1 font-semibold text-[#0f2744] cursor-pointer"
                  >
                    Manage Hostel
                  </button>
                </div>
              </>
            )}
          </div>
        </section>

        <section className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0f2744]">Recent Immutable Audit Trail</h3>
            {role === 'principal' && (
              <button
                type="button"
                onClick={() => dispatch({ type: 'SET_ACTIVE_MODULE', moduleId: 'compliance' })}
                className="text-xs font-semibold text-[#0d7377] hover:underline cursor-pointer"
              >
                Full Audit &amp; Inspection →
              </button>
            )}
          </div>
          <div className="space-y-2.5">
            {state.auditLog
              .filter((entry) =>
                role === 'principal'
                  ? true
                  : role === 'clerk'
                    ? ['ISSUE_RECEIPT', 'VOID_RECEIPT', 'RECONCILE_UTR', 'CREATE_VOUCHER', 'ADVANCE_VOUCHER', 'SANCTION_VOUCHER'].includes(entry.action)
                    : ['APPROVE_LOGBOOK', 'REVIEW_CLINICAL_LOG', 'SUBMIT_CLINICAL_LOG', 'REVIEW_OUTPASS'].includes(entry.action),
              )
              .slice(0, 6)
              .map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-xs"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#0d7377] shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-bold text-[#0f2744]">{entry.action}</span>
                      <span className="text-[10px] text-slate-400">
                        {entry.timestampISO.slice(0, 16).replace('T', ' ')} • {entry.actorId}
                      </span>
                    </div>
                    <p className="text-slate-600 mt-0.5">{entry.summary}</p>
                  </div>
                </div>
              ))}
          </div>
        </section>
      </div>
    </div>
  );
}
