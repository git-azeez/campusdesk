'use client';

import * as React from 'react';
import {
  Inbox,
  MessageSquare,
  History,
  Lock,
  CheckCircle2,
  Paperclip,
  Send,
} from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Drawer,
  PriorityBadge,
  StatusBadge,
  Tabs,
  Tag,
  toastSuccess,
} from '@/components/ui';
import { cn } from '@/lib/cn';
import type { TicketPriority, TicketStatus } from '@/lib/api/types';

/**
 * Product mock built entirely from the CampusDesk UI kit — the same components
 * the real portal renders. No screenshots. The queue is filterable and a row
 * opens the ticket-detail drawer; "Mark as resolved" actually transitions the
 * mock ticket so evaluators can feel the state machine.
 */

interface MockComment {
  author: string;
  initials: [string, string];
  role: string;
  when: string;
  body: string;
  internal?: boolean;
}

interface MockEvent {
  when: string;
  text: string;
}

interface MockTicket {
  ref: string;
  title: string;
  category: string;
  department: string;
  student: { name: string; program: string; ref: string };
  status: TicketStatus;
  priority: TicketPriority;
  due: string;
  overdue?: boolean;
  assignee?: { name: string; initials: [string, string] } | null;
  description: string;
  tags: string[];
  attachment?: string;
  comments: MockComment[];
  events: MockEvent[];
}

