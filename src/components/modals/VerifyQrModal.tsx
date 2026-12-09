import { useState } from 'react';
import { CheckCircle2, QrCode, Search, ShieldAlert, X, XCircle } from 'lucide-react';
import { useCampus } from '../../store/CampusContext';
import { formatINR } from '../../utils/inrWords';

interface VerifyQrModalProps {
  isOpen: boolean;
  initialQuery?: string;
  onClose: () => void;
}

export function VerifyQrModal({
  isOpen,
  initialQuery = '',
  onClose,
}: VerifyQrModalProps) {
  const { state } = useCampus();
  const [query, setQuery] = useState(initialQuery);

  if (!isOpen) return null;

  const trimmed = query.trim();
  let searchToken = trimmed;
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as { receiptNo?: string; hash?: string };
      searchToken = parsed.hash || parsed.receiptNo || trimmed;
    } catch {
      searchToken = trimmed;
    }
  }

  const matchedReceipt = searchToken
    ? state.receipts.find(
        (r) =>
          r.receiptNo.toLowerCase() === searchToken.toLowerCase() ||
          r.verificationHash.toLowerCase() === searchToken.toLowerCase() ||
          (r.utrNumber && r.utrNumber.toLowerCase() === searchToken.toLowerCase()),
      )
    : undefined;

  const quickPickReceipts =
    state.activeRole === 'student'
      ? state.receipts.filter((r) => r.studentId === state.activeStudentId)
      : state.activeRole === 'visiting'
        ? state.receipts.filter((r) => r.studentId === state.activeVisitingId)
        : state.receipts.slice(0, 5);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="verify-qr-title"
        className="w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
      >
        <div className="bg-[#0f2744] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-5 h-5 text-teal-300" />
            <div>
              <h2 id="verify-qr-title" className="text-sm sm:text-base font-bold">
                QR &amp; Hash Receipt Authenticity Verifier
              </h2>
              <p className="text-[11px] text-slate-300">
                Simulate scanning a printed SGITO digital receipt QR or paste Receipt No. / Hash
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close verifier"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Enter Receipt No (SGITO/2026-27/1141) or Hash (SGITO-HSH-...)"
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-[#0d7377]"
              />
            </div>
          </div>

          {/* Quick Pick Chips */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-500">
              Quick-test from live ledger:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {quickPickReceipts.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setQuery(r.verificationHash)}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition cursor-pointer ${
                    r.status === 'Voided'
                      ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-teal-50 hover:border-teal-200'
                  }`}
                >
                  {r.receiptNo} ({r.verificationHash})
                </button>
              ))}
            </div>
          </div>

          {/* Result Card */}
          {!trimmed ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
              Select a receipt chip above or enter a Receipt No., UTR, or QR Verification Hash to inspect authenticity.
            </div>
          ) : matchedReceipt ? (
            <div
              className={`rounded-xl border p-4 space-y-3 ${
                matchedReceipt.status === 'Voided'
                  ? 'border-rose-300 bg-rose-50'
                  : 'border-emerald-300 bg-emerald-50/70'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  {matchedReceipt.status === 'Voided' ? (
                    <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  )}
                  <div>
                    <div
                      className={`text-sm font-bold ${
                        matchedReceipt.status === 'Voided'
                          ? 'text-rose-800'
                          : 'text-emerald-800'
                      }`}
                    >
                      {matchedReceipt.status === 'Voided'
                        ? 'VOIDED RECEIPT — DO NOT ACCEPT AS VALID PAYMENT'
                        : 'AUTHENTIC DIGITAL RECEIPT VERIFIED'}
                    </div>
                    <div className="text-xs text-slate-600">
                      Hash: <code>{matchedReceipt.verificationHash}</code>
                    </div>
                  </div>
                </div>
                <span className="rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-xs font-bold text-[#0f2744]">
                  {formatINR(matchedReceipt.totalAmount)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-white/80 rounded-lg p-3 border border-slate-200/80">
                <div>
                  <span className="text-slate-500">Receipt No:</span>{' '}
                  <strong className="text-slate-900">{matchedReceipt.receiptNo}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Date:</span>{' '}
                  <strong className="text-slate-900">{matchedReceipt.dateISO.slice(0, 10)}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Candidate:</span>{' '}
                  <strong className="text-slate-900">{matchedReceipt.studentName}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Program:</span>{' '}
                  <strong className="text-slate-900">{matchedReceipt.program}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Payment Mode:</span>{' '}
                  <strong className="text-slate-900">{matchedReceipt.paymentMode}</strong>
                </div>
                <div>
                  <span className="text-slate-500">UTR / Ref:</span>{' '}
                  <strong className="text-slate-900">
                    {matchedReceipt.utrNumber || 'Cash Counter'}
                  </strong>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500">Issued By:</span>{' '}
                  <strong className="text-slate-900">
                    {matchedReceipt.receivedByName} ({matchedReceipt.receivedByEmpId})
                  </strong>{' '}
                  • Reconciliation: <strong>{matchedReceipt.reconciliationStatus}</strong>
                </div>
                {matchedReceipt.voidReason && (
                  <div className="col-span-2 text-rose-700 font-semibold">
                    Void Reason: {matchedReceipt.voidReason}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 flex items-center gap-3 text-rose-800 text-xs">
              <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
              <div>
                <strong>NOT FOUND / UNVERIFIED:</strong> No receipt matches &ldquo;{searchToken}&rdquo; in the SGITO immutable ledger.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
