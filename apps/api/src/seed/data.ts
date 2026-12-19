/**
 * CampusDesk demo seed data — deterministic, hand-written, believable.
 * No random faker names anywhere; faker is only used (seeded) for dates.
 */

export const DEMO_PASSWORD = 'Northfield2026!';

export const INSTITUTION = {
  name: 'Northfield University',
  slug: 'northfield',
  website: 'https://northfield.edu',
  supportEmail: 'desk@northfield.edu',
  primaryColor: '#0E4C92',
  address: '12 College Walk, Northfield',
  country: 'United Kingdom',
};

export const DEPARTMENTS: Array<{
  name: string;
  code: string;
  description: string;
}> = [
  {
    name: 'Computer Science',
    code: 'CS',
    description: 'Computing, software engineering and data science programmes.',
  },
  {
    name: 'Mathematics',
    code: 'MATH',
    description: 'Pure and applied mathematics, statistics.',
  },
  {
    name: 'Physics',
    code: 'PHYS',
    description: 'Physics and astronomy programmes, laboratory teaching.',
  },
  {
    name: 'Business School',
    code: 'BIZ',
    description: 'Management, finance, marketing and MBA programmes.',
  },
  {
    name: 'Examinations Office',
    code: 'EXAM',
    description: 'Timetabling, exam halls, invigilation and papers.',
  },
  {
    name: 'Registry',
    code: 'REG',
    description: 'Student records, enrolment, transcripts and graduation.',
  },
  {
    name: 'Finance Office',
    code: 'FIN',
    description: 'Tuition fees, refunds, scholarships and payments.',
  },
  {
    name: 'Student Housing',
    code: 'HOUS',
    description: 'Halls of residence, room allocation and housing welfare.',
  },
  {
    name: 'Library',
    code: 'LIB',
    description: 'Catalogue, loans, study spaces and inter-library loans.',
  },
  {
    name: 'IT Services',
    code: 'IT',
    description: 'Campus network, accounts, labs and software licensing.',
  },
];

export const CATEGORIES: Array<{
  name: string;
  slug: string;
  icon: string;
  defaultSlaHours: number;
  departmentCode: string;
  description: string;
}> = [
  {
    name: 'Syllabus & Curriculum',
    slug: 'syllabus-curriculum',
    icon: 'book',
    defaultSlaHours: 72,
    departmentCode: 'REG',
    description: 'Course content, syllabus mismatches, elective structure.',
  },
  {
    name: 'Examinations',
    slug: 'examinations',
    icon: 'clipboard',
    defaultSlaHours: 24,
    departmentCode: 'EXAM',
    description:
      'Exam timetables, hall allotment, invigilation, re-evaluation.',
  },
  {
    name: 'Results & Grades',
    slug: 'results-grades',
    icon: 'award',
    defaultSlaHours: 48,
    departmentCode: 'REG',
    description: 'Missing results, grade disputes, transcript issues.',
  },
  {
    name: 'Course Registration',
    slug: 'course-registration',
    icon: 'list',
    defaultSlaHours: 48,
    departmentCode: 'REG',
    description: 'Enrolment errors, add/drop, prerequisites, waiting lists.',
  },
  {
    name: 'Fees & Payments',
    slug: 'fees-payments',
    icon: 'card',
    defaultSlaHours: 72,
    departmentCode: 'FIN',
    description: 'Tuition fees, duplicate payments, refunds, instalments.',
  },
  {
    name: 'Admissions',
    slug: 'admissions',
    icon: 'user-plus',
    defaultSlaHours: 96,
    departmentCode: 'REG',
    description: 'Applications, offers, documents, transfer queries.',
  },
  {
    name: 'Hostel & Accommodation',
    slug: 'hostel-accommodation',
    icon: 'home',
    defaultSlaHours: 24,
    departmentCode: 'HOUS',
    description: 'Room allocation, maintenance, mess and housing welfare.',
  },
  {
    name: 'Library',
    slug: 'library',
    icon: 'library',
    defaultSlaHours: 48,
    departmentCode: 'LIB',
    description: 'Loans, fines, reservations, study spaces, e-resources.',
  },
  {
    name: 'IT & Network',
    slug: 'it-network',
    icon: 'wifi',
    defaultSlaHours: 12,
    departmentCode: 'IT',
    description: 'Wi-Fi, accounts, lab machines, licensed software.',
  },
  {
    name: 'Grievance & Conduct',
    slug: 'grievance-conduct',
    icon: 'shield',
    defaultSlaHours: 24,
    departmentCode: 'REG',
    description: 'Formal grievances, conduct issues, anti-ragging, appeals.',
  },
];

export const ADMINS: Array<{
  firstName: string;
  lastName: string;
  email: string;
}> = [
  {
    firstName: 'Alice',
    lastName: 'Kamau',
    email: 'alice.kamau@northfield.edu',
  },
  {
    firstName: 'Bruno',
    lastName: 'Delgado',
    email: 'bruno.delgado@northfield.edu',
  },
  {
    firstName: 'Hana',
    lastName: 'Yamamoto',
    email: 'hana.yamamoto@northfield.edu',
  },
];

export const STAFF: Array<{
  firstName: string;
  lastName: string;
  email: string;
  departmentCode: string;
  externalRef: string;
}> = [
  {
    firstName: 'Margaret',
    lastName: 'Nyambura',
    email: 'margaret.nyambura@northfield.edu',
    departmentCode: 'REG',
    externalRef: 'EMP-1042',
  },
  {
    firstName: 'Samuel',
    lastName: 'Adeyemi',
    email: 'samuel.adeyemi@northfield.edu',
    departmentCode: 'EXAM',
    externalRef: 'EMP-1187',
  },
  {
    firstName: 'Katrina',
    lastName: 'Volkova',
    email: 'katrina.volkova@northfield.edu',
    departmentCode: 'FIN',
    externalRef: 'EMP-1203',
  },
  {
    firstName: 'David',
    lastName: "O'Connor",
    email: 'david.oconnor@northfield.edu',
    departmentCode: 'IT',
    externalRef: 'EMP-1255',
  },
  {
    firstName: 'Rania',
    lastName: 'Haddad',
    email: 'rania.haddad@northfield.edu',
    departmentCode: 'LIB',
    externalRef: 'EMP-1310',
  },
  {
    firstName: 'Peter',
    lastName: 'Lindqvist',
    email: 'peter.lindqvist@northfield.edu',
    departmentCode: 'HOUS',
    externalRef: 'EMP-1348',
  },
];

