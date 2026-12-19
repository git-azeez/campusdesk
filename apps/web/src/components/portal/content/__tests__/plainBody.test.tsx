import * as React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { parsePlainBody, plainExcerpt, readingTime } from '@/lib/portal/plainBody';
import { PlainBody } from '@/components/portal/PlainBody';

describe('parsePlainBody', () => {
  it('parses ## headings with their level', () => {
    expect(parsePlainBody('## What is happening\nSomething.')).toEqual([
      { type: 'heading', level: 2, text: 'What is happening' },
      { type: 'paragraph', text: 'Something.' },
    ]);
    expect(parsePlainBody('# Title')[0]).toEqual({ type: 'heading', level: 1, text: 'Title' });
    expect(parsePlainBody('### Sub-sub')[0]).toEqual({ type: 'heading', level: 3, text: 'Sub-sub' });
  });

  it('groups consecutive - items into one unordered list', () => {
    expect(parsePlainBody('- Check your details\n- Read the results\n- Raise a ticket')).toEqual([
      { type: 'list', ordered: false, items: ['Check your details', 'Read the results', 'Raise a ticket'] },
    ]);
  });

  it('parses ordered lists and keeps them separate from unordered ones', () => {
    const blocks = parsePlainBody('1. Sign in\n2. Open Exams\n- Meanwhile, check email');
    expect(blocks[0]).toEqual({ type: 'list', ordered: true, items: ['Sign in', 'Open Exams'] });
    expect(blocks[1]).toEqual({ type: 'list', ordered: false, items: ['Meanwhile, check email'] });
  });

  it('returns nothing for empty or missing bodies', () => {
    expect(parsePlainBody('')).toEqual([]);
    expect(parsePlainBody(null)).toEqual([]);
    expect(parsePlainBody(undefined)).toEqual([]);
  });
});

describe('PlainBody rendering — escaping', () => {
  const ATTACK = '<script>alert("pwned")</script>';

  it('never creates real HTML elements from body content', () => {
    const { container } = render(<PlainBody body={`## Heading\n${ATTACK}\n<img src=x onerror=alert(1)>`} />);

    // The only elements are the ones the renderer itself chose.
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('[onerror]')).toBeNull();
    // The attack string is visible as literal, escaped text.
    expect(container.textContent).toContain(ATTACK);
    expect(container.textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('renders ## headings as heading elements and - lists as list items', () => {
    render(<PlainBody body={'## What you need to do\n- Check your contact details\n- Read the results first'} />);

    const heading = screen.getByRole('heading', { level: 4, name: 'What you need to do' });
    expect(heading).toBeInTheDocument();

    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Check your contact details');
    expect(items[1]).toHaveTextContent('Read the results first');
  });

  it('shows a placeholder for an empty body instead of crashing', () => {
    render(<PlainBody body="" />);
    expect(screen.getByText('Nothing written yet.')).toBeInTheDocument();
  });
});

describe('plainExcerpt and readingTime', () => {
  it('collapses headings and lists into one line for cards', () => {
    const excerpt = plainExcerpt('## Short answer\nYou can ask within 10 days.\n- No fee\n- One appeal');
    expect(excerpt).toContain('Short answer');
    expect(excerpt).toContain('No fee · One appeal');
    expect(excerpt).not.toContain('\n');
  });

  it('truncates long excerpts with an ellipsis', () => {
    const long = 'word '.repeat(100);
    const excerpt = plainExcerpt(long.trim(), 50);
    expect(excerpt.length).toBe(50);
    expect(excerpt.endsWith('…')).toBe(true);
  });

  it('floors reading time at one minute', () => {
    expect(readingTime('Three short words')).toBe(1);
    expect(readingTime('word '.repeat(600).trim())).toBe(3);
    expect(readingTime(null)).toBe(1);
  });
});
