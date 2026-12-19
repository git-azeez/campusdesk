import { describe, expect, it } from 'vitest';
import { isAllSelected, selectionReducer } from '../selection';

describe('selectionReducer', () => {
  it('toggles an id in and back out', () => {
    let state = selectionReducer([], { type: 'toggle', id: 'a' });
    expect(state).toEqual(['a']);
    state = selectionReducer(state, { type: 'toggle', id: 'a' });
    expect(state).toEqual([]);
  });

  it('never duplicates on toggle', () => {
    const state = selectionReducer(['a'], { type: 'toggle', id: 'a' });
    expect(state).toEqual([]);
  });

  it('removes a single id', () => {
    const state = selectionReducer(['a', 'b', 'c'], { type: 'remove', id: 'b' });
    expect(state).toEqual(['a', 'c']);
  });

  it('selectMany unions without duplicates and preserves insertion order', () => {
    const state = selectionReducer(['a'], { type: 'selectMany', ids: ['a', 'b', 'c'] });
    expect(state).toEqual(['a', 'b', 'c']);
  });

  it('deselectMany removes only the given ids', () => {
    const state = selectionReducer(['a', 'b', 'c'], { type: 'deselectMany', ids: ['b'] });
    expect(state).toEqual(['a', 'c']);
  });

  it('toggleAll selects a page when none are selected', () => {
    const state = selectionReducer([], { type: 'toggleAll', ids: ['a', 'b'] });
    expect(state).toEqual(['a', 'b']);
  });

  it('toggleAll clears the page when all are already selected', () => {
    const state = selectionReducer(['a', 'b'], { type: 'toggleAll', ids: ['a', 'b'] });
    expect(state).toEqual([]);
  });

  it('toggleAll tops up a partial page rather than clearing it', () => {
    const state = selectionReducer(['a'], { type: 'toggleAll', ids: ['a', 'b'] });
    expect(state).toEqual(['a', 'b']);
  });

  it('toggleAll keeps selections from other pages when clearing this one', () => {
    const state = selectionReducer(['other', 'a', 'b'], { type: 'toggleAll', ids: ['a', 'b'] });
    expect(state).toEqual(['other']);
  });

  it('clear empties everything', () => {
    expect(selectionReducer(['a', 'b'], { type: 'clear' })).toEqual([]);
  });
});

describe('isAllSelected', () => {
  it('is false for an empty page', () => {
    expect(isAllSelected(['a'], [])).toBe(false);
  });
  it('is true only when every page id is selected', () => {
    expect(isAllSelected(['a', 'b'], ['a', 'b'])).toBe(true);
    expect(isAllSelected(['a'], ['a', 'b'])).toBe(false);
  });
});
