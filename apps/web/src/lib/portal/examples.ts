/**
 * Worked examples — the product teaches itself.
 *
 * These are rendered by `<ExamplePanel>` in each major area. They are written
 * the way an experienced university registry manager would brief a new member of
 * the service desk: concrete, specific, and about the difference a good ticket
 * makes to resolution time. Edit the copy here, not in the components.
 */

export interface WorkedExample {
  id: string;
  kicker: string;
  title: string;
  intro: string;
  /** Optional side-by-side good/bad comparison. */
  comparison?: {
    goodLabel: string;
    goodTitle: string;
    goodBody: string[];
    badLabel: string;
    badTitle: string;
    badBody: string[];
  };
  /** A single model artefact shown as it would appear in the product. */
  sample?: {
    label: string;
    title: string;
    meta?: string;
    body: string;
  };
  takeaways: { heading: string; points: string[] };
}

export const EXAMPLES: Record<string, WorkedExample> = {
  'new-ticket': {
    id: 'new-ticket',
    kicker: 'Worked example',
    title: 'A ticket that gets answered today, and one that waits a week',
    intro:
      'Both of these arrived in the same morning queue. The first was resolved in four hours. The second took nine days and three rounds of chasing — not because it was harder, but because nobody could act on it until they knew which module, which sitting and which student record they were looking at.',
    comparison: {
      goodLabel: 'Resolved in 4 hours',
      goodTitle: 'CS3204 final exam, May sitting: Question 3 references a topic removed from the syllabus',
      goodBody: [
        'Module: CS3204 Distributed Systems (B.Tech Computer Science, Year 3, Semester 6).',
        'Sitting: final examination, 14 May, morning paper, Hall B.',
        'What happened: Question 3 asks candidates to "compare Raft leader election with the Paxos variant described in §7.4 of the syllabus". Section 7.4 was removed when the syllabus was revised on 12 February (revision CS3204/v3), and our lecture slides stopped at §7.3.',
        'What I expected: the question to draw only from the published v3 syllabus, as the revision note said the change applied to assessments from the May sitting onwards.',
        'Who is affected: all 84 candidates in Hall B, not only me. Two classmates have the same query.',
        'Attached: a photograph of page 3 of the question paper and a screenshot of the v3 syllabus revision note.',
        'I would like: confirmation of how Question 3 will be marked, and whether the marks will be normalised.',
      ],
      badLabel: 'Nine days, three chases',
      badTitle: 'Exam problem',
      badBody: [
        '"There was a mistake in my exam paper and it is not fair. Please look into this urgently."',
        'No module code, so the desk cannot tell which of 340 exam papers is meant.',
        'No date or sitting, so the exams officer has to ask before she can find the paper.',
        'No description of what was wrong — "a mistake" could mean a typo, a missing page or an out-of-syllabus question, and each goes to a different team.',
        'No attachment, so the query has to be verified against the physical paper.',
        'Marked URGENT, which pulls it ahead of a genuine medical-extension request that was actually due that day.',
      ],
    },
    takeaways: {
      heading: 'Why the first one moves faster',
      points: [
        'A module code lets the desk route it to the right school immediately. "Exam problem" has to be triaged by hand, and triage is where tickets age.',
        'An exact date and sitting lets the exams officer pull the paper without writing back to you. Every question we have to ask costs a working day.',
        'Stating what you expected versus what actually happened turns an opinion into something we can check against a regulation — in this case the 12 February syllabus revision note.',
        'An attachment is evidence. A photograph of the question paper means we can confirm the problem in minutes instead of scheduling a meeting.',
        'Naming who else is affected changes the priority honestly. Eighty-four candidates is a systemic issue; one candidate is an individual query.',
        'Priority should describe impact, not frustration. URGENT is reserved for something that blocks an exam, a result release or a payment deadline today.',
      ],
    },
  },

  announcement: {
    id: 'announcement',
    kicker: 'Worked example',
    title: 'An announcement that stops the tickets arriving',
    intro:
      'A good announcement is written to be quoted back at a student in three weeks. It carries the date it takes effect, who it affects, what changes, what the student must do, and where to go if the answer does not cover them.',
    sample: {
      label: 'Model announcement — published, pinned, expires 30 September',
      title: 'Autumn results release: 12 September, 10:00, and what to do if a grade is missing',
      meta: 'Audience: all students · Pinned · Published by the Examinations Office',
      body: `## What is happening
Autumn examination results for all taught programmes will be released on Thursday 12 September at 10:00 (UK time) in the student portal under Results. No results will be issued by email or telephone before that time.

## Who this affects
Every taught undergraduate and postgraduate student who sat an assessment in the May–August window. Research students and students on deferred assessment are not included; those results follow on 3 October.

## What you need to do
- Check your contact details in the portal before 11 September. Notifications are sent to your registered university email only.
- Read the results in the portal first. The transcript PDF is generated on 13 September and will not appear before then.
- If a module grade is missing rather than withheld, raise a ticket under Results within 10 working days of release. Include your roll number, the module code and the assessment you sat.

## What happens next
Requests for a remark must be submitted by 26 September using the Reassessment form; there is no fee for a first remark request. Board of Examiners decisions on remarks are published on 14 October.

## Where to go if this does not answer your question
Raise a ticket under the Results category. The service desk answers within one working day; the Examinations Office holds clinics in the Registry building, room G04, on Mondays 13:00–15:00 during term.`,
    },
    takeaways: {
      heading: 'What makes this one work',
      points: [
        'The date and time are in the title. Students skim; if the answer is not in the first line they will raise a ticket instead.',
        'It says explicitly who is *not* affected. Half of the "where is my result" tickets every term come from research students and deferrals.',
        'It gives a deadline and a route for the follow-up action, so the announcement itself becomes the instruction the desk quotes back.',
        'An expiry date keeps the portal honest. Pinned announcements that outlive their usefulness are how students learn to ignore the board.',
        'It is written in plain sentences with headings, not as one dense paragraph — it will be read on a phone outside an exam hall.',
      ],
    },
  },

  kb: {
    id: 'kb',
    kicker: 'Worked example',
    title: 'A knowledge-base article that actually deflects a ticket',
    intro:
      'The test of an article is whether a student can act on it without contacting anyone. That means the answer goes first, the eligibility rules are explicit, and every step names the exact form, office and turnaround time.',
    sample: {
      label: 'Model article — Examinations, 1,240 views',
      title: 'Requesting a remark or a reassessment',
      meta: 'Category: Exams · Updated by the Examinations Office',
      body: `## Short answer
You can ask for a remark within 10 working days of your results being published. Submit the Reassessment form from the student portal under Exams. There is no fee for a first request; a second request in the same academic year costs the standard reassessment fee.

## Before you request one
- Check that the grade is genuinely missing or wrong, not withheld. Withheld grades show as "WH" and mean an administrative hold (usually an unpaid fee or an unsubmitted dissertation receipt), not a marking error.
- Confirm the results were published more than 24 hours ago. Transcripts regenerate overnight and a grade can appear without any action from you.
- Read the marker's feedback if it is attached. Around a third of remark requests are withdrawn at this stage because the feedback explains the deduction.

## How to apply
- Sign in to the student portal and open Exams, then Reassessment.
- Select the module code and the assessment component (for example "CS3204 — final examination").
- State, in two or three sentences, what you believe was mis-marked and against which published criterion. "I worked hard" is not a ground; "Question 3 was marked against the v2 rubric although the v3 syllabus applied" is.
- Upload any evidence: the returned script, a screenshot of the syllabus revision, or your feedback sheet.
- Submit. You will receive a portal notification, not an email, when the request is logged.

## What happens next
A second marker re-marks the whole script, not only the part you queried, so the grade can move up or down. The Board of Examiners reviews all remark requests and publishes decisions on the scheduled decision date for that release. Turnaround is 15 working days from submission.

## If the remark is declined
You may appeal once, on the grounds of procedural irregularity only, within 10 working days of the decision. Appeals go to the Academic Appeals Officer, room G04 Registry building, and are handled separately from the remark process.

## Still stuck
Raise a ticket under the Exams category. Include your roll number, the module code and the date your results were published — without those three the desk cannot find your record and will have to write back to you.`,
    },
    takeaways: {
      heading: 'Structure that works',
      points: [
        'The short answer is the first heading. Students who only read one paragraph still leave with the deadline and the form name.',
        'Eligibility and exclusions come before the steps, so an ineligible reader stops early instead of submitting something that will be rejected.',
        'Every step names a real artefact — the form, the field, the upload — not "contact the office".',
        'It states the outcome honestly, including that a remark can lower the grade. Surprises become complaints.',
        'It ends by telling the reader exactly what to put in a ticket, which is how a deflected article still improves the tickets that do arrive.',
      ],
    },
  },

  'sla-chart': {
    id: 'sla-chart',
    kicker: 'How to read this',
    title: 'Reading the created-versus-resolved chart',
    intro:
      'The chart shows the last 14 days. Two lines, one question: is the desk keeping up?',
    sample: {
      label: 'What the two lines mean',
      title: 'Created (navy) versus resolved (teal), last 14 days',
      meta: 'Source: GET /tickets/metrics → trend',
      body: `## Created
The number of tickets raised that day. A spike here is usually external — results day, a fee deadline, a timetable change. It is not a performance problem, but it tells you where to put cover.

## Resolved
The number of tickets moved to Resolved or Closed that day. This is the desk's output.

## Reading the gap
- Lines tracking together: the desk is absorbing demand as it arrives. Leave it alone.
- Created consistently above resolved for three or more days: a backlog is forming. Check the unassigned queue first — an unassigned ticket is invisible to whoever would fix it.
- Resolved above created: the desk is clearing historic backlog. Expect the SLA breach count to fall over the following week.
- Both flat and low: either demand has genuinely dropped, or students are going around the desk by email. Worth checking the support inbox.

## The numbers that matter more than the chart
- SLA breaches: a ticket past its dueAt. This is the number your service-level agreement is written against.
- Average first reply: how long a student waits to know a human has seen it. Target under 4 hours in term time.
- Average resolution: how long to actually fix it. Compare it against each category's defaultSlaHours in Settings, not against a single global figure.
- Unassigned: the queue nobody owns. Clear it every morning before anything else.`,
    },
    takeaways: {
      heading: 'A Monday-morning routine that works',
      points: [
        'Start with SLA breaches, not with the newest tickets. A breach is already a promise broken.',
        'Then clear the unassigned queue. Assignment is the single cheapest intervention available to you.',
        'Then look at the category bar chart: a category carrying a third of all volume is a process problem, not a staffing problem, and usually deserves an announcement or a KB article rather than more hands.',
        'Leave average satisfaction to the end of the week. It moves slowly and reacting to it daily is noise.',
      ],
    },
  },

  triage: {
    id: 'triage',
    kicker: 'Worked example',
    title: 'Working the queue like a registry manager',
    intro:
      'Five minutes a ticket, in this order, and the queue stays honest.',
    sample: {
      label: 'The triage pass',
      title: 'Assign, then set priority, then reply',
      meta: 'Applies to every OPEN ticket in the unassigned queue',
      body: `## 1. Assign it, even to yourself
An unassigned ticket is a ticket nobody is watching. Assignment is what triggers the notification and starts the first-reply clock in a way a student can see.

## 2. Check the priority against impact, not tone
- URGENT: blocks an exam sitting, a result release, a payment deadline or campus access today.
- HIGH: blocks a student's ability to continue this week — a missing grade, a fee dispute with a deadline.
- MEDIUM: everything else that needs an answer.
- LOW: informational, or the student has an alternative route already.
Students self-select URGENT about a third of the time. Downgrading with a one-line explanation ("this does not block the May sitting, so I have set it to High — you will still have an answer before the deadline") is better than silently changing it.

## 3. Move it to In progress before you reply
Replying while the ticket still says Open looks like nobody has taken ownership. The status is the student's only view into your work.

## 4. Reply with the next step and a date
Never close a loop with "we are looking into it". Say what will happen and when: "The exams officer is checking the May paper; you will have an answer by Thursday 16:00." If you need something from the student, set the status to Waiting on student — that stops the SLA clock honestly and tells them the ball is in their court.

## 5. Use internal notes for anything a student should not read
Anything about a marker, a fee waiver decision, another student's record or a draft decision goes in an internal note. Internal notes are never shown to the ticket's author, but they are the record the next member of staff will need in three weeks.

## 6. Resolve, do not close
Resolved lets the student reopen within seven days and lets them rate the outcome. Closed is terminal and should be left to the seven-day expiry or an explicit request.`,
    },
    takeaways: {
      heading: 'Habits that keep SLA breaches near zero',
      points: [
        'Clear the unassigned queue before reading anything else. It is the only queue where a ticket can silently expire.',
        'Answer every ticket the day it arrives, even if the answer is a date rather than a solution. First-reply time is what students remember.',
        'Set Waiting on student the moment you ask for something. It keeps the SLA report accurate and stops you chasing yourself.',
        'Write internal notes as if a colleague will read them in a month, because they will.',
        'If the same query arrives three times in a week, write a KB article or an announcement. That is how the queue gets shorter.',
      ],
    },
  },
};

export type ExampleId = keyof typeof EXAMPLES;
