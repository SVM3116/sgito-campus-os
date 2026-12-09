import { useState } from 'react';
import {
  CheckSquare,
  FileText,
  Plus,
  Printer,
  Search,
  Square,
  UserPlus,
  X,
} from 'lucide-react';
import {
  COURSE_CONFIGS,
  REGULAR_PROGRAMS,
  SGITO_INSTITUTION,
} from '../data/sgitoConfig';
import { useCampus } from '../store/CampusContext';
import type { RegularProgramCode, Student, StudentDocumentChecklist } from '../types/campus';
import { formatINR } from '../utils/inrWords';

const DOC_LABELS: { key: keyof StudentDocumentChecklist; label: string }[] = [
  { key: 'tenthMarksCard', label: '10th / SSLC Marks Card' },
  { key: 'twelfthMarksCard', label: '12th / PUC Marks Card' },
  { key: 'transferCertificate', label: 'Transfer Certificate (TC)' },
  { key: 'migrationCertificate', label: 'Migration / Eligibility Cert' },
  { key: 'medicalFitness', label: 'Medical Fitness Certificate' },
  { key: 'hepBImmunization', label: 'Hep-B Immunization Record' },
];

export function AdmissionsStudents() {
  const { state, dispatch } = useCampus();
  const [search, setSearch] = useState('');
  const [programFilter, setProgramFilter] = useState<'ALL' | RegularProgramCode>('ALL');
  const [selectedId, setSelectedId] = useState<string>(state.students[0]?.id ?? 'stu-01');
  const [showAdmitModal, setShowAdmitModal] = useState(false);
  const [showBonafideModal, setShowBonafideModal] = useState(false);

  // Admit Student Form State
  const [newName, setNewName] = useState('');
  const [newProgram, setNewProgram] = useState<RegularProgramCode>('B.Sc. Nursing');
  const [newYear, setNewYear] = useState('1st Year');
  const [newQuota, setNewQuota] = useState<Student['quota']>('KEA Govt');
  const [newKeaRank, setNewKeaRank] = useState('');
  const [newPhone, setNewPhone] = useState('+91 90000 00199');
  const [newHostel, setNewHostel] = useState(true);
  const [newRoom, setNewRoom] = useState('NH-115');

  const filteredStudents = state.students.filter((stu) => {
    const matchesProgram = programFilter === 'ALL' || stu.program === programFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      stu.name.toLowerCase().includes(q) ||
      stu.registerNo.toLowerCase().includes(q) ||
      stu.admissionNo.toLowerCase().includes(q) ||
      stu.abcId.toLowerCase().includes(q);
    return matchesProgram && matchesSearch;
  });

  const selectedStudent =
    state.students.find((s) => s.id === selectedId) ?? filteredStudents[0] ?? state.students[0];

  const handleAdmitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const cfg = COURSE_CONFIGS.find((c) => c.code === newProgram);
    const defaultTotal = cfg
      ? Object.values(cfg.defaultFees).reduce((a, b) => a + b, 0)
      : 45000;

    dispatch({
      type: 'ADD_STUDENT',
      payload: {
        name: newName,
        program: newProgram,
        academicYear: newYear,
        quota: newQuota,
        keaRank: newKeaRank,
        phone: newPhone,
        hostelResident: newHostel,
        hostelRoom: newHostel ? newRoom : undefined,
        totalFeeDue: defaultTotal,
      },
    });
    setNewName('');
    setNewKeaRank('');
    setShowAdmitModal(false);
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0f2744]">
            2. Admissions &amp; Student Master
          </h2>
          <p className="text-xs text-slate-500">
            KEA / Quota intake records, RGUHS Register Nos., ABC IDs, document verification &amp; official certificates
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdmitModal(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d7377] hover:bg-[#0b6164] text-white px-3.5 py-2 text-xs font-bold transition cursor-pointer shadow-xs"
        >
          <UserPlus className="w-4 h-4" />
          <span>Admit New Student</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white border border-slate-200 p-3.5 shadow-2xs">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student name, RGUHS Reg No, Admission ID, or ABC ID..."
            className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-[#0d7377]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['ALL', ...REGULAR_PROGRAMS] as const).map((prog) => (
            <button
              key={prog}
              type="button"
              onClick={() => setProgramFilter(prog)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                programFilter === prog
                  ? 'bg-[#0f2744] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {prog === 'ALL' ? 'All Programs' : prog}
            </button>
          ))}
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Student Table */}
        <div className="xl:col-span-7 rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3.5 py-3 font-bold">Student / Reg No.</th>
                  <th className="px-3.5 py-3 font-bold">Program &amp; Year</th>
                  <th className="px-3.5 py-3 font-bold">Quota</th>
                  <th className="px-3.5 py-3 font-bold">Fee Balance</th>
                  <th className="px-3.5 py-3 font-bold">Docs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((stu) => {
                  const balance = Math.max(0, stu.totalFeeDue - stu.feePaid);
                  const docsDone = Object.values(stu.docs).filter(Boolean).length;
                  const active = selectedStudent?.id === stu.id;
                  return (
                    <tr
                      key={stu.id}
                      onClick={() => setSelectedId(stu.id)}
                      className={`cursor-pointer transition ${
                        active ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-3.5 py-3">
                        <div className="font-bold text-[#0f2744]">{stu.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {stu.registerNo} • {stu.abcId}
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="font-semibold text-slate-800">{stu.program}</div>
                        <div className="text-[11px] text-slate-500">{stu.academicYear}</div>
                      </td>
                      <td className="px-3.5 py-3">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          {stu.quota}
                        </span>
                      </td>
                      <td className="px-3.5 py-3">
                        {balance === 0 ? (
                          <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[11px] font-bold">
                            Cleared
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[11px] font-bold">
                            Due {formatINR(balance)}
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 font-semibold text-slate-700">
                        {docsDone}/6
                      </td>
                    </tr>
                  );
                })}
                {filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      No students match the selected search or program filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected Student Dossier */}
        {selectedStudent && (
          <div className="xl:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[11px] font-bold text-[#0d7377] uppercase">
                  {selectedStudent.admissionNo}
                </span>
                <h3 className="text-base font-bold text-[#0f2744]">{selectedStudent.name}</h3>
                <p className="text-xs text-slate-500">
                  {selectedStudent.program} • {selectedStudent.academicYear} • Reg:{' '}
                  <strong>{selectedStudent.registerNo}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBonafideModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f2744] hover:bg-[#1a3a5f] text-white px-3 py-1.5 text-xs font-semibold transition cursor-pointer shrink-0"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Bonafide / Fee Letter</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs bg-slate-50 rounded-xl p-3 border border-slate-200">
              <div>
                <span className="text-slate-500">Quota / KEA:</span>{' '}
                <strong>
                  {selectedStudent.quota}
                  {selectedStudent.keaRank ? ` (${selectedStudent.keaRank})` : ''}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">ABC ID:</span>{' '}
                <strong>{selectedStudent.abcId}</strong>
              </div>
              <div>
                <span className="text-slate-500">Phone:</span>{' '}
                <strong>{selectedStudent.phone}</strong>
              </div>
              <div>
                <span className="text-slate-500">Hostel:</span>{' '}
                <strong>
                  {selectedStudent.hostelResident
                    ? `Room ${selectedStudent.hostelRoom}`
                    : 'Day Scholar'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Total Annual Fee:</span>{' '}
                <strong>{formatINR(selectedStudent.totalFeeDue)}</strong>
              </div>
              <div>
                <span className="text-slate-500">Paid So Far:</span>{' '}
                <strong className="text-emerald-700">
                  {formatINR(selectedStudent.feePaid)}
                </strong>
              </div>
            </div>

            {/* Interactive Document Verification Checklist */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#0f2744]">
                Admission Document Verification Checklist (Click to toggle)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {DOC_LABELS.map((doc) => {
                  const checked = selectedStudent.docs[doc.key];
                  return (
                    <button
                      key={doc.key}
                      type="button"
                      onClick={() =>
                        dispatch({
                          type: 'TOGGLE_STUDENT_DOC',
                          studentId: selectedStudent.id,
                          docKey: doc.key,
                        })
                      }
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition cursor-pointer ${
                        checked
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span>{doc.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Admit Student Modal */}
      {showAdmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="bg-[#0f2744] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-sm font-bold">Admit New Student (Sample Entry)</h3>
              <button
                type="button"
                onClick={() => setShowAdmitModal(false)}
                className="text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAdmitSubmit} className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Candidate Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Keerthana Rao (Sample)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 focus:outline-none focus:border-[#0d7377]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Program</label>
                  <select
                    value={newProgram}
                    onChange={(e) => setNewProgram(e.target.value as RegularProgramCode)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  >
                    {REGULAR_PROGRAMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Year</label>
                  <select
                    value={newYear}
                    onChange={(e) => setNewYear(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  >
                    <option value="1st Year">1st Year</option>
                    <option value="2nd Year">2nd Year</option>
                    <option value="3rd Year">3rd Year</option>
                    <option value="4th Year">4th Year</option>
                    <option value="PG Yr 1">PG Yr 1</option>
                    <option value="Fellowship">Fellowship</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Quota</label>
                  <select
                    value={newQuota}
                    onChange={(e) => setNewQuota(e.target.value as Student['quota'])}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  >
                    <option value="KEA Govt">KEA Govt</option>
                    <option value="KEA Pvt">KEA Pvt</option>
                    <option value="Management">Management</option>
                    <option value="In-Service">In-Service</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    KEA Allotment / Rank
                  </label>
                  <input
                    type="text"
                    value={newKeaRank}
                    onChange={(e) => setNewKeaRank(e.target.value)}
                    placeholder="KEA-NUR-1820"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Sample Phone</label>
                  <input
                    type="text"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Hostel Room</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={newHostel}
                      onChange={(e) => setNewHostel(e.target.checked)}
                    />
                    <input
                      type="text"
                      disabled={!newHostel}
                      value={newRoom}
                      onChange={(e) => setNewRoom(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-2.5 py-2 disabled:bg-slate-100"
                    />
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdmitModal(false)}
                  className="rounded-xl border border-slate-200 px-3.5 py-2 font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-xl bg-[#0d7377] text-white px-4 py-2 font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Confirm Admission</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Bonafide & Fee Structure Letter Modal */}
      {showBonafideModal && selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="no-print bg-[#0f2744] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-sm font-bold">Bonafide &amp; Fee Structure Certificate Preview</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0d7377] px-3 py-1 text-xs font-bold text-white cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Letter</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowBonafideModal(false)}
                  className="text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="print-surface p-8 space-y-4 text-sm text-slate-800">
              <div className="text-center border-b border-slate-300 pb-3">
                <div className="text-xs font-bold text-rose-700 uppercase tracking-wider">
                  {SGITO_INSTITUTION.prototypeWatermark}
                </div>
                <h4 className="text-base font-extrabold text-[#0f2744] mt-1">
                  {SGITO_INSTITUTION.instituteName}
                </h4>
                <div className="text-xs font-semibold text-[#0d7377]">
                  {SGITO_INSTITUTION.nursingCollegeName} • {SGITO_INSTITUTION.affiliationSubtitle}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">{SGITO_INSTITUTION.address}</div>
              </div>

              <div className="flex justify-between text-xs font-semibold text-slate-600">
                <span>Ref: SGITO/BON/2026-27/{selectedStudent.registerNo}</span>
                <span>Date: 2026-12-09</span>
              </div>

              <h5 className="text-center font-bold underline text-[#0f2744] pt-2">
                BONAFIDE &amp; FEE STRUCTURE CERTIFICATE
              </h5>

              <p className="leading-relaxed text-xs sm:text-sm">
                This is to certify that <strong>{selectedStudent.name}</strong> (RGUHS Register No.:{' '}
                <strong>{selectedStudent.registerNo}</strong>, Admission No.:{' '}
                <strong>{selectedStudent.admissionNo}</strong>, ABC ID:{' '}
                <strong>{selectedStudent.abcId}</strong>) is a bonafide full-time student of{' '}
                <strong>{selectedStudent.program}</strong> ({selectedStudent.academicYear}) under{' '}
                <strong>{selectedStudent.quota}</strong> quota at this institution for{' '}
                {SGITO_INSTITUTION.financialYear}.
              </p>

              <div className="rounded-xl border border-slate-300 p-3 text-xs space-y-1 bg-slate-50">
                <div className="flex justify-between">
                  <span>Prescribed Annual Institutional Fee:</span>
                  <strong>{formatINR(selectedStudent.totalFeeDue)}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Fee Paid / Verified in Digital Ledger:</span>
                  <strong className="text-emerald-700">{formatINR(selectedStudent.feePaid)}</strong>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1">
                  <span>Balance Payable (if any, for Bank Loan / SSP):</span>
                  <strong>
                    {formatINR(Math.max(0, selectedStudent.totalFeeDue - selectedStudent.feePaid))}
                  </strong>
                </div>
              </div>

              <div className="pt-8 flex justify-between text-xs font-bold text-[#0f2744]">
                <span>Accounts Officer (SGITO)</span>
                <span>Principal / Director (SGITO)</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
