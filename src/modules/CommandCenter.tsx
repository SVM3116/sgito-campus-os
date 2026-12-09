import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  GraduationCap,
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

  return (
    <div className="space-y-6">
      {/* Hero Banner Card */}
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
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_ACTIVE_MODULE', moduleId: 'fees' })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white text-[#0f2744] hover:bg-slate-100 px-3.5 py-2 text-xs font-bold transition cursor-pointer shadow-xs"
            >
              <ReceiptIndianRupee className="w-4 h-4 text-[#0d7377]" />
              <span>Issue Digital Receipt</span>
            </button>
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

      {/* Role-Specific Spotlight for Student or Visiting Student */}
      {state.activeRole === 'student' && activeStudent && activeStudentElig && (
        <section className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0f2744]">
                My Student Portal — {activeStudent.name} ({activeStudent.registerNo})
              </h3>
              <p className="text-xs text-slate-600">
                {activeStudent.program} • {activeStudent.academicYear} • Hostel:{' '}
                {activeStudent.hostelResident ? activeStudent.hostelRoom : 'Day Scholar'}
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                activeStudentElig.status === 'Eligible' ||
                activeStudentElig.status === 'Principal Override'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              Hall Ticket: {activeStudentElig.status}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl bg-white border border-slate-200 p-3">
              <div className="text-slate-500">Fee Paid</div>
              <div className="text-base font-bold text-[#0f2744]">
                {formatINR(activeStudent.feePaid)}
              </div>
              <div className="text-[11px] text-emerald-700">
                Balance: {formatINR(activeStudentElig.balanceDue)}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-3">
              <div className="text-slate-500">Theory Attendance</div>
              <div className="text-base font-bold text-[#0f2744]">
                {activeStudentElig.theoryPercent}%
              </div>
              <div className="text-[11px] text-slate-500">RGUHS Min: 75%</div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-3">
              <div className="text-slate-500">Clinical Hours</div>
              <div className="text-base font-bold text-[#0f2744]">
                {activeStudentElig.clinicalPercent}%
              </div>
              <div className="text-[11px] text-slate-500">INC Min: 100%</div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-3 flex flex-col justify-between">
              <div className="text-slate-500">Quick Actions</div>
              <button
                type="button"
                onClick={() => dispatch({ type: 'SET_ACTIVE_MODULE', moduleId: 'attendance' })}
                className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-[#0d7377] hover:underline cursor-pointer"
              >
                <span>Hall Ticket &amp; Marks</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>
      )}

      {state.activeRole === 'visiting' && activeVisiting && (
        <section className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0f2744]">
                External Visiting Posting Desk — {activeVisiting.collegeName}
              </h3>
              <p className="text-xs text-slate-600">
                {activeVisiting.program} • {activeVisiting.studentCount} Students • Assigned Ward:{' '}
                <strong>{activeVisiting.assignedWard}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_ACTIVE_MODULE', moduleId: 'clinical' })}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0d7377] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <span>Download Posting Certificate PDF</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-white border border-slate-200 p-3">
              <div className="text-slate-500">NOC &amp; Immunization</div>
              <div className="font-bold text-slate-900 mt-0.5">
                NOC: {activeVisiting.nocVerified ? 'Verified' : 'Pending'} • Hep-B:{' '}
                {activeVisiting.hepBVerified ? 'Verified' : 'Pending'}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-3">
              <div className="text-slate-500">Posting Schedule</div>
              <div className="font-bold text-slate-900 mt-0.5">
                {activeVisiting.startDate} to {activeVisiting.endDate} ({activeVisiting.totalHours}h)
              </div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-3">
              <div className="text-slate-500">Certificate ID</div>
              <div className="font-bold text-[#0d7377] mt-0.5">
                {activeVisiting.certificateId}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Primary KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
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
      </section>

      {/* Two-Column Action Queue + Audit Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Pending Institutional Approvals */}
        <section className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0f2744]">
              Operational Action Queue
            </h3>
            <span className="text-[11px] text-slate-500">Click to act immediately</span>
          </div>

          <div className="space-y-2.5 text-xs">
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
          </div>
        </section>

        {/* Live Immutable Audit Trail */}
        <section className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0f2744]">
              Recent Immutable Audit Trail
            </h3>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_ACTIVE_MODULE', moduleId: 'compliance' })}
              className="text-xs font-semibold text-[#0d7377] hover:underline cursor-pointer"
            >
              Full Audit &amp; Inspection →
            </button>
          </div>
          <div className="space-y-2.5">
            {state.auditLog.slice(0, 6).map((entry) => (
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
