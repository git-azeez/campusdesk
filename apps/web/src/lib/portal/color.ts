/**
 * Tenant branding helpers. Institutions set `primaryColor` in Settings; the shell
 * writes it to `--cd-tenant-primary`. These are pure so they can be unit-tested
 * without a DOM.
 */

const HEX3 = /^#([0-9a-f]{3})$/i;
const HEX6 = /^#([0-9a-f]{6})$/i;

export function isHexColor(value: string | null | undefined): value is string {
  if (!value) return false;
  return HEX3.test(value.trim()) || HEX6.test(value.trim());
}

/** Expands `#abc` to `#aabbcc`; returns null for anything else. */
export function normaliseHex(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  const three = HEX3.exec(trimmed);
  if (three) {
    const [r, g, b] = three[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  const six = HEX6.exec(trimmed);
  return six ? six[0].toLowerCase() : null;
}

export function hexToRgb(hex: string | null | undefined): { r: number; g: number; b: number } | null {
  const normalised = normaliseHex(hex);
  if (!normalised) return null;
  return {
    r: parseInt(normalised.slice(1, 3), 16),
    g: parseInt(normalised.slice(3, 5), 16),
    b: parseInt(normalised.slice(5, 7), 16),
  };
}

/** Relative luminance per WCAG 2.1. */
export function relativeLuminance(hex: string | null | undefined): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const channel = (value: number) => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [light, dark] = la > lb ? [la, lb] : [lb, la];
  return (light + 0.05) / (dark + 0.05);
}

/** Pick black or white text for AA contrast on the given background. */
export function readableOn(hex: string | null | undefined): '#FFFFFF' | '#05152A' {
  const normalised = normaliseHex(hex);
  if (!normalised) return '#FFFFFF';
  return contrastRatio(normalised, '#FFFFFF') >= contrastRatio(normalised, '#05152A') ? '#FFFFFF' : '#05152A';
}

/** A quiet tint of the tenant colour for backgrounds and hover states. */
export function tenantSoftColor(hex: string | null | undefined, alpha = 0.08): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return 'rgba(14, 76, 146, 0.08)';
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

/** Validates a colour a user typed into the branding field. */
export function sanitizeBrandColor(value: string | null | undefined, fallback = '#0E4C92'): string {
  return normaliseHex(value) ?? fallback;
}
