/**
 * Bulk-selection state for the ticket queue.
 *
 * A plain reducer over `string[]` so it is trivially unit-testable and the
 * queue page never hand-rolls set arithmetic. Order is preserved (insertion
 * order) so "select all on page" reads predictably in the action bar.
 */

export type SelectionAction =
  | { type: 'toggle'; id: string }
  | { type: 'remove'; id: string }
  | { type: 'selectMany'; ids: string[] }
  | { type: 'deselectMany'; ids: string[] }
  /** Page-level checkbox: selects every id, or deselects them when all are already in. */
  | { type: 'toggleAll'; ids: string[] }
  | { type: 'clear' };

export function isAllSelected(selected: readonly string[], ids: readonly string[]): boolean {
  return ids.length > 0 && ids.every((id) => selected.includes(id));
}

export function selectionReducer(selected: string[], action: SelectionAction): string[] {
  switch (action.type) {
    case 'toggle':
      return selected.includes(action.id) ? selected.filter((id) => id !== action.id) : [...selected, action.id];
    case 'remove':
      return selected.filter((id) => id !== action.id);
    case 'selectMany': {
      const next = [...selected];
      for (const id of action.ids) if (!next.includes(id)) next.push(id);
      return next;
    }
    case 'deselectMany':
      return selected.filter((id) => !action.ids.includes(id));
    case 'toggleAll':
      return isAllSelected(selected, action.ids)
        ? selected.filter((id) => !action.ids.includes(id))
        : selectionReducer(selected, { type: 'selectMany', ids: action.ids });
    case 'clear':
      return [];
    default:
      return selected;
  }
}
