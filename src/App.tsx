import { Component, type ErrorInfo, type ReactNode, useState } from 'react';
import { PrototypeBanner } from './components/layout/PrototypeBanner';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { ArchitectDrawer } from './components/modals/ArchitectDrawer';
import { VerifyQrModal } from './components/modals/VerifyQrModal';
import { STORAGE_KEY } from './data/sgitoConfig';
import { AdmissionsStudents } from './modules/AdmissionsStudents';
import { AttendanceExams } from './modules/AttendanceExams';
import { ClinicalPostings } from './modules/ClinicalPostings';
import { CommandCenter } from './modules/CommandCenter';
import { FeesReceipts } from './modules/FeesReceipts';
import { HostelLibraryLab } from './modules/HostelLibraryLab';
import { InspectionCompliance } from './modules/InspectionCompliance';
import { InternalAccounts } from './modules/InternalAccounts';
import { CampusProvider, useCampus } from './store/CampusContext';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class CampusErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('CampusOS render error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#f4f7fa] p-6">
          <div className="max-w-md w-full rounded-2xl bg-white border border-rose-200 p-6 shadow-md space-y-3 text-center">
            <h1 className="text-base font-bold text-[#0f2744]">
              SGITO Campus OS — Session Recovery
            </h1>
            <p className="text-xs text-slate-600">
              A rendering mismatch occurred ({this.state.message || 'Unknown error'}). Click below
              to reset cached demo state cleanly.
            </p>
            <button
              type="button"
              onClick={() => {
                try {
                  window.localStorage.removeItem(STORAGE_KEY);
                } catch {
                  // ignore
                }
                window.location.reload();
              }}
              className="rounded-xl bg-[#0d7377] hover:bg-[#0b6164] text-white px-4 py-2 text-xs font-bold cursor-pointer"
            >
              Reset Demo State &amp; Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function CampusShell() {
  const { state } = useCampus();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [verifyInitialQuery, setVerifyInitialQuery] = useState('');
  const [architectOpen, setArchitectOpen] = useState(false);

  const openVerifyQr = (initialQuery = '') => {
    setVerifyInitialQuery(initialQuery);
    setVerifyModalOpen(true);
  };

  const renderModule = () => {
    switch (state.activeModule) {
      case 'command-center':
        return <CommandCenter onOpenVerifyQr={openVerifyQr} />;
      case 'admissions':
        return <AdmissionsStudents />;
      case 'fees':
        return <FeesReceipts onOpenVerifyQr={openVerifyQr} />;
      case 'clinical':
        return <ClinicalPostings />;
      case 'attendance':
        return <AttendanceExams />;
      case 'accounts':
        return <InternalAccounts />;
      case 'hostel':
        return <HostelLibraryLab />;
      case 'compliance':
        return <InspectionCompliance />;
      default:
        return <CommandCenter onOpenVerifyQr={openVerifyQr} />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f7fa] text-slate-900 overflow-x-hidden">
      <PrototypeBanner onOpenArchitect={() => setArchitectOpen(true)} />
      <TopBar
        mobileMenuOpen={mobileMenuOpen}
        onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)}
        onOpenVerifyQr={() => openVerifyQr('')}
        onOpenArchitect={() => setArchitectOpen(true)}
      />

      <div className="flex flex-1 min-w-0">
        <Sidebar
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />
        <main className="flex-1 min-w-0 p-4 sm:p-6 max-w-7xl mx-auto w-full">
          {renderModule()}
        </main>
      </div>

      <VerifyQrModal
        key={`${verifyModalOpen}-${verifyInitialQuery}`}
        isOpen={verifyModalOpen}
        initialQuery={verifyInitialQuery}
        onClose={() => setVerifyModalOpen(false)}
      />
      <ArchitectDrawer
        isOpen={architectOpen}
        onClose={() => setArchitectOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <CampusErrorBoundary>
      <CampusProvider>
        <CampusShell />
      </CampusProvider>
    </CampusErrorBoundary>
  );
}
