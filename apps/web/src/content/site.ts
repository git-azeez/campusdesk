/**
 * Marketing-site copy and data. Keeping it here means the pages stay readable
 * and the pure data is unit-testable (see src/components/site/__tests__).
 */
import {
  CalendarClock,
  FileText,
  ClipboardList,
  Wallet,
  UserPlus,
  BedDouble,
  Library,
  Wifi,
  Scale,
  Ticket,
  Timer,
  Megaphone,
  BookOpen,
  BarChart3,
  ShieldCheck,
  Layers,
  Bell,
  Users,
  Inbox,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

export const SITE_NAME = 'CampusDesk';
export const SITE_URL = 'https://campusdesk.eu';
export const SUPPORT_EMAIL = 'contact@campusdesk.eu';
export const SECURITY_EMAIL = 'security@campusdesk.eu';
export const LEGAL_ENTITY = 'CampusDesk Software (sole trader, registered in the Netherlands)';
export const UPDATED_AT = '19 December 2026';

export interface NavLink {
  label: string;
  href: string;
}

export const MAIN_NAV: NavLink[] = [
  { label: 'Features', href: '/features' },
  { label: 'Solutions', href: '/solutions' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Security', href: '/security' },
  { label: 'About', href: '/about' },
];

export const FOOTER_COLUMNS: { title: string; links: NavLink[] }[] = [
  {
    title: 'Product',
    links: [
      { label: 'Features', href: '/features' },
      { label: 'Pricing', href: '/pricing' },
      { label: 'Security', href: '/security' },
      { label: 'System status', href: '/status' },
    ],
  },
  {
    title: 'Solutions',
    links: [
      { label: 'Universities', href: '/solutions#universities' },
      { label: 'Colleges', href: '/solutions#colleges' },
      { label: 'Schools', href: '/solutions#schools' },
      { label: 'Multi-campus groups', href: '/solutions#multi-campus' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About', href: '/about' },
      { label: 'Contact', href: '/contact' },
      { label: 'Sign in', href: '/login' },
      { label: 'Start free', href: '/signup' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Terms of service', href: '/legal/terms' },
      { label: 'Privacy notice', href: '/legal/privacy' },
      { label: 'Data processing agreement', href: '/legal/dpa' },
    ],
  },
];

// --------------------------------------------------------------- categories --

export interface ServiceCategory {
  id: string;
  name: string;
  icon: LucideIcon;
  blurb: string;
  example: string;
  defaultSlaHours: number;
}

/** The ten ticket categories CampusDesk ships with. Admins can rename,
 *  add or retire categories per institution — these are the defaults. */
export const CATEGORIES: ServiceCategory[] = [
  {
    id: 'syllabus',
    name: 'Syllabus & Curriculum',
    icon: BookOpen,
    blurb: 'Module content that does not match the published syllabus, missing reading lists, credit mismatches between programme versions.',
    example: '“The Week 6 topic is not in the syllabus my cohort was admitted under.”',
    defaultSlaHours: 48,
  },
  {
    id: 'examinations',
    name: 'Examinations',
    icon: CalendarClock,
    blurb: 'Clashing exam slots, room changes, special arrangements and deferred-sitting requests, routed to the exams office with an SLA clock.',
    example: '“Two of my end-of-term exams are scheduled in the same slot.”',
    defaultSlaHours: 24,
  },
  {
    id: 'results',
    name: 'Results & Grades',
    icon: FileText,
    blurb: 'Missing or delayed results, regrade requests, transcript errors — the queries that flood the registry every results week.',
    example: '“My Semester 1 result still shows as pending three weeks after publication.”',
    defaultSlaHours: 72,
  },
  {
    id: 'registration',
    name: 'Course Registration',
    icon: ClipboardList,
    blurb: 'Add/drop failures, full cohorts, prerequisite overrides and registration windows that locked too early.',
    example: '“The system will not let me drop Statistics after the deadline due to a timetable change.”',
    defaultSlaHours: 24,
  },
  {
    id: 'fees',
    name: 'Fees & Payments',
    icon: Wallet,
    blurb: 'Duplicate charges, unposted bank transfers, instalment plans and scholarship credits, with a full comment trail for finance.',
    example: '“My tuition instalment was deducted twice — please refund the duplicate.”',
    defaultSlaHours: 48,
  },
  {
    id: 'admissions',
    name: 'Admissions',
    icon: UserPlus,
    blurb: 'Application status, document verification, offer conditions and enrolment deadlines for prospective students.',
    example: '“I uploaded my diploma three weeks ago and my offer is still conditional.”',
    defaultSlaHours: 72,
  },
  {
    id: 'hostel',
    name: 'Hostel & Accommodation',
    icon: BedDouble,
    blurb: 'Room allocation, maintenance, deposits and roommate disputes, routed to accommodation staff instead of the general inbox.',
    example: '“Heating in Block C has been broken since Monday and no one has responded.”',
    defaultSlaHours: 12,
  },
  {
    id: 'library',
    name: 'Library',
    icon: Library,
    blurb: 'Loan renewals, inter-library requests, fines disputes and access to e-resources.',
    example: '“My fine was issued while the book was recorded as returned.”',
    defaultSlaHours: 48,
  },
  {
    id: 'it',
    name: 'IT & Network',
    icon: Wifi,
    blurb: 'Campus Wi-Fi, portal accounts, LMS access and device loans — separated from academic queries so IT can work its own queue.',
    example: '“I cannot log in to the learning portal since the password reset.”',
    defaultSlaHours: 8,
  },
  {
    id: 'grievance',
    name: 'Grievance',
    icon: Scale,
    blurb: 'Formal complaints with restricted visibility, an immutable event trail and escalation to the registrar when the SLA is at risk.',
    example: '“Formal complaint regarding supervision — request confidential handling.”',
    defaultSlaHours: 24,
  },
];

// ------------------------------------------------------------------ features --

export interface Feature {
  id: string;
  /** Short label for anchor navs. */
  short: string;
  name: string;
  icon: LucideIcon;
  blurb: string;
}

export const FEATURES: Feature[] = [
  {
    id: 'queue',
    short: 'Unified queue',
    name: 'One queue, every channel of student need',
    icon: Inbox,
    blurb:
      'Syllabus questions, exam clashes, fee disputes and hostel complaints land in a single triageable queue — filterable by category, status, priority, department and assignee. No more registry inbox archaeology.',
  },
  {
    id: 'sla',
    short: 'SLA clocks',
    name: 'SLA clocks that actually mean something',
    icon: Timer,
    blurb:
      'Every category carries a default response target. The clock starts when the student submits, stops when the ticket is resolved, and turns amber and then red as the deadline approaches — so breaches are worked before they happen.',
  },
  {
    id: 'routing',
    short: 'Routing',
    name: 'Automatic routing to the right desk',
    icon: Layers,
    blurb:
      'Categories map to departments: examinations to the exams office, hostel to accommodation, network faults to IT. Staff claim or reassign in one click, and students can see who is handling their case.',
  },
  {
    id: 'announcements',
    short: 'Announcements',
    name: 'Announcements that cut ticket volume',
    icon: Megaphone,
    blurb:
      'Results delayed? Timetable changed? Publish once to all students or a single department, pin it, set an expiry, and watch the duplicate tickets stop arriving. Draft, review, publish — with archive for the record.',
  },
  {
    id: 'kb',
    short: 'Knowledge base',
    name: 'A knowledge base students actually use',
    icon: BookOpen,
    blurb:
      'Turn every repeated answer — "when do results publish?", "how do I request a regrade?" — into an article linked to its category. View counts tell you which answers are working and which questions are still arriving.',
  },
  {
    id: 'metrics',
    short: 'Reporting',
    name: 'Reporting the registrar can take to committee',
    icon: BarChart3,
    blurb:
      'Volume by category, first-reply and resolution times, SLA breach rate, satisfaction scores and a created-vs-resolved trend. Export-ready numbers instead of anecdotes about "a busy term".',
  },
  {
    id: 'roles',
    short: 'Roles & permissions',
    name: 'Roles that mirror how institutions work',
    icon: Users,
    blurb:
      'Students see only their own tickets. Staff work their institution\'s queue with internal notes. Admins own users, categories and settings. Grievance tickets stay restricted. Permissions are enforced server-side, never in the browser.',
  },
  {
    id: 'notifications',
    short: 'Notifications',
    name: 'Notifications at every state change',
    icon: Bell,
    blurb:
      'Assignment, replies, status changes, SLA warnings and announcements all notify the right people in-app. Students reopen resolved tickets within seven days; every transition is written to an immutable event log.',
  },
  {
    id: 'isolation',
    short: 'Tenant isolation',
    name: 'Multi-tenant isolation by design',
    icon: ShieldCheck,
    blurb:
      'Each institution is a hard tenant boundary. The tenant ID comes from the verified session token — never from the request — so one university can never read another\'s tickets, students or announcements.',
  },
];

// -------------------------------------------------------------- how it works --

export const HOW_IT_WORKS: { step: number; title: string; body: string; icon: LucideIcon }[] = [
  {
    step: 1,
    title: 'The student raises a ticket',
    body: 'A student picks a category — Examinations, Fees, Hostel — describes the problem and attaches evidence. The reference CD-2026-00421 is issued instantly, the SLA clock starts and the ticket is routed to the responsible department.',
    icon: Ticket,
  },
  {
    step: 2,
    title: 'Staff triage, respond and resolve',
    body: 'The exams office sees it in their queue, claims it, adds an internal note for finance if needed, and replies to the student in the same thread. If more information is needed the ticket waits on the student — the SLA pauses, transparently.',
    icon: Wrench,
  },
  {
    step: 3,
    title: 'The institution reports and improves',
    body: 'Resolution times, breach rates and category trends accumulate automatically. The registrar sees that 40% of October volume was results delays, publishes one announcement and adds a KB article — and next term the queue is quieter.',
    icon: BarChart3,
  },
];

// ------------------------------------------------------------- testimonials --

export interface Testimonial {
  quote: string;
  name: string;
  role: string;
  institution: string;
}

export const TESTIMONIALS: Testimonial[] = [
  {
    quote:
      'Results week used to mean 900 unread emails in a shared mailbox. With CampusDesk the exams office worked a queue with visible SLAs, and the volume of "where is my result?" messages dropped by more than half once students could see their ticket was being handled.',
    name: 'Dr. Mira Halvorsen',
    role: 'Head of Student Services',
    institution: 'Aldenburg University',
  },
  {
    quote:
      'We needed the grievance category to be genuinely restricted — visible only to the three of us, with a complete audit trail. That requirement decided our procurement, and CampusDesk was the only tool in our budget that did it without a custom build.',
    name: 'Tomasz Wiśniewski',
    role: 'Deputy Registrar',
    institution: 'Meridiaan University of Applied Sciences',
  },
  {
    quote:
      'Duplicate fee payments were our worst problem: students paying twice through two portals and finance unable to trace who complained. Now every payment dispute has a reference, a comment trail and an owner. Reconciliation at term end took two days instead of two weeks.',
    name: 'Aoife Byrne',
    role: 'Student Accounts Manager',
    institution: 'Larkfield College, Dublin',
  },
];

// ------------------------------------------------------------------ logo band --

export const LOGO_CLOUD: { name: string; initials: string; type: string }[] = [
  { name: 'Aldenburg University', initials: 'AU', type: 'Public university · 18,400 students' },
  { name: 'Meridiaan University of Applied Sciences', initials: 'MU', type: 'Hogescholen-type institution · 9,100 students' },
  { name: 'Larkfield College', initials: 'LC', type: 'Independent college · 2,800 students' },
  { name: 'Institut Beauxmont', initials: 'IB', type: 'Grande école · 1,950 students' },
  { name: 'Northgate Business School', initials: 'NB', type: 'Business school · 3,600 students' },
  { name: 'Avenir University Group', initials: 'AG', type: 'Multi-campus group · 41,000 students' },
];

export const LOGO_CLOUD_NOTE =
  'Institutions shown are representative early adopters of CampusDesk across the EU.';
