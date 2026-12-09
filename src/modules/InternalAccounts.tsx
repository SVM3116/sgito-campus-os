import { useState } from 'react';
import { ArrowRight, CheckCircle2, FileSpreadsheet, Plus } from 'lucide-react';
import { SGITO_INSTITUTION } from '../data/sgitoConfig';
import { useCampus } from '../store/CampusContext';
import type { InternalVoucher } from '../types/campus';
import { formatINR } from '../utils/inrWords';

export function InternalAccounts() {
  const { state, dispatch } = useCampus();
  const [type, setType] = useState<InternalVoucher['type']>('DC Bill');
  const [payee, setPayee] = useState('');
  const [head, setHead] = useState('Clinical & Skills Lab Consumables');
  const [amount, setAmount] = useState(5000);
  const [chequeNo, setChequeNo] = useState('');
  const [description, setDescription] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payee.trim() || amount <= 0) return;
    dispatch({
      type: 'CREATE_VOUCHER',
      payload: {
        type,
        payee,
        headOfAccount: head,
        amount,
        chequeNo: type === 'Cheque' ? chequeNo : undefined,
        description: description || `${type} expenditure for ${payee}`,
      },
    });
    setPayee('');
    setChequeNo('');
    setDescription('');
  };

  const sanctionedTotal = state.vouchers
    .filter((v) => v.status === 'Principal Sanctioned')
    .reduce((sum, v) => sum + v.amount, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0f2744]">
            6. Internal Accounts — DC Bills, Hand Vouchers &amp; Cheque Register
          </h2>
          <p className="text-xs text-slate-500">
            KREIS-inspired Karnataka institutional expenditure workflow ({SGITO_INSTITUTION.financialYear}) with 2-tier approval
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 px-3.5 py-2 text-xs shadow-2xs">
          Sanctioned Expenditure: <strong className="text-[#0d7377]">{formatINR(sanctionedTotal)}</strong>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-4 rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs space-y-3 text-xs h-fit"
        >
          <div className="flex items-center gap-2 font-bold text-sm text-[#0f2744]">
            <FileSpreadsheet className="w-4 h-4 text-[#0d7377]" />
            <span>Create New Voucher / DC Bill</span>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Document Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as InternalVoucher['type'])}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            >
              <option value="DC Bill">Detailed Contingency (DC) Bill</option>
              <option value="Hand Voucher">Hand Voucher</option>
              <option value="Cheque">Cheque Register Entry</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Payee / Vendor *</label>
            <input
              type="text"
              required
              value={payee}
              onChange={(e) => setPayee(e.target.value)}
              placeholder="e.g. MedEquip Diagnostics Bengaluru"
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Head of Account</label>
            <input
              type="text"
              value={head}
              onChange={(e) => setHead(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Amount (INR) *</label>
              <input
                type="number"
                min={1}
                required
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold"
              />
            </div>
            {type === 'Cheque' && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cheque No.</label>
                <input
                  type="text"
                  value={chequeNo}
                  onChange={(e) => setChequeNo(e.target.value)}
                  placeholder="SBI-558290"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Purpose / Particulars</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description for audit trail..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0d7377] text-white py-2 font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Submit FY 2026-27 Entry</span>
          </button>
        </form>

        <div className="xl:col-span-8 space-y-3">
          {state.vouchers.map((v) => (
            <div
              key={v.id}
              className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="space-y-1 max-w-xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-[#0f2744] text-sm">{v.voucherNo}</span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                    {v.type}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      v.status === 'Principal Sanctioned'
                        ? 'bg-emerald-100 text-emerald-800'
                        : v.status === 'Accounts Verified'
                          ? 'bg-sky-100 text-sky-800'
                          : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {v.status}
                  </span>
                </div>
                <div className="font-semibold text-slate-900">
                  {v.payee} — {v.headOfAccount}
                </div>
                <p className="text-slate-600">{v.description}</p>
                <div className="text-[11px] text-slate-400">
                  Date: {v.dateISO} {v.chequeNo ? `• Cheque: ${v.chequeNo}` : ''}
                </div>
              </div>

              <div className="text-right space-y-2">
                <div className="text-base font-extrabold text-[#0f2744]">
                  {formatINR(v.amount)}
                </div>
                {v.status !== 'Principal Sanctioned' ? (
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({ type: 'ADVANCE_VOUCHER_STATUS', voucherId: v.id })
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0f2744] hover:bg-[#1a3a5f] text-white px-3 py-1.5 font-bold cursor-pointer"
                  >
                    <span>
                      {v.status === 'Submitted' ? 'Verify (Accounts)' : 'Sanction (Principal)'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Sanctioned</span>
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
