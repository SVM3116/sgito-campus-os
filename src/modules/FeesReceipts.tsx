import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  Ban,
  Building,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  ALL_PROGRAMS,
  BILINGUAL_LABELS,
  CLINICAL_POSTING_FEE_DEFAULT,
  FEE_HEAD_CONFIG,
  PROGRAM_FEE_TEMPLATES,
  ROLE_METADATA,
  formatBilingualText,
} from '../data/sgitoConfig';
import { generateReceiptPdf } from '../pdf/receiptPdf';
import { triggerPdfDownload } from '../pdf/pdfHelpers';
import { useCampus } from '../store/CampusContext';
import type {
  FeeBreakdown,
  FeeReceipt,
  PaymentMode,
  ProgramCode,
} from '../types/campus';
import { buildDailyCollectionCsv, triggerCsvDownload } from '../utils/csvExport';
import { formatINR, sumFeeBreakdown, toIndianCurrencyWords } from '../utils/inrWords';
import { findDuplicateUtr, validateUtrFormat } from '../utils/utrGuard';

interface FeesReceiptsProps {
  onOpenVerifyQr: (initialQuery?: string) => void;
}

type FeesTab = 'issue' | 'ledger' | 'reconcile';

export function FeesReceipts({ onOpenVerifyQr }: FeesReceiptsProps) {
  const { state, dispatch } = useCampus();
  const isStaffFinance =
    state.activeRole === 'principal' || state.activeRole === 'clerk';
  const [activeTab, setActiveTab] = useState<FeesTab>('issue');

  // Issue Receipt State (always declared before any conditional return)
  const [payerType, setPayerType] = useState<'regular' | 'visiting'>('regular');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    state.students[1]?.id ?? state.students[0]?.id ?? 'stu-01',
  );
  const [selectedVisitingId, setSelectedVisitingId] = useState<string>(
    state.visitingColleges[1]?.id ?? state.visitingColleges[0]?.id ?? 'vis-01',
  );
  const [fees, setFees] = useState<FeeBreakdown>({
    admission: 0,
    tuition: 12500,
    examination: 0,
    clinicalPosting: 0,
    university: 0,
    miscellaneous: 0,
  });
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Online / UPI');
  const [utrNumber, setUtrNumber] = useState('402918375101');
  const [bankName, setBankName] = useState('SBI NIMHANS Branch');
  const [lastIssuedId, setLastIssuedId] = useState<string | null>(null);

  // Ledger State
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [voidTarget, setVoidTarget] = useState<FeeReceipt | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [reconcileBanner, setReconcileBanner] = useState<string | null>(null);

  const duplicateReceipt = useMemo(
    () =>
      paymentMode === 'Cash'
        ? null
        : findDuplicateUtr(utrNumber, state.receipts),
    [utrNumber, paymentMode, state.receipts],
  );

  // If Student or Visiting Student opens Fees, show strictly their own personal receipts
  if (!isStaffFinance) {
    const isVisiting = state.activeRole === 'visiting';
    const activeStudent =
      state.students.find((s) => s.id === state.activeStudentId) ?? state.students[0];
    const activeVisiting =
      state.visitingColleges.find((v) => v.id === state.activeVisitingId) ??
      state.visitingColleges[0];
    const ownerId = isVisiting ? activeVisiting?.id : activeStudent?.id;
    const scopedReceipts = state.receipts.filter(
      (r) => r.studentId === ownerId && r.status === 'Issued',
    );
    const balanceDue =
      !isVisiting && activeStudent
        ? Math.max(0, activeStudent.totalFeeDue - activeStudent.feePaid)
        : 0;

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0f2744]">
              {isVisiting ? 'My Visiting Posting Fee Receipt' : 'My Fee Ledger & QR Receipts'}
            </h2>
            <p className="text-xs text-slate-500">
              Row-level RBAC enforced: showing only receipts for{' '}
              <strong>
                {isVisiting
                  ? `${activeVisiting?.collegeName} (${activeVisiting?.certificateId})`
                  : `${activeStudent?.name} (${activeStudent?.registerNo})`}
              </strong>
              . Institutional totals and other students&apos; receipts are hidden.
            </p>
          </div>
          {!isVisiting && activeStudent && (
            <div className="rounded-xl bg-white border border-slate-200 px-4 py-2 text-xs shadow-2xs flex items-center gap-4">
              <div>
                <span className="text-slate-500">Paid:</span>{' '}
                <strong className="text-emerald-700">{formatINR(activeStudent.feePaid)}</strong>
              </div>
              <div>
                <span className="text-slate-500">Balance Due:</span>{' '}
                <strong className={balanceDue > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                  {formatINR(balanceDue)}
                </strong>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-bold">Receipt No. &amp; Hash</th>
                  <th className="px-4 py-3 font-bold">Date &amp; Program</th>
                  <th className="px-4 py-3 font-bold">Amount</th>
                  <th className="px-4 py-3 font-bold">Payment Mode / UTR</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedReceipts.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#0f2744]">{r.receiptNo}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {r.verificationHash}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{r.program}</div>
                      <div className="text-[11px] text-slate-500">
                        {r.dateISO.slice(0, 10)} • {r.academicYear}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-bold text-[#0f2744]">
                      {formatINR(r.totalAmount)}
                    </td>
                    <td className="px-4 py-3">
                      <div>{r.paymentMode}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {r.utrNumber || 'Cash Counter'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-[10px] font-bold">
                        {r.reconciliationStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            const bytes = await generateReceiptPdf(r, state.language);
                            triggerPdfDownload(bytes, `${r.receiptNo.replace(/\//g, '-')}.pdf`);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 cursor-pointer"
                        >
                          <Download className="w-3 h-3 text-[#0d7377]" />
                          <span>QR PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenVerifyQr(r.verificationHash)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-[#0d7377] cursor-pointer"
                        >
                          <QrCode className="w-3 h-3" />
                          <span>Verify QR</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {scopedReceipts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No active fee receipts found for your account. Contact Accounts Counter (EMP-SGITO-04).
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  const selectedStudent = state.students.find((s) => s.id === selectedStudentId);
  const selectedVisiting = state.visitingColleges.find(
    (v) => v.id === selectedVisitingId,
  );

  const totalAmount = sumFeeBreakdown(fees);
  const amountWords = toIndianCurrencyWords(totalAmount);

  const utrValidation = validateUtrFormat(utrNumber, paymentMode);

  const canIssue =
    totalAmount > 0 &&
    utrValidation.valid &&
    !duplicateReceipt &&
    (payerType === 'regular' ? Boolean(selectedStudent) : Boolean(selectedVisiting));

  const handlePayerTypeSwitch = (nextType: 'regular' | 'visiting') => {
    setPayerType(nextType);
    if (nextType === 'visiting') {
      setFees({ ...CLINICAL_POSTING_FEE_DEFAULT });
    } else if (selectedStudent) {
      const due = Math.max(0, selectedStudent.totalFeeDue - selectedStudent.feePaid);
      setFees({
        admission: 0,
        tuition: due > 0 ? due : 6250,
        examination: 0,
        clinicalPosting: 0,
        university: 0,
        miscellaneous: 0,
      });
    }
  };

  const handleLoadProgramTemplate = (program: ProgramCode) => {
    setFees({ ...PROGRAM_FEE_TEMPLATES[program] });
  };

  const handleIssueReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canIssue) return;

    const id = `rcpt-${Date.now()}`;
    if (payerType === 'regular' && selectedStudent) {
      dispatch({
        type: 'ISSUE_RECEIPT',
        id,
        payload: {
          studentId: selectedStudent.id,
          studentName: selectedStudent.name,
          registerNo: selectedStudent.registerNo,
          program: selectedStudent.program,
          academicYear: selectedStudent.academicYear,
          fees,
          paymentMode,
          utrNumber: paymentMode === 'Cash' ? undefined : utrNumber,
          bankName,
        },
      });
    } else if (payerType === 'visiting' && selectedVisiting) {
      dispatch({
        type: 'ISSUE_RECEIPT',
        id,
        payload: {
          studentId: selectedVisiting.id,
          studentName: `${selectedVisiting.leadStudentName} (${selectedVisiting.studentCount} Batch)`,
          registerNo: selectedVisiting.leadRegisterNo,
          program: 'Other College (Clinical Posting)',
          academicYear: `${selectedVisiting.startDate} to ${selectedVisiting.endDate}`,
          otherCollegeName: selectedVisiting.collegeName,
          fees,
          paymentMode,
          utrNumber: paymentMode === 'Cash' ? undefined : utrNumber,
          bankName,
        },
      });
    }
    setLastIssuedId(id);
  };

  const handleDownloadPdf = async (receipt: FeeReceipt) => {
    const bytes = await generateReceiptPdf(receipt, state.language);
    const safeNo = receipt.receiptNo.replace(/\//g, '-');
    triggerPdfDownload(bytes, `${safeNo}.pdf`);
  };

  const handleVoidConfirm = () => {
    if (!voidTarget) return;
    dispatch({
      type: 'VOID_RECEIPT',
      receiptId: voidTarget.id,
      reason: voidReason || 'Administrative correction',
    });
    setVoidTarget(null);
    setVoidReason('');
  };

  const handleRunReconcile = () => {
    const beforePending = state.receipts.filter(
      (r) => r.status === 'Issued' && r.reconciliationStatus === 'Pending Bank Match',
    ).length;
    dispatch({ type: 'RUN_BANK_RECONCILIATION' });
    setReconcileBanner(
      beforePending > 0
        ? `Matched pending UTR receipts against SBI NIMHANS Branch CSV credits.`
        : `All issued receipts are already reconciled.`,
    );
  };

  const lastIssuedReceipt = lastIssuedId
    ? state.receipts.find((r) => r.id === lastIssuedId)
    : undefined;

  const filteredReceipts = state.receipts.filter((r) => {
    const q = ledgerSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      r.receiptNo.toLowerCase().includes(q) ||
      r.studentName.toLowerCase().includes(q) ||
      r.registerNo.toLowerCase().includes(q) ||
      (r.utrNumber && r.utrNumber.toLowerCase().includes(q)) ||
      (r.otherCollegeName && r.otherCollegeName.toLowerCase().includes(q))
    );
  });

  const pendingReceipts = state.receipts.filter(
    (r) => r.status === 'Issued' && r.reconciliationStatus === 'Pending Bank Match',
  );

  return (
    <div className="space-y-5">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0f2744]">
            3. {formatBilingualText(BILINGUAL_LABELS.receiptHeader, state.language)} &amp; UTR Guard
          </h2>
          <p className="text-xs text-slate-500">
            Replaces physical paper receipt books with UTR duplicate blocking, bank reconciliation &amp; QR PDF receipts
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 gap-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab('issue')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
              activeTab === 'issue'
                ? 'bg-[#0f2744] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Issue Digital Receipt
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ledger')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
              activeTab === 'ledger'
                ? 'bg-[#0f2744] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Receipt Ledger ({state.receipts.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reconcile')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
              activeTab === 'reconcile'
                ? 'bg-[#0f2744] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Bank CSV Reconcile ({pendingReceipts.length})
          </button>
        </div>
      </div>

      {/* TAB 1: ISSUE DIGITAL RECEIPT */}
      {activeTab === 'issue' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form
            onSubmit={handleIssueReceipt}
            className="xl:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-4 text-xs"
          >
            {/* Candidate Type Switch */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="inline-flex rounded-xl bg-slate-100 p-1 gap-1">
                <button
                  type="button"
                  onClick={() => handlePayerTypeSwitch('regular')}
                  className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                    payerType === 'regular'
                      ? 'bg-white text-[#0f2744] shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  SGITO Regular Student
                </button>
                <button
                  type="button"
                  onClick={() => handlePayerTypeSwitch('visiting')}
                  className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                    payerType === 'visiting'
                      ? 'bg-white text-[#0d7377] shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  Other College (Clinical Posting)
                </button>
              </div>
              <span className="text-[11px] text-slate-500">
                Clerk ID: <strong>{ROLE_METADATA.clerk.actorId}</strong>
              </span>
            </div>

            {/* Student / Visiting Selector */}
            {payerType === 'regular' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Select Student *
                  </label>
                  <select
                    value={selectedStudentId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedStudentId(nextId);
                      const stu = state.students.find((s) => s.id === nextId);
                      if (stu) {
                        const bal = Math.max(0, stu.totalFeeDue - stu.feePaid);
                        setFees({
                          admission: 0,
                          tuition: bal > 0 ? bal : 6250,
                          examination: 0,
                          clinicalPosting: 0,
                          university: 0,
                          miscellaneous: 0,
                        });
                      }
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-medium"
                  >
                    {state.students.map((stu) => (
                      <option key={stu.id} value={stu.id}>
                        {stu.name} ({stu.registerNo} — {stu.program})
                      </option>
                    ))}
                  </select>
                </div>
                {selectedStudent && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 flex flex-col justify-between">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Course &amp; Year:</span>
                      <strong>
                        {selectedStudent.program} • {selectedStudent.academicYear}
                      </strong>
                    </div>
                    <div className="flex justify-between mt-1">
                      <span className="text-slate-500">Current Fee Due:</span>
                      <strong className="text-amber-700">
                        {formatINR(
                          Math.max(0, selectedStudent.totalFeeDue - selectedStudent.feePaid),
                        )}
                      </strong>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Select Visiting College Batch *
                  </label>
                  <select
                    value={selectedVisitingId}
                    onChange={(e) => setSelectedVisitingId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-medium"
                  >
                    {state.visitingColleges.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.collegeName} ({v.studentCount} students)
                      </option>
                    ))}
                  </select>
                </div>
                {selectedVisiting && (
                  <div className="rounded-xl bg-teal-50/70 border border-teal-200 p-2.5">
                    <div className="font-bold text-[#0f2744]">
                      Ward: {selectedVisiting.assignedWard}
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      Lead: {selectedVisiting.leadStudentName} ({selectedVisiting.leadRegisterNo})
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 6 SGITO Fee Heads */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#0f2744]">
                  Particulars of Fees Collected (6 Heads)
                </span>
                {payerType === 'regular' && selectedStudent && (
                  <button
                    type="button"
                    onClick={() => handleLoadProgramTemplate(selectedStudent.program)}
                    className="text-[11px] font-semibold text-[#0d7377] hover:underline cursor-pointer"
                  >
                    Load full {selectedStudent.program} fee template
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {FEE_HEAD_CONFIG.map((head) => (
                  <div key={head.key}>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {formatBilingualText(head.label, state.language)}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={50}
                      value={fees[head.key]}
                      onChange={(e) =>
                        setFees((prev) => ({
                          ...prev,
                          [head.key]: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-1.5 font-semibold text-slate-900"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Total & Words Preview */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] text-slate-500">Total Amount (in words)</div>
                <div className="font-bold text-[#0f2744]">{amountWords}</div>
              </div>
              <div className="text-xl font-extrabold text-[#0d7377]">
                {formatINR(totalAmount)}
              </div>
            </div>

            {/* Payment Mode & UTR Guard */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Mode of Payment
                </label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                >
                  <option value="Online / UPI">Online / UPI</option>
                  <option value="Cash">Cash</option>
                  <option value="DD">DD</option>
                  <option value="POS / Card">POS / Card</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {paymentMode === 'Cash' ? 'Cash Reference (Optional)' : 'UTR / Reference No. *'}
                </label>
                <input
                  type="text"
                  disabled={paymentMode === 'Cash'}
                  value={paymentMode === 'Cash' ? '' : utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                  placeholder="12-digit UPI UTR"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Bank / Terminal
                </label>
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
            </div>

            {/* Real-time UTR Duplicate Guard Alert */}
            {duplicateReceipt && (
              <div
                role="alert"
                className="rounded-xl border border-rose-300 bg-rose-50 p-3 flex items-start gap-2.5 text-rose-800"
              >
                <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">
                    DUPLICATE UTR BLOCKED — Receipt Issuance Prevented
                  </div>
                  <p className="mt-0.5">
                    UTR <code>{duplicateReceipt.utrNumber}</code> is already recorded on active receipt{' '}
                    <strong>{duplicateReceipt.receiptNo}</strong> ({duplicateReceipt.studentName},{' '}
                    {formatINR(duplicateReceipt.totalAmount)}). Void the prior receipt with an audit
                    reason if re-entry is required.
                  </p>
                </div>
              </div>
            )}

            {!duplicateReceipt && !utrValidation.valid && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-amber-800 font-medium">
                {utrValidation.reason}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setPaymentMode('Online / UPI');
                  setUtrNumber('402918374612');
                }}
                className="text-[11px] font-semibold text-slate-500 hover:text-rose-700 underline cursor-pointer"
              >
                Test Duplicate Guard (Insert existing UTR 402918374612)
              </button>
              <button
                type="submit"
                disabled={!canIssue}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d7377] hover:bg-[#0b6164] disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-4 py-2.5 text-xs font-bold transition cursor-pointer shadow-xs"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Issue QR-Verified Digital Receipt</span>
              </button>
            </div>
          </form>

          {/* Right Live Preview / Last Issued Receipt Card */}
          <div className="xl:col-span-5 space-y-4">
            <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#0f2744]">
                  Live Bill Book Upgrade Preview
                </h3>
                <span className="rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[11px] font-bold text-teal-800">
                  {state.language === 'bilingual' ? 'EN + ಕನ್ನಡ PDF' : 'English PDF'}
                </span>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                <div className="text-[11px] font-bold text-slate-500">
                  All 7 SGITO Program Checkboxes Supported
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_PROGRAMS.map((p) => {
                    const active =
                      payerType === 'visiting'
                        ? p === 'Other College (Clinical Posting)'
                        : selectedStudent?.program === p;
                    return (
                      <span
                        key={p}
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold border ${
                          active
                            ? 'bg-[#0f2744] text-white border-[#0f2744]'
                            : 'bg-white text-slate-500 border-slate-200'
                        }`}
                      >
                        {active ? '✓ ' : ''}
                        {p}
                      </span>
                    );
                  })}
                </div>
              </div>

              {lastIssuedReceipt ? (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Receipt {lastIssuedReceipt.receiptNo} Issued!</span>
                  </div>
                  <div className="text-slate-700 space-y-0.5">
                    <div>
                      Candidate: <strong>{lastIssuedReceipt.studentName}</strong>
                    </div>
                    <div>
                      Amount: <strong>{formatINR(lastIssuedReceipt.totalAmount)}</strong> • Hash:{' '}
                      <code>{lastIssuedReceipt.verificationHash}</code>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(lastIssuedReceipt)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f2744] text-white px-3 py-1.5 font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download QR PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenVerifyQr(lastIssuedReceipt.verificationHash)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 px-3 py-1.5 font-semibold cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5 text-[#0d7377]" />
                      <span>Verify QR Hash</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 p-4 text-slate-500 space-y-1.5">
                  <div className="font-bold text-slate-700">Why this replaces the paper book:</div>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>Auto-calculates FY receipt sequence &amp; Indian Rupee words</li>
                    <li>Blocks duplicate 12-digit UTR submissions in real time</li>
                    <li>Logs Cashier Employee ID instead of bare first name</li>
                    <li>Generates downloadable QR-embedded vector PDFs</li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: RECEIPT LEDGER & AUDIT */}
      {activeTab === 'ledger' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white border border-slate-200 p-3.5 shadow-2xs">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="Search Receipt No., Student, Register No., UTR, or Visiting College..."
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                triggerCsvDownload(
                  buildDailyCollectionCsv(state.receipts),
                  'sgito-daily-collection-tally.csv',
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f2744] hover:bg-[#1a3a5f] text-white px-3.5 py-2 text-xs font-bold cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-teal-300" />
              <span>Export Tally CSV</span>
            </button>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-3.5 py-3 font-bold">Receipt No. &amp; Hash</th>
                    <th className="px-3.5 py-3 font-bold">Candidate &amp; Course</th>
                    <th className="px-3.5 py-3 font-bold">Amount</th>
                    <th className="px-3.5 py-3 font-bold">Mode / UTR</th>
                    <th className="px-3.5 py-3 font-bold">Status</th>
                    <th className="px-3.5 py-3 font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredReceipts.map((r) => (
                    <tr
                      key={r.id}
                      className={r.status === 'Voided' ? 'bg-rose-50/50' : 'hover:bg-slate-50'}
                    >
                      <td className="px-3.5 py-3">
                        <div className="font-bold text-[#0f2744]">{r.receiptNo}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {r.verificationHash}
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="font-semibold text-slate-900">{r.studentName}</div>
                        <div className="text-[11px] text-slate-500">
                          {r.program} • {r.registerNo}
                        </div>
                        {r.otherCollegeName && (
                          <div className="text-[11px] text-[#0d7377] font-medium">
                            {r.otherCollegeName}
                          </div>
                        )}
                      </td>
                      <td className="px-3.5 py-3 font-bold text-[#0f2744]">
                        {formatINR(r.totalAmount)}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="font-medium text-slate-800">{r.paymentMode}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {r.utrNumber || 'Cash Counter'}
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        {r.status === 'Voided' ? (
                          <div>
                            <span className="rounded-full bg-rose-100 text-rose-800 px-2 py-0.5 text-[10px] font-bold">
                              Voided
                            </span>
                            {r.voidReason && (
                              <div className="text-[10px] text-rose-700 mt-0.5 max-w-[180px] truncate">
                                {r.voidReason}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              r.reconciliationStatus === 'Verified'
                                ? 'bg-emerald-100 text-emerald-800'
                                : r.reconciliationStatus === 'Pending Bank Match'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {r.reconciliationStatus}
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(r)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 cursor-pointer"
                          >
                            <Download className="w-3 h-3 text-[#0d7377]" />
                            <span>PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenVerifyQr(r.verificationHash)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-teal-50 px-2 py-1 text-[11px] font-semibold text-[#0d7377] cursor-pointer"
                          >
                            <QrCode className="w-3 h-3" />
                            <span>QR</span>
                          </button>
                          {r.status === 'Issued' && (
                            <button
                              type="button"
                              onClick={() => setVoidTarget(r)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 cursor-pointer"
                            >
                              <Ban className="w-3 h-3" />
                              <span>Void</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: BANK CSV RECONCILIATION */}
      {activeTab === 'reconcile' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-2.5 text-xs">
              <Building className="w-5 h-5 text-[#0d7377]" />
              <div>
                <div className="font-bold text-[#0f2744]">
                  Simulated SBI NIMHANS Branch Statement Feed
                </div>
                <div className="text-slate-500">
                  Matches pending online UTR receipts against bank credit statement rows by normalized UTR &amp; exact rupee amount
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRunReconcile}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d7377] hover:bg-[#0b6164] text-white px-4 py-2 text-xs font-bold cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Run Auto-Reconcile</span>
            </button>
          </div>

          {reconcileBanner && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
              {reconcileBanner}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs space-y-3">
              <h3 className="text-xs font-bold text-[#0f2744] uppercase">
                Pending Bank Match Receipts ({pendingReceipts.length})
              </h3>
              {pendingReceipts.length === 0 ? (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-800 font-semibold">
                  All active online receipts are verified against bank credits!
                </div>
              ) : (
                <div className="space-y-2 text-xs">
                  {pendingReceipts.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-bold text-slate-900">
                          {r.receiptNo} — {r.studentName}
                        </div>
                        <div className="font-mono text-[11px] text-slate-600">
                          UTR: {r.utrNumber}
                        </div>
                      </div>
                      <div className="font-bold text-[#0f2744]">
                        {formatINR(r.totalAmount)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs space-y-3">
              <h3 className="text-xs font-bold text-[#0f2744] uppercase">
                SBI Bank Statement Credits ({state.bankStatement.length})
              </h3>
              <div className="space-y-2 text-xs">
                {state.bankStatement.map((row) => (
                  <div
                    key={row.id}
                    className={`rounded-xl border p-3 flex items-center justify-between ${
                      row.matchedReceiptId
                        ? 'border-emerald-200 bg-emerald-50/60'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-slate-900">{row.remitterLabel}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        UTR: {row.utrNumber} • {row.txnDateISO}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-[#0f2744]">{formatINR(row.amount)}</div>
                      <div className="text-[10px] font-bold text-emerald-700">
                        {row.matchedReceiptId ? 'Matched' : 'Unmatched'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Void Reason Modal */}
      {voidTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-rose-800">
              Void Receipt {voidTarget.receiptNo} (Immutable Audit Policy)
            </h3>
            <p className="text-slate-600">
              Receipts are never silently deleted. Voiding marks this receipt as{' '}
              <strong>VOIDED</strong>, adjusts student fee balance, and releases UTR{' '}
              <code>{voidTarget.utrNumber || 'N/A'}</code> for corrected re-entry.
            </p>
            <input
              type="text"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="Enter mandatory audit reason (e.g., Wrong fee head split)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleVoidConfirm}
                className="rounded-xl bg-rose-700 hover:bg-rose-800 text-white px-4 py-2 font-bold cursor-pointer"
              >
                Confirm Void
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
