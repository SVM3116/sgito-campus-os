import { useState } from 'react';
import {
  Award,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  Flag,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import {
  BILINGUAL_LABELS,
  HOSPITAL_WARDS,
  WARD_METADATA,
  formatBilingualText,
} from '../data/sgitoConfig';
import { generatePostingCertPdf } from '../pdf/postingCertPdf';
import { triggerPdfDownload } from '../pdf/pdfHelpers';
import { useCampus } from '../store/CampusContext';
import type { VisitingCollegeBatch, WardName } from '../types/campus';

type ClinicalTab = 'roster' | 'logbook' | 'visiting';

export function ClinicalPostings() {
  const { state, dispatch } = useCampus();
  const isStaffClinical =
    state.activeRole === 'principal' || state.activeRole === 'faculty';
  const isStudent = state.activeRole === 'student';
  const isVisiting = state.activeRole === 'visiting';
  const [activeTab, setActiveTab] = useState<ClinicalTab>(
    isVisiting ? 'visiting' : isStudent ? 'logbook' : 'roster',
  );

  // New Logbook Entry Form
  const [logStudentId, setLogStudentId] = useState(
    isStudent ? state.activeStudentId : state.students[0]?.id ?? 'stu-01',
  );
  const [logWard, setLogWard] = useState<WardName>('Trauma & Emergency');
  const [logProcedure, setLogProcedure] = useState('');
  const [logHours, setLogHours] = useState(6);

  const activeStudent =
    state.students.find((s) => s.id === state.activeStudentId) ?? state.students[0];
  const visiblePostings = isStudent && activeStudent
    ? state.clinicalPostings.filter(
        (p) =>
          p.studentIds.includes(activeStudent.id) ||
          p.program === activeStudent.program,
      )
    : state.clinicalPostings;

  const visibleLogs = isStudent
    ? state.clinicalLogs.filter((l) => l.studentId === state.activeStudentId)
    : state.clinicalLogs;

  const visibleVisiting = isVisiting
    ? state.visitingColleges.filter((v) => v.id === state.activeVisitingId)
    : state.visitingColleges;

  const currentTab: ClinicalTab = isVisiting
    ? 'visiting'
    : isStudent && activeTab === 'visiting'
      ? 'logbook'
      : activeTab;

  const handleAddLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!logProcedure.trim()) return;
    dispatch({
      type: 'ADD_CLINICAL_LOG',
      payload: {
        studentId: isStudent ? state.activeStudentId : logStudentId,
        ward: logWard,
        dateISO: new Date().toISOString().slice(0, 10),
        procedureTitle: logProcedure,
        hours: logHours,
      },
    });
    setLogProcedure('');
  };

  const handleDownloadPostingCert = async (batch: VisitingCollegeBatch) => {
    const bytes = await generatePostingCertPdf(batch, state.language);
    triggerPdfDownload(bytes, `${batch.certificateId}.pdf`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0f2744]">
            4. Clinical Postings &amp; INC/KNC Digital Logbook
          </h2>
          <p className="text-xs text-slate-500">
            Hospital ward duty rotations across 7 SGITO units, procedure sign-offs &amp; visiting college posting certificates
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 gap-1 shadow-2xs">
          {!isVisiting && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('roster')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  currentTab === 'roster' ? 'bg-[#0f2744] text-white' : 'text-slate-600'
                }`}
              >
                {isStudent ? 'My Ward Roster' : '7-Ward Duty Roster'}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('logbook')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  currentTab === 'logbook' ? 'bg-[#0f2744] text-white' : 'text-slate-600'
                }`}
              >
                INC Digital Logbook ({visibleLogs.length})
              </button>
            </>
          )}
          {!isStudent && (
            <button
              type="button"
              onClick={() => setActiveTab('visiting')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                currentTab === 'visiting' ? 'bg-[#0f2744] text-white' : 'text-slate-600'
              }`}
            >
              {isVisiting ? 'My Visiting Posting' : `Other College Postings (${visibleVisiting.length})`}
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: WARD ROSTER */}
      {currentTab === 'roster' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visiblePostings.map((posting) => {
            const meta = WARD_METADATA[posting.ward];
            return (
              <div
                key={posting.id}
                className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs space-y-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded-md bg-teal-50 border border-teal-200 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                      {posting.program} • {meta.code}
                    </span>
                    <h3 className="text-sm font-bold text-[#0f2744] mt-1">
                      {posting.batchName}
                    </h3>
                    {state.language === 'bilingual' && (
                      <div className="text-[11px] text-[#0d7377] font-medium">
                        {meta.knLabel}
                      </div>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                    <Clock className="w-3 h-3" />
                    {posting.requiredHours} hrs
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <div>
                    <span className="text-slate-500">Dates:</span>{' '}
                    <strong>
                      {posting.startDate} → {posting.endDate}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Ward Beds:</span>{' '}
                    <strong>{meta.bedCapacity} Beds</strong>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-500">Supervisor:</span>{' '}
                    <strong>
                      {posting.supervisorName} ({posting.supervisorEmpId})
                    </strong>
                  </div>
                </div>

                {isStaffClinical && (
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <label className="font-semibold text-slate-600">Assign Ward:</label>
                    <select
                      value={posting.ward}
                      onChange={(e) =>
                        dispatch({
                          type: 'ASSIGN_WARD_ROSTER',
                          postingId: posting.id,
                          ward: e.target.value as WardName,
                        })
                      }
                      className="rounded-xl border border-slate-300 px-2.5 py-1.5 font-semibold text-[#0f2744]"
                    >
                      {HOSPITAL_WARDS.map((w) => (
                        <option key={w} value={w}>
                          {w}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: INC/KNC DIGITAL LOGBOOK */}
      {currentTab === 'logbook' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form
            onSubmit={handleAddLog}
            className="xl:col-span-4 rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs space-y-3 text-xs h-fit"
          >
            <h3 className="text-sm font-bold text-[#0f2744]">
              Submit INC Clinical Procedure Log
            </h3>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Student</label>
              <select
                disabled={isStudent}
                value={isStudent ? state.activeStudentId : logStudentId}
                onChange={(e) => setLogStudentId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100"
              >
                {(isStudent && activeStudent ? [activeStudent] : state.students).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.registerNo})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Hospital Ward</label>
              <select
                value={logWard}
                onChange={(e) => setLogWard(e.target.value as WardName)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              >
                {HOSPITAL_WARDS.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Procedure / Case Care Plan *
              </label>
              <input
                type="text"
                required
                value={logProcedure}
                onChange={(e) => setLogProcedure(e.target.value)}
                placeholder="e.g. Post-Op Fracture Immobilization & Wound Care"
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Clinical Hours</label>
              <input
                type="number"
                min={1}
                max={12}
                value={logHours}
                onChange={(e) => setLogHours(Number(e.target.value) || 6)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0d7377] text-white py-2 font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Logbook Entry</span>
            </button>
          </form>

          <div className="xl:col-span-8 space-y-3">
            {visibleLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#0f2744] text-sm">
                      {log.procedureTitle}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        log.status === 'Approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : log.status === 'Flagged'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {log.status}
                    </span>
                  </div>
                  <div className="text-slate-600">
                    <strong>{log.studentName}</strong> ({log.registerNo}) • {log.ward} •{' '}
                    <strong>{log.hours} hrs</strong> • {log.dateISO}
                  </div>
                </div>

                {isStaffClinical && log.status === 'Pending' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({
                          type: 'REVIEW_CLINICAL_LOG',
                          logId: log.id,
                          status: 'Approved',
                          remarks: 'Verified by Clinical Supervisor',
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 font-bold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({
                          type: 'REVIEW_CLINICAL_LOG',
                          logId: log.id,
                          status: 'Flagged',
                          remarks: 'Needs clinical competency revision',
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 px-3 py-1.5 font-semibold cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>Flag</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: OTHER COLLEGE CLINICAL POSTING */}
      {currentTab === 'visiting' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-teal-50/70 border border-teal-200 p-4 text-xs text-slate-700 flex items-center gap-3">
            <Building2 className="w-5 h-5 text-[#0d7377] shrink-0" />
            <div>
              <strong>
                {formatBilingualText(BILINGUAL_LABELS.postingCertHeader, state.language)}:
              </strong>{' '}
              Tracks external nursing/allied colleges visiting SGITO for trauma &amp; orthopaedics clinical postings, NOC + Hep-B checks, linked posting fee receipts, and downloadable certificates.
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleVisiting.map((batch) => (
              <div
                key={batch.id}
                className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs space-y-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold text-[#0d7377]">
                      {batch.certificateId}
                    </span>
                    <h3 className="text-sm font-bold text-[#0f2744]">{batch.collegeName}</h3>
                    <p className="text-slate-500">
                      {batch.program} • {batch.studentCount} Students • {batch.totalHours} hrs
                    </p>
                  </div>
                  <Award className="w-5 h-5 text-[#0d7377] shrink-0" />
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
                  <div>
                    Ward: <strong>{batch.assignedWard}</strong> ({batch.startDate} to {batch.endDate})
                  </div>
                  <div>
                    Lead Candidate: <strong>{batch.leadStudentName}</strong> ({batch.leadRegisterNo})
                  </div>
                  <div>
                    Linked Fee Receipt:{' '}
                    <strong className="text-emerald-700">
                      {batch.linkedReceiptId || 'Pending Receipt in Module 3'}
                    </strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={!isStaffClinical}
                      onClick={() =>
                        dispatch({
                          type: 'VERIFY_VISITING_NOC',
                          batchId: batch.id,
                          field: 'nocVerified',
                        })
                      }
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold disabled:cursor-default ${
                        batch.nocVerified
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-amber-50 border-amber-200 text-amber-800'
                      } ${isStaffClinical ? 'cursor-pointer' : ''}`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>NOC: {batch.nocVerified ? 'Verified' : 'Pending'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={!isStaffClinical}
                      onClick={() =>
                        dispatch({
                          type: 'VERIFY_VISITING_NOC',
                          batchId: batch.id,
                          field: 'hepBVerified',
                        })
                      }
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold disabled:cursor-default ${
                        batch.hepBVerified
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-amber-50 border-amber-200 text-amber-800'
                      } ${isStaffClinical ? 'cursor-pointer' : ''}`}
                    >
                      <span>Hep-B: {batch.hepBVerified ? 'Verified' : 'Pending'}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDownloadPostingCert(batch)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f2744] hover:bg-[#1a3a5f] text-white px-3 py-1.5 font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Posting Cert PDF</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
