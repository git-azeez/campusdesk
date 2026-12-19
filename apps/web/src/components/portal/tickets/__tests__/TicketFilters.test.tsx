import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TicketFilters, type TicketFiltersProps } from '../TicketFilters';
import type { Category, Department, User } from '@/lib/api/types';

const categories = [
  { id: 'c1', name: 'Exams' },
  { id: 'c2', name: 'Fees' },
] as Category[];

const departments = [{ id: 'd1', name: 'Registry' }] as Department[];
const users = [{ id: 'u1', firstName: 'Ada', lastName: 'Lovelace' }] as User[];

function setup(overrides: Partial<TicketFiltersProps> = {}) {
  const props: TicketFiltersProps = {
    search: '',
    onSearchChange: vi.fn(),
    priority: '',
    onPriorityChange: vi.fn(),
    categoryId: '',
    onCategoryChange: vi.fn(),
    departmentId: '',
    onDepartmentChange: vi.fn(),
    assignedToId: '',
    onAssignedToChange: vi.fn(),
    categories,
    departments,
    users,
    showAssignee: false,
    activeCount: 0,
    onClear: vi.fn(),
    ...overrides,
  };
  render(<TicketFilters {...props} />);
  return props;
}

describe('TicketFilters', () => {
  it('renders a labelled search box and reports typing', async () => {
    const user = userEvent.setup();
    const props = setup();
    const search = screen.getByLabelText('Search tickets');
    // The input is controlled by the parent; with the prop pinned to '' each
    // keystroke reports the character typed against an empty value. We assert
    // the wiring (onChange fires with the typed character), not accumulation.
    await user.type(search, 'f');
    expect(props.onSearchChange).toHaveBeenCalledWith('f');
  });

  it('reports a priority change with the selected value', async () => {
    const user = userEvent.setup();
    const props = setup();
    await user.selectOptions(screen.getByLabelText('Filter by priority'), 'HIGH');
    expect(props.onPriorityChange).toHaveBeenCalledWith('HIGH');
  });

  it('reports a category change', async () => {
    const user = userEvent.setup();
    const props = setup();
    await user.selectOptions(screen.getByLabelText('Filter by category'), 'c2');
    expect(props.onCategoryChange).toHaveBeenCalledWith('c2');
  });

  it('hides the assignee filter for students', () => {
    setup({ showAssignee: false });
    expect(screen.queryByLabelText('Filter by assignee')).not.toBeInTheDocument();
  });

  it('shows the assignee filter for the desk', () => {
    setup({ showAssignee: true });
    expect(screen.getByLabelText('Filter by assignee')).toBeInTheDocument();
  });

  it('only shows the clear button when filters are active', async () => {
    const user = userEvent.setup();
    const props = setup({ activeCount: 2 });
    const clear = screen.getByRole('button', { name: /clear filters/i });
    await user.click(clear);
    expect(props.onClear).toHaveBeenCalled();
  });

  it('hides the clear affordance with no active filters', () => {
    setup({ activeCount: 0 });
    expect(screen.queryByRole('button', { name: /clear filters/i })).not.toBeInTheDocument();
  });
});
