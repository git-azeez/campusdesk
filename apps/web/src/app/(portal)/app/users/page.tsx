import { UsersTable } from '@/components/portal/admin/UsersTable';

/**
 * /app/users — people management (ADMIN and SUPER_ADMIN).
 * The screen component carries its own `isManagerRole` gate, filters, table,
 * modals and bulk invite; see src/components/portal/admin/UsersTable.tsx.
 */
export default function UsersPage() {
  return <UsersTable />;
}