export const STUDENTS: Array<{
  firstName: string;
  lastName: string;
  program: string;
  yearOfStudy: number;
  externalRef: string;
}> = [
  {
    firstName: 'Amara',
    lastName: 'Okafor',
    program: 'BSc Computer Science',
    yearOfStudy: 3,
    externalRef: 'NF2023-0141',
  },
  {
    firstName: 'Liam',
    lastName: "O'Sullivan",
    program: 'BSc Mathematics',
    yearOfStudy: 2,
    externalRef: 'NF2024-0233',
  },
  {
    firstName: 'Priya',
    lastName: 'Sharma',
    program: 'MSc Data Science',
    yearOfStudy: 1,
    externalRef: 'NF2025-0087',
  },
  {
    firstName: 'Diego',
    lastName: 'Marín',
    program: 'BSc Physics',
    yearOfStudy: 4,
    externalRef: 'NF2022-0310',
  },
  {
    firstName: 'Yuki',
    lastName: 'Tanaka',
    program: 'MBA Finance',
    yearOfStudy: 2,
    externalRef: 'NF2024-0415',
  },
  {
    firstName: 'Fatima',
    lastName: 'Al-Sayed',
    program: 'BSc Computer Science',
    yearOfStudy: 2,
    externalRef: 'NF2024-0102',
  },
  {
    firstName: 'Noah',
    lastName: 'Bergström',
    program: 'BSc Business Administration',
    yearOfStudy: 3,
    externalRef: 'NF2023-0277',
  },
  {
    firstName: 'Zainab',
    lastName: 'Hussain',
    program: 'MSc Data Science',
    yearOfStudy: 2,
    externalRef: 'NF2024-0090',
  },
  {
    firstName: 'Mateo',
    lastName: 'Rossi',
    program: 'BSc Physics',
    yearOfStudy: 1,
    externalRef: 'NF2025-0204',
  },
  {
    firstName: 'Chloe',
    lastName: 'Dubois',
    program: 'LLB Law with Business',
    yearOfStudy: 3,
    externalRef: 'NF2023-0356',
  },
  {
    firstName: 'Arjun',
    lastName: 'Patel',
    program: 'BSc Computer Science',
    yearOfStudy: 4,
    externalRef: 'NF2022-0118',
  },
  {
    firstName: 'Sofia',
    lastName: 'Kovács',
    program: 'BSc Mathematics',
    yearOfStudy: 3,
    externalRef: 'NF2023-0249',
  },
  {
    firstName: 'Kwame',
    lastName: 'Mensah',
    program: 'BEng Electrical Engineering',
    yearOfStudy: 2,
    externalRef: 'NF2024-0331',
  },
  {
    firstName: 'Elena',
    lastName: 'Petrova',
    program: 'MSc Data Science',
    yearOfStudy: 1,
    externalRef: 'NF2025-0076',
  },
  {
    firstName: 'Omar',
    lastName: 'Farouk',
    program: 'BSc Computer Science',
    yearOfStudy: 1,
    externalRef: 'NF2025-0155',
  },
  {
    firstName: 'Ingrid',
    lastName: 'Larsen',
    program: 'BSc Environmental Science',
    yearOfStudy: 2,
    externalRef: 'NF2024-0198',
  },
  {
    firstName: 'Rafael',
    lastName: 'Costa',
    program: 'MBA Marketing',
    yearOfStudy: 1,
    externalRef: 'NF2025-0420',
  },
  {
    firstName: 'Mei',
    lastName: 'Lin',
    program: 'BSc Mathematics',
    yearOfStudy: 4,
    externalRef: 'NF2022-0263',
  },
  {
    firstName: 'Tariq',
    lastName: 'Aziz',
    program: 'BEng Electrical Engineering',
    yearOfStudy: 3,
    externalRef: 'NF2023-0301',
  },
  {
    firstName: 'Hannah',
    lastName: 'Mueller',
    program: 'BSc Business Administration',
    yearOfStudy: 2,
    externalRef: 'NF2024-0387',
  },
  {
    firstName: 'Carlos',
    lastName: 'Mendes',
    program: 'BSc Physics',
    yearOfStudy: 2,
    externalRef: 'NF2024-0221',
  },
  {
    firstName: 'Aisha',
    lastName: 'Bello',
    program: 'LLB Law with Business',
    yearOfStudy: 1,
    externalRef: 'NF2025-0342',
  },
  {
    firstName: 'Jonas',
    lastName: 'Weber',
    program: 'BSc Computer Science',
    yearOfStudy: 3,
    externalRef: 'NF2023-0129',
  },
  {
    firstName: 'Leila',
    lastName: 'Rahimi',
    program: 'MSc Data Science',
    yearOfStudy: 2,
    externalRef: 'NF2024-0064',
  },
  {
    firstName: 'Tomás',
    lastName: 'Herrera',
    program: 'BEng Electrical Engineering',
    yearOfStudy: 4,
    externalRef: 'NF2022-0295',
  },
];

export type SeedTicketStatus =
  'OPEN' | 'IN_PROGRESS' | 'PENDING_STUDENT' | 'RESOLVED' | 'CLOSED';

