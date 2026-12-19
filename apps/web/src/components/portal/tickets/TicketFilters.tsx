'use client';

/**
 * Queue filter bar. Presentational: the page owns the state and the data
 * hooks, this component only renders controls and reports changes — which
 * keeps it testable without a QueryClient.
 */
import * as React from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Button, Input, Select } from '@/components/ui';
import { PRIORITY_LABEL, PRIORITY_ORDER } from '@/lib/format';
import type { Category, Department, TicketPriority, User } from '@/lib/api/types';

export interface TicketFiltersProps {
  search: string;
  onSearchChange: (next: string) => void;
  priority: TicketPriority | '';
  onPriorityChange: (next: TicketPriority | '') => void;
  categoryId: string;
  onCategoryChange: (next: string) => void;
  departmentId: string;
  onDepartmentChange: (next: string) => void;
  assignedToId: string;
  onAssignedToChange: (next: string) => void;
  categories?: Category[];
  departments?: Department[];
  users?: User[];
  /** Assignee filter is staff-only — students cannot see who is on the desk. */
  showAssignee?: boolean;
  activeCount: number;
  onClear: () => void;
  disabled?: boolean;
  searchRef?: React.Ref<HTMLInputElement>;
}

export function TicketFilters({
  search,
  onSearchChange,
  priority,
  onPriorityChange,
  categoryId,
  onCategoryChange,
  departmentId,
  onDepartmentChange,
  assignedToId,
  onAssignedToChange,
  categories = [],
  departments = [],
  users = [],
  showAssignee = false,
  activeCount,
  onClear,
  disabled,
  searchRef,
}: TicketFiltersProps) {
  return (
    <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-5">
      <div className="sm:col-span-2 xl:col-span-1">
        <Input
          ref={searchRef}
          type="search"
          value={search}
          disabled={disabled}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search title, ref or body…  ( / )"
          aria-label="Search tickets"
          leading={<Search aria-hidden />}
        />
      </div>

      <Select
        value={priority}
        disabled={disabled}
        onChange={(event) => onPriorityChange(event.target.value as TicketPriority | '')}
        aria-label="Filter by priority"
        placeholder="Any priority"
      >
        {PRIORITY_ORDER.map((value) => (
          <option key={value} value={value}>
            {PRIORITY_LABEL[value]}
          </option>
        ))}
      </Select>

      <Select
        value={categoryId}
        disabled={disabled}
        onChange={(event) => onCategoryChange(event.target.value)}
        aria-label="Filter by category"
        placeholder="Any category"
      >
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </Select>

      <Select
        value={departmentId}
        disabled={disabled}
        onChange={(event) => onDepartmentChange(event.target.value)}
        aria-label="Filter by department"
        placeholder="Any department"
      >
        {departments.map((department) => (
          <option key={department.id} value={department.id}>
            {department.name}
          </option>
        ))}
      </Select>

      {showAssignee && (
        <Select
          value={assignedToId}
          disabled={disabled}
          onChange={(event) => onAssignedToChange(event.target.value)}
          aria-label="Filter by assignee"
          placeholder="Any assignee"
        >
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.firstName} {user.lastName}
            </option>
          ))}
        </Select>
      )}

      {activeCount > 0 && (
        <div className="flex items-center gap-2 sm:col-span-2 xl:col-span-5">
          <p className="flex items-center gap-1.5 text-xs text-muted" aria-live="polite">
            <SlidersHorizontal className="size-3.5" aria-hidden />
            {activeCount} filter{activeCount === 1 ? '' : 's'} active
          </p>
          <Button variant="ghost" size="xs" onClick={onClear} disabled={disabled}>
            <X aria-hidden />
            Clear filters
          </Button>
        </div>
      )}
    </div>
  );
}
