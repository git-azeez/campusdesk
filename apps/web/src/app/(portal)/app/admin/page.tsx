import { InstitutionsTable } from '@/components/portal/admin/InstitutionsTable';

/**
 * /app/admin — platform institution management (SUPER_ADMIN).
 * The screen component carries its own `isPlatformRole` gate, the directory
 * table and the create-institution modal; see
 * src/components/portal/admin/InstitutionsTable.tsx.
 */
export default function AdminPage() {
  return <InstitutionsTable />;
}
