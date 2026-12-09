import {
  Cloud,
  ExternalLink,
  Github,
  GraduationCap,
  Linkedin,
  Mail,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ARCHITECT_DOSSIER } from '../../data/sgitoConfig';

interface ArchitectDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ArchitectDrawer({ isOpen, onClose }: ArchitectDrawerProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={onClose} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Architect Profile and SGITO Rollout Roadmap"
        className="relative z-10 w-full max-w-xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="bg-[#0f2744] text-white px-5 py-4 flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center rounded-full bg-teal-500/20 border border-teal-400/40 px-2.5 py-0.5 text-[11px] font-semibold text-teal-200 mb-1.5">
              Systems Architect &amp; Pilot Proposal
            </span>
            <h2 className="text-lg font-bold">{ARCHITECT_DOSSIER.name}</h2>
            <p className="text-xs text-slate-300 mt-0.5">{ARCHITECT_DOSSIER.tagline}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Architect Drawer"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6 text-xs text-slate-700">
          {/* Quick Contact Links */}
          <div className="flex flex-wrap gap-2">
            <a
              href={ARCHITECT_DOSSIER.contact.portfolioUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0d7377] hover:bg-[#0b6164] text-white font-semibold px-3 py-1.5 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>manojkumarv-dev.vercel.app</span>
            </a>
            <a
              href={`mailto:${ARCHITECT_DOSSIER.contact.email}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold px-3 py-1.5"
            >
              <Mail className="w-3.5 h-3.5 text-[#0d7377]" />
              <span>{ARCHITECT_DOSSIER.contact.email}</span>
            </a>
            <a
              href={ARCHITECT_DOSSIER.contact.phoneHref}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold px-3 py-1.5"
            >
              <Phone className="w-3.5 h-3.5 text-[#0d7377]" />
              <span>{ARCHITECT_DOSSIER.contact.phoneDisplay}</span>
            </a>
            <a
              href={ARCHITECT_DOSSIER.contact.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold px-3 py-1.5"
            >
              <Github className="w-3.5 h-3.5" />
              <span>GitHub</span>
            </a>
            <a
              href={ARCHITECT_DOSSIER.contact.linkedinUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold px-3 py-1.5"
            >
              <Linkedin className="w-3.5 h-3.5 text-sky-700" />
              <span>LinkedIn</span>
            </a>
          </div>

          {/* Education */}
          <section className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-[#0f2744] text-xs">
              <GraduationCap className="w-4 h-4 text-[#0d7377]" />
              <span>Academic Background</span>
            </div>
            <p className="font-semibold text-slate-900">
              {ARCHITECT_DOSSIER.education.current.institution}
            </p>
            <p>
              {ARCHITECT_DOSSIER.education.current.degree} • CGPA:{' '}
              <strong>{ARCHITECT_DOSSIER.education.current.cgpa}</strong> • Graduating{' '}
              {ARCHITECT_DOSSIER.education.current.graduationYear}
            </p>
          </section>

          {/* Proven Karnataka GovTech & Financial SaaS Track Record */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-bold text-[#0f2744]">
              Proven Karnataka GovTech &amp; Financial Systems
            </h3>
            <div className="space-y-2.5">
              {ARCHITECT_DOSSIER.projects.map((proj) => (
                <div
                  key={proj.name}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-bold text-slate-900 text-sm">{proj.name}</h4>
                    <span className="rounded-full bg-teal-50 border border-teal-200 px-2 py-0.5 text-[10px] font-bold text-teal-800 shrink-0">
                      {proj.badge}
                    </span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">{proj.summary}</p>
                  <p className="text-[11px] text-slate-500">{proj.credits}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] font-medium text-slate-500">
                      Infra: {proj.infrastructure}
                    </span>
                    <a
                      href={proj.liveUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0d7377] hover:underline"
                    >
                      <span>Live Deployment</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 3-Phase SGITO Rollout Roadmap */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-bold text-[#0f2744]">
              Proposed 3-Phase SGITO Rollout Roadmap
            </h3>
            <div className="space-y-2.5">
              {ARCHITECT_DOSSIER.sgitoRoadmap.map((item) => (
                <div
                  key={item.phase}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0d7377]">{item.phase}</span>
                    <span className="font-bold text-slate-900">{item.title}</span>
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                    {item.deliverables.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          {/* Sovereignty & Data Residency */}
          <section className="rounded-xl border border-teal-200 bg-teal-50/60 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-bold text-[#0f2744]">
                <ShieldCheck className="w-4 h-4 text-[#0d7377]" />
                <span>Data Sovereignty &amp; Security Guarantees</span>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-800">
                <Cloud className="w-3.5 h-3.5" />
                {ARCHITECT_DOSSIER.sovereignty.cloudRegion}
              </span>
            </div>
            <ul className="list-disc pl-4 space-y-1 text-slate-700">
              {ARCHITECT_DOSSIER.sovereignty.guarantees.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
          </section>
        </div>
      </aside>
    </div>
  );
}