export interface SeedTicket {
  title: string;
  description: string;
  categorySlug: string;
  status: SeedTicketStatus;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  studentIndex: number; // index into STUDENTS
  staffIndex?: number; // index into STAFF (assignee)
  daysAgo: number; // createdAt offset
  tags?: string[];
  studentComment?: string;
  staffComment?: string;
  rating?: number;
  slaBreached?: boolean;
}

export const TICKETS: SeedTicket[] = [
  {
    title: 'Result for CS302 Data Structures not published',
    description:
      'The semester-end result for CS302 Data Structures is still showing as "pending" on the portal three weeks after the exam. My batchmates have theirs published. Could you check whether my paper was processed?',
    categorySlug: 'results-grades',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    studentIndex: 0,
    staffIndex: 0,
    daysAgo: 6,
    tags: ['results', 'CS302'],
    studentComment:
      'Any update on this? The re-evaluation window closes on Friday.',
    staffComment:
      'Thanks for flagging — your paper was held back for a moderation review. It is with the board of examiners today and the result should appear within 48 hours.',
  },
  {
    title: 'Syllabus mismatch for the Machine Learning elective',
    description:
      'The Machine Learning elective lists 5 units in the handbook but only 3 were covered before the exam, and the exam included questions from units 4-5 which were never taught. Requesting clarification on the official syllabus.',
    categorySlug: 'syllabus-curriculum',
    status: 'PENDING_STUDENT',
    priority: 'MEDIUM',
    studentIndex: 10,
    staffIndex: 0,
    daysAgo: 9,
    tags: ['elective', 'ML'],
    staffComment:
      'We have asked the department to confirm the sanctioned syllabus for this year. Could you share a screenshot of the handbook page you are referring to so we can compare versions?',
  },
  {
    title: 'Exam hall allotment clash on 12 Dec',
    description:
      'My exam hall allotment shows Hall B for the 10:00 paper but my seat number appears in Hall C on the department notice board. Both cannot be right — please confirm where I should report on 12 Dec.',
    categorySlug: 'examinations',
    status: 'RESOLVED',
    priority: 'URGENT',
    studentIndex: 3,
    staffIndex: 1,
    daysAgo: 12,
    tags: ['exam', 'hall'],
    studentComment:
      'The seat in Hall C was a stale printout — invigilator confirmed Hall B. Thank you for the quick response!',
    staffComment:
      'Confirmed with the chief superintendent: Hall B is correct, the Hall C list was an outdated draft. We have re-issued the final allotment. Marking this resolved.',
    rating: 5,
  },
  {
    title: 'Duplicate fee payment — refund request',
    description:
      'The payment gateway debited my card twice for the semester 4 tuition fee (transaction refs TXN-88213 and TXN-88219, £1,450 each). The portal shows only one payment. Requesting a refund of the duplicate charge.',
    categorySlug: 'fees-payments',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    studentIndex: 4,
    staffIndex: 2,
    daysAgo: 5,
    tags: ['refund', 'fees'],
    staffComment:
      'Both transactions are visible on our side. I have initiated the refund for TXN-88219 — banks typically take 5-7 working days. I will confirm once the settlement report arrives.',
  },
  {
    title: 'Hostel Wi-Fi down in Block C',
    description:
      'No Wi-Fi connectivity in Block C since yesterday evening. Restarting the router and forgetting the network did not help. Around 40 students on my floor are affected during exam week.',
    categorySlug: 'it-network',
    status: 'RESOLVED',
    priority: 'URGENT',
    studentIndex: 14,
    staffIndex: 3,
    daysAgo: 8,
    tags: ['wifi', 'hostel', 'block-c'],
    staffComment:
      'The Block C access-point controller had a failed firmware rollout. We rolled it back at 22:10 and all floors report healthy signal now. Please reconnect and let us know if anything is still flaky.',
    rating: 4,
  },
  {
    title: 'Cannot add Minor Project credit in registration portal',
    description:
      'Course registration for semester 6 does not let me add the Minor Project (CS391). It says "prerequisite not met" but I have completed both prerequisites with passing grades.',
    categorySlug: 'course-registration',
    status: 'OPEN',
    priority: 'MEDIUM',
    studentIndex: 22,
    daysAgo: 2,
    tags: ['registration', 'CS391'],
  },
  {
    title: 'Transcript request for graduate school application',
    description:
      'I need an official sealed transcript for a graduate application with a 20 Dec deadline. The portal only offers "provisional" records. How do I request the official version and how long does it take?',
    categorySlug: 'admissions',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    studentIndex: 17,
    staffIndex: 0,
    daysAgo: 4,
    tags: ['transcript', 'deadline'],
    staffComment:
      'Official transcripts take 5 working days. I have flagged yours as expedited given your deadline — please collect from Registry counter 3 or choose courier at checkout.',
  },
  {
    title: 'Library fine charged despite returning book on time',
    description:
      'I returned "Introduction to Algorithms" on 14 Nov (due 15 Nov) at the self-checkout kiosk but the system shows a 12-day late return and a £6 fine. The kiosk did not print a receipt.',
    categorySlug: 'library',
    status: 'RESOLVED',
    priority: 'LOW',
    studentIndex: 7,
    staffIndex: 4,
    daysAgo: 15,
    tags: ['fine', 'library'],
    staffComment:
      'The kiosk jammed on 14 Nov and batch-scanned returns a day late. We found your book in the scan log and have waived the fine. Apologies for the trouble.',
    rating: 5,
  },
  {
    title: 'Room change request — ground floor for mobility issues',
    description:
      'I was allotted room C-412 on the fourth floor. Following a knee surgery in October I have difficulty with stairs and the lift in Block C is frequently out of service. Requesting a ground-floor room.',
    categorySlug: 'hostel-accommodation',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    studentIndex: 12,
    staffIndex: 5,
    daysAgo: 7,
    tags: ['accessibility', 'room-change'],
    staffComment:
      'Sorry to hear about the lift troubles — maintenance has it scheduled for Friday. In the meantime I have shortlisted ground-floor options in Blocks A and D; I will confirm availability by tomorrow.',
  },
  {
    title: 'Re-evaluation request for MATH210 Real Analysis',
    description:
      'I scored 71/100 in MATH210 but expected significantly higher given my internal assessment. Requesting re-evaluation of the end-semester paper before the window closes.',
    categorySlug: 'examinations',
    status: 'OPEN',
    priority: 'MEDIUM',
    studentIndex: 1,
    daysAgo: 1,
    tags: ['re-evaluation', 'MATH210'],
  },
  {
    title: 'Scholarship instalment not reflected in fee account',
    description:
      'The vice-chancellor scholarship second instalment (£900) was approved on 3 Nov but my fee account still shows the full outstanding balance and I am getting payment reminder emails.',
    categorySlug: 'fees-payments',
    status: 'PENDING_STUDENT',
    priority: 'MEDIUM',
    studentIndex: 15,
    staffIndex: 2,
    daysAgo: 10,
    tags: ['scholarship'],
    staffComment:
      'The instalment is approved but not yet posted. Finance needs your sanction letter reference — could you upload the approval email to this ticket?',
  },
  {
    title: 'Campus VPN disconnects every 10 minutes',
    description:
      'The campus VPN (used for the licensed MATLAB server) drops the session every ~10 minutes from both hostel and department lab. Reinstalling the client did not help. Ticket from three batchmates too.',
    categorySlug: 'it-network',
    status: 'IN_PROGRESS',
    priority: 'MEDIUM',
    studentIndex: 8,
    staffIndex: 3,
    daysAgo: 6,
    tags: ['vpn', 'matlab'],
    staffComment:
      'We reproduced this — the VPN concentrator is hitting an idle-timeout bug after the November update. Patch is being tested now; ETA this week.',
  },
  {
    title: 'Course withdrawal after medical leave',
    description:
      'I was on approved medical leave for 6 weeks and want to withdraw from two courses (PHYS221, PHYS224) with the late-withdrawal medical exemption so they do not count against my attempts.',
    categorySlug: 'course-registration',
    status: 'OPEN',
    priority: 'MEDIUM',
    studentIndex: 20,
    daysAgo: 3,
    tags: ['withdrawal', 'medical'],
  },
  {
    title: 'Grievance: ragging incident in hostel mess on 2 Dec',
    description:
      'Formal grievance regarding an incident in the hostel mess on the evening of 2 Dec involving seniors from Block A. I would like this handled confidentially under the anti-ragging policy. Details and names can be shared in person.',
    categorySlug: 'grievance-conduct',
    status: 'IN_PROGRESS',
    priority: 'URGENT',
    studentIndex: 21,
    staffIndex: 0,
    daysAgo: 9,
    tags: ['confidential', 'anti-ragging'],
    staffComment:
      'Thank you for reporting this — it has been escalated to the disciplinary committee chair under the confidential track. Someone will contact you to arrange a private meeting within 24 hours.',
  },
  {
    title: 'Seat allotment missing for supplementary exam',
    description:
      'I registered for the supplementary exam in CS204 but the seat allotment list published yesterday does not contain my roll number.',
    categorySlug: 'examinations',
    status: 'RESOLVED',
    priority: 'HIGH',
    studentIndex: 5,
    staffIndex: 1,
    daysAgo: 14,
    tags: ['supplementary', 'CS204'],
    staffComment:
      'Registrations after 25 Nov were processed in a second batch that missed the first list. Your allotment is now published: Hall A, seat 47.',
    rating: 4,
  },
  {
    title: 'Name misspelt on semester 3 marksheet',
    description:
      'My surname is spelled "Bergstorm" instead of "Bergström"/"Bergstrom" on the semester 3 marksheet. This will cause problems during degree verification.',
    categorySlug: 'results-grades',
    status: 'OPEN',
    priority: 'LOW',
    studentIndex: 6,
    daysAgo: 2,
    tags: ['marksheet', 'correction'],
  },
  {
    title: 'E-resources not accessible off-campus',
    description:
      'IEEE Xplore and Springer access via the library proxy stopped working off-campus this week — the login loops back to the proxy page. Works fine inside the library network.',
    categorySlug: 'library',
    status: 'RESOLVED',
    priority: 'MEDIUM',
    studentIndex: 23,
    staffIndex: 4,
    daysAgo: 11,
    tags: ['proxy', 'e-resources'],
    staffComment:
      'The proxy certificate expired on Monday. It has been renewed — please clear your browser cookies and log in again.',
    rating: 5,
  },
  {
    title: 'Request for bonafide certificate and fee receipt',
    description:
      'I need a bonafide certificate plus the semester 5 fee receipt for a visa appointment on 18 Dec. Can these be issued digitally with verification QR?',
    categorySlug: 'admissions',
    status: 'CLOSED',
    priority: 'LOW',
    studentIndex: 2,
    staffIndex: 0,
    daysAgo: 20,
    tags: ['bonafide', 'visa'],
    staffComment:
      'Both documents have been generated with verification QR codes and emailed to your registered address. Closing this ticket — good luck with the appointment!',
    rating: 5,
  },
  {
    title: 'Laptop stolen from reading room — CCTV request',
    description:
      'My laptop was stolen from the second-floor reading room between 14:00 and 14:30 on 5 Dec. Requesting CCTV footage review and an incident report for the police complaint and insurance claim.',
    categorySlug: 'grievance-conduct',
    status: 'IN_PROGRESS',
    priority: 'URGENT',
    studentIndex: 9,
    staffIndex: 0,
    daysAgo: 4,
    tags: ['security', 'cctv'],
    staffComment:
      'An incident report has been filed (ref SEC-2291) and campus security is pulling the CCTV segment. We will share the report with you once security signs it off — you can use it for the police complaint.',
  },
  {
    title: 'Mess menu not following the published schedule',
    description:
      'The Block D mess has served the same menu for two weeks despite the published weekly rotation. Several vegetarians report no protein option on Tuesdays.',
    categorySlug: 'hostel-accommodation',
    status: 'OPEN',
    priority: 'LOW',
    studentIndex: 13,
    daysAgo: 3,
    tags: ['mess', 'block-d'],
  },
  {
    title: 'Grade discrepancy in CS301 Operating Systems lab',
    description:
      'My lab internal shows 18/25 but the recorded submissions total 23/25 — two experiment scores seem to have been dropped from the aggregate.',
    categorySlug: 'results-grades',
    status: 'RESOLVED',
    priority: 'MEDIUM',
    studentIndex: 11,
    staffIndex: 0,
    daysAgo: 16,
    tags: ['CS301', 'lab'],
    staffComment:
      "Confirmed: two experiment scores were entered under the old gradebook column. The aggregate has been corrected to 23/25 and the change will reflect after tonight's sync.",
    rating: 4,
  },
  {
    title: 'Cannot reset portal password — OTP not received',
    description:
      'Password reset OTPs are not arriving on my registered email for two days. I have checked spam. I need portal access urgently for exam registration which closes tomorrow.',
    categorySlug: 'it-network',
    status: 'RESOLVED',
    priority: 'HIGH',
    studentIndex: 16,
    staffIndex: 3,
    daysAgo: 13,
    tags: ['otp', 'password'],
    staffComment:
      'Your mail relay had greylisted the OTP sender. We reset your password manually (check email) and whitelisted the sender. Registration completed before the deadline.',
    rating: 3,
  },
  {
    title: 'Elective swap: AI Ethics for Cloud Computing',
    description:
      'I registered for the Cloud Computing elective but the timetable clashes with my minor lab. Requesting a swap to AI Ethics, which has seats available as per the live seat matrix.',
    categorySlug: 'course-registration',
    status: 'IN_PROGRESS',
    priority: 'LOW',
    studentIndex: 18,
    staffIndex: 0,
    daysAgo: 5,
    tags: ['elective', 'swap'],
    staffComment:
      'Swaps are allowed until Friday of week 2. I have put the request to the timetable coordinator; you should see the change in the portal within a day.',
  },
  {
    title: 'Convocation registration portal shows server error',
    description:
      'The final-year convocation registration page returns "500 — internal error" after uploading the photo, on both Chrome and Safari. Deadline is 22 Dec.',
    categorySlug: 'admissions',
    status: 'OPEN',
    priority: 'MEDIUM',
    studentIndex: 10,
    daysAgo: 1,
    tags: ['convocation', 'bug'],
  },
  {
    title: 'Printer quota exhausted despite low usage',
    description:
      'My semester print quota shows 0 pages left but I have printed roughly 40 of the allotted 200 pages. Suspect the quota was consumed by failed jobs from the lab printer.',
    categorySlug: 'it-network',
    status: 'CLOSED',
    priority: 'LOW',
    studentIndex: 24,
    staffIndex: 3,
    daysAgo: 25,
    tags: ['printing'],
    staffComment:
      'Failed jobs from PRT-LAB2 were charging quotas due to a spooler bug. Your quota has been restored to 158 pages and the bug is fixed.',
    rating: 4,
  },
  {
    title: 'Request: extend library loan for reference text',
    description:
      'My loan of "Principles of Economics" is due 15 Dec but my dissertation submission is 20 Dec. Requesting a 10-day extension as the book has no holds.',
    categorySlug: 'library',
    status: 'RESOLVED',
    priority: 'LOW',
    studentIndex: 19,
    staffIndex: 4,
    daysAgo: 10,
    tags: ['loan', 'extension'],
    staffComment:
      'Extension granted until 26 Dec since there are no reservations on your copy. It now shows in your portal account.',
    rating: 5,
  },
  {
    title: 'Hall ticket not generated for backlog paper',
    description:
      'I cleared the backlog registration fee but the hall ticket for the 18 Dec backlog paper in MATH102 is not available for download — the link says "not generated".',
    categorySlug: 'examinations',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    studentIndex: 1,
    staffIndex: 1,
    daysAgo: 4,
    tags: ['hall-ticket', 'backlog'],
    staffComment:
      'Backlog fee reconciliation runs nightly and yours posted late. Your hall ticket has been generated manually — refresh the portal and download it.',
  },
  {
    title: 'Tuition instalment plan request for semester 6',
    description:
      'Due to a family financial situation I would like to split the semester 6 tuition into three instalments. Attaching the income certificate as required by the finance policy.',
    categorySlug: 'fees-payments',
    status: 'PENDING_STUDENT',
    priority: 'MEDIUM',
    studentIndex: 13,
    staffIndex: 2,
    daysAgo: 8,
    tags: ['instalment'],
    staffComment:
      "Instalment plans need the guardian's consent form in addition to the income certificate. Please upload the signed form and we will process it within 3 working days.",
  },
  {
    title: 'Lab machines missing required Python packages',
    description:
      'The CS lab machines (LAB-2) do not have PyTorch installed, which is required for the CS451 assignment due next week. Requesting installation on all 30 machines.',
    categorySlug: 'it-network',
    status: 'RESOLVED',
    priority: 'MEDIUM',
    studentIndex: 22,
    staffIndex: 3,
    daysAgo: 12,
    tags: ['lab', 'pytorch'],
    staffComment:
      'PyTorch 2.5 (CPU) is now installed on all LAB-2 machines along with the CUDA toolkit on the GPU bench. Verified with a smoke test.',
    rating: 4,
  },
  {
    title: 'Hostel maintenance: geyser not heating in Block A',
    description:
      'The geyser in Block A wing 2 bathroom has not heated water for three days. Winter term — this affects the whole wing.',
    categorySlug: 'hostel-accommodation',
    status: 'RESOLVED',
    priority: 'HIGH',
    studentIndex: 15,
    staffIndex: 5,
    daysAgo: 9,
    tags: ['maintenance', 'block-a'],
    staffComment:
      'The heating element was replaced yesterday evening and hot water is restored. We have also descaled the tank to prevent recurrence.',
    rating: 5,
  },
  {
    title: 'Appeal against disciplinary warning for attendance proxy',
    description:
      'I received a warning letter alleging I marked attendance for a classmate in CS303. I want to appeal — I was answering a roll call for my own name which sounds similar. Requesting a hearing with evidence.',
    categorySlug: 'grievance-conduct',
    status: 'OPEN',
    priority: 'HIGH',
    studentIndex: 6,
    daysAgo: 2,
    tags: ['appeal', 'hearing'],
  },
  {
    title: 'Missing internal assessment marks for PHYS232',
    description:
      'Internal assessment marks for PHYS232 (lab component) show as blank for seven students including me, though submissions were graded and returned on 20 Nov.',
    categorySlug: 'results-grades',
    status: 'IN_PROGRESS',
    priority: 'MEDIUM',
    studentIndex: 20,
    staffIndex: 0,
    daysAgo: 6,
    tags: ['PHYS232', 'internals'],
    staffComment:
      'The lab marks sheet was uploaded in an unsupported format and silently failed validation. The department is re-uploading in CSV today; marks should post within 24 hours.',
  },
  {
    title: 'Request for previous year question papers — MATH110',
    description:
      'The repository only has papers up to 2022 for MATH110 Discrete Mathematics. Could the 2023 and 2024 papers be added? They would help a lot with exam prep.',
    categorySlug: 'examinations',
    status: 'CLOSED',
    priority: 'LOW',
    studentIndex: 11,
    staffIndex: 1,
    daysAgo: 30,
    tags: ['question-papers'],
    staffComment:
      '2023 and 2024 papers have been added to the repository after clearing them for release with the paper setter. Closing this request.',
    rating: 5,
  },
  {
    title: 'Address change not reflecting in university records',
    description:
      'I submitted the address change form at the Registry counter on 25 Nov (acknowledgement REG-8841) but the portal still shows my old address, and exam correspondence went there.',
    categorySlug: 'admissions',
    status: 'OPEN',
    priority: 'LOW',
    studentIndex: 5,
    daysAgo: 4,
    tags: ['address', 'REG-8841'],
  },
  {
    title: 'Wi-Fi certificate error on Android devices',
    description:
      'Since Monday, all Android devices in Block B get a certificate warning when joining EduRoam and cannot authenticate. iOS and laptops are fine. Affects at least my five floor-mates.',
    categorySlug: 'it-network',
    status: 'RESOLVED',
    priority: 'HIGH',
    studentIndex: 0,
    staffIndex: 3,
    daysAgo: 7,
    tags: ['eduroam', 'android'],
    staffComment:
      'The RADIUS server certificate chain was missing an intermediate after renewal. Fixed and pushed — Android devices should connect without warnings now.',
    rating: 4,
  },
  {
    title: 'Excess fee charged for audit course',
    description:
      'I registered for MATH220 as an audit (no credit, no exam) but was charged the full credit-course fee of £310 instead of the £120 audit fee.',
    categorySlug: 'fees-payments',
    status: 'RESOLVED',
    priority: 'MEDIUM',
    studentIndex: 18,
    staffIndex: 2,
    daysAgo: 18,
    tags: ['audit', 'refund'],
    staffComment:
      'The registration system defaulted the fee code to credit. We have corrected it and refunded £190 to your original payment method (3-5 working days).',
    rating: 4,
  },
  {
    title: 'Dissertation supervisor allocation pending',
    description:
      'Supervisor allocation for MSc Data Science dissertations was due 1 Dec. Six of us still show "unallocated" while batchmates have supervisors. Our preference forms were submitted on time.',
    categorySlug: 'syllabus-curriculum',
    status: 'IN_PROGRESS',
    priority: 'MEDIUM',
    studentIndex: 7,
    staffIndex: 0,
    daysAgo: 5,
    tags: ['dissertation', 'msc'],
    staffComment:
      'Two supervisors hit their allocation cap which left a gap. The programme committee is re-balancing today; you will get an allocation email by end of week.',
  },
  {
    title: 'Reading list books all on loan — request more copies',
    description:
      'All eight copies of "Database System Concepts" for CS305 are on loan with a 3-week wait. Requesting additional copies or an e-book licence before the assignment deadline.',
    categorySlug: 'library',
    status: 'IN_PROGRESS',
    priority: 'MEDIUM',
    studentIndex: 23,
    staffIndex: 4,
    daysAgo: 6,
    tags: ['CS305', 'books'],
    staffComment:
      'We have placed two reserve copies (2-hour in-library loan) at the circulation desk effective today, and an e-book licence for 20 concurrent users is under procurement.',
  },
  {
    title: 'Night-study hall request during exam week',
    description:
      'Requesting the 24-hour study hall provision during exam week (15-22 Dec) as in previous years. The notice about reduced hours has caused concern among residents.',
    categorySlug: 'library',
    status: 'CLOSED',
    priority: 'LOW',
    studentIndex: 2,
    staffIndex: 4,
    daysAgo: 22,
    tags: ['study-hall', 'exams'],
    staffComment:
      'Confirmed: the ground-floor reading room will run 24/7 from 14-23 Dec with night security patrol. The reduced-hours notice applied only to the annex. Closing this.',
    rating: 5,
  },
  {
    title: 'Prerequisite override request for CS451 Machine Learning',
    description:
      'I have not taken CS330 (Linear Algebra for CS) but have equivalent credits from a previous degree. Requesting a prerequisite override to enrol in CS451 this semester.',
    categorySlug: 'course-registration',
    status: 'RESOLVED',
    priority: 'LOW',
    studentIndex: 14,
    staffIndex: 0,
    daysAgo: 19,
    tags: ['override', 'CS451'],
    staffComment:
      'Override approved after review of your transfer credit evaluation. CS451 now appears in your registration cart; please complete enrolment before Friday.',
    rating: 5,
  },
  {
    title: 'Hostel laundry service double-billing',
    description:
      'The December laundry bill includes 11 duplicate line items. Total overcharge is about £23. Attaching the itemised bill with duplicates highlighted.',
    categorySlug: 'hostel-accommodation',
    status: 'OPEN',
    priority: 'LOW',
    studentIndex: 19,
    daysAgo: 1,
    tags: ['laundry', 'billing'],
  },
  {
    title: 'Urgent: exam postponed without notice — CS302',
    description:
      'The CS302 exam scheduled for tomorrow 09:00 has been postponed per a notice that was never emailed or posted on the portal. Many outstation students have already travelled. Requesting official communication and travel support.',
    categorySlug: 'examinations',
    status: 'PENDING_STUDENT',
    priority: 'URGENT',
    studentIndex: 22,
    staffIndex: 1,
    daysAgo: 3,
    tags: ['postponed', 'CS302'],
    staffComment:
      'The postponement notice failed to sync to email due to a mailing-list error — apologies. The exam office is compiling the list of affected outstation students for travel reimbursement. Could you confirm your travel bookings in a reply?',
  },
  {
    title: 'Data protection request: delete personal data after graduation',
    description:
      'Under data protection regulations I request deletion of my personal data from university systems following my 2025 graduation, retaining only statutory academic records.',
    categorySlug: 'grievance-conduct',
    status: 'IN_PROGRESS',
    priority: 'LOW',
    studentIndex: 24,
    staffIndex: 0,
    daysAgo: 11,
    tags: ['gdpr', 'data-deletion'],
    staffComment:
      'Your request is logged with the data protection officer (ref DPO-77). Statutory records will be retained; marketing and portal data are being purged. Formal confirmation will follow within 30 days.',
  },
  {
    title: 'Projector faulty in Lecture Hall 4',
    description:
      'The ceiling projector in LH4 shows a pink tint and flickers — two lectures today were disrupted. The HDMI port also seems loose.',
    categorySlug: 'it-network',
    status: 'RESOLVED',
    priority: 'MEDIUM',
    studentIndex: 8,
    staffIndex: 3,
    daysAgo: 14,
    tags: ['LH4', 'projector'],
    staffComment:
      'AV team replaced the projector lamp and re-seated the HDMI assembly; colour calibration verified with the department. LH4 is back in service.',
    rating: 4,
  },
  {
    title: 'Semester 6 fee structure not published for returning students',
    description:
      'The fee structure page still shows semester 5 amounts and the payment window opened today. Returning students cannot verify what they owe. Requesting the published breakdown urgently.',
    categorySlug: 'fees-payments',
    status: 'OPEN',
    priority: 'MEDIUM',
    studentIndex: 3,
    daysAgo: 1,
    tags: ['fee-structure'],
  },
  {
    title: 'Request to change exam centre to main campus',
    description:
      'I have been allotted the city-centre exam venue but I work night shifts at the campus medical centre until 07:00. Requesting a change to the main campus venue for the 09:00 papers.',
    categorySlug: 'examinations',
    status: 'RESOLVED',
    priority: 'LOW',
    studentIndex: 16,
    staffIndex: 1,
    daysAgo: 17,
    tags: ['exam-centre'],
    staffComment:
      'Venue change approved on compassionate grounds — all three of your papers will now be at the main campus (Hall B). Updated hall ticket is downloadable.',
    rating: 5,
  },
];