const SEED_TICKETS: MockTicket[] = [
  {
    ref: 'CD-2026-00421',
    title: 'Autumn semester result still shows “pending” three weeks after publication',
    category: 'Results & Grades',
    department: 'Registry',
    student: { name: 'Lena Fischer', program: 'BSc Business Informatics, Year 2', ref: 'S-2291847' },
    status: 'OPEN',
    priority: 'HIGH',
    due: '2h left',
    assignee: null,
    description:
      'My cohort’s results were published on 28 November but my Statistics II grade still shows “pending” on the portal. I need the transcript for an internship application with a 15 December deadline. Exam number 2291847-ST2.',
    tags: ['results-week', 'transcript'],
    attachment: 'portal-screenshot.png (412 KB)',
    comments: [],
    events: [
      { when: 'Today, 09:14', text: 'Ticket created by Lena Fischer — category Results & Grades' },
      { when: 'Today, 09:14', text: 'SLA clock started — target 72h (due 12 Dec, 09:14)' },
    ],
  },
  {
    ref: 'CD-2026-00418',
    title: 'Two end-of-term exams scheduled in the same slot (12 Jan, 09:00)',
    category: 'Examinations',
    department: 'Exams Office',
    student: { name: 'Jonas Dekker', program: 'LLB European Law, Year 3', ref: 'S-2210443' },
    status: 'IN_PROGRESS',
    priority: 'URGENT',
    due: '6h left',
    overdue: false,
    assignee: { name: 'E. Kovács', initials: ['E', 'K'] },
    description:
      'Constitutional Law and International Trade Law are both timetabled for 12 January at 09:00 in the published exam grid. Twelve students in my cohort are affected. Please move one sitting or arrange a deferred slot.',
    tags: ['exam-clash', 'cohort-wide'],
    comments: [
      {
        author: 'Eszter Kovács',
        initials: ['E', 'K'],
        role: 'Exams Officer',
        when: 'Today, 10:02',
        body: 'Thank you Jonas — I can confirm the clash in the grid. Timetabling has a room free at 14:00 the same day; I am waiting for the Trade Law examiner to confirm invigilation before we move it.',
      },
      {
        author: 'Eszter Kovács',
        initials: ['E', 'K'],
        role: 'Internal note',
        when: 'Today, 10:05',
        body: 'Internal: examiner M. Brandt is on leave until 09/01 — if no confirmation by Friday, escalate to the Deputy Registrar and offer deferred sittings to all 12 affected students.',
        internal: true,
      },
    ],
    events: [
      { when: 'Yesterday, 16:40', text: 'Ticket created by Jonas Dekker — category Examinations' },
      { when: 'Yesterday, 16:52', text: 'Claimed by Eszter Kovács — status OPEN → IN_PROGRESS' },
      { when: 'Today, 10:02', text: 'Public reply sent — first response in 17h 22m' },
    ],
  },
  {
    ref: 'CD-2026-00413',
    title: 'Tuition instalment deducted twice — request refund of duplicate charge',
    category: 'Fees & Payments',
    department: 'Student Accounts',
    student: { name: 'Amara Osei', program: 'MSc Data Science, Year 1', ref: 'S-2288102' },
    status: 'PENDING_STUDENT',
    priority: 'HIGH',
    due: '1d overdue',
    overdue: true,
    assignee: { name: 'P. Nowak', initials: ['P', 'N'] },
    description:
      'My bank shows two deductions of €1,450 on 2 December for the spring instalment — one via the portal and one via standing order. Please refund the duplicate.',
    tags: ['duplicate-payment', 'refund'],
    attachment: 'bank-statement-dec.pdf (88 KB)',
    comments: [
      {
        author: 'Piotr Nowak',
        initials: ['P', 'N'],
        role: 'Accounts Officer',
        when: '03 Dec, 11:20',
        body: 'I can see both charges against your student account. Before finance releases the refund, could you confirm the IBAN ending 4417 is the account both deductions came from?',
      },
    ],
    events: [
      { when: '02 Dec, 18:03', text: 'Ticket created by Amara Osei — category Fees & Payments' },
      { when: '03 Dec, 09:11', text: 'Assigned to Piotr Nowak — status OPEN → IN_PROGRESS' },
      { when: '03 Dec, 11:20', text: 'Status IN_PROGRESS → PENDING_STUDENT (awaiting IBAN confirmation) — SLA paused' },
    ],
  },
  {
    ref: 'CD-2026-00425',
    title: 'Week 6 topic taught in Quantitative Methods is not in the published syllabus',
    category: 'Syllabus & Curriculum',
    department: 'Registry',
    student: { name: 'Sofia Marino', program: 'BSc Economics, Year 1', ref: 'S-2301155' },
    status: 'OPEN',
    priority: 'MEDIUM',
    due: '2d left',
    assignee: null,
    description:
      'The syllabus my cohort was admitted under (v2024.2) lists Monte Carlo methods in Week 8, but lectures have moved it to Week 6 and dropped the bootstrapping seminar. Will the exam reflect the new order?',
    tags: ['syllabus-mismatch'],
    comments: [],
    events: [{ when: 'Today, 08:47', text: 'Ticket created by Sofia Marino — category Syllabus & Curriculum' }],
  },
  {
    ref: 'CD-2026-00402',
    title: 'Heating failure in accommodation Block C, floors 2–4',
    category: 'Hostel & Accommodation',
    department: 'Accommodation Office',
    student: { name: 'Daan Vermeer', program: 'BA International Relations, Year 2', ref: 'S-2255901' },
    status: 'RESOLVED',
    priority: 'URGENT',
    due: 'Resolved in 9h',
    assignee: { name: 'M. Silva', initials: ['M', 'S'] },
    description:
      'No heating since Monday evening across floors 2–4 of Block C. Overnight temperatures below 5°C. Several residents have reported it at the front desk with no ticket reference.',
    tags: ['maintenance', 'welfare'],
    comments: [
      {
        author: 'Marta Silva',
        initials: ['M', 'S'],
        role: 'Accommodation Manager',
        when: 'Tue, 07:55',
        body: 'Facilities confirmed a failed circulation pump; a replacement was fitted overnight and heating was restored to all floors at 06:40 this morning. Block C residents received an announcement and a €15 utility credit. Apologies for the delay.',
      },
    ],
    events: [
      { when: 'Mon, 22:10', text: 'Ticket created by Daan Vermeer — priority raised to URGENT by duty manager' },
      { when: 'Tue, 06:40', text: 'Heating restored — status IN_PROGRESS → RESOLVED (9h, within 12h SLA)' },
    ],
  },
  {
    ref: 'CD-2026-00396',
    title: 'Cannot log in to the learning portal after password reset',
    category: 'IT & Network',
    department: 'IT Service Desk',
    student: { name: 'Karim Haddad', program: 'BEng Civil Engineering, Year 3', ref: 'S-2233781' },
    status: 'CLOSED',
    priority: 'LOW',
    due: 'Closed',
    assignee: { name: 'IT Desk', initials: ['I', 'D'] },
    description:
      'Password reset email arrived but the new password is rejected by the LMS. Portal and email work fine.',
    tags: ['sso'],
    comments: [
      {
        author: 'IT Service Desk',
        initials: ['I', 'D'],
        role: 'Support Engineer',
        when: '28 Nov, 14:32',
        body: 'The LMS was caching your previous credential hash. We forced a sync and you should be able to log in now — confirmed working on your account. Closing this ticket; you can reopen within 7 days if it recurs.',
      },
    ],
    events: [
      { when: '28 Nov, 13:02', text: 'Ticket created by Karim Haddad — category IT & Network' },
      { when: '28 Nov, 14:32', text: 'Status IN_PROGRESS → RESOLVED (1h 30m, within 8h SLA)' },
      { when: '05 Dec, 14:32', text: 'Auto-closed after 7 days without reopen — status RESOLVED → CLOSED' },
    ],
  },
];

