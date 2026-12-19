import { SettingsTabs } from '@/components/portal/admin/SettingsTabs';

/**
 * /app/settings — institution, categories and departments (ADMIN).
 * The screen component carries its own role gate and the tab container;
 * see src/components/portal/admin/SettingsTabs.tsx.
 */
export default function SettingsPage() {
  return <SettingsTabs />;
}