export const ANNOUNCEMENTS: Array<{
  title: string;
  body: string;
  status: 'DRAFT' | 'PUBLISHED';
  isPinned?: boolean;
  departmentCode?: string;
  daysAgo: number;
  authorIndex: number; // index into ADMINS+STAFF (admins first)
}> = [
  {
    title: 'Winter examination timetable published',
    body: 'The winter semester examination timetable (15-22 Dec) is now available on the Examinations Office page. Seat allotments will be published 72 hours before each paper. Students with clashes must report to the exam office counter within two working days.',
    status: 'PUBLISHED',
    isPinned: true,
    departmentCode: 'EXAM',
    daysAgo: 6,
    authorIndex: 0,
  },
  {
    title: 'Fee payment window extended to 20 December',
    body: 'Following requests from the student council, the semester 6 fee payment window has been extended to 20 December. Instalment plan applications are being processed within three working days.',
    status: 'PUBLISHED',
    departmentCode: 'FIN',
    daysAgo: 4,
    authorIndex: 1,
  },
  {
    title: 'Library 24/7 study hall during exam week',
    body: 'The ground-floor reading room will operate 24 hours from 14 to 23 December with extended lending desk hours (08:00-23:00). Night security patrols will run hourly.',
    status: 'PUBLISHED',
    departmentCode: 'LIB',
    daysAgo: 8,
    authorIndex: 2,
  },
  {
    title: 'New mental-health support line for students',
    body: 'Student Welfare has launched a confidential support line staffed by licensed counsellors, available 08:00-22:00 daily. Walk-in sessions are also available at the Wellness Centre, Block A.',
    status: 'PUBLISHED',
    daysAgo: 12,
    authorIndex: 0,
  },
  {
    title: 'Campus network maintenance — Saturday 02:00-06:00',
    body: 'Core network switches will be upgraded on Saturday between 02:00 and 06:00. Wi-Fi and VPN will be intermittently unavailable in Blocks B, C and the CS building. Save your work.',
    status: 'PUBLISHED',
    departmentCode: 'IT',
    daysAgo: 3,
    authorIndex: 1,
  },
  {
    title: 'Spring semester registration opens 5 January',
    body: 'Draft registration schedule for spring semester: course browsing opens 5 Jan, enrolment 8-12 Jan, add/drop window 15-19 Jan. Prerequisite overrides must be requested before enrolment opens.',
    status: 'DRAFT',
    departmentCode: 'REG',
    daysAgo: 1,
    authorIndex: 0,
  },
  {
    title: 'Convocation 2026 — rehearsal schedule (internal)',
    body: 'Internal note: convocation rehearsal slots for the three sessions are being finalised with the events team. Do not publish until the VC office confirms the chief guest.',
    status: 'DRAFT',
    daysAgo: 2,
    authorIndex: 2,
  },
  {
    title: 'Updated anti-ragging policy and reporting channels',
    body: 'The revised anti-ragging policy takes effect this semester. Confidential reporting is available through the services desk (Grievance & Conduct category), the anonymous hotline, or directly to any warden.',
    status: 'DRAFT',
    departmentCode: 'HOUS',
    daysAgo: 5,
    authorIndex: 1,
  },
];

