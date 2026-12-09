import { useState } from 'react';
import {
  CheckCircle2,
  FileSpreadsheet,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { COURSE_CONFIGS } from '../data/sgitoConfig';
import { useCampus } from '../store/CampusContext';
import type { GrievanceItem } from '../types/campus';
import { buildInspectionSummaryCsv, triggerCsvDownload } from '../utils/csvExport';
import { evaluateStudentEligibility } from '../utils/eligibility';

export function InspectionCompliance() {
  const { state, dispatch } = useCampus();
  const isStudent = state.activeRole === 'student';
  const [category, setCategory] = useState<GrievanceItem['category']>('Academic');
  const [summary, setSummary] = useState('');

  const handleSubmitGrievance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim()) return;
    dispatch({
      type: 'ADD_GRIEVANCE',
      payload: { category, summary },
    });
    setSummary('');
  };

  if (isStudent) {
    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-lg font-bold text-[#0f2744]">
            Student Anti-Ragging &amp; Grievance Redressal Portal
          </h2>
          <p className="text-xs text-slate-500">
            Submit confidential academic, clinical duty, hostel, or anti-ragging requests to the SGITO committee
          </p>
        </div>

        <section className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-4 text-xs">
          <form onSubmit={handleSubmitGrievance} className="flex flex-wrap gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as GrievanceItem['category'])}
              className="rounded-xl border border-slate-300 px-2.5 py-1.5"
            >
              <option value="Academic">Academic</option>
              <option value="Clinical Duty">Clinical Duty</option>
              <option value="Hostel">Hostel</option>
              <option value="Anti-Ragging">Anti-Ragging</option>
            </select>
            <input
              type="text"
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe your request or grievance..."
              className="flex-1 min-w-[220px] rounded-xl border border-slate-300 px-3 py-1.5"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-[#0d7377] text-white px-4 py-1.5 font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Submit Grievance</span>
            </button>
          </form>

          <div className="space-y-2">
            {state.grievances
              .filter((g) => g.submittedByRole === 'student')
              .map((g) => (
                <div
                  key={g.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-0.5"
                >
                  <div className="flex items-center gap-2">
                    <strong className="text-[#0f2744]">{g.ticketNo}</strong>
                    <span className="rounded bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold">
                      {g.category}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        g.status === 'Resolved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {g.status}
                    </span>
                  </div>
                  <p className="text-slate-700">{g.summary}</p>
                  {g.resolutionNote && (
                    <p className="text-[11px] text-emerald-700 font-medium">
                      Resolution: {g.resolutionNote}
                    </p>
                  )}
                </div>
              ))}
          </div>
        </section>
      </div>
    );
  }

  const totalDocsPossible = state.students.length * 6;
  const totalDocsVerified = state.students.reduce(
    (sum, s) => sum + Object.values(s.docs).filter(Boolean).length,
    0,
  );
  const docsPct = totalDocsPossible
    ? Math.round((totalDocsVerified / totalDocsPossible) * 100)
    : 100;

  const eligibleCount = state.students.filter((stu) => {
    const elig = evaluateStudentEligibility(
      stu,
      state.attendance.find((a) => a.studentId === stu.id),
    );
    return elig.theoryMet && elig.clinicalMet;
  }).length;
  const attPct = state.students.length
    ? Math.round((eligibleCount / state.students.length) * 100)
    : 100;

  const approvedLogs = state.clinicalLogs.filter((l) => l.status === 'Approved').length;
  const logPct = state.clinicalLogs.length
    ? Math.round((approvedLogs / state.clinicalLogs.length) * 100)
    : 100;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0f2744]">
            8. RGUHS / INC / KNC / NAAC Inspection &amp; Immutable Audit
          </h2>
          <p className="text-xs text-slate-500">
            Live regulatory inspection readiness scorecards, Anti-Ragging &amp; Grievance redressal, and full audit log
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            triggerCsvDownload(
              buildInspectionSummaryCsv(state),
              'sgito-rguhs-inc-inspection-summary.csv',
            )
          }
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f2744] hover:bg-[#1a3a5f] text-white px-3.5 py-2 text-xs font-bold cursor-pointer"
        >
          <FileSpreadsheet className="w-4 h-4 text-teal-300" />
          <span>Export Inspection CSV</span>
        </button>
      </div>

      {/* Live Regulatory Scorecards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 text-xs">
        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
          <div className="text-slate-500 font-medium">Fee Audit Integrity</div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1">100%</div>
          <div className="text-[11px] text-slate-500 mt-1">
            Zero silent deletions ({state.receipts.filter((r) => r.status === 'Voided').length} voided with reason)
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
          <div className="text-slate-500 font-medium">Admission Docs Verified</div>
          <div className="text-2xl font-extrabold text-[#0f2744] mt-1">{docsPct}%</div>
          <div className="text-[11px] text-slate-500 mt-1">
            {totalDocsVerified}/{totalDocsPossible} statutory certificates checked
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
          <div className="text-slate-500 font-medium">Attendance Compliance</div>
          <div className="text-2xl font-extrabold text-[#0f2744] mt-1">{attPct}%</div>
          <div className="text-[11px] text-slate-500 mt-1">
            {eligibleCount}/{state.students.length} meeting 75% theory &amp; 100% clinical
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
          <div className="text-slate-500 font-medium">INC Logbook Sign-off</div>
          <div className="text-2xl font-extrabold text-[#0d7377] mt-1">{logPct}%</div>
          <div className="text-[11px] text-slate-500 mt-1">
            {approvedLogs}/{state.clinicalLogs.length} ward procedures verified
          </div>
        </div>
      </div>

      {/* Course Intake & Compliance Matrix */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs space-y-3">
        <h3 className="text-sm font-bold text-[#0f2744]">
          Sanctioned Intake vs. Sample Enrolled Cohort (6 SGITO Programs)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-3 py-2 font-bold">Program</th>
                <th className="px-3 py-2 font-bold">Regulatory Body</th>
                <th className="px-3 py-2 font-bold">Sanctioned Intake / Yr</th>
                <th className="px-3 py-2 font-bold">Sample Cohort</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {COURSE_CONFIGS.map((cfg) => {
                const count = state.students.filter((s) => s.program === cfg.code).length;
                return (
                  <tr key={cfg.code}>
                    <td className="px-3 py-2 font-bold text-[#0f2744]">
                      {cfg.code} <span className="font-normal text-slate-500">— {cfg.fullName}</span>
                    </td>
                    <td className="px-3 py-2">{cfg.regulatoryBody}</td>
                    <td className="px-3 py-2 font-semibold">{cfg.sanctionedIntake} seats</td>
                    <td className="px-3 py-2 font-bold text-[#0d7377]">{count} students</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Grievances & Audit Trail Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <section className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs space-y-3 text-xs">
          <h3 className="text-sm font-bold text-[#0f2744]">
            Anti-Ragging &amp; Student Grievance Cell
          </h3>
          <form onSubmit={handleSubmitGrievance} className="flex flex-wrap gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as GrievanceItem['category'])}
              className="rounded-xl border border-slate-300 px-2.5 py-1.5"
            >
              <option value="Academic">Academic</option>
              <option value="Clinical Duty">Clinical Duty</option>
              <option value="Hostel">Hostel</option>
              <option value="Anti-Ragging">Anti-Ragging</option>
            </select>
            <input
              type="text"
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Log grievance or committee request..."
              className="flex-1 min-w-[180px] rounded-xl border border-slate-300 px-3 py-1.5"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-[#0d7377] text-white px-3 py-1.5 font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log</span>
            </button>
          </form>

          <div className="space-y-2">
            {state.grievances.map((g) => (
              <div
                key={g.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-start justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <strong className="text-[#0f2744]">{g.ticketNo}</strong>
                    <span className="rounded bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold">
                      {g.category}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        g.status === 'Resolved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {g.status}
                    </span>
                  </div>
                  <p className="text-slate-700">{g.summary}</p>
                  {g.resolutionNote && (
                    <p className="text-[11px] text-emerald-700 font-medium">
                      Resolution: {g.resolutionNote}
                    </p>
                  )}
                </div>
                {g.status === 'Open' && (
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: 'RESOLVE_GRIEVANCE',
                        grievanceId: g.id,
                        resolutionNote: 'Addressed by SGITO Grievance & Anti-Ragging Cell.',
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 text-white px-2.5 py-1 font-bold shrink-0 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Resolve</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs space-y-3 text-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#0d7377]" />
            <h3 className="text-sm font-bold text-[#0f2744]">
              Complete Immutable System Audit Log ({state.auditLog.length})
            </h3>
          </div>
          <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
            {state.auditLog.map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 space-y-0.5"
              >
                <div className="flex justify-between gap-2">
                  <strong className="text-[#0f2744]">{entry.action}</strong>
                  <span className="text-[10px] text-slate-400">
                    {entry.timestampISO.slice(0, 19).replace('T', ' ')} • {entry.actorId}
                  </span>
                </div>
                <p className="text-slate-600">{entry.summary}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