const FILTERS = [
  { value: 'ALL', label: 'All tickets' },
  { value: 'OPEN', label: 'Open' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'RESOLVED', label: 'Resolved' },
] as const;

export function ProductMock() {
  const [tickets, setTickets] = React.useState<MockTicket[]>(SEED_TICKETS);
  const [filter, setFilter] = React.useState<string>('ALL');
  const [openRef, setOpenRef] = React.useState<string | null>(null);

  const visible = tickets.filter((t) => filter === 'ALL' || t.status === filter);
  const active = tickets.find((t) => t.ref === openRef) ?? null;

  function countFor(value: string) {
    return value === 'ALL' ? tickets.length : tickets.filter((t) => t.status === value).length;
  }

  function resolveTicket(ref: string) {
    setTickets((prev) =>
      prev.map((t) => (t.ref === ref ? { ...t, status: 'RESOLVED' as TicketStatus, due: 'Resolved just now' } : t)),
    );
    setOpenRef(null);
    toastSuccess(`${ref} marked as resolved`, 'The student is notified and can reopen within 7 days.');
  }

  return (
    <div className="relative" aria-label="CampusDesk product preview">
      <Card className="overflow-hidden shadow-lg">
        {/* Window chrome — decorative */}
        <div className="flex items-center gap-2 border-b border-line bg-canvas px-4 py-2.5" aria-hidden>
          <span className="size-2.5 rounded-pill bg-danger/40" />
          <span className="size-2.5 rounded-pill bg-warn/50" />
          <span className="size-2.5 rounded-pill bg-accent-500/50" />
          <span className="ml-3 truncate rounded-pill bg-surface px-3 py-0.5 text-2xs text-muted ring-1 ring-inset ring-line">
            aldenburg.campusdesk.eu/app/tickets
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 border-b border-line px-4 pt-2 sm:px-5">
          <Tabs
            items={FILTERS.map((f) => ({ value: f.value, label: f.label, count: countFor(f.value) }))}
            value={filter}
            onChange={setFilter}
            size="sm"
            className="border-b-0"
          />
          <span className="hidden shrink-0 items-center gap-1.5 pb-2 text-2xs font-medium text-muted sm:flex">
            <Lock className="size-3" aria-hidden />
            Staff view · Aldenburg University
          </span>
        </div>

        {/* Ticket queue */}
        <ul className="divide-y divide-line">
          {visible.map((t) => (
            <li key={t.ref}>
              <button
                type="button"
                onClick={() => setOpenRef(t.ref)}
                aria-haspopup="dialog"
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-brand-50/50 sm:gap-4 sm:px-5"
              >
                <span className="hidden w-28 shrink-0 font-mono text-2xs text-muted-soft sm:block">{t.ref}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{t.title}</span>
                  <span className="mt-0.5 flex items-center gap-2 text-2xs text-muted">
                    <span className="truncate">{t.category}</span>
                    <span aria-hidden>·</span>
                    <span className="truncate">{t.student.name}</span>
                  </span>
                </span>
                <span className="hidden shrink-0 md:block">
                  <PriorityBadge priority={t.priority} />
                </span>
                <span className="hidden shrink-0 sm:block">
                  <StatusBadge status={t.status} />
                </span>
                <span
                  className={cn(
                    'hidden w-24 shrink-0 text-right text-2xs font-medium tabular-nums lg:block',
                    t.overdue ? 'text-danger' : t.status === 'RESOLVED' || t.status === 'CLOSED' ? 'text-accent-600' : 'text-muted',
                  )}
                >
                  {t.due}
                </span>
                <span className="hidden w-8 shrink-0 justify-end lg:flex">
                  {t.assignee ? (
                    <Avatar firstName={t.assignee.initials[0]} lastName={t.assignee.initials[1]} size="sm" />
                  ) : (
                    <span className="flex size-8 items-center justify-center rounded-pill border border-dashed border-line-strong text-2xs text-muted-soft" aria-label="Unassigned">
                      ?
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
          {visible.length === 0 && (
            <li className="flex flex-col items-center gap-2 px-4 py-12 text-center">
              <Inbox className="size-7 text-brand-300" aria-hidden />
              <p className="text-sm font-medium text-ink">No tickets in this view</p>
              <p className="text-xs text-muted">A quiet queue is the goal — announcements and the KB got you here.</p>
            </li>
          )}
        </ul>

        <div className="flex items-center justify-between border-t border-line bg-canvas/60 px-4 py-2.5 text-2xs text-muted sm:px-5">
          <span>Live mock — click any ticket to open the detail drawer</span>
          <span className="hidden sm:inline">SLA colours: amber = due soon, red = breached</span>
        </div>
      </Card>

      {/* Ticket detail drawer */}
      <Drawer
        open={active !== null}
        onClose={() => setOpenRef(null)}
        title={active ? active.title : ''}
        subtitle={active ? `${active.ref} · ${active.student.name} (${active.student.ref}) · ${active.student.program}` : undefined}
        badge={active ? <StatusBadge status={active.status} /> : undefined}
        footer={
          active && (
            <>
              <Button variant="outline" size="sm" onClick={() => setOpenRef(null)}>
                Close
              </Button>
              {active.status !== 'RESOLVED' && active.status !== 'CLOSED' && (
                <Button variant="accent" size="sm" onClick={() => resolveTicket(active.ref)}>
                  <CheckCircle2 aria-hidden />
                  Mark as resolved
                </Button>
              )}
            </>
          )
        }
      >
        {active && (
          <div className="space-y-6 pb-2">
            <div className="flex flex-wrap items-center gap-2">
              <PriorityBadge priority={active.priority} />
              <Badge tone="brand">{active.category}</Badge>
              <Badge tone="neutral">{active.department}</Badge>
              <span className={cn('text-xs font-medium tabular-nums', active.overdue ? 'text-danger' : 'text-muted')}>
                Due: {active.due}
              </span>
              {active.assignee ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                  <Avatar firstName={active.assignee.initials[0]} lastName={active.assignee.initials[1]} size="xs" />
                  {active.assignee.name}
                </span>
              ) : (
                <Badge tone="warn" size="sm">Unassigned</Badge>
              )}
            </div>

            <section aria-label="Ticket description">
              <p className="text-sm leading-relaxed text-ink-soft">{active.description}</p>
              {active.tags.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {active.tags.map((tag) => (
                    <Tag key={tag}>{tag}</Tag>
                  ))}
                </div>
              )}
              {active.attachment && (
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-control border border-line bg-canvas px-2.5 py-1.5 text-xs text-muted">
                  <Paperclip className="size-3.5" aria-hidden />
                  {active.attachment}
                </p>
              )}
            </section>

            <section aria-label="Conversation">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                <MessageSquare className="size-3.5" aria-hidden />
                Conversation
              </h3>
              <div className="mt-3 space-y-3">
                {active.comments.length === 0 && (
                  <p className="rounded-control border border-dashed border-line-strong bg-canvas/60 px-3 py-4 text-xs text-muted">
                    No replies yet — first-response time is being tracked against the SLA.
                  </p>
                )}
                {active.comments.map((c, i) => (
                  <article
                    key={i}
                    className={cn(
                      'rounded-control border px-3.5 py-3',
                      c.internal ? 'border-warn/30 bg-warn-soft/40' : 'border-line bg-surface',
                    )}
                  >
                    <header className="flex flex-wrap items-center gap-2">
                      <Avatar firstName={c.initials[0]} lastName={c.initials[1]} size="xs" />
                      <span className="text-xs font-semibold text-ink">{c.author}</span>
                      <span className={cn('text-2xs', c.internal ? 'font-semibold text-[#92600A]' : 'text-muted')}>
                        {c.internal ? 'Internal note — students never see this' : c.role}
                      </span>
                      <span className="ml-auto text-2xs text-muted">{c.when}</span>
                    </header>
                    <p className="mt-2 text-sm leading-relaxed text-ink-soft">{c.body}</p>
                  </article>
                ))}
                {!['RESOLVED', 'CLOSED'].includes(active.status) && (
                  <div className="flex items-center gap-2 rounded-control border border-line bg-canvas px-3 py-2.5">
                    <input
                      className="flex-1 bg-transparent text-xs text-muted outline-none"
                      placeholder="Write a reply to the student…"
                      aria-label="Reply (mock — not sent)"
                      readOnly
                      tabIndex={-1}
                    />
                    <Send className="size-3.5 shrink-0 text-brand-400" aria-hidden />
                  </div>
                )}
              </div>
            </section>

            <section aria-label="Activity log">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                <History className="size-3.5" aria-hidden />
                Audit trail
              </h3>
              <ol className="mt-3 space-y-2.5 border-l border-line pl-4">
                {active.events.map((ev, i) => (
                  <li key={i} className="relative text-xs leading-relaxed text-muted">
                    <span className="absolute -left-[21px] top-1 size-2 rounded-pill bg-brand-300" aria-hidden />
                    <span className="font-medium text-ink-soft">{ev.when}</span> — {ev.text}
                  </li>
                ))}
              </ol>
            </section>
          </div>
        )}
      </Drawer>
    </div>
  );
}
