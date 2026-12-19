import type { Config } from 'tailwindcss';

/**
 * CampusDesk design tokens.
 * Keep these in sync with docs/CONTRACT.md §5 and src/app/globals.css.
 * Navy carries authority, teal means "resolved", amber/red are reserved for
 * priority and SLA so they never lose meaning in the ticket UI.
 */
const config: Config = {
  darkMode: ['class'],
  content: ['./src/**/*.{ts,tsx,mdx}'],
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: '1.25rem', lg: '2rem' },
      screens: { '2xl': '1200px' },
    },
    extend: {
      colors: {
        brand: {
          50: '#EEF4FC',
          100: '#D8E5F7',
          200: '#B0C9EE',
          300: '#7FA6E0',
          400: '#4C7ECD',
          500: '#2A5FB3',
          600: '#0E4C92',
          700: '#0B3C74',
          800: '#0A2E58',
          900: '#08223F',
          950: '#05152A',
          DEFAULT: '#0E4C92',
        },
        accent: {
          50: '#E6FBF7',
          100: '#C4F4EB',
          200: '#8EE9DA',
          300: '#4FD8C4',
          400: '#1CC4AC',
          500: '#00B39A',
          600: '#00917E',
          700: '#00705F',
          800: '#005246',
          900: '#003A32',
          DEFAULT: '#00B39A',
        },
        ink: {
          DEFAULT: '#0B1220',
          soft: '#243044',
        },
        muted: {
          DEFAULT: '#5A6B82',
          soft: '#8494A9',
        },
        line: {
          DEFAULT: '#E3E9F2',
          strong: '#CBD6E4',
        },
        canvas: '#F6F8FB',
        surface: '#FFFFFF',
        warn: { DEFAULT: '#F59E0B', soft: '#FEF3C7' },
        danger: { DEFAULT: '#DC2626', soft: '#FEE2E2' },
        success: { DEFAULT: '#00B39A', soft: '#D1FAE5' },
        info: { DEFAULT: '#2563EB', soft: '#DBEAFE' },
        violet: { DEFAULT: '#7C3AED', soft: '#EDE9FE' },
        slate: { DEFAULT: '#64748B', soft: '#F1F5F9' },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['var(--font-fraunces)', 'Fraunces', 'Georgia', 'Cambria', 'serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      borderRadius: {
        card: '14px',
        control: '10px',
        pill: '999px',
      },
      boxShadow: {
        sm: '0 1px 2px rgba(11,18,32,.06)',
        DEFAULT: '0 1px 3px rgba(11,18,32,.08), 0 1px 2px rgba(11,18,32,.04)',
        md: '0 8px 24px -12px rgba(11,18,32,.18)',
        lg: '0 24px 60px -24px rgba(11,18,32,.28)',
        focus: '0 0 0 3px rgba(42,95,179,.18)',
        inset: 'inset 0 1px 0 rgba(255,255,255,.06)',
      },
      backgroundImage: {
        'grid-light':
          'linear-gradient(to right, rgba(227,233,242,.7) 1px, transparent 1px), linear-gradient(to bottom, rgba(227,233,242,.7) 1px, transparent 1px)',
        'hero-glow':
          'radial-gradient(60% 60% at 50% 0%, rgba(42,95,179,.14) 0%, rgba(246,248,251,0) 70%)',
        'navy-gradient': 'linear-gradient(160deg, #08223F 0%, #0E4C92 55%, #0B3C74 100%)',
      },
      backgroundSize: {
        grid: '56px 56px',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(10px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(.97)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        'slide-in-right': {
          from: { transform: 'translateX(100%)' },
          to: { transform: 'translateX(0)' },
        },
        'slide-in-left': {
          from: { transform: 'translateX(-100%)' },
          to: { transform: 'translateX(0)' },
        },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        'pulse-ring': {
          '0%': { boxShadow: '0 0 0 0 rgba(0,179,154,.45)' },
          '70%': { boxShadow: '0 0 0 10px rgba(0,179,154,0)' },
          '100%': { boxShadow: '0 0 0 0 rgba(0,179,154,0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in .2s ease-out both',
        'fade-up': 'fade-up .35s ease-out both',
        'scale-in': 'scale-in .18s ease-out both',
        'slide-in-right': 'slide-in-right .26s cubic-bezier(.32,.72,0,1) both',
        'slide-in-left': 'slide-in-left .26s cubic-bezier(.32,.72,0,1) both',
        shimmer: 'shimmer 1.6s infinite',
        'pulse-ring': 'pulse-ring 2s ease-out infinite',
      },
      transitionTimingFunction: {
        spring: 'cubic-bezier(.32,.72,0,1)',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};

export default config;
