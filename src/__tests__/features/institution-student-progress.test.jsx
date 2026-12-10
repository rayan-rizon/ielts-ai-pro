import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { StudentRoster } from '@/features/institution/components/students/StudentRoster';
import {
  isInactive,
  matchesRow,
  rosterRows,
  trend,
} from '@/features/institution/services/studentProgress';

const now = Date.now();
const daysAgo = (n) => new Date(now - n * 864e5).toISOString();

const seats = [
  {
    id: 'a',
    status: 'active',
    recipient_email: 'nusrat@x.test',
    recipient_name: 'Nusrat',
    batch_id: 'b1',
  },
  {
    id: 'b',
    status: 'active',
    recipient_email: 'arif@x.test',
    recipient_name: 'Arif',
    batch_id: null,
  },
  { id: 'c', status: 'invited', recipient_email: 'tanvir@x.test', batch_id: 'b1' },
  { id: 'd', status: 'available' },
];
const students = [
  {
    seat_id: 'a',
    name: 'Nusrat Jahan',
    estimated_band: 6.5,
    target_band: 7,
    last_active: daysAgo(0),
    tests_7d: 4,
    skills: { reading: { latest: 7, previous: 6.5 }, writing: { latest: 6, previous: 6.5 } },
  },
  {
    seat_id: 'b',
    name: 'Arif Hossain',
    estimated_band: 5.5,
    last_active: daysAgo(12),
    tests_7d: 0,
    skills: {},
  },
];
const batches = [{ id: 'b1', name: 'Morning batch', exam_date: null }];

describe('student progress helpers', () => {
  it('builds roster rows from claimed and invited seats only', () => {
    const rows = rosterRows(seats, students);
    expect(rows.map((r) => r.seat.id)).toEqual(['a', 'b', 'c']);
    expect(rows[2].progress).toBeNull();
  });

  it('flags a week without practice or sign-in, and reads score trends', () => {
    expect(isInactive(students[1], now)).toBe(true);
    expect(isInactive(students[0], now)).toBe(false);
    expect(isInactive(null, now)).toBe(false);
    expect(trend({ latest: 7, previous: 6.5 })).toBe('up');
    expect(trend({ latest: 6, previous: 6.5 })).toBe('down');
    expect(trend({ latest: 6 })).toBe('none');
  });

  it('filters by batch, no batch, status and search', () => {
    const rows = rosterRows(seats, students);
    const pick = (f) =>
      rows.filter((r) => matchesRow(r, { query: '', status: 'all', batch: 'all', ...f }));
    expect(pick({ batch: 'b1' }).map((r) => r.seat.id)).toEqual(['a', 'c']);
    expect(pick({ batch: 'none' }).map((r) => r.seat.id)).toEqual(['b']);
    expect(pick({ status: 'inactive' }).map((r) => r.seat.id)).toEqual(['b']);
    expect(pick({ query: 'jahan' }).map((r) => r.seat.id)).toEqual(['a']);
  });
});

describe('student roster', () => {
  const handlers = { onBatchSave: vi.fn(), onBatchRemove: vi.fn(), onMove: vi.fn() };
  beforeEach(() => {
    Object.values(handlers).forEach((fn) => fn.mockReset());
  });
  const renderRoster = () =>
    render(
      <StudentRoster
        seats={seats}
        progress={{ data: { batches, students }, loaded: true, error: '', reload: vi.fn() }}
        busy={false}
        rowProps={{
          admin: false,
          busy: false,
          usable: () => true,
          statusActive: true,
          act: vi.fn(),
          open: vi.fn(),
        }}
        {...handlers}
      />
    );

  it('shows band, scores and activity, and narrows to a batch', () => {
    renderRoster();
    const nusrat = screen.getByRole('row', { name: /Nusrat Jahan/ });
    expect(nusrat).toHaveTextContent('6.5');
    expect(within(nusrat).getByLabelText('up')).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Arif Hossain/ })).toHaveTextContent('12 days ago');
    expect(screen.getByRole('row', { name: /tanvir@x.test/ })).toHaveTextContent('Not joined yet');
    fireEvent.click(screen.getByRole('radio', { name: /Morning batch/ }));
    expect(screen.queryByRole('row', { name: /Arif Hossain/ })).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^All\s*2$/ })).toBeInTheDocument();
  });

  it('moves selected students into a batch and clears the selection', async () => {
    handlers.onMove.mockResolvedValue({ moved: 1 });
    renderRoster();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Arif Hossain' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Move selected students to a batch' }), {
      target: { value: 'b1' },
    });
    await waitFor(() => expect(handlers.onMove).toHaveBeenCalledWith(['b'], 'b1'));
    await waitFor(() =>
      expect(
        screen.queryByRole('combobox', { name: 'Move selected students to a batch' })
      ).not.toBeInTheDocument()
    );
  });

  it('creates a batch with an exam date', async () => {
    handlers.onBatchSave.mockResolvedValue({ id: 'b2', name: 'Evening' });
    renderRoster();
    fireEvent.click(screen.getByRole('button', { name: /New batch/ }));
    fireEvent.change(screen.getByLabelText('Batch name'), { target: { value: 'Evening' } });
    fireEvent.click(screen.getByRole('button', { name: 'Choose an exam date' }));
    fireEvent.click(await screen.findByRole('button', { name: 'In 2 months' }));
    const expected = new Date();
    expected.setHours(0, 0, 0, 0);
    expected.setMonth(expected.getMonth() + 2);
    const iso = `${expected.getFullYear()}-${String(expected.getMonth() + 1).padStart(2, '0')}-${String(expected.getDate()).padStart(2, '0')}`;
    expect(screen.getByRole('button', { name: /^Exam date, / })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Create batch' }));
    await waitFor(() =>
      expect(handlers.onBatchSave).toHaveBeenCalledWith({
        name: 'Evening',
        exam_date: iso,
        batch_id: undefined,
      })
    );
  });
});
