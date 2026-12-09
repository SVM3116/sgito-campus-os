import {
  Languages,
  Menu,
  QrCode,
  RotateCcw,
  UserCheck,
  X,
} from 'lucide-react';
import { ROLE_METADATA, ROLE_ORDER, SGITO_INSTITUTION } from '../../data/sgitoConfig';
import { useCampus } from '../../store/CampusContext';

interface TopBarProps {
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
  onOpenVerifyQr: () => void;
  onOpenArchitect: () => void;
}

export function TopBar({
  mobileMenuOpen,
  onToggleMobileMenu,
  onOpenVerifyQr,
  onOpenArchitect,
}: TopBarProps) {
  const { state, dispatch } = useCampus();
  const currentRoleMeta = ROLE_METADATA[state.activeRole];

  return (
    <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-3 sm:px-5 py-2.5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left: Mobile toggle + Institutional identity */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onToggleMobileMenu}
            aria-label="Toggle navigation menu"
            className="lg:hidden inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          <div className="w-9 h-9 rounded-lg bg-[#0f2744] text-white flex items-center justify-center font-extrabold text-xs tracking-tight shrink-0 shadow-xs">
            SG
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-bold text-[#0f2744] truncate">
                {SGITO_INSTITUTION.shortName} Campus OS
              </h1>
              <span className="hidden sm:inline-flex items-center rounded-md bg-teal-50 border border-teal-200 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800">
                {SGITO_INSTITUTION.financialYear}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate">
              {state.language === 'bilingual'
                ? 'Sanjay Gandhi College of Nursing • ಸಂಜಯ ಗಾಂಧಿ ನರ್ಸಿಂಗ್ ಕಾಲೇಜು'
                : `${SGITO_INSTITUTION.nursingCollegeName} • RGUHS / INC / KNC`}
            </p>
          </div>
        </div>

        {/* Center: 5-Role Live Switcher */}
        <div className="order-3 xl:order-2 w-full xl:w-auto overflow-x-auto">
          <div
            role="group"
            aria-label="Campus Role Switcher"
            className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1 border border-slate-200 min-w-max"
          >
            {ROLE_ORDER.map((roleKey) => {
              const meta = ROLE_METADATA[roleKey];
              const active = state.activeRole === roleKey;
              return (
                <button
                  key={roleKey}
                  type="button"
                  onClick={() => dispatch({ type: 'SET_ROLE', role: roleKey })}
                  title={meta.description}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-[#0f2744] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                  }`}
                >
                  {meta.label.en}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Quick Action Controls */}
        <div className="order-2 xl:order-3 flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() =>
              dispatch({
                type: 'SET_LANGUAGE',
                language: state.language === 'en' ? 'bilingual' : 'en',
              })
            }
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              state.language === 'bilingual'
                ? 'bg-teal-50 border-teal-300 text-teal-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
            title="Toggle English / Bilingual Kannada Headers"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{state.language === 'bilingual' ? 'EN + ಕನ್ನಡ' : 'EN'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenVerifyQr}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-600 bg-[#0d7377] hover:bg-[#0b6164] px-2.5 py-1.5 text-xs font-semibold text-white transition cursor-pointer shadow-xs"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Verify QR</span>
          </button>

          <button
            type="button"
            onClick={onOpenArchitect}
            className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition cursor-pointer"
          >
            <UserCheck className="w-3.5 h-3.5 text-[#0d7377]" />
            <span>Architect</span>
          </button>

          <button
            type="button"
            onClick={() => dispatch({ type: 'RESET_DEMO' })}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition cursor-pointer"
            title="Reset all demo data to initial state"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset Demo</span>
          </button>
        </div>
      </div>

      {/* Subtle Active Persona Context Strip */}
      <div className="mt-2 pt-1.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>
          Active Persona:{' '}
          <strong className="text-slate-800">{currentRoleMeta.actorName}</strong> (
          <code className="text-teal-700 font-semibold">{currentRoleMeta.actorId}</code>)
        </span>
        <span className="hidden sm:inline truncate max-w-2xl">
          {currentRoleMeta.description}
        </span>
      </div>
    </header>
  );
}
