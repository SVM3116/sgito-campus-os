import { ShieldAlert, Sparkles } from 'lucide-react';
import { PROTOTYPE_DISCLAIMER } from '../../data/sgitoConfig';

interface PrototypeBannerProps {
  onOpenArchitect: () => void;
}

export function PrototypeBanner({ onOpenArchitect }: PrototypeBannerProps) {
  return (
    <div className="no-print bg-[#0f2744] text-slate-100 border-b border-slate-700/60 px-3 sm:px-5 py-1.5 text-xs flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 font-medium tracking-wide">
        <ShieldAlert className="w-3.5 h-3.5 text-teal-300 shrink-0" />
        <span className="text-slate-100">{PROTOTYPE_DISCLAIMER}</span>
      </div>
      <button
        type="button"
        onClick={onOpenArchitect}
        className="inline-flex items-center gap-1.5 rounded-full bg-teal-600/30 hover:bg-teal-600/50 border border-teal-400/40 px-2.5 py-0.5 text-[11px] font-semibold text-teal-100 transition cursor-pointer"
      >
        <Sparkles className="w-3 h-3" />
        <span>Architect &amp; Rollout Plan</span>
      </button>
    </div>
  );
}