export const KB_ARTICLES: Array<{
  title: string;
  body: string;
  excerpt: string;
  categorySlug: string;
}> = [
  {
    title: 'How to request a grade re-evaluation',
    body: 'Re-evaluation requests open within 7 days of result publication. Go to Tickets → New Ticket → Examinations, include the course code and your roll number, and attach your marksheet screenshot. The fee is £15 per paper, refunded if the grade changes. Decisions take 10-15 working days and are final.',
    excerpt:
      'Step-by-step guide to re-evaluation requests, fees and timelines.',
    categorySlug: 'examinations',
  },
  {
    title: 'Paying tuition fees and setting up an instalment plan',
    body: 'Fees can be paid by card, bank transfer or the instalment plan. Instalment plans split the semester fee into three payments and require an income certificate plus guardian consent form. Submit both through a Fees & Payments ticket. Approved plans pause late-payment penalties while active.',
    excerpt: 'Payment methods, instalment eligibility and required documents.',
    categorySlug: 'fees-payments',
  },
  {
    title: 'Connecting to EduRoam and the campus VPN',
    body: 'EduRoam uses your portal credentials with the CAT installer (available from IT Services). Android users should install the configuration profile rather than entering credentials manually. The campus VPN is required for licensed software servers (MATLAB, IEEE) off-campus. If you see certificate warnings, reconnect once — the chain was renewed in December.',
    excerpt:
      'Wi-Fi and VPN setup for every platform, plus certificate-warning fixes.',
    categorySlug: 'it-network',
  },
  {
    title: 'Hostel room change and maintenance requests',
    body: 'Maintenance issues (geysers, fans, furniture) are usually resolved within 48 hours — raise an IT & Network or Hostel ticket with your block, wing and room number. Room changes require a valid reason (accessibility, medical, safety) and are processed weekly. Accessibility requests are prioritised.',
    excerpt:
      'What to include in maintenance and room-change tickets for a fast fix.',
    categorySlug: 'hostel-accommodation',
  },
  {
    title: 'Borrowing, renewing and reserving library books',
    body: 'Undergraduates may borrow 5 books for 21 days; postgraduates 8 books for 30 days. Renewals are allowed twice unless another user has reserved the copy. Reserve titles from the catalogue — you will be notified when they are returned. Overdue fines are £0.50/day, capped at the replacement cost.',
    excerpt:
      'Loan limits, renewal rules, reservations and fine caps explained.',
    categorySlug: 'library',
  },
  {
    title: 'How exam seat allotment works',
    body: 'Seat allotments are published 72 hours before each paper on the Examinations Office page and your portal dashboard. Always verify your hall and seat number — notice-board printouts may be drafts. If your roll number is missing, raise an URGENT Examinations ticket immediately; late registrations are handled in a second batch.',
    excerpt:
      'Where and when to check your seat allotment, and what to do if it is missing.',
    categorySlug: 'examinations',
  },
  {
    title: 'Requesting transcripts and bonafide certificates',
    body: 'Official transcripts take 5 working days (expedited service available with a deadline letter). Bonafide certificates are issued digitally with a verification QR code within 2 working days. Both can be requested through an Admissions ticket. For visa purposes, request the sealed physical transcript at least 3 weeks ahead.',
    excerpt: 'Timelines, formats and expedited options for official documents.',
    categorySlug: 'admissions',
  },
  {
    title: 'Raising a confidential grievance',
    body: 'Grievance & Conduct tickets are visible only to the disciplinary committee and senior registry staff — never to departmental student staff. You may request an in-person hearing, remain anonymous where policy allows, and bring a student-union representative. Anti-ragging reports trigger a response within 24 hours.',
    excerpt:
      'Confidentiality guarantees and the hearing process for grievances.',
    categorySlug: 'grievance-conduct',
  },
  {
    title: 'Course registration: prerequisites, overrides and swaps',
    body: 'The registration portal validates prerequisites automatically. If you hold equivalent credits from a previous institution, request a prerequisite override with your transfer credit evaluation attached. Elective swaps are allowed until Friday of week 2 subject to seat availability shown in the live seat matrix.',
    excerpt:
      'Overrides, swaps and the week-2 deadline — registration mechanics.',
    categorySlug: 'course-registration',
  },
  {
    title: 'Understanding your result and reading the marksheet',
    body: 'Marksheets show internal assessment, end-semester and total grades per course, plus SGPA/CGPA. A blank internal mark usually means a departmental upload is pending — raise a Results & Grades ticket with the course code. Provisional results become official after the board of examiners ratification, typically 3 weeks after publication.',
    excerpt: 'Marksheet anatomy, blank marks and the ratification timeline.',
    categorySlug: 'results-grades',
  },
];
