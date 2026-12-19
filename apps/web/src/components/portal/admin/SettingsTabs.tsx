'use client';

/**
 * /app/settings — institution, categories and departments (ADMIN).
 *
 * The shell already refuses the route for non-managers; the RoleGate below is
 * the page's own defence and also turns SUPER_ADMIN away towards /app/admin,
 * because a platform owner has no single institution to configure.
 */
import * as React from 'react';
import { Building2, FolderTree, Layers } from 'lucide-react';
import { Tabs } from '@/components/ui';
import { PageHeader } from '@/components/portal/PageHeader';
import { isManagerRole, isPlatformRole } from '@/lib/portal/nav';
import { RoleGate } from './RoleGate';
import { BrandingPanel } from './BrandingPanel';
import { CategoriesPanel } from './CategoriesPanel';
import { DepartmentsPanel } from './DepartmentsPanel';

type SettingsTab = 'institution' | 'categories' | 'departments';

export function SettingsTabs() {
  return (
    <RoleGate
      allow={(role) => isManagerRole(role) && !isPlatformRole(role)}
      guidance="Institution settings belong to each institution's own administrator. Platform owners manage institutions under Institutions."
    >
      <SettingsScreen />
    </RoleGate>
  );
}

function SettingsScreen() {
  const [tab, setTab] = React.useState<SettingsTab>('institution');

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        description="Your institution's identity, the categories students raise tickets against, and the departments that answer them. Changes here shape every ticket from the moment it is submitted."
      />

      <Tabs
        items={[
          { value: 'institution', label: 'Institution', icon: <Building2 aria-hidden /> },
          { value: 'categories', label: 'Categories', icon: <FolderTree aria-hidden /> },
          { value: 'departments', label: 'Departments', icon: <Layers aria-hidden /> },
        ]}
        value={tab}
        onChange={(next) => setTab(next as SettingsTab)}
      />

      <div role="tabpanel" id={`settings-panel-${tab}`} aria-label={`${tab} settings`}>
        {tab === 'institution' && <BrandingPanel />}
        {tab === 'categories' && <CategoriesPanel />}
        {tab === 'departments' && <DepartmentsPanel />}
      </div>
    </div>
  );
}
