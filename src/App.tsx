import { useState } from 'react';
import { PrototypeBanner } from './components/layout/PrototypeBanner';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { ArchitectDrawer } from './components/modals/ArchitectDrawer';
import { VerifyQrModal } from './components/modals/VerifyQrModal';
import { AdmissionsStudents } from './modules/AdmissionsStudents';
import { AttendanceExams } from './modules/AttendanceExams';
import { ClinicalPostings } from './modules/ClinicalPostings';
import { CommandCenter } from './modules/CommandCenter';
import { FeesReceipts } from './modules/FeesReceipts';
import { HostelLibraryLab } from './modules/HostelLibraryLab';
import { InspectionCompliance } from './modules/InspectionCompliance';
import { InternalAccounts } from './modules/InternalAccounts';
import { CampusProvider, useCampus } from './store/CampusContext';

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
    <CampusProvider>
      <CampusShell />
    </CampusProvider>
  );
}
