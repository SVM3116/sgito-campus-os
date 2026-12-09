import { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  DoorOpen,
  Microscope,
  Plus,
  Smartphone,
  XCircle,
} from 'lucide-react';
import { useCampus } from '../store/CampusContext';

type HostelTab = 'hostel' | 'library' | 'lab';

export function HostelLibraryLab() {
  const { state, dispatch } = useCampus();
  const isStudent = state.activeRole === 'student';
  const isStaffOps =
    state.activeRole === 'principal' || state.activeRole === 'faculty';
  const [activeTab, setActiveTab] = useState<HostelTab>('hostel');

  // Gate pass form
  const hostelStudents = state.students.filter((s) => s.hostelResident);
  const activeStudent =
    state.students.find((s) => s.id === state.activeStudentId) ?? hostelStudents[0];
  const [opStudentId, setOpStudentId] = useState(
    isStudent ? state.activeStudentId : hostelStudents[0]?.id ?? state.students[0]?.id ?? 'stu-01',
  );
  const visibleOutpasses = isStudent
    ? state.outpasses.filter((o) => o.studentId === state.activeStudentId)
    : state.outpasses;
  const [destination, setDestination] = useState('Bengaluru City / Home Visit');
  const [reason, setReason] = useState('');
  const [departureISO, setDepartureISO] = useState('2026-12-13T09:00');
  const [expectedReturnISO, setExpectedReturnISO] = useState('2026-12-13T19:00');
  const [parentPhone, setParentPhone] = useState('+91 90000 00901');

  const handleCreateOutpass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;
    dispatch({
      type: 'CREATE_OUTPASS',
      payload: {
        studentId: isStudent ? state.activeStudentId : opStudentId,
        destination,
        reason,
        departureISO,
        expectedReturnISO,
        parentPhone,
      },
    });
    setReason('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0f2744]">
            7. Hostel Gate Pass, Library Circulation &amp; Skills-Lab Inventory
          </h2>
          <p className="text-xs text-slate-500">
            Campus residential safety with parent SMS alerts, textbook issue/return &amp; nursing mannequin calibration logs
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 gap-1 shadow-2xs">
            <button
              type="button"
              onClick={() => setActiveTab('hostel')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                activeTab === 'hostel' ? 'bg-[#0f2744] text-white' : 'text-slate-600'
              }`}
            >
              Hostel &amp; Gate Pass ({visibleOutpasses.length})
            </button>
          <button
            type="button"
            onClick={() => setActiveTab('library')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              activeTab === 'library' ? 'bg-[#0f2744] text-white' : 'text-slate-600'
            }`}
          >
            Library ({state.libraryBooks.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('lab')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              activeTab === 'lab' ? 'bg-[#0f2744] text-white' : 'text-slate-600'
            }`}
          >
            Skills Lab Assets ({state.labEquipment.length})
          </button>
        </div>
      </div>

      {/* TAB 1: HOSTEL GATE PASS */}
      {activeTab === 'hostel' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form
            onSubmit={handleCreateOutpass}
            className="xl:col-span-4 rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs space-y-3 text-xs h-fit"
          >
            <div className="flex items-center gap-2 font-bold text-sm text-[#0f2744]">
              <DoorOpen className="w-4 h-4 text-[#0d7377]" />
              <span>Request Digital Hostel Gate Pass</span>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Hostel Resident</label>
              <select
                disabled={isStudent}
                value={isStudent ? state.activeStudentId : opStudentId}
                onChange={(e) => setOpStudentId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100"
              >
                {(isStudent && activeStudent ? [activeStudent] : hostelStudents).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.hostelRoom ?? 'NH-204'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Destination *</label>
              <input
                type="text"
                required
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Reason *</label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Weekend visit home"
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Departure</label>
                <input
                  type="datetime-local"
                  value={departureISO}
                  onChange={(e) => setDepartureISO(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-2 py-1.5"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Expected Return</label>
                <input
                  type="datetime-local"
                  value={expectedReturnISO}
                  onChange={(e) => setExpectedReturnISO(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-2 py-1.5"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Parent SMS Phone</label>
              <input
                type="text"
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0d7377] text-white py-2 font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Submit Gate Pass</span>
            </button>
          </form>

          <div className="xl:col-span-8 space-y-3">
            {visibleOutpasses.map((op) => (
              <div
                key={op.id}
                className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs space-y-2.5 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#0f2744]">
                        {op.studentName}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold">
                        Room {op.roomNo}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          op.status === 'Approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : op.status === 'Rejected'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {op.status}
                      </span>
                    </div>
                    <div className="text-slate-600 mt-1">
                      <strong>{op.destination}</strong> — {op.reason}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Out: {op.departureISO.replace('T', ' ')} • Return:{' '}
                      {op.expectedReturnISO.replace('T', ' ')}
                    </div>
                  </div>

                  {isStaffOps && op.status === 'Pending' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          dispatch({
                            type: 'REVIEW_OUTPASS',
                            outpassId: op.id,
                            decision: 'Approved',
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
                            type: 'REVIEW_OUTPASS',
                            outpassId: op.id,
                            decision: 'Rejected',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 px-3 py-1.5 font-semibold cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="rounded-xl bg-teal-50/70 border border-teal-200 px-3 py-2 flex items-center gap-2 text-[11px] text-teal-900">
                  <Smartphone className="w-3.5 h-3.5 text-[#0d7377] shrink-0" />
                  <span>
                    <strong>Parent SMS Log ({op.parentPhone}):</strong> {op.parentSmsPreview}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: LIBRARY CIRCULATION */}
      {activeTab === 'library' && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3.5 py-3 font-bold">Accession &amp; Title</th>
                  <th className="px-3.5 py-3 font-bold">Category</th>
                  <th className="px-3.5 py-3 font-bold">Status</th>
                  <th className="px-3.5 py-3 font-bold">Borrower / Status</th>
                  {isStaffOps && <th className="px-3.5 py-3 font-bold">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.libraryBooks.map((book) => {
                  const isOwnBook = book.issuedToStudentId === state.activeStudentId;
                  return (
                  <tr key={book.id} className="hover:bg-slate-50">
                    <td className="px-3.5 py-3">
                      <div className="font-bold text-[#0f2744] flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-[#0d7377]" />
                        <span>{book.title}</span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {book.accessionNo} • {book.author}
                      </div>
                    </td>
                    <td className="px-3.5 py-3">{book.category}</td>
                    <td className="px-3.5 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          book.status === 'Available'
                            ? 'bg-emerald-100 text-emerald-800'
                            : book.status === 'Overdue'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {book.status}
                        {book.overdueDays && (isStaffOps || isOwnBook) ? ` (${book.overdueDays}d)` : ''}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 text-slate-600">
                      {book.issuedToName
                        ? isStaffOps || isOwnBook
                          ? `${book.issuedToName} (Due ${book.dueDateISO})`
                          : `Checked out (Due ${book.dueDateISO})`
                        : 'Available on shelf'}
                    </td>
                    {isStaffOps && (
                      <td className="px-3.5 py-3">
                        <button
                          type="button"
                          onClick={() => dispatch({ type: 'TOGGLE_BOOK_ISSUE', bookId: book.id })}
                          className="rounded-lg border border-slate-300 bg-white hover:bg-slate-100 px-3 py-1 font-semibold text-[#0f2744] cursor-pointer"
                        >
                          {book.status === 'Available' ? 'Issue Book' : 'Mark Returned'}
                        </button>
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

      {/* TAB 3: SKILLS LAB INVENTORY */}
      {activeTab === 'lab' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {state.labEquipment.map((eq) => (
            <div
              key={eq.id}
              className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs space-y-2 text-xs"
            >
              <div className="flex items-start justify-between">
                <span className="font-mono text-[11px] font-bold text-[#0d7377]">
                  {eq.assetCode}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    eq.condition === 'Operational'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {eq.condition}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Microscope className="w-4 h-4 text-[#0f2744] shrink-0" />
                <h3 className="font-bold text-sm text-[#0f2744]">{eq.name}</h3>
              </div>
              <p className="text-slate-600">{eq.labName}</p>
              <div className="pt-2 border-t border-slate-100 flex justify-between text-[11px] text-slate-500">
                <span>Qty: {eq.quantity}</span>
                <span>Last Calibrated: {eq.lastCalibrationDate}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
