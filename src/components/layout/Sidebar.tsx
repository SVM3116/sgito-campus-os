import {
  Activity,
  Award,
  Building2,
  ClipboardCheck,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  ReceiptIndianRupee,
  ShieldCheck,
} from 'lucide-react';
import {
  MODULE_NAV_ITEMS,
  ROLE_METADATA,
  formatBilingualText,
} from '../../data/sgitoConfig';
import { useCampus } from '../../store/CampusContext';
import type { ModuleId } from '../../types/campus';

const MODULE_ICONS: Record<ModuleId, React.ComponentType<{ className?: string }>> = {
  'command-center': LayoutDashboard,
  admissions: GraduationCap,
  fees: ReceiptIndianRupee,
  clinical: Activity,
  attendance: ClipboardCheck,
  accounts: FileSpreadsheet,
  hostel: Building2,
  compliance: ShieldCheck,
};

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const { state, dispatch } = useCampus();
  const roleMeta = ROLE_METADATA[state.activeRole];

  const pendingBankMatches = state.receipts.filter(
    (r) => r.status === 'Issued' && r.reconciliationStatus === 'Pending Bank Match',
  ).length;
  const pendingLogs = state.clinicalLogs.filter((l) => l.status === 'Pending').length;
  const pendingOutpasses = state.outpasses.filter((o) => o.status === 'Pending').length;
  const openGrievances = state.grievances.filter((g) => g.status === 'Open').length;

  const badgeByModule: Partial<Record<ModuleId, number>> = {
    fees: pendingBankMatches,
    clinical: pendingLogs,
    hostel: pendingOutpasses,
    compliance: openGrievances,
  };

  const navContent = (
    <div className="flex flex-col h-full justify-between p-3">
      <div>
        <div className="px-2.5 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          8 Campus OS Modules
        </div>
        <nav aria-label="Campus OS Modules" className="space-y-1">
          {MODULE_NAV_ITEMS.map((item) => {
            const Icon = MODULE_ICONS[item.id];
            const isActive = state.activeModule === item.id;
            const isRoleFocus = roleMeta.relevantModules.includes(item.id);
            const badge = badgeByModule[item.id] ?? 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  dispatch({ type: 'SET_ACTIVE_MODULE', moduleId: item.id });
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition cursor-pointer ${
                  isActive
                    ? 'bg-[#0f2744] text-white shadow-xs'
                    : isRoleFocus
                      ? 'text-slate-700 hover:bg-slate-100'
                      : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-teal-300' : isRoleFocus ? 'text-[#0d7377]' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">
                    {item.number}. {formatBilingualText(item.label, state.language)}
                  </span>
                </span>
                {badge > 0 && (
                  <span
                    className={`shrink-0 inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      isActive
                        ? 'bg-teal-400 text-[#0f2744]'
                        : 'bg-amber-100 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Data Residency & Audit Summary Card */}
      <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-600 space-y-1.5">
        <div className="flex items-center gap-1.5 font-bold text-[#0f2744]">
          <Award className="w-3.5 h-3.5 text-[#0d7377]" />
          <span>Audit-Grade Ledger</span>
        </div>
        <p className="leading-relaxed">
          {state.auditLog.length} immutable events recorded in browser session. Zero silent deletions.
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block w-68 shrink-0 bg-white border-r border-slate-200 min-h-[calc(100vh-110px)]">
        {navContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-50 w-72 max-w-[85vw] bg-white h-full shadow-2xl overflow-y-auto">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
