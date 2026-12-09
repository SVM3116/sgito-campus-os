import type {
  FeeBreakdown,
  LanguageMode,
  ModuleId,
  ProgramCode,
  RegularProgramCode,
  RoleType,
  WardName,
} from '../types/campus';

export const STORAGE_KEY = 'sgito_campus_os_v1' as const;

export const PROTOTYPE_DISCLAIMER =
  'CONCEPTUAL ACADEMIC PROTOTYPE — Engineered by Manoj Kumar V (VTU) • Anonymized Sample Data Only' as const;

export interface BilingualText {
  readonly en: string;
  readonly kn: string;
}

export function formatBilingualText(text: BilingualText, lang: LanguageMode): string {
  return lang === 'bilingual' ? `${text.en} • ${text.kn}` : text.en;
}

export const SGITO_INSTITUTION = {
  instituteName: 'Sanjay Gandhi Institute of Trauma and Orthopaedics (SGITO)',
  shortName: 'SGITO',
  nursingCollegeName: 'Sanjay Gandhi College of Nursing',
  foundedYear: 1984,
  governanceType: 'Government of Karnataka Autonomous Institution',
  address: '1st Block, Byrasandra, Jayanagar East, Bengaluru – 560011 (Behind NIMHANS)',
  city: 'Bengaluru',
  state: 'Karnataka',
  pinCode: '560011',
  helpline: '080-26564516',
  website: 'https://sgito.org',
  affiliations: ['RGUHS', 'INC', 'KNC'] as const,
  affiliationSubtitle:
    'Government of Karnataka Autonomous Institution • Affiliated to RGUHS, INC & KNC',
  financialYear: 'FY 2026-27',
  receiptPrefix: 'SGITO/2026-27/',
  bankBranch: 'SBI NIMHANS Branch',
  storageKey: STORAGE_KEY,
  prototypeDisclaimer: PROTOTYPE_DISCLAIMER,
  prototypeWatermark: 'Conceptual Academic Prototype — Sample Data Only',
} as const;

export interface CourseConfig {
  readonly code: RegularProgramCode;
  readonly fullName: string;
  readonly duration: string;
  readonly sanctionedIntake: number;
  readonly academicYears: readonly string[];
  readonly regulatoryBody: string;
  readonly defaultFees: FeeBreakdown;
}

export const REGULAR_PROGRAMS: readonly RegularProgramCode[] = [
  'B.Sc. Nursing',
  'B.Sc. AHSc',
  'BPT',
  'MPT',
  'M.S Ortho',
  'Fellowship',
] as const;

export const ALL_PROGRAMS: readonly ProgramCode[] = [
  ...REGULAR_PROGRAMS,
  'Other College (Clinical Posting)',
] as const;

