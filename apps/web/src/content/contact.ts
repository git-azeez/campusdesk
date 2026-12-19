/**
 * Contact + newsletter validation. Shared by the client form (instant
 * feedback) and the API route (authoritative check). Pure module — unit tested.
 */
import { z } from 'zod';

/** Common free-mail providers. Buyers are registrars and IT directors —
 *  we ask for an institutional address and validate it softly but firmly. */
const FREE_MAIL_DOMAINS = [
  'gmail.com',
  'googlemail.com',
  'outlook.com',
  'hotmail.com',
  'hotmail.co.uk',
  'live.com',
  'yahoo.com',
  'yahoo.co.uk',
  'yahoo.fr',
  'gmx.com',
  'gmx.de',
  'gmx.net',
  'mail.com',
  'aol.com',
  'icloud.com',
  'me.com',
  'proton.me',
  'protonmail.com',
  'yandex.com',
  'zoho.com',
];

export const ROLES = [
  'Registrar',
  'Head of Student Services',
  'IT Director / CIO',
  'Examinations Officer',
  'Finance / Student Accounts',
  'Accommodation Manager',
  'Procurement',
  'Other',
] as const;

/** Honeypot: humans never see or fill the `website` field. */
const honeypot = z.string().trim().max(0, 'Leave this field empty').optional().or(z.literal(''));

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your full name').max(120, 'Name is too long'),
  email: z
    .string()
    .trim()
    .min(1, 'Work email is required')
    .email('Enter a valid email address')
    .max(254)
    .refine(
      (v) => !FREE_MAIL_DOMAINS.includes(v.split('@')[1]?.toLowerCase() ?? ''),
      'Please use your institutional email address',
    ),
  institution: z
    .string()
    .trim()
    .min(2, 'Please enter your institution name')
    .max(160, 'Institution name is too long'),
  role: z.string().trim().max(80).optional().or(z.literal('')),
  message: z
    .string()
    .trim()
    .min(10, 'Please tell us a little more (at least 10 characters)')
    .max(5000, 'Message is too long (max 5,000 characters)'),
  consent: z
    .boolean()
    .refine((v) => v === true, 'Please accept the privacy notice before sending'),
  website: honeypot,
});

export type ContactInput = z.input<typeof contactSchema>;
export type ContactValues = z.infer<typeof contactSchema>;

export const newsletterSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Enter a valid email address')
    .max(254),
  consent: z
    .boolean()
    .refine((v) => v === true, 'Please confirm you would like to receive the digest'),
  website: honeypot,
});

export type NewsletterInput = z.input<typeof newsletterSchema>;

/** Payload accepted by POST /api/contact. */
export const contactRequestSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('message') }).merge(contactSchema),
  z.object({ kind: z.literal('newsletter') }).merge(newsletterSchema),
]);

export type ContactRequest = z.input<typeof contactRequestSchema>;
