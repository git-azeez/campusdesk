import type { Metadata } from 'next';
import { Inter, Fraunces } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/providers';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

const fraunces = Fraunces({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-fraunces',
  axes: ['SOFT', 'WONK'],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? 'https://campusdesk.eu'),
  title: {
    default: 'CampusDesk — Student services desk for modern institutions',
    template: '%s · CampusDesk',
  },
  description:
    'CampusDesk gives universities and colleges one professional desk for every student query — syllabus, exams, topics, results, fees and accommodation — with SLAs, announcements and reporting built in.',
  keywords: [
    'student helpdesk',
    'university ticketing',
    'student query resolution',
    'campus announcements',
    'exam results support',
    'higher education software',
  ],
  authors: [{ name: 'CampusDesk' }],
  creator: 'CampusDesk',
  publisher: 'CampusDesk',
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    locale: 'en_GB',
    url: 'https://campusdesk.eu',
    siteName: 'CampusDesk',
    title: 'CampusDesk — every student query, resolved',
    description:
      'A multi-tenant service desk for educational institutions: ticketing for syllabus, exams and results, announcements, self-service knowledge base and SLA reporting.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CampusDesk — every student query, resolved',
    description: 'Ticketing, announcements and SLA reporting for universities and colleges.',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
  },
  formatDetection: { telephone: false },
};

export const viewport = {
  themeColor: '#0E4C92',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh bg-canvas font-sans text-ink antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
