import {
  Activity,
  Award,
  Building2,
  ClipboardCheck,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  Lock,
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

const STUDENT_MODULE_OVERRIDES: Partial<Record<ModuleId, { en: string; kn: string }>> = {
  'command-center': { en: 'My Student Dashboard', kn: 'ನನ್ನ ವಿದ್ಯಾರ್ಥಿ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' },
  fees: { en: 'My Fee Receipts', kn: 'ನನ್ನ ಶುಲ್ಕ ರಸೀದಿಗಳು' },
  clinical: { en: 'My Clinical Logbook', kn: 'ನನ್ನ ಕ್ಲಿನಿಕಲ್ ಲಾಗ್‌ಬುಕ್' },
  attendance: { en: 'My Attendance & Hall Ticket', kn: 'ನನ್ನ ಹಾಜರಾತಿ ಮತ್ತು ಪ್ರವೇಶ ಪತ್ರ' },
  hostel: { en: 'My Hostel Pass & Library', kn: 'ನನ್ನ ಹಾಸ್ಟೆಲ್ ಪಾಸ್ ಮತ್ತು ಗ್ರಂಥಾಲಯ' },
  compliance: { en: 'Student Grievance Cell', kn: 'ವಿದ್ಯಾರ್ಥಿ ಕುಂದುಕೊರತೆ ಘಟಕ' },
};

const VISITING_MODULE_OVERRIDES: Partial<Record<ModuleId, { en: string; kn: string }>> = {
  'command-center': { en: 'Visiting Batch Home', kn: 'ಭೇಟಿ ಬ್ಯಾಚ್ ಮುಖಪುಟ' },
  fees: { en: 'My Posting Fee Receipt', kn: 'ನನ್ನ ಪೋಸ್ಟಿಂಗ್ ಶುಲ್ಕ ರಸೀದಿ' },
  clinical: { en: 'Clinical Posting & Certificate', kn: 'ಕ್ಲಿನಿಕಲ್ ಪೋಸ್ಟಿಂಗ್ ಪ್ರಮಾಣಪತ್ರ' },
};

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const { state, dispatch } = useCampus();
  const roleMeta = ROLE_METADATA[state.activeRole];
  const isStudentOrVisiting =
    state.activeRole === 'student' || state.activeRole === 'visiting';

  const pendingBankMatches = state.receipts.filter(
    (r) => r.status === 'Issued' && r.reconciliationStatus === 'Pending Bank Match',
  ).length;
  const pendingLogs = state.clinicalLogs.filter((l) => l.status === 'Pending').length;
  const pendingOutpasses = state.outpasses.filter((o) => o.status === 'Pending').length;
  const openGrievances = state.grievances.filter((g) => g.status === 'Open').length;

  const badgeByModule: Partial<Record<ModuleId, number>> = isStudentOrVisiting
    ? {}
    : {
        fees: pendingBankMatches,
        clinical: pendingLogs,
        hostel: pendingOutpasses,
        compliance: openGrievances,
      };

  const visibleNavItems = MODULE_NAV_ITEMS.filter((item) =>
    roleMeta.relevantModules.includes(item.id),
  );

  const getDisplayLabel = (item: (typeof MODULE_NAV_ITEMS)[number]) => {
    if (state.activeRole === 'student' && STUDENT_MODULE_OVERRIDES[item.id]) {
      return formatBilingualText(STUDENT_MODULE_OVERRIDES[item.id]!, state.language);
    }
    if (state.activeRole === 'visiting' && VISITING_MODULE_OVERRIDES[item.id]) {
      return formatBilingualText(VISITING_MODULE_OVERRIDES[item.id]!, state.language);
    }
    return `${item.number}. ${formatBilingualText(item.label, state.language)}`;
  };

  const navContent = (
    <div className="flex flex-col h-full justify-between p-3">
      <div>
        <div className="px-2.5 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          {state.activeRole === 'principal'
            ? 'All 8 Campus OS Modules'
            : `${roleMeta.shortLabel} Workspace (${visibleNavItems.length})`}
        </div>
        <nav aria-label="Campus OS Modules" className="space-y-1">
          {visibleNavItems.map((item) => {
            const Icon = MODULE_ICONS[item.id];
            const isActive = state.activeModule === item.id;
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
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-teal-300' : 'text-[#0d7377]'
                    }`}
                  />
                  <span className="truncate">{getDisplayLabel(item)}</span>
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

      {/* Bottom Data Residency & RBAC Scope Card */}
      <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-600 space-y-1.5">
        <div className="flex items-center gap-1.5 font-bold text-[#0f2744]">
          {isStudentOrVisiting ? (
            <Lock className="w-3.5 h-3.5 text-[#0d7377]" />
          ) : (
            <Award className="w-3.5 h-3.5 text-[#0d7377]" />
          )}
          <span>{isStudentOrVisiting ? 'Row-Level RBAC Active' : 'Audit-Grade Ledger'}</span>
        </div>
        <p className="leading-relaxed">
          {isStudentOrVisiting
            ? `Isolated to ${roleMeta.actorId}. Institutional finances & other students' records are hidden.`
            : `${state.auditLog.length} immutable events recorded in session. Zero silent deletions.`}
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="no-print hidden lg:block w-68 shrink-0 bg-white border-r border-slate-200 min-h-[calc(100vh-110px)]">
        {navContent}
      </aside>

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