export const COURSE_CONFIGS: readonly CourseConfig[] = [
  {
    code: 'B.Sc. Nursing',
    fullName: 'Bachelor of Science in Nursing',
    duration: '4 Years',
    sanctionedIntake: 60,
    academicYears: ['1st Year', '2nd Year', '3rd Year', '4th Year'],
    regulatoryBody: 'RGUHS / INC / KNC',
    defaultFees: {
      admission: 2500,
      tuition: 28000,
      examination: 3500,
      clinicalPosting: 4500,
      university: 4500,
      miscellaneous: 2000,
    },
  },
  {
    code: 'B.Sc. AHSc',
    fullName: 'B.Sc. Allied Health Sciences (MIT / OT / Anaesthesia / MLT)',
    duration: '3 Years + 1 Year Internship',
    sanctionedIntake: 40,
    academicYears: ['1st Year', '2nd Year', '3rd Year', 'Internship'],
    regulatoryBody: 'RGUHS',
    defaultFees: {
      admission: 2500,
      tuition: 24000,
      examination: 3000,
      clinicalPosting: 4000,
      university: 4000,
      miscellaneous: 1500,
    },
  },
  {
    code: 'BPT',
    fullName: 'Bachelor of Physiotherapy',
    duration: '4.5 Years (incl. Internship)',
    sanctionedIntake: 40,
    academicYears: ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Internship'],
    regulatoryBody: 'RGUHS / IAP',
    defaultFees: {
      admission: 2500,
      tuition: 30000,
      examination: 3500,
      clinicalPosting: 4500,
      university: 4500,
      miscellaneous: 2000,
    },
  },
  {
    code: 'MPT',
    fullName: 'Master of Physiotherapy',
    duration: '2 Years',
    sanctionedIntake: 8,
    academicYears: ['PG Yr 1', 'PG Yr 2'],
    regulatoryBody: 'RGUHS',
    defaultFees: {
      admission: 5000,
      tuition: 48000,
      examination: 4500,
      clinicalPosting: 6000,
      university: 6500,
      miscellaneous: 2500,
    },
  },
  {
    code: 'M.S Ortho',
    fullName: 'Master of Surgery in Orthopaedics',
    duration: '3 Years',
    sanctionedIntake: 10,
    academicYears: ['PG Yr 1', 'PG Yr 2', 'PG Yr 3'],
    regulatoryBody: 'RGUHS / NMC',
    defaultFees: {
      admission: 5000,
      tuition: 65000,
      examination: 6000,
      clinicalPosting: 8000,
      university: 8500,
      miscellaneous: 2500,
    },
  },
  {
    code: 'Fellowship',
    fullName: 'Post-Doctoral Trauma, Spine & Arthroplasty Fellowships',
    duration: '1 Year',
    sanctionedIntake: 14,
    academicYears: ['Fellowship'],
    regulatoryBody: 'RGUHS / SGITO Academic Board',
    defaultFees: {
      admission: 5000,
      tuition: 40000,
      examination: 4000,
      clinicalPosting: 7500,
      university: 5000,
      miscellaneous: 2500,
    },
  },
] as const;

export const CLINICAL_POSTING_FEE_DEFAULT: FeeBreakdown = {
  admission: 0,
  tuition: 0,
  examination: 0,
  clinicalPosting: 6250,
  university: 0,
  miscellaneous: 0,
};

export const PROGRAM_FEE_TEMPLATES: Record<ProgramCode, FeeBreakdown> = {
  'B.Sc. Nursing': COURSE_CONFIGS[0].defaultFees,
  'B.Sc. AHSc': COURSE_CONFIGS[1].defaultFees,
  BPT: COURSE_CONFIGS[2].defaultFees,
  MPT: COURSE_CONFIGS[3].defaultFees,
  'M.S Ortho': COURSE_CONFIGS[4].defaultFees,
  Fellowship: COURSE_CONFIGS[5].defaultFees,
  'Other College (Clinical Posting)': CLINICAL_POSTING_FEE_DEFAULT,
};

export const HOSPITAL_WARDS: readonly WardName[] = [
  'Trauma & Emergency',
  'Orthopaedics Ward A',
  'Orthopaedics Ward B',
  'Surgical ICU',
  'Operation Theatre (OT)',
  'Physiotherapy & Rehab',
  'Community Health',
] as const;

export interface WardMeta {
  readonly code: string;
  readonly knLabel: string;
  readonly bedCapacity: number;
  readonly leadEmpId: string;
}

