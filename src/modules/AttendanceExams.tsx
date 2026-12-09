import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import { BILINGUAL_LABELS, formatBilingualText } from '../data/sgitoConfig';
import { generateHallTicketPdf } from '../pdf/hallTicketPdf';
import { triggerPdfDownload } from '../pdf/pdfHelpers';
import { useCampus } from '../store/CampusContext';
import { evaluateStudentEligibility } from '../utils/eligibility';
import { formatINR } from '../utils/inrWords';

type ExamTab = 'attendance' | 'hallticket';

export function AttendanceExams() {
  const { state, dispatch } = useCampus();
  const isStudent = state.activeRole === 'student';
  const canEditAttendance =
    state.activeRole === 'principal' || state.activeRole === 'faculty';
  const [activeTab, setActiveTab] = useState<ExamTab>('attendance');
  const [overrideReason, setOverrideReason] = useState(
    'Medical absence condoned by Principal & Academic Council',
  );

  const visibleStudents = isStudent
    ? state.students.filter((s) => s.id === state.activeStudentId)
    : state.students;
  const visibleMarks = isStudent
    ? state.internalMarks.filter((m) => m.studentId === state.activeStudentId)
    : state.internalMarks;

  const handleDownloadHallTicket = async (studentId: string) => {
    const stu = state.students.find((s) => s.id === studentId);
    if (!stu) return;
    const att = state.attendance.find((a) => a.studentId === stu.id);
    const elig = evaluateStudentEligibility(stu, att);
    const marks = state.internalMarks.filter((m) => m.studentId === stu.id);
    const bytes = await generateHallTicketPdf(stu, elig, marks, state.language);
    triggerPdfDownload(bytes, `SGITO-HallTicket-${stu.registerNo}.pdf`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0f2744]">
            5. Attendance, Internal Assessments &amp;{' '}
            {formatBilingualText(BILINGUAL_LABELS.hallTicketHeader, state.language)}
          </h2>
          <p className="text-xs text-slate-500">
            Enforces RGUHS 75% Theory &amp; INC 100% Clinical hours + Fee No-Dues gate with logged Principal Override
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 gap-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab('attendance')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              activeTab === 'attendance' ? 'bg-[#0f2744] text-white' : 'text-slate-600'
            }`}
          >
            Theory &amp; Clinical Attendance
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('hallticket')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              activeTab === 'hallticket' ? 'bg-[#0f2744] text-white' : 'text-slate-600'
            }`}
          >
            IA Marks &amp; Hall Ticket Gate
          </button>
        </div>
      </div>

      {/* TAB 1: ATTENDANCE MARKER */}
      {activeTab === 'attendance' && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3.5 py-3 font-bold">Student</th>
                  <th className="px-3.5 py-3 font-bold">Theory Attendance (Min 75%)</th>
                  <th className="px-3.5 py-3 font-bold">Clinical Hours (Min 100%)</th>
                  <th className="px-3.5 py-3 font-bold">Gate Status</th>
                  {canEditAttendance && (
                    <th className="px-3.5 py-3 font-bold">Mark Session Live</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleStudents.map((stu) => {
                  const att = state.attendance.find((a) => a.studentId === stu.id);
                  const elig = evaluateStudentEligibility(stu, att);
                  return (
                    <tr key={stu.id} className="hover:bg-slate-50">
                      <td className="px-3.5 py-3">
                        <div className="font-bold text-[#0f2744]">{stu.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {stu.registerNo} • {stu.program}
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="font-bold text-slate-900">
                          {elig.theoryPercent}% ({att?.theoryAttended ?? 0}/
                          {att?.theoryTotal ?? 0})
                        </div>
                        <div
                          className={`text-[11px] font-semibold ${
                            elig.theoryMet ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {elig.theoryMet ? 'Meets >=75%' : 'Shortage (<75%)'}
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="font-bold text-slate-900">
                          {elig.clinicalPercent}% ({att?.clinicalHoursCompleted ?? 0}/
                          {att?.clinicalHoursRequired ?? 0}h)
                        </div>
                        <div
                          className={`text-[11px] font-semibold ${
                            elig.clinicalMet ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {elig.clinicalMet ? '100% Complete' : 'Hours Pending'}
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            elig.status === 'Eligible'
                              ? 'bg-emerald-100 text-emerald-800'
                              : elig.status === 'Principal Override'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {elig.status}
                        </span>
                      </td>
                      {canEditAttendance && (
                        <td className="px-3.5 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                dispatch({
                                  type: 'MARK_ATTENDANCE',
                                  studentId: stu.id,
                                  theoryAttendedDelta: 1,
                                  theoryTotalDelta: 1,
                                })
                              }
                              className="rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-2 py-1 text-[11px] font-semibold text-emerald-800 cursor-pointer"
                            >
                              +Present
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                dispatch({
                                  type: 'MARK_ATTENDANCE',
                                  studentId: stu.id,
                                  theoryTotalDelta: 5,
                                })
                              }
                              className="rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 px-2 py-1 text-[11px] font-semibold text-rose-800 cursor-pointer"
                            >
                              +5 Absent
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                dispatch({
                                  type: 'MARK_ATTENDANCE',
                                  studentId: stu.id,
                                  clinicalHoursDelta: 10,
                                })
                              }
                              className="rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 px-2 py-1 text-[11px] font-semibold text-teal-800 cursor-pointer"
                            >
                              +10h Ward
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: INTERNAL MARKS & HALL TICKET GATE */}
      {activeTab === 'hallticket' && (
        <div className="space-y-5">
          {/* Principal Override Reason Bar */}
          {state.activeRole === 'principal' && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 flex flex-wrap items-center gap-3 text-xs">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
              <span className="font-bold text-amber-900">
                Principal Override Audit Note:
              </span>
              <input
                type="text"
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                className="flex-1 min-w-[220px] rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs"
              />
            </div>
          )}

          {/* Hall Ticket Gate Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {visibleStudents.map((stu) => {
              const att = state.attendance.find((a) => a.studentId === stu.id);
              const elig = evaluateStudentEligibility(stu, att);
              const unlocked =
                elig.status === 'Eligible' || elig.status === 'Principal Override';

              return (
                <div
                  key={stu.id}
                  className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs flex flex-col justify-between space-y-3 text-xs"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-[#0f2744] text-sm">{stu.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {stu.registerNo} • {stu.program} ({stu.academicYear})
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold shrink-0 ${
                          elig.status === 'Eligible'
                            ? 'bg-emerald-100 text-emerald-800'
                            : elig.status === 'Principal Override'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {elig.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-center">
                      <div>
                        <div className="text-[10px] text-slate-500">Theory</div>
                        <div
                          className={`font-bold ${
                            elig.theoryMet ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {elig.theoryPercent}%
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">Clinical</div>
                        <div
                          className={`font-bold ${
                            elig.clinicalMet ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {elig.clinicalPercent}%
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">Fee Due</div>
                        <div
                          className={`font-bold ${
                            elig.feeCleared ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {elig.feeCleared ? '₹0' : formatINR(elig.balanceDue)}
                        </div>
                      </div>
                    </div>

                    {elig.reasons.length > 0 && (
                      <div className="rounded-lg bg-slate-50 p-2 text-[11px] text-slate-600 space-y-0.5">
                        {elig.reasons.map((r) => (
                          <div key={r} className="flex items-start gap-1">
                            <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0 mt-0.5" />
                            <span>{r}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
                    {state.activeRole === 'principal' && elig.feeCleared && (!elig.theoryMet || !elig.clinicalMet || att?.principalOverride) ? (
                      <button
                        type="button"
                        onClick={() =>
                          dispatch({
                            type: 'TOGGLE_HALL_TICKET_OVERRIDE',
                            studentId: stu.id,
                            reason: overrideReason,
                          })
                        }
                        className="rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 px-2.5 py-1.5 text-[11px] font-bold text-amber-900 cursor-pointer"
                      >
                        {att?.principalOverride ? 'Revoke Override' : 'Principal Override'}
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        {elig.feeCleared ? 'Attendance Gate' : 'Clear Fees First'}
                      </span>
                    )}

                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => handleDownloadHallTicket(stu.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0f2744] hover:bg-[#1a3a5f] text-white px-3 py-1.5 font-bold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Hall Ticket PDF</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 text-slate-500 px-3 py-1.5 font-semibold">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Locked</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Internal Assessment Marks Editor */}
          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs space-y-3">
            <h3 className="text-sm font-bold text-[#0f2744] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#0d7377]" />
              <span>Internal Assessment (IA) &amp; Practical Marks Ledger</span>
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-bold">Student</th>
                    <th className="px-3 py-2 font-bold">Code &amp; Subject</th>
                    <th className="px-3 py-2 font-bold">Theory IA</th>
                    <th className="px-3 py-2 font-bold">Practical IA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleMarks.map((mk) => {
                    const stu = state.students.find((s) => s.id === mk.studentId);
                    return (
                      <tr key={mk.id}>
                        <td className="px-3 py-2 font-semibold text-[#0f2744]">
                          {stu?.name ?? mk.studentId}
                        </td>
                        <td className="px-3 py-2">
                          <strong>{mk.subjectCode}</strong> — {mk.subjectName}
                        </td>
                        <td className="px-3 py-2">
                          {canEditAttendance ? (
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                max={mk.theoryMax}
                                value={mk.theoryScored}
                                onChange={(e) =>
                                  dispatch({
                                    type: 'UPDATE_INTERNAL_MARK',
                                    markId: mk.id,
                                    theoryScored: Number(e.target.value) || 0,
                                    practicalScored: mk.practicalScored,
                                  })
                                }
                                className="w-14 rounded-lg border border-slate-300 px-2 py-1 text-center font-bold"
                              />
                              <span className="text-slate-500">/ {mk.theoryMax}</span>
                            </div>
                          ) : (
                            <strong>
                              {mk.theoryScored} / {mk.theoryMax}
                            </strong>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {canEditAttendance ? (
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                max={mk.practicalMax}
                                value={mk.practicalScored}
                                onChange={(e) =>
                                  dispatch({
                                    type: 'UPDATE_INTERNAL_MARK',
                                    markId: mk.id,
                                    theoryScored: mk.theoryScored,
                                    practicalScored: Number(e.target.value) || 0,
                                  })
                                }
                                className="w-14 rounded-lg border border-slate-300 px-2 py-1 text-center font-bold"
                              />
                              <span className="text-slate-500">/ {mk.practicalMax}</span>
                            </div>
                          ) : (
                            <strong>
                              {mk.practicalScored} / {mk.practicalMax}
                            </strong>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
