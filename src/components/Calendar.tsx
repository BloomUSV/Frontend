import { useCallback, useEffect, useMemo, useState } from 'react';
import { getCalendarEvents } from '../services/calendarService';
import type {
  CalendarEvent,
  CalendarView,
  Resource,
  TimeSlot,
} from '../types/resource';
import './Calendar.css';

const DAY_START_HOUR = 6;
const DAY_END_HOUR = 22;
const SLOT_MINUTES = 30;
const SLOT_HEIGHT_PX = 60;
const WEEK_SLOT_HEIGHT_PX = 40;

function formatTime(date: Date): string {
  return date.toLocaleTimeString('ro-RO', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}
function formatDayHeader(date: Date): string {
  return date.toLocaleDateString('ro-RO', { weekday: 'short', day: 'numeric' });
}
function formatMonthYear(date: Date): string {
  return date.toLocaleDateString('ro-RO', { month: 'long', year: 'numeric' });
}
function addDays(date: Date, days: number): Date {
  const r = new Date(date);
  r.setDate(r.getDate() + days);
  return r;
}
function addMonths(date: Date, months: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + months, 1);
}
function startOfDay(date: Date): Date {
  const r = new Date(date);
  r.setHours(0, 0, 0, 0);
  return r;
}
function startOfWeek(date: Date): Date {
  const r = startOfDay(date);
  const d = r.getDay();
  const off = (d + 6) % 7;
  r.setDate(r.getDate() - off);
  return r;
}
function generateTimeSlots(): TimeSlot[] {
  const slots: TimeSlot[] = [];
  for (let h = DAY_START_HOUR; h < DAY_END_HOUR; h++) {
    for (const m of [0, 30]) {
      const start = new Date();
      start.setHours(h, m, 0, 0);
      const end = new Date(start);
      end.setMinutes(end.getMinutes() + SLOT_MINUTES);
      slots.push({
        label: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
        start,
        end,
      });
    }
  }
  return slots;
}
function getEventLayout(
  event: CalendarEvent,
  day: Date,
  slotHeight = SLOT_HEIGHT_PX,
) {
  const dayStart = new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    DAY_START_HOUR,
  );
  const dayEnd = new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    DAY_END_HOUR,
  );
  const eventStart = new Date(event.startsAt);
  const eventEnd = new Date(event.endsAt);
  const visibleStart = new Date(
    Math.max(eventStart.getTime(), dayStart.getTime()),
  );
  const visibleEnd = new Date(Math.min(eventEnd.getTime(), dayEnd.getTime()));

  if (visibleEnd <= visibleStart) return null;

  return {
    top:
      ((visibleStart.getTime() - dayStart.getTime()) /
        (SLOT_MINUTES * 60_000)) *
      slotHeight,
    height: Math.max(
      24,
      ((visibleEnd.getTime() - visibleStart.getTime()) /
        (SLOT_MINUTES * 60_000)) *
        slotHeight,
    ),
  };
}
function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
function eventsOnDay(events: CalendarEvent[], day: Date): CalendarEvent[] {
  const ds = startOfDay(day);
  const de = new Date(ds);
  de.setDate(de.getDate() + 1);
  return events.filter(
    (e) => new Date(e.startsAt) < de && new Date(e.endsAt) > ds,
  );
}
function isTimeSlotFree(
  slotStart: Date,
  slotEnd: Date,
  dayEvents: CalendarEvent[],
): boolean {
  return !dayEvents.some(
    (e) => new Date(e.startsAt) < slotEnd && new Date(e.endsAt) > slotStart,
  );
}

type CalendarProps = {
  resources: Resource[];
  resourcesLoading: boolean;
  resourcesError: string | null;
  onBook?: (preset: {
    resourceId: string;
    startsAt: string;
    endsAt: string;
  }) => void;
};