export const WARD_METADATA: Record<WardName, WardMeta> = {
  'Trauma & Emergency': {
    code: 'WARD-TRM',
    knLabel: 'ಆಘಾತ ಮತ್ತು ತುರ್ತು ವಿಭಾಗ',
    bedCapacity: 40,
    leadEmpId: 'EMP-SGITO-09',
  },
  'Orthopaedics Ward A': {
    code: 'WARD-ORA',
    knLabel: 'ಅಸ್ಥಿಪಂಜರ ವಾರ್ಡ್ ಎ',
    bedCapacity: 50,
    leadEmpId: 'EMP-SGITO-09',
  },
  'Orthopaedics Ward B': {
    code: 'WARD-ORB',
    knLabel: 'ಅಸ್ಥಿಪಂಜರ ವಾರ್ಡ್ ಬಿ',
    bedCapacity: 50,
    leadEmpId: 'EMP-SGITO-09',
  },
  'Surgical ICU': {
    code: 'WARD-SICU',
    knLabel: 'ಶಸ್ತ್ರಚಿಕಿತ್ಸಾ ತೀವ್ರ ನಿಗಾ ಘಟಕ (ICU)',
    bedCapacity: 24,
    leadEmpId: 'EMP-SGITO-09',
  },
  'Operation Theatre (OT)': {
    code: 'WARD-OT',
    knLabel: 'ಶಸ್ತ್ರಚಿಕಿತ್ಸಾ ಕೊಠಡಿ (OT)',
    bedCapacity: 10,
    leadEmpId: 'EMP-SGITO-09',
  },
  'Physiotherapy & Rehab': {
    code: 'WARD-PT',
    knLabel: 'ಫಿಸಿಯೋಥೆರಪಿ ಮತ್ತು ಪುನರ್ವಸತಿ',
    bedCapacity: 30,
    leadEmpId: 'EMP-SGITO-09',
  },
  'Community Health': {
    code: 'WARD-CH',
    knLabel: 'ಸಮುದಾಯ ಆರೋಗ್ಯ ವಿಭಾಗ',
    bedCapacity: 20,
    leadEmpId: 'EMP-SGITO-09',
  },
};

