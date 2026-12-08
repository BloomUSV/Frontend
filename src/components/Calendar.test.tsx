import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import Calendar from './Calendar';
import * as calendarService from '../services/calendarService';
import type { CalendarEvent, Resource } from '../types/resource';

vi.mock('../services/calendarService', () => ({
  getCalendarEvents: vi.fn(),
}));

const resource: Resource = {
  id: 'd1b3efc4-48f4-4ec1-9af0-47eccb939600',
  name: 'Microscop de cercetare',
  type: 'equipment',
  description: '',
  location: 'Laboratorul 1',
  state: 'available',
  specifications: {},
  managerId: null,
  isActive: true,
  createdAt: '2025-01-15T10:00:00Z',
  updatedAt: '2025-01-15T10:00:00Z',
};

function renderCalendar(
  resources: Resource[],
  resourcesLoading = false,
  resourcesError: string | null = null,
  onBook = vi.fn(),
) {
  const result = render(
    <Calendar
      resources={resources}
      resourcesLoading={resourcesLoading}
      resourcesError={resourcesError}
      onBook={onBook}
    />,
  );
  return { ...result, onBook };
}

describe('resource availability calendar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(calendarService.getCalendarEvents).mockResolvedValue([]);
  });

  it('lists resources and loads calendar events for the selected resource', async () => {
    renderCalendar([resource]);

    const selector = screen.getByRole('combobox', { name: 'Resursă' });
    expect(
      screen.getByRole('option', { name: 'Microscop de cercetare' }),
    ).toBeInTheDocument();

    fireEvent.change(selector, { target: { value: resource.id } });

    await waitFor(() => {
      expect(calendarService.getCalendarEvents).toHaveBeenCalledWith(
        expect.objectContaining({ resourceId: resource.id }),
        expect.any(AbortSignal),
      );
    });
  });

  it('explains empty and loading resource states in the selector', () => {
    const { rerender } = renderCalendar([], true);
    const selector = screen.getByRole('combobox', { name: 'Resursă' });

    expect(selector).toBeDisabled();
    expect(
      screen.getByRole('option', { name: 'Se încarcă resursele...' }),
    ).toBeInTheDocument();

    rerender(
      <Calendar
        resources={[]}
        resourcesLoading={false}
        resourcesError={null}
        onBook={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('option', { name: 'Nu există resurse disponibile' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Nu există resurse disponibile în catalog.'),
    ).toBeInTheDocument();
  });

  it('uses calendar-month navigation and returns to the actual current day', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 2, 31, 12));

    try {
      renderCalendar([resource]);

      fireEvent.click(screen.getByRole('button', { name: 'Lună' }));
      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
        'martie 2026',
      );

      fireEvent.click(
        screen.getByRole('button', { name: 'Interval anterior' }),
      );
      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
        'februarie 2026',
      );
      fireEvent.click(screen.getByRole('button', { name: 'Interval următor' }));
      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
        'martie 2026',
      );

      fireEvent.click(screen.getByRole('button', { name: 'Zi' }));
      fireEvent.click(
        screen.getByRole('button', { name: 'Interval anterior' }),
      );
      fireEvent.click(screen.getByRole('button', { name: 'Azi' }));
      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
        new Date(2026, 2, 31, 12).toLocaleDateString('ro-RO', {
          weekday: 'short',
          day: 'numeric',
        }),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('opens the selected day from month view without creating a reservation', async () => {
    const onBook = vi.fn();
    renderCalendar([resource], false, null, onBook);

    fireEvent.change(screen.getByRole('combobox', { name: 'Resursă' }), {
      target: { value: resource.id },
    });
    await waitFor(() => {
      expect(calendarService.getCalendarEvents).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Lună' }));
    const todayLabel = new Date().toLocaleDateString('ro-RO', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    fireEvent.click(
      screen.getByRole('button', {
        name: `Vezi disponibilitatea pentru ${todayLabel}`,
      }),
    );

    expect(screen.getByRole('button', { name: 'Zi' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(onBook).not.toHaveBeenCalled();
  });

  it('does not show an error when a calendar request is aborted during navigation', async () => {
    const cancellation = Object.assign(new Error('canceled'), {
      name: 'CanceledError',
    });
    vi.mocked(calendarService.getCalendarEvents)
      .mockImplementationOnce(
        (_params, signal) =>
          new Promise<CalendarEvent[]>((_resolve, reject) => {
            signal?.addEventListener('abort', () => reject(cancellation), {
              once: true,
            });
          }),
      )
      .mockResolvedValue([]);

    renderCalendar([resource]);
    fireEvent.change(screen.getByRole('combobox', { name: 'Resursă' }), {
      target: { value: resource.id },
    });
    await waitFor(() => {
      expect(calendarService.getCalendarEvents).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Zi' }));
    await waitFor(() => {
      expect(calendarService.getCalendarEvents).toHaveBeenCalledTimes(2);
    });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('positions events within the visible timeline and allows free-slot booking', async () => {
    const today = new Date();
    const event: CalendarEvent = {
      id: 'reservation-1',
      resourceId: resource.id,
      resourceName: resource.name,
      reservationId: 'reservation-1',
      maintenanceBlockId: null,
      startsAt: new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
        5,
      ).toISOString(),
      endsAt: new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
        7,
      ).toISOString(),
      status: 'confirmed',
      type: 'reservation',
      title: 'Rezervare test',
      reason: null,
    };
    const onBook = vi.fn();
    vi.mocked(calendarService.getCalendarEvents).mockResolvedValue([event]);
    const { container } = renderCalendar([resource], false, null, onBook);

    fireEvent.change(screen.getByRole('combobox', { name: 'Resursă' }), {
      target: { value: resource.id },
    });
    const eventTitle = await screen.findByText('Rezervare test');
    expect(eventTitle.parentElement).toHaveStyle({
      top: '0px',
      height: '80px',
    });

    const freeSlot = container.querySelector('.free-slot.free');
    expect(freeSlot).not.toBeNull();
    fireEvent.click(freeSlot!);
    expect(onBook).toHaveBeenCalledWith(
      expect.objectContaining({ resourceId: resource.id }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Lună' }));
    expect(screen.getByText('Rezervare test')).toBeInTheDocument();
  });
});