export default function Calendar({
  resources,
  resourcesLoading,
  resourcesError,
  onBook,
}: CalendarProps) {
  const [view, setView] = useState<CalendarView>('week');
  const [selectedResource, setSelectedResource] = useState<Resource | null>(
    null,
  );
  const [viewDate, setViewDate] = useState(startOfDay(new Date()));
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<{
    start: Date;
    end: Date;
    day: Date;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timeSlots = useMemo(() => generateTimeSlots(), []);
  const viewStart = useMemo(() => {
    if (view === 'day') return startOfDay(viewDate);
    if (view === 'week') return startOfWeek(viewDate);
    const firstDay = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
    return startOfWeek(firstDay);
  }, [view, viewDate]);
  const viewEnd = useMemo(() => {
    if (view === 'day') {
      const e = new Date(viewStart);
      e.setDate(e.getDate() + 1);
      return e;
    }
    if (view === 'week') {
      const e = new Date(viewStart);
      e.setDate(e.getDate() + 7);
      return e;
    }
    const lastDay = new Date(
      viewDate.getFullYear(),
      viewDate.getMonth() + 1,
      0,
    );
    return addDays(startOfWeek(lastDay), 7);
  }, [view, viewDate, viewStart]);
  useEffect(() => {
    if (!selectedResource) {
      setEvents([]);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    const controller = new AbortController();
    getCalendarEvents(
      {
        start: viewStart.toISOString(),
        end: viewEnd.toISOString(),
        resourceId: selectedResource.id,
      },
      controller.signal,
    )
      .then((data) => {
        if (!controller.signal.aborted) setEvents(data);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Nu am putut încărca evenimentele.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [selectedResource, viewStart, viewEnd]);
  const handlePrev = useCallback(() => {
    setSelectedSlot(null);
    setViewDate((d) => {
      if (view === 'day') return addDays(d, -1);
      if (view === 'week') return addDays(d, -7);
      return addMonths(d, -1);
    });
  }, [view]);
  const handleNext = useCallback(() => {
    setSelectedSlot(null);
    setViewDate((d) => {
      if (view === 'day') return addDays(d, 1);
      if (view === 'week') return addDays(d, 7);
      return addMonths(d, 1);
    });
  }, [view]);
  const handleToday = useCallback(() => {
    setSelectedSlot(null);
    setViewDate(startOfDay(new Date()));
  }, []);
  const handleDayClick = useCallback(
    (day: Date, slotIndex: number) => {
      if (!selectedResource || !onBook) return;
      const slot = timeSlots[slotIndex];
      const start = new Date(
        day.getFullYear(),
        day.getMonth(),
        day.getDate(),
        slot.start.getHours(),
        slot.start.getMinutes(),
      );
      const end = new Date(
        day.getFullYear(),
        day.getMonth(),
        day.getDate(),
        slot.end.getHours(),
        slot.end.getMinutes(),
      );
      setSelectedSlot({ start, end, day });
      onBook({
        resourceId: selectedResource.id,
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
      });
    },
    [selectedResource, timeSlots, onBook],
  );
  const isSelectedSlot = useCallback(
    (day: Date, slotIndex: number) => {
      if (!selectedSlot) return false;
      const slotStart = timeSlots[slotIndex]?.start;
      return (
        isSameDay(day, selectedSlot.day) &&
        slotStart?.getHours() === selectedSlot.start.getHours() &&
        slotStart?.getMinutes() === selectedSlot.start.getMinutes()
      );
    },
    [selectedSlot, timeSlots],
  );
  const dayColumns = useMemo(() => {
    if (view === 'day') return [startOfDay(viewDate)];
    if (view === 'week') {
      const days: Date[] = [];
      for (let i = 0; i < 7; i++) days.push(addDays(startOfWeek(viewDate), i));
      return days;
    }
    const days: Date[] = [];
    const first = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
    const start = startOfWeek(first);
    const last = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0);
    const end = addDays(startOfWeek(last), 7);
    let current = start;
    while (current < end) {
      days.push(new Date(current));
      current = addDays(current, 1);
    }
    return days;
  }, [view, viewDate]);
  const isCurrentMonth = useCallback(
    (day: Date) =>
      day.getMonth() === viewDate.getMonth() &&
      day.getFullYear() === viewDate.getFullYear(),
    [viewDate],
  );
  return (
    <div className="calendar-page">
      <div className="calendar-header">
        <div className="calendar-header-left">
          <button
            className="icon-button"
            onClick={handlePrev}
            aria-label="Interval anterior"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <h2 className="calendar-title">
            {view === 'day'
              ? formatDayHeader(viewDate)
              : view === 'week'
                ? `${formatDayHeader(viewStart)} – ${formatDayHeader(addDays(viewEnd, -1))}`
                : formatMonthYear(viewDate)}
          </h2>
          <button
            className="icon-button"
            onClick={handleNext}
            aria-label="Interval următor"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
          <button
            className="icon-button icon-button-today"
            onClick={handleToday}
          >
            Azi
          </button>
        </div>
        <div className="calendar-header-center">
          <div
            className="view-toggle"
            role="group"
            aria-label="Vizualizare calendar"
          >
            {(['day', 'week', 'month'] as CalendarView[]).map((v) => (
              <button
                key={v}
                className={`view-btn ${view === v ? 'active' : ''}`}
                onClick={() => {
                  setSelectedSlot(null);
                  setView(v);
                }}
                aria-pressed={view === v}
              >
                {v === 'day' ? 'Zi' : v === 'week' ? 'Săptămână' : 'Lună'}
              </button>
            ))}
          </div>
        </div>
        <div className="calendar-header-right">
          <label
            className="resource-selector-label"
            htmlFor="calendar-resource"
          >
            Resursă
          </label>
          <select
            id="calendar-resource"
            className="resource-select"
            disabled={resourcesLoading || resources.length === 0}
            value={selectedResource?.id ?? ''}
            onChange={(e) => {
              const id = e.target.value;
              if (!id) {
                setSelectedResource(null);
                return;
              }
              const resource = resources.find((item) => item.id === id);
              setSelectedResource(resource ?? null);
              setSelectedSlot(null);
            }}
          >
            <option value="">
              {resourcesLoading
                ? 'Se încarcă resursele...'
                : resources.length === 0
                  ? 'Nu există resurse disponibile'
                  : 'Selectează o resursă'}
            </option>
            {resources.map((resource) => (
              <option key={resource.id} value={resource.id}>
                {resource.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="calendar-legend" aria-label="Legendă calendar">
        <span>
          <i className="legend-swatch legend-available" />
          Disponibil
        </span>
        <span>
          <i className="legend-swatch legend-reservation" />
          Rezervat
        </span>
        <span>
          <i className="legend-swatch legend-maintenance" />
          Mentenanță
        </span>
      </div>
      {resourcesError && (
        <div className="calendar-error" role="alert">
          {resourcesError}
        </div>
      )}
      {error && (
        <div className="calendar-error" role="alert">
          {error}
        </div>
      )}
      {!selectedResource ? (
        <div className="calendar-empty">
          <p>
            {resources.length === 0 && !resourcesLoading
              ? 'Nu există resurse disponibile în catalog.'
              : 'Selectează o resursă pentru a vedea disponibilitatea.'}
          </p>
        </div>
      ) : (
        <>
          {view === 'day' && (
            <DayView
              day={startOfDay(viewDate)}
              events={events}
              timeSlots={timeSlots}
              loading={loading}
              onDayClick={onBook ? handleDayClick : undefined}
              isSelectedSlot={isSelectedSlot}
            />
          )}
          {view === 'week' && (
            <WeekView
              days={dayColumns as Date[]}
              events={events}
              timeSlots={timeSlots}
              loading={loading}
              onDayClick={onBook ? handleDayClick : undefined}
              isSelectedSlot={isSelectedSlot}
            />
          )}
          {view === 'month' && (
            <MonthView
              days={dayColumns as Date[]}
              events={events}
              isCurrentMonth={isCurrentMonth}
              onDayClick={(day) => {
                setSelectedSlot(null);
                setViewDate(startOfDay(day));
                setView('day');
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

function DayView({
  day,
  events,
  timeSlots,
  loading,
  onDayClick,
  isSelectedSlot,
}: {
  day: Date;
  events: CalendarEvent[];
  timeSlots: TimeSlot[];
  loading: boolean;
  onDayClick?: (day: Date, slotIndex: number) => void;
  isSelectedSlot: (day: Date, slotIndex: number) => boolean;
}) {
  const dayEvents = useMemo(() => eventsOnDay(events, day), [events, day]);
  if (loading) {
    return (
      <div className="calendar-loading" role="status">
        Se încarcă evenimentele…
      </div>
    );
  }
  const totalHeight = timeSlots.length * SLOT_HEIGHT_PX;
  return (
    <div className="calendar-day-view">
      <div className="day-view-grid">
        <div className="time-axis">
          <div className="time-axis-header" aria-hidden="true" />
          {timeSlots.map((slot) => (
            <div key={slot.label} className="time-slot-label">
              {slot.label}
            </div>
          ))}
        </div>
        <div className="day-column">
          <div className="day-column-header">
            {formatDayHeader(day)} <span>{day.getDate()}</span>
          </div>
          <div
            className="day-column-body day-view-body"
            style={{ height: `${totalHeight}px` }}
          >
            {timeSlots.map((slot, index) => {
              const slotStart = new Date(
                day.getFullYear(),
                day.getMonth(),
                day.getDate(),
                slot.start.getHours(),
                slot.start.getMinutes(),
              );
              const slotEnd = new Date(
                day.getFullYear(),
                day.getMonth(),
                day.getDate(),
                slot.end.getHours(),
                slot.end.getMinutes(),
              );
              const free = isTimeSlotFree(slotStart, slotEnd, dayEvents);
              const selected = isSelectedSlot(day, index);
              return (
                <div
                  key={index}
                  className={`free-slot ${free ? 'free' : 'occupied'} ${free && onDayClick ? 'bookable' : ''} ${selected ? 'selected' : ''}`}
                  style={{
                    top: `${index * SLOT_HEIGHT_PX}px`,
                    height: `${SLOT_HEIGHT_PX}px`,
                  }}
                  onClick={
                    free && onDayClick
                      ? () => onDayClick(day, index)
                      : undefined
                  }
                />
              );
            })}
            {dayEvents.map((event) => {
              const evStart = new Date(event.startsAt);
              const evEnd = new Date(event.endsAt);
              const layout = getEventLayout(event, day);
              if (!layout) return null;
              const isMaintenance = event.type === 'maintenance';
              return (
                <div
                  key={event.id}
                  className={`calendar-event ${isMaintenance ? 'event-maintenance' : 'event-reservation'}`}
                  style={{
                    top: `${layout.top}px`,
                    height: `${layout.height}px`,
                  }}
                  title={`${event.title} — ${formatTime(evStart)}–${formatTime(evEnd)}${event.reason ? `\n${event.reason}` : ''}`}
                >
                  <div className="event-title">{event.title}</div>
                  <div className="event-time">
                    {formatTime(evStart)} – {formatTime(evEnd)}
                  </div>
                  {isMaintenance && event.reason && (
                    <div className="event-reason">{event.reason}</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function WeekView({
  days,
  events,
  timeSlots,
  loading,
  onDayClick,
  isSelectedSlot,
}: {
  days: Date[];
  events: CalendarEvent[];
  timeSlots: TimeSlot[];
  loading: boolean;
  onDayClick?: (day: Date, slotIndex: number) => void;
  isSelectedSlot: (day: Date, slotIndex: number) => boolean;
}) {
  if (loading) {
    return (
      <div className="calendar-loading" role="status">
        Se încarcă evenimentele…
      </div>
    );
  }
  const totalHeight = timeSlots.length * WEEK_SLOT_HEIGHT_PX;
  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    days.forEach((d) => {
      map.set(d.toDateString(), eventsOnDay(events, d));
    });
    return map;
  }, [events, days]);
  return (
    <div className="calendar-week-view">
      <div className="week-view-grid">
        <div className="time-axis">
          <div className="time-axis-header" aria-hidden="true" />
          {timeSlots.map((slot) => (
            <div key={slot.label} className="time-slot-label">
              {slot.label}
            </div>
          ))}
        </div>
        {days.map((day) => {
          const dayEvents = eventsByDay.get(day.toDateString()) || [];
          return (
            <div key={day.toDateString()} className="day-column">
              <div className="day-column-header">
                {formatDayHeader(day)} <span>{day.getDate()}</span>
              </div>
              <div
                className="day-column-body"
                style={{ height: `${totalHeight}px` }}
              >
                {timeSlots.map((slot, index) => {
                  const slotStart = new Date(
                    day.getFullYear(),
                    day.getMonth(),
                    day.getDate(),
                    slot.start.getHours(),
                    slot.start.getMinutes(),
                  );
                  const slotEnd = new Date(
                    day.getFullYear(),
                    day.getMonth(),
                    day.getDate(),
                    slot.end.getHours(),
                    slot.end.getMinutes(),
                  );
                  const free = isTimeSlotFree(slotStart, slotEnd, dayEvents);
                  const selected = isSelectedSlot(day, index);
                  return (
                    <div
                      key={index}
                      className={`free-slot ${free ? 'free' : 'occupied'} ${free && onDayClick ? 'bookable' : ''} ${selected ? 'selected' : ''}`}
                      style={{
                        top: `${index * WEEK_SLOT_HEIGHT_PX}px`,
                        height: `${WEEK_SLOT_HEIGHT_PX}px`,
                      }}
                      onClick={
                        free && onDayClick
                          ? () => onDayClick(day, index)
                          : undefined
                      }
                    />
                  );
                })}
                {dayEvents.map((event) => {
                  const evStart = new Date(event.startsAt);
                  const evEnd = new Date(event.endsAt);
                  const layout = getEventLayout(
                    event,
                    day,
                    WEEK_SLOT_HEIGHT_PX,
                  );
                  if (!layout) return null;
                  const isMaintenance = event.type === 'maintenance';
                  return (
                    <div
                      key={event.id}
                      className={`calendar-event ${isMaintenance ? 'event-maintenance' : 'event-reservation'}`}
                      style={{
                        top: `${layout.top}px`,
                        height: `${layout.height}px`,
                      }}
                      title={`${event.title} — ${formatTime(evStart)}–${formatTime(evEnd)}${event.reason ? `\n${event.reason}` : ''}`}
                    >
                      <div className="event-title">{event.title}</div>
                      <div className="event-time">
                        {formatTime(evStart)} – {formatTime(evEnd)}
                      </div>
                      {isMaintenance && event.reason && (
                        <div className="event-reason">{event.reason}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
function MonthView({
  days,
  events,
  isCurrentMonth,
  onDayClick,
}: {
  days: Date[];
  events: CalendarEvent[];
  isCurrentMonth: (day: Date) => boolean;
  onDayClick: (day: Date) => void;
}) {
  const weeks = useMemo(() => {
    const result: Date[][] = [];
    let week: Date[] = [];
    days.forEach((day, i) => {
      week.push(day);
      if (week.length === 7 || i === days.length - 1) {
        result.push(week);
        week = [];
      }
    });
    return result;
  }, [days]);
  return (
    <div className="calendar-month-view">
      <div className="month-grid">
        {['Lun', 'Mar', 'Mie', 'Joi', 'Vin', 'Sâm', 'Dum'].map((label, i) => (
          <div key={i} className="month-weekday">
            {label}
          </div>
        ))}
        {weeks.map((week, wi) => (
          <div key={wi} className="month-week">
            {week.map((day) => {
              const dayEvents = eventsOnDay(events, day);
              const today = isSameDay(day, new Date());
              const current = isCurrentMonth(day);
              const dateLabel = day.toLocaleDateString('ro-RO', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              });
              return (
                <button
                  type="button"
                  key={day.toDateString()}
                  className={`month-cell ${!current ? 'other-month' : ''} ${today ? 'today' : ''} ${dayEvents.length > 0 ? 'has-events' : ''}`}
                  aria-label={`Vezi disponibilitatea pentru ${dateLabel}${dayEvents.length ? `, ${dayEvents.length} evenimente` : ''}`}
                  onClick={() => onDayClick(day)}
                >
                  <span className="month-day-number">{day.getDate()}</span>
                  {dayEvents.length > 0 && (
                    <span
                      className={`month-event-summary ${dayEvents[0].type === 'maintenance' ? 'event-maintenance' : 'event-reservation'}`}
                      aria-hidden="true"
                      title={dayEvents[0].title}
                    >
                      <span className="month-event-title">
                        {dayEvents[0].title}
                      </span>
                      {dayEvents.length > 1 && (
                        <span className="month-event-count">
                          +{dayEvents.length - 1}
                        </span>
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