export const BILINGUAL_LABELS = {
  institutionHeader: {
    en: 'Sanjay Gandhi Institute of Trauma and Orthopaedics',
    kn: 'ಸಂಜಯ ಗಾಂಧಿ ಆಘಾತ ಮತ್ತು ಅಸ್ಥಿಪಂಜರ ಸಂಸ್ಥೆ (SGITO)',
  },
  nursingWingHeader: {
    en: 'Sanjay Gandhi College of Nursing',
    kn: 'ಸಂಜಯ ಗಾಂಧಿ ನರ್ಸಿಂಗ್ ಕಾಲೇಜು',
  },
  affiliationSubtitle: {
    en: 'Government of Karnataka Autonomous Institution • Affiliated to RGUHS, INC & KNC',
    kn: 'ಕರ್ನಾಟಕ ಸರ್ಕಾರದ ಸ್ವಾಯತ್ತ ಸಂಸ್ಥೆ • RGUHS, INC ಮತ್ತು KNC ಮಾನ್ಯತೆ ಪಡೆದಿದೆ',
  },
  receiptHeader: {
    en: 'Digital Fee Receipt',
    kn: 'ಡಿಜಿಟಲ್ ಶುಲ್ಕ ರಸೀದಿ',
  },
  postingCertHeader: {
    en: 'Clinical Posting Completion Certificate',
    kn: 'ಕ್ಲಿನಿಕಲ್ ಪೋಸ್ಟಿಂಗ್ ಪೂರ್ಣಗೊಳಿಸುವಿಕೆ ಪ್ರಮಾಣಪತ್ರ',
  },
  hallTicketHeader: {
    en: 'Examination Hall Ticket',
    kn: 'ಪರೀಕ್ಷಾ ಪ್ರವೇಶ ಪತ್ರ',
  },
  feeAdmission: {
    en: 'Admission Fee',
    kn: 'ಪ್ರವೇಶ ಶುಲ್ಕ',
  },
  feeTuition: {
    en: 'Tuition Fee',
    kn: 'ಬೋಧನಾ ಶುಲ್ಕ',
  },
  feeExamination: {
    en: 'Examination Fee',
    kn: 'ಪರೀಕ್ಷಾ ಶುಲ್ಕ',
  },
  feeClinicalPosting: {
    en: 'Clinical Posting Fee',
    kn: 'ಕ್ಲಿನಿಕಲ್ ಪೋಸ್ಟಿಂಗ್ ಶುಲ್ಕ',
  },
  feeUniversity: {
    en: 'University Fee',
    kn: 'ವಿಶ್ವವಿದ್ಯಾಲಯ ಶುಲ್ಕ',
  },
  feeMiscellaneous: {
    en: 'Miscellaneous Fee',
    kn: 'ಇತರೆ ಶುಲ್ಕ',
  },
  totalAmount: {
    en: 'Total Amount',
    kn: 'ಒಟ್ಟು ಮೊತ್ತ',
  },
  studentMetaLabel: {
    en: 'Student Name / Register No.',
    kn: 'ವಿದ್ಯಾರ್ಥಿಯ ಹೆಸರು / ನೋಂದಣಿ ಸಂಖ್ಯೆ',
  },
  courseMetaLabel: {
    en: 'Academic Year / Course',
    kn: 'ಶೈಕ್ಷಣಿಕ ವರ್ಷ / ಕೋರ್ಸ್',
  },
  paymentMetaLabel: {
    en: 'Payment Mode / UTR No.',
    kn: 'ಪಾವತಿ ವಿಧಾನ / UTR ಸಂಖ್ಯೆ',
  },
  statusVerifiedVoided: {
    en: 'Verified / Voided',
    kn: 'ಪರಿಶೀಲಿಸಲಾಗಿದೆ / ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ',
  },
  statusVerified: {
    en: 'Verified',
    kn: 'ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  },
  statusVoided: {
    en: 'Voided',
    kn: 'ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ',
  },
  statusPendingBankMatch: {
    en: 'Pending Bank Match',
    kn: 'ಬ್ಯಾಂಕ್ ಹೊಂದಾಣಿಕೆ ಬಾಕಿ',
  },
  prototypeWatermark: {
    en: 'Conceptual Academic Prototype — Sample Data Only',
    kn: 'ಶೈಕ್ಷಣಿಕ ಮಾದರಿ ಪ್ರೋಟೋಟೈಪ್ — ಮಾದರಿ ದತ್ತಾಂಶ ಮಾತ್ರ',
  },
} as const satisfies Record<string, BilingualText>;

export type BilingualLabelKey = keyof typeof BILINGUAL_LABELS;

export interface FeeHeadMeta {
  readonly key: keyof FeeBreakdown;
  readonly label: BilingualText;
}

export const FEE_HEAD_CONFIG: readonly FeeHeadMeta[] = [
  { key: 'admission', label: BILINGUAL_LABELS.feeAdmission },
  { key: 'tuition', label: BILINGUAL_LABELS.feeTuition },
  { key: 'examination', label: BILINGUAL_LABELS.feeExamination },
  { key: 'clinicalPosting', label: BILINGUAL_LABELS.feeClinicalPosting },
  { key: 'university', label: BILINGUAL_LABELS.feeUniversity },
  { key: 'miscellaneous', label: BILINGUAL_LABELS.feeMiscellaneous },
] as const;

export interface ModuleNavItem {
  readonly id: ModuleId;
  readonly number: number;
  readonly label: BilingualText;
  readonly shortLabel: string;
}

export const MODULE_NAV_ITEMS: readonly ModuleNavItem[] = [
  {
    id: 'command-center',
    number: 1,
    label: { en: 'Command Center', kn: 'ಕಮಾಂಡ್ ಸೆಂಟರ್' },
    shortLabel: 'Command',
  },
  {
    id: 'admissions',
    number: 2,
    label: { en: 'Admissions & Student Master', kn: 'ಪ್ರವೇಶ ಮತ್ತು ವಿದ್ಯಾರ್ಥಿ ಮಾಹಿತಿ' },
    shortLabel: 'Admissions',
  },
  {
    id: 'fees',
    number: 3,
    label: { en: 'Fees, UTR & Digital Receipts', kn: 'ಶುಲ್ಕ, UTR ಮತ್ತು ರಸೀದಿಗಳು' },
    shortLabel: 'Fees & UTR',
  },
  {
    id: 'clinical',
    number: 4,
    label: { en: 'Clinical Postings & Logbook', kn: 'ಕ್ಲಿನಿಕಲ್ ಪೋಸ್ಟಿಂಗ್ ಮತ್ತು ಲಾಗ್‌ಬುಕ್' },
    shortLabel: 'Clinical',
  },
  {
    id: 'attendance',
    number: 5,
    label: { en: 'Attendance, IA & Hall Ticket', kn: 'ಹಾಜರಾತಿ, IA ಮತ್ತು ಪ್ರವೇಶ ಪತ್ರ' },
    shortLabel: 'Exams & Gate',
  },
  {
    id: 'accounts',
    number: 6,
    label: { en: 'Internal Accounts (DC Bills)', kn: 'ಆಂತರಿಕ ಲೆಕ್ಕಪತ್ರ (DC ಬಿಲ್‌ಗಳು)' },
    shortLabel: 'Accounts',
  },
  {
    id: 'hostel',
    number: 7,
    label: { en: 'Hostel, Library & Skills Lab', kn: 'ಹಾಸ್ಟೆಲ್, ಗ್ರಂಥಾಲಯ ಮತ್ತು ಲ್ಯಾಬ್' },
    shortLabel: 'Hostel & Lab',
  },
  {
    id: 'compliance',
    number: 8,
    label: { en: 'Inspection & Compliance', kn: 'ತಪಾಸಣೆ ಮತ್ತು ಅನುಸರಣೆ' },
    shortLabel: 'Inspection',
  },
] as const;

export interface StaffMember {
  readonly empId: string;
  readonly name: string;
  readonly designation: string;
  readonly department: string;
  readonly linkedRole?: RoleType;
  readonly primaryModule: ModuleId;
}

export const STAFF_DIRECTORY: readonly StaffMember[] = [
  {
    empId: 'EMP-SGITO-01',
    name: 'Dr. Raghavendra Rao K.',
    designation: 'Director / Principal',
    department: 'Administration & Academic Council',
    linkedRole: 'principal',
    primaryModule: 'command-center',
  },
  {
    empId: 'EMP-SGITO-04',
    name: 'Smt. Kavitha Hegde',
    designation: 'Senior Accounts Clerk',
    department: 'Finance & Fee Counter',
    linkedRole: 'clerk',
    primaryModule: 'fees',
  },
  {
    empId: 'EMP-SGITO-09',
    name: 'Prof. Meenakshi Deshpande',
    designation: 'Clinical Supervisor',
    department: 'Hospital Ward & INC/KNC Training',
    linkedRole: 'faculty',
    primaryModule: 'clinical',
  },
  {
    empId: 'EMP-SGITO-12',
    name: 'Sri. Basavaraj Patil',
    designation: 'Hostel Warden',
    department: 'Hostel & Campus Welfare',
    primaryModule: 'hostel',
  },
] as const;

export interface RoleMeta {
  readonly role: RoleType;
  readonly label: BilingualText;
  readonly shortLabel: string;
  readonly actorId: string;
  readonly actorName: string;
  readonly defaultModule: ModuleId;
  readonly relevantModules: readonly ModuleId[];
  readonly description: string;
}

export const ROLE_ORDER: readonly RoleType[] = [
  'principal',
  'clerk',
  'faculty',
  'student',
  'visiting',
] as const;

export const ROLE_METADATA: Record<RoleType, RoleMeta> = {
  principal: {
    role: 'principal',
    label: { en: 'Principal / Director', kn: 'ಪ್ರಾಂಶುಪಾಲರು / ನಿರ್ದೇಶಕರು' },
    shortLabel: 'Principal',
    actorId: 'EMP-SGITO-01',
    actorName: 'Dr. Raghavendra Rao K.',
    defaultModule: 'command-center',
    relevantModules: [
      'command-center',
      'admissions',
      'fees',
      'clinical',
      'attendance',
      'accounts',
      'hostel',
      'compliance',
    ],
    description:
      'Campus-wide oversight, Hall Ticket Principal Override, DC Bill sanctions, outpass & grievance approvals.',
  },
  clerk: {
    role: 'clerk',
    label: { en: 'Accounts Clerk', kn: 'ಲೆಕ್ಕಪತ್ರ ಗುಮಾಸ್ತರು' },
    shortLabel: 'Accounts',
    actorId: 'EMP-SGITO-04',
    actorName: 'Smt. Kavitha Hegde',
    defaultModule: 'fees',
    relevantModules: ['command-center', 'admissions', 'fees', 'accounts'],
    description:
      'Issue digital QR receipts, UTR duplicate guard, SBI CSV auto-reconciliation, Tally export, DC bill verification.',
  },
  faculty: {
    role: 'faculty',
    label: { en: 'Clinical Faculty', kn: 'ಕ್ಲಿನಿಕಲ್ ಅಧ್ಯಾಪಕರು' },
    shortLabel: 'Faculty',
    actorId: 'EMP-SGITO-09',
    actorName: 'Prof. Meenakshi Deshpande',
    defaultModule: 'clinical',
    relevantModules: ['command-center', 'clinical', 'attendance', 'hostel'],
    description:
      '7-ward duty roster, INC/KNC logbook sign-offs, visiting college NOC checks, attendance & IA marks.',
  },
  student: {
    role: 'student',
    label: { en: 'Student', kn: 'ವಿದ್ಯಾರ್ಥಿ' },
    shortLabel: 'Student',
    actorId: '26N0101',
    actorName: 'Ananya S. (Sample)',
    defaultModule: 'command-center',
    relevantModules: ['command-center', 'fees', 'clinical', 'attendance', 'hostel', 'compliance'],
    description:
      'Personal fee receipts, attendance % tracker, INC clinical logbook entry, hostel outpass & Hall Ticket.',
  },
  visiting: {
    role: 'visiting',
    label: { en: 'Visiting Student', kn: 'ಭೇಟಿ ವಿದ್ಯಾರ್ಥಿ' },
    shortLabel: 'Visiting',
    actorId: 'SGITO-CPC-2026-01',
    actorName: 'Visiting Posting Batch (Sample)',
    defaultModule: 'clinical',
    relevantModules: ['command-center', 'fees', 'clinical'],
    description:
      'Other College clinical posting fee receipt, ward allocation, NOC/Hep-B verification & Posting Certificate PDF.',
  },
};

export interface ArchitectProjectProof {
  readonly name: string;
  readonly badge: string;
  readonly summary: string;
  readonly credits: string;
  readonly infrastructure: string;
  readonly liveUrl: string;
  readonly repoUrl?: string;
}

export interface RoadmapPhase {
  readonly phase: string;
  readonly title: string;
  readonly deliverables: readonly string[];
}

export const ARCHITECT_DOSSIER = {
  name: 'Manoj Kumar V',
  tagline: 'Final-Year B.Tech CSBS Student at VTU • GovTech & Full Stack Architect • Karnataka, India',
  location: 'Bangalore, Karnataka, India',
  education: {
    current: {
      institution: 'Visvesvaraya Technological University (VTU PG Centre), Belagavi',
      degree: 'B.Tech in Computer Science and Business Systems (Final Year)',
      cgpa: '7.37',
      graduationYear: 2027,
    },
    prior: [
      '12th Grade (PUC): Morarji Desai Pre University College, Hosakote (91.16%, 2022)',
      '10th Grade (SSLC): Morarji Desai Residential School, Sulibele (83.52%, 2020)',
    ],
  },
  contact: {
    portfolioUrl: 'https://manojkumarv-dev.vercel.app/',
    email: 'svmmdrpu@gmail.com',
    phoneDisplay: '+91 79754 64020',
    phoneHref: 'tel:+917975464020',
    whatsappHref: 'https://wa.me/917975464020',
    githubUrl: 'https://github.com/SVM3116/',
    linkedinUrl: 'https://www.linkedin.com/in/manoj-kumar-v-svm/',
  },
  projects: [
    {
      name: 'Kavach AI (ಕವಚ AI)',
      badge: '10-Station Live Pilot',
      summary:
        'Sovereign Police Governance Platform built for Karnataka State Police under BNS, BNSS, and BSA 2023. Cuts intake/drafting from 60 mins to <30s with 100% Kannada registry, SHA-256 forensic hub & 7-year GCS WORM retention.',
      credits:
        'Requirements formulated by Shri Borase Bhushan Gulabrao, IPS • Mentored by Dr. Shanmukhappa A. Angadi (VTU Belagavi) • Institutional support from Dr. Vidyashankar S (Vice-Chancellor, VTU Belagavi)',
      infrastructure: 'GCP Cloud Run (asia-south1)',
      liveUrl: 'https://kavachai-686944312800.asia-south1.run.app/',
    },
    {
      name: 'KREIS Financial Automation Platform',
      badge: 'Production Ready',
      summary:
        'Multi-tenant SaaS for Karnataka Residential Educational Institutions Society (KREIS) administrations: DC Bill generation, Hand Voucher automation, Cheque Register, FY numbering, Supabase RLS, Vector PDF Engine & Kannada documents.',
      credits: 'Next.js, React, TypeScript, PostgreSQL, Supabase (RLS), Tailwind CSS & Vercel',
      infrastructure: 'PostgreSQL + Supabase RLS + Vercel',
      liveUrl: 'https://dc-bill-system.vercel.app/',
      repoUrl: 'https://github.com/SVM3116/dc-bill-system',
    },
    {
      name: 'Farewell 2026 Payment Platform',
      badge: '800+ Attendees Live',
      summary:
        'Centralized payment verification and ticket ledger for VTU graduates. Processed registration payments for 800+ attendees with zero duplicate collisions or verification errors.',
      credits: 'React, Node.js, Express.js, PostgreSQL, Supabase, JWT Auth & Vercel',
      infrastructure: 'PostgreSQL + Vercel',
      liveUrl: 'https://vtu-farewell-pay.vercel.app/',
      repoUrl: 'https://github.com/SVM3116/vtu-farewell-pay',
    },
  ] as readonly ArchitectProjectProof[],
  sgitoRoadmap: [
    {
      phase: 'Phase 1 (Weeks 1–2)',
      title: 'Zero-Risk Fee & Visiting Posting Pilot',
      deliverables: [
        'Digital Fee Receipts with QR verification & bilingual EN/KN headers',
        'Real-time UTR Duplicate Guard & SBI NIMHANS Branch CSV Auto-Reconciliation',
        'Other College (Clinical Posting) billing & completion certificate PDFs',
      ],
    },
    {
      phase: 'Phase 2 (Weeks 3–5)',
      title: 'Clinical Logbooks, Attendance & Internal Accounts',
      deliverables: [
        '7-Ward Duty Roster & INC/KNC Digital Logbook approvals',
        '75% Theory / 100% Clinical Hall Ticket Gate with logged Principal Override',
        'KREIS-grade DC Bills, Hand Vouchers & Cheque Register (FY 2026-27)',
      ],
    },
    {
      phase: 'Phase 3 (Weeks 6–8)',
      title: 'Full Campus OS & Inspection Readiness',
      deliverables: [
        'Hostel Digital Gate Pass with Parent SMS alerts, Library & Skills Lab',
        'Live RGUHS / INC / KNC / NAAC Inspection Scorecards & Grievance Log',
        'Immutable Audit Trail & 1-click Tally / Inspection CSV exports',
      ],
    },
  ] as readonly RoadmapPhase[],
  sovereignty: {
    cloudRegion: 'asia-south1 (Mumbai, India)',
    guarantees: [
      '100% India data residency on GCP asia-south1',
      'Zero silent deletions — immutable audit ledger & Void-with-Reason policy',
      'Complete SGITO data ownership with open Tally & RGUHS CSV portability',
      'Tamper-evident QR + SHA-256 verification on receipts, certificates & hall tickets',
    ] as readonly string[],
  },
} as const;
