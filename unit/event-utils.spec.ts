import { expect, test } from "@playwright/test";
import { differenceInMinutes, format } from "date-fns";
import { enUS } from "date-fns/locale";

import type {
  CalendarEvent,
  CalendarInfo,
  DetailedCalendarEvent,
  WeekDay,
} from "../src/components/calendar-types";
import {
  addReminder,
  calculateAllDayEventRows,
  calculateMonthCellLayout,
  calculatePositionedEvents,
  countEventsByDay,
  describeEventTime,
  filterShownEvents,
  generateWeekRow,
  getAllDayEventRange,
  getClickedEventRange,
  getDaySegmentPosition,
  getDrawnEventRange,
  getEventChangeSummary,
  getEventsForDay,
  getKeyboardEventChange,
  getNewEventRange,
  isMultiDayEvent,
  mergeShownEvents,
  moveEventToCalendar,
  resolveEventColor,
} from "../src/lib/event-utils";

/** Helpers in `src/lib/event-utils.ts`, run in Node without a page */

test.describe("calendar helpers", () => {
  const personal: CalendarInfo = {
    id: "personal",
    name: "Personal",
    color: "purple",
    email: "you@example.com",
    defaultReminders: [{ amount: 10, unit: "minutes" }],
  };
  const work: CalendarInfo = {
    id: "work",
    name: "Work",
    color: "gray",
    defaultReminders: [{ amount: 30, unit: "minutes" }],
  };
  const calendars = [personal, work];
  const event: DetailedCalendarEvent = {
    id: "review",
    title: "Review",
    start: new Date("2026-06-03T15:00:00Z"),
    end: new Date("2026-06-03T16:00:00Z"),
    calendarId: "personal",
    calendarEmail: "you@example.com",
    reminders: [{ amount: 1, unit: "hours" }],
  };

  test("an event without its own color takes its calendar's, else blue", () => {
    expect(resolveEventColor(event, calendars)).toBe("purple");
    expect(resolveEventColor({ ...event, color: "green" }, calendars)).toBe(
      "green",
    );
    expect(resolveEventColor({ ...event, calendarId: "gone" }, calendars)).toBe(
      "blue",
    );
    expect(resolveEventColor(event, [])).toBe("blue");
  });

  test("reminders are deduped and sorted by when they fire", () => {
    const reminders = addReminder(event.reminders ?? [], {
      amount: 60,
      unit: "minutes",
    });
    expect(reminders).toBe(event.reminders);
    expect(
      addReminder(
        [
          { amount: 10, unit: "minutes" },
          { amount: 1, unit: "weeks" },
        ],
        { amount: 2, unit: "days" },
      ),
    ).toEqual([
      { amount: 10, unit: "minutes" },
      { amount: 2, unit: "days" },
      { amount: 1, unit: "weeks" },
    ]);
    expect(
      addReminder([{ amount: 1, unit: "weeks" }], { amount: 7, unit: "days" }),
    ).toEqual([{ amount: 1, unit: "weeks" }]);
    // An all-day reminder's time of day makes it another moment
    expect(
      addReminder([{ amount: 1, unit: "days" }], {
        amount: 1,
        unit: "days",
        time: { hours: 9, minutes: 0 },
      }),
    ).toEqual([
      { amount: 1, unit: "days", time: { hours: 9, minutes: 0 } },
      { amount: 1, unit: "days" },
    ]);
  });

  test("moving to a calendar swaps the calendar's color, defaults and account only", () => {
    // Drawn in its calendar's color, with hand-set reminders
    expect(moveEventToCalendar(event, work, calendars)).toEqual({
      ...event,
      calendarId: "work",
      calendarEmail: undefined,
    });

    // Its calendar's color and default reminders follow the calendar
    expect(
      moveEventToCalendar(
        {
          ...event,
          color: "purple",
          reminders: [{ amount: 10, unit: "minutes" }],
        },
        work,
        calendars,
      ),
    ).toEqual({
      ...event,
      calendarId: "work",
      calendarEmail: undefined,
      color: "gray",
      reminders: [{ amount: 30, unit: "minutes" }],
    });

    // Its own color stays
    expect(
      moveEventToCalendar({ ...event, color: "green" }, work, calendars).color,
    ).toBe("green");
  });
});

/**
 * New York's clock changes in 2026: Mar 8 has 23 hours (2 AM jumps to 3 AM),
 * Nov 1 has 25 (2 AM falls back to 1 AM)
 */
const SPRING_FORWARD = new Date(2026, 2, 8);
const FALL_BACK = new Date(2026, 10, 1);
const CLOCK_CHANGE_DAYS = [SPRING_FORWARD, FALL_BACK];

/** The whole day, midnight to midnight, on a 15-minute grid */
const FULL_DAY = { snapMinutes: 15, dayStartHour: 0, dayEndHour: 24 };

/** Working hours only, on a 15-minute grid */
const WORK_DAY = { snapMinutes: 15, dayStartHour: 8, dayEndHour: 18 };

function weekDay(date: Date): WeekDay {
  return { date, dayName: "", dayNumber: date.getDate(), isToday: false };
}

/** A time on `day`, by the clock on the wall */
function at(day: Date, hours: number, minutes = 0): Date {
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    hours,
    minutes,
  );
}

function timedEvent(start: Date, end: Date): CalendarEvent {
  return { id: "dst", title: "Standup", start, end };
}

test.describe("time of day on clock-change days", () => {
  for (const day of CLOCK_CHANGE_DAYS) {
    const label = format(day, "MMM d");
    const isoDay = format(day, "yyyy-MM-dd");

    test(`a 9 AM event is drawn on the 9 AM row on ${label}`, () => {
      const event = timedEvent(at(day, 9), at(day, 10));
      const positionedEvents = calculatePositionedEvents(
        [event],
        weekDay(day),
        FULL_DAY,
      );
      expect(positionedEvents).toHaveLength(1);
      expect(positionedEvents[0].top).toBeCloseTo((9 / 24) * 100, 5);
      expect(positionedEvents[0].height).toBeCloseTo((1 / 24) * 100, 5);
    });

    test(`the first visible hour starts at the top on ${label}`, () => {
      const event = timedEvent(at(day, 8), at(day, 9));
      const positionedEvents = calculatePositionedEvents(
        [event],
        weekDay(day),
        WORK_DAY,
      );
      expect(positionedEvents).toHaveLength(1);
      expect(positionedEvents[0].top).toBeCloseTo(0, 5);
      expect(positionedEvents[0].height).toBeCloseTo(10, 5);
    });

    test(`a click on the 9 AM row creates a 9 AM event on ${label}`, () => {
      const { start, end } = getNewEventRange(day, 9 * 60, FULL_DAY);
      expect(format(start, "yyyy-MM-dd HH:mm")).toBe(`${isoDay} 09:00`);
      expect(format(end, "yyyy-MM-dd HH:mm")).toBe(`${isoDay} 10:00`);
    });
  }

  test("Alt+ArrowUp reaches the first visible hour on Mar 8", () => {
    const event = timedEvent(
      at(SPRING_FORWARD, 8, 15),
      at(SPRING_FORWARD, 9, 15),
    );
    const moved = getKeyboardEventChange(
      event,
      "ArrowUp",
      false,
      "week",
      WORK_DAY,
    );
    expect(moved).not.toBeNull();
    if (!moved) return;
    expect(format(moved.start, "HH:mm")).toBe("08:00");
    expect(format(moved.end, "HH:mm")).toBe("09:00");
  });

  test("Alt+ArrowDown reaches the last hour of the day on Nov 1", () => {
    const event = timedEvent(at(FALL_BACK, 22), at(FALL_BACK, 23));
    const moved = getKeyboardEventChange(
      event,
      "ArrowDown",
      false,
      "week",
      FULL_DAY,
    );
    expect(moved).not.toBeNull();
    if (!moved) return;
    expect(format(moved.start, "HH:mm")).toBe("22:15");
    expect(format(moved.end, "HH:mm")).toBe("23:15");
  });

  // Mar 8 has no 2 AM hour in New York. These two pass before the fix too:
  // they keep it from trading the bug for an event with no length.
  test("a click on the 2 AM row creates an hour-long event on Mar 8", () => {
    const { start, end } = getNewEventRange(SPRING_FORWARD, 2 * 60, FULL_DAY);
    expect(differenceInMinutes(end, start)).toBe(60);
  });

  test("Alt+ArrowUp moves a 3 AM event earlier at its length on Mar 8", () => {
    const event = timedEvent(at(SPRING_FORWARD, 3), at(SPRING_FORWARD, 4));
    const moved = getKeyboardEventChange(
      event,
      "ArrowUp",
      false,
      "week",
      FULL_DAY,
    );
    expect(moved).not.toBeNull();
    if (!moved) return;
    expect(moved.start < event.start).toBe(true);
    expect(differenceInMinutes(moved.end, moved.start)).toBe(60);
  });
});

test.describe("events that end at midnight", () => {
  // Monday June 1 2026 and the two days after it
  const monday = new Date(2026, 5, 1);
  const tuesday = new Date(2026, 5, 2);
  const wednesday = new Date(2026, 5, 3);

  // The whole day, midnight to midnight, on a 15-minute grid
  const fullDay = { snapMinutes: 15, dayStartHour: 0, dayEndHour: 24 };

  const toWeekDay = (date: Date): WeekDay => ({
    date,
    dayName: "",
    dayNumber: date.getDate(),
    isToday: false,
  });

  const timed = (start: Date, end: Date): CalendarEvent => ({
    id: "late-call",
    title: "Late call",
    start,
    end,
  });

  // Monday 11 PM to the midnight that starts Tuesday
  const lateCall = timed(new Date(2026, 5, 1, 23), tuesday);
  // Monday 11 PM to Tuesday 12:30 AM: this one does reach into Tuesday
  const overnight = timed(
    new Date(2026, 5, 1, 23),
    new Date(2026, 5, 2, 0, 30),
  );

  test("11 PM to 12 AM is a one-day event", () => {
    expect(isMultiDayEvent(lateCall)).toBe(false);
  });

  test("events that reach past midnight are still multi-day", () => {
    expect(isMultiDayEvent(overnight)).toBe(true);
    // Monday 10 PM to the midnight that starts Wednesday
    expect(isMultiDayEvent(timed(new Date(2026, 5, 1, 22), wednesday))).toBe(
      true,
    );
  });

  test("an all-day event is never a timed multi-day event", () => {
    expect(isMultiDayEvent({ ...lateCall, isAllDay: true })).toBe(false);
  });

  test("the hour grid draws it on its own day, down to the bottom", () => {
    expect(getEventsForDay([lateCall], toWeekDay(monday))).toEqual([lateCall]);
    expect(getEventsForDay([lateCall], toWeekDay(tuesday))).toEqual([]);

    const positioned = calculatePositionedEvents(
      [lateCall],
      toWeekDay(monday),
      fullDay,
    );
    expect(positioned).toHaveLength(1);
    expect(positioned[0].top).toBeCloseTo((23 / 24) * 100, 5);
    expect(positioned[0].height).toBeCloseTo((1 / 24) * 100, 5);
    expect(
      calculatePositionedEvents([lateCall], toWeekDay(tuesday), fullDay),
    ).toEqual([]);
  });

  test("the all-day row leaves it out", () => {
    const days = [monday, tuesday, wednesday].map(toWeekDay);
    expect(calculateAllDayEventRows([lateCall], days)).toEqual([]);
    expect(calculateAllDayEventRows([overnight], days)).toHaveLength(1);
  });

  test("month view lists it on its own day, not as a bar", () => {
    const layout = calculateMonthCellLayout(
      [generateWeekRow(monday, 0, enUS)],
      [lateCall],
      4,
    );
    const mondayCell = layout.get(monday.toISOString());
    const tuesdayCell = layout.get(tuesday.toISOString());
    expect(mondayCell?.barSlots).toEqual([]);
    expect(mondayCell?.eventSlots).toEqual([
      { type: "event-item", event: lateCall },
    ]);
    expect(tuesdayCell?.barSlots).toEqual([]);
    expect(tuesdayCell?.eventSlots).toEqual([]);
  });

  test("it reads as one day", () => {
    expect(describeEventTime(lateCall, 12, enUS)).toBe(
      "11:00 PM to 12:00 AM, Monday, June 1",
    );
    expect(describeEventTime(overnight, 12, enUS)).toBe(
      "Monday, June 1, 11:00 PM to Tuesday, June 2, 12:30 AM",
    );
  });

  test("ArrowUp moves it earlier at its length", () => {
    const moved = getKeyboardEventChange(
      lateCall,
      "ArrowUp",
      false,
      "week",
      fullDay,
    );
    expect(moved).not.toBeNull();
    if (!moved) return;
    expect(format(moved.start, "EEE HH:mm")).toBe("Mon 22:45");
    expect(format(moved.end, "EEE HH:mm")).toBe("Mon 23:45");
  });
});

test.describe("month cells with more bars than fit", () => {
  const monday = new Date(2026, 5, 1);
  const tuesday = new Date(2026, 5, 2);
  const makeBar = (id: string, end: Date): CalendarEvent => ({
    id,
    title: id,
    start: monday,
    end,
    isAllDay: true,
  });
  const getCell = (events: CalendarEvent[], day: Date) =>
    calculateMonthCellLayout([generateWeekRow(day, 0, enUS)], events, 4).get(
      day.toISOString(),
    );
  const getBarIds = (events: CalendarEvent[], day: Date) =>
    getCell(events, day)?.barSlots.map((slot) =>
      "event" in slot ? slot.event.id : slot.type,
    );

  test("bars that fill the cell exactly all show", () => {
    const bars = ["a", "b", "c", "d"].map((id) => makeBar(id, monday));
    expect(getBarIds(bars, monday)).toEqual(["a", "b", "c", "d"]);
    expect(getCell(bars, monday)?.eventSlots).toEqual([]);
  });

  test("bars past the last row count as hidden", () => {
    const bars = ["a", "b", "c", "d", "e"].map((id) => makeBar(id, monday));
    expect(getBarIds(bars, monday)).toEqual(["a", "b", "c"]);
    expect(getCell(bars, monday)?.eventSlots).toEqual([
      { type: "more", count: 2 },
    ]);
    expect(getCell(bars, monday)?.totalEvents).toBe(5);
  });

  test("a bar gives up the last row on all its days when one needs it", () => {
    const bars = ["a", "b", "c", "d"].map((id) => makeBar(id, tuesday));
    const call: CalendarEvent = {
      id: "call",
      title: "Call",
      start: new Date(2026, 5, 2, 9),
      end: new Date(2026, 5, 2, 10),
    };
    const events = [...bars, call];
    expect(getBarIds(events, monday)).toHaveLength(3);
    expect(getCell(events, monday)?.eventSlots).toEqual([
      { type: "more", count: 1 },
    ]);
    expect(getCell(events, tuesday)?.eventSlots).toEqual([
      { type: "more", count: 2 },
    ]);
  });
});

test.describe("hidden calendars", () => {
  const start = new Date(2026, 5, 4, 9);
  const end = new Date(2026, 5, 4, 10);
  const work: DetailedCalendarEvent = {
    id: "work-1",
    title: "Standup",
    start,
    end,
    calendarId: "work",
  };
  const family: DetailedCalendarEvent = {
    id: "family-1",
    title: "Brunch",
    start,
    end,
    calendarId: "family",
  };
  const loose: DetailedCalendarEvent = {
    id: "loose-1",
    title: "No calendar",
    start,
    end,
  };
  const all = [work, family, loose];

  test("nothing hidden gives back the same list", () => {
    expect(filterShownEvents(all, [])).toBe(all);
  });

  test("a hidden calendar's events are left out, the rest keep their order", () => {
    expect(filterShownEvents(all, ["family"])).toEqual([work, loose]);
  });

  test("an event without a calendar always shows", () => {
    expect(filterShownEvents(all, ["work", "family"])).toEqual([loose]);
  });

  test("merging with nothing hidden gives back the shown list", () => {
    const shown = [work, loose];
    expect(mergeShownEvents(all, shown, [])).toBe(shown);
  });

  test("an edit to a shown event lands in place and hidden events stay", () => {
    const edited = { ...work, title: "Standup (moved)" };
    expect(mergeShownEvents(all, [edited, loose], ["family"])).toEqual([
      edited,
      family,
      loose,
    ]);
  });

  test("a new event goes last", () => {
    const created: DetailedCalendarEvent = {
      id: "new-1",
      title: "New event",
      start,
      end,
      calendarId: "work",
    };
    expect(mergeShownEvents(all, [work, loose, created], ["family"])).toEqual([
      work,
      family,
      loose,
      created,
    ]);
  });

  test("an event the provider dropped is dropped, hidden ones are not", () => {
    expect(mergeShownEvents(all, [loose], ["family"])).toEqual([family, loose]);
  });

  test("an event moved to a hidden calendar keeps its place", () => {
    const moved = { ...work, calendarId: "family" };
    expect(mergeShownEvents(all, [moved, loose], ["family"])).toEqual([
      moved,
      family,
      loose,
    ]);
  });
});

test.describe("countEventsByDay", () => {
  // Thursday June 4 to Sunday June 7, 2026 (end exclusive)
  const range = { start: new Date(2026, 5, 4), end: new Date(2026, 5, 8) };
  const timed = (id: string, start: Date, end: Date): CalendarEvent => ({
    id,
    title: id,
    start,
    end,
  });

  test("a timed event counts on its day", () => {
    const counts = countEventsByDay(
      [timed("a", new Date(2026, 5, 4, 9), new Date(2026, 5, 4, 10))],
      range,
    );
    expect([...counts]).toEqual([["2026-06-04", 1]]);
  });

  test("events on the same day add up", () => {
    const counts = countEventsByDay(
      [
        timed("a", new Date(2026, 5, 5, 9), new Date(2026, 5, 5, 10)),
        timed("b", new Date(2026, 5, 5, 14), new Date(2026, 5, 5, 15)),
      ],
      range,
    );
    expect(counts.get("2026-06-05")).toBe(2);
  });

  test("an overnight event counts on both days, one ending at midnight on its first only", () => {
    const counts = countEventsByDay(
      [
        timed("overnight", new Date(2026, 5, 4, 22), new Date(2026, 5, 5, 2)),
        timed("to-midnight", new Date(2026, 5, 6, 23), new Date(2026, 5, 7)),
      ],
      range,
    );
    expect([...counts]).toEqual([
      ["2026-06-04", 1],
      ["2026-06-05", 1],
      ["2026-06-06", 1],
    ]);
  });

  test("an all-day event counts through the start of its last day", () => {
    const trip: CalendarEvent = {
      id: "trip",
      title: "Trip",
      start: new Date(2026, 5, 5),
      end: new Date(2026, 5, 7),
      isAllDay: true,
    };
    expect([...countEventsByDay([trip], range)]).toEqual([
      ["2026-06-05", 1],
      ["2026-06-06", 1],
      ["2026-06-07", 1],
    ]);
  });

  test("days outside the range are left out", () => {
    const long: CalendarEvent = {
      id: "long",
      title: "Long",
      start: new Date(2026, 5, 1),
      end: new Date(2026, 5, 10),
      isAllDay: true,
    };
    const counts = countEventsByDay(
      [
        timed("before", new Date(2026, 5, 3, 9), new Date(2026, 5, 3, 10)),
        timed("after", new Date(2026, 5, 8, 9), new Date(2026, 5, 8, 10)),
        long,
      ],
      range,
    );
    expect([...counts]).toEqual([
      ["2026-06-04", 1],
      ["2026-06-05", 1],
      ["2026-06-06", 1],
      ["2026-06-07", 1],
    ]);
  });

  test("no events counts nothing", () => {
    expect(countEventsByDay([], range).size).toBe(0);
  });
});

/**
 * The ranges new events get, as Notion Calendar draws them: a double-clicked
 * slot, a drag over the time grid, and whole days from the all-day row or
 * the month view
 */
test.describe("new event ranges", () => {
  const monday = new Date(2026, 5, 1);
  const wednesday = new Date(2026, 5, 3);
  /** Notion Calendar's defaults: quarter-hour steps, half-hour events */
  const NOTION = { ...FULL_DAY, defaultEventDuration: 30 };
  const stamp = (date: Date) => format(date, "yyyy-MM-dd HH:mm");

  test("a double-click snaps to the nearest step and lasts the default length", () => {
    // 9:07 is nearer 9:00, 9:08 nearer 9:15
    const early = getClickedEventRange(monday, 9 * 60 + 7, NOTION);
    expect(stamp(early.start)).toBe("2026-06-01 09:00");
    expect(stamp(early.end)).toBe("2026-06-01 09:30");

    const late = getClickedEventRange(monday, 9 * 60 + 8, NOTION);
    expect(stamp(late.start)).toBe("2026-06-01 09:15");
    expect(stamp(late.end)).toBe("2026-06-01 09:45");
    expect(late.isAllDay).toBeUndefined();
  });

  test("a double-click follows defaultEventDuration", () => {
    const hour = getClickedEventRange(monday, 9 * 60, {
      ...FULL_DAY,
      defaultEventDuration: 60,
    });
    expect(stamp(hour.end)).toBe("2026-06-01 10:00");
  });

  test("a double-click near the end of the visible hours still fits", () => {
    const lastSlot = getClickedEventRange(monday, 23 * 60 + 55, NOTION);
    expect(stamp(lastSlot.start)).toBe("2026-06-01 23:30");
    expect(stamp(lastSlot.end)).toBe("2026-06-02 00:00");

    const workDay = { ...WORK_DAY, defaultEventDuration: 30 };
    const evening = getClickedEventRange(monday, 17 * 60 + 50, workDay);
    expect(stamp(evening.start)).toBe("2026-06-01 17:30");
    expect(stamp(evening.end)).toBe("2026-06-01 18:00");
    const morning = getClickedEventRange(monday, 7 * 60, workDay);
    expect(stamp(morning.start)).toBe("2026-06-01 08:00");
  });

  test("a double-click in the hour the clocks skip still has its length", () => {
    const { start, end } = getClickedEventRange(SPRING_FORWARD, 2 * 60, NOTION);
    expect(differenceInMinutes(end, start)).toBe(30);
  });

  test("dragging down runs from the pressed time to the pointer", () => {
    const { start, end } = getDrawnEventRange(
      { day: monday, minutes: 13 * 60 + 2 },
      { day: monday, minutes: 14 * 60 + 40 },
      FULL_DAY,
    );
    expect(stamp(start)).toBe("2026-06-01 13:00");
    expect(stamp(end)).toBe("2026-06-01 14:45");
  });

  test("dragging up keeps the pressed time as the end", () => {
    const { start, end } = getDrawnEventRange(
      { day: monday, minutes: 14 * 60 + 30 },
      { day: monday, minutes: 13 * 60 + 10 },
      FULL_DAY,
    );
    expect(stamp(start)).toBe("2026-06-01 13:15");
    expect(stamp(end)).toBe("2026-06-01 14:30");
  });

  test("a short drag keeps one step, on the side the pointer is on", () => {
    const down = getDrawnEventRange(
      { day: monday, minutes: 13 * 60 },
      { day: monday, minutes: 13 * 60 + 5 },
      FULL_DAY,
    );
    expect(stamp(down.start)).toBe("2026-06-01 13:00");
    expect(stamp(down.end)).toBe("2026-06-01 13:15");

    const up = getDrawnEventRange(
      { day: monday, minutes: 13 * 60 },
      { day: monday, minutes: 13 * 60 - 5 },
      FULL_DAY,
    );
    expect(stamp(up.start)).toBe("2026-06-01 12:45");
    expect(stamp(up.end)).toBe("2026-06-01 13:00");
  });

  test("dragging to the bottom of the day ends at the next midnight", () => {
    const { start, end } = getDrawnEventRange(
      { day: monday, minutes: 22 * 60 + 30 },
      { day: monday, minutes: 24 * 60 + 40 },
      FULL_DAY,
    );
    expect(stamp(start)).toBe("2026-06-01 22:30");
    expect(stamp(end)).toBe("2026-06-02 00:00");
  });

  test("a drag stays inside the visible hours", () => {
    const { start, end } = getDrawnEventRange(
      { day: monday, minutes: 17 * 60 + 58 },
      { day: monday, minutes: 19 * 60 },
      WORK_DAY,
    );
    expect(stamp(start)).toBe("2026-06-01 17:45");
    expect(stamp(end)).toBe("2026-06-01 18:00");
  });

  test("dragging onto a later day spans the days between", () => {
    const { start, end } = getDrawnEventRange(
      { day: monday, minutes: 9 * 60 },
      { day: wednesday, minutes: 10 * 60 + 28 },
      FULL_DAY,
    );
    expect(stamp(start)).toBe("2026-06-01 09:00");
    expect(stamp(end)).toBe("2026-06-03 10:30");
  });

  test("dragging onto an earlier day starts there and ends at the pressed time", () => {
    const { start, end } = getDrawnEventRange(
      { day: wednesday, minutes: 9 * 60 },
      { day: monday, minutes: 10 * 60 },
      FULL_DAY,
    );
    expect(stamp(start)).toBe("2026-06-01 10:00");
    expect(stamp(end)).toBe("2026-06-03 09:00");
  });

  test("whole days run from the first day to the last, either way round", () => {
    const one = getAllDayEventRange(at(monday, 15));
    expect(stamp(one.start)).toBe("2026-06-01 00:00");
    expect(stamp(one.end)).toBe("2026-06-01 00:00");
    expect(one.isAllDay).toBe(true);

    const forwards = getAllDayEventRange(monday, wednesday);
    const backwards = getAllDayEventRange(wednesday, monday);
    expect(stamp(forwards.start)).toBe("2026-06-01 00:00");
    expect(stamp(forwards.end)).toBe("2026-06-03 00:00");
    expect(backwards).toEqual(forwards);
  });

  test("a range is placed in each day column it crosses", () => {
    const range = { start: at(monday, 18), end: at(wednesday, 6) };
    // Monday from 6 PM, all of Tuesday, Wednesday until 6 AM
    expect(getDaySegmentPosition(range, monday, FULL_DAY)).toEqual({
      top: 75,
      height: 25,
    });
    expect(
      getDaySegmentPosition(range, new Date(2026, 5, 2), FULL_DAY),
    ).toEqual({ top: 0, height: 100 });
    expect(getDaySegmentPosition(range, wednesday, FULL_DAY)).toEqual({
      top: 0,
      height: 25,
    });
    // Not on the days around it, nor in hours the grid doesn't show
    expect(
      getDaySegmentPosition(range, new Date(2026, 5, 4), FULL_DAY),
    ).toBeNull();
    expect(getDaySegmentPosition(range, wednesday, WORK_DAY)).toBeNull();
  });
});

test.describe("event change summary", () => {
  const options = { hourCycle: 12 as const, locale: enUS, calendars: [] };
  const thursday: DetailedCalendarEvent = {
    id: "critique",
    title: "Design Critique",
    start: new Date(2026, 5, 4, 14),
    end: new Date(2026, 5, 4, 15, 30),
  };
  const moveBy = (event: DetailedCalendarEvent, minutes: number) => ({
    ...event,
    start: new Date(event.start.getTime() + minutes * 60_000),
    end: new Date(event.end.getTime() + minutes * 60_000),
  });

  test("a move within the day is one Time row", () => {
    expect(
      getEventChangeSummary(thursday, moveBy(thursday, 60), options),
    ).toEqual([{ label: "Time", after: "3–4:30 PM", before: "2–3:30 PM" }]);
  });

  test("a move to another day shows the dates", () => {
    expect(
      getEventChangeSummary(thursday, moveBy(thursday, 24 * 60), options),
    ).toEqual([
      {
        label: "Time",
        after: "Fri Jun 5, 2–3:30 PM",
        before: "Thu Jun 4, 2–3:30 PM",
      },
    ]);
  });

  test("rows come in the details' order, and a field without text shows its label", () => {
    const after: DetailedCalendarEvent = {
      ...thursday,
      title: "Design Sync",
      recurrenceRule: { frequency: "daily" },
      participants: [{ email: "sam@example.com" }],
    };
    expect(getEventChangeSummary(thursday, after, options)).toEqual([
      { label: "Title", after: "Design Sync", before: "Design Critique" },
      { label: "Repeat", after: "Every day", before: "Does not repeat" },
      { label: "Participants", after: null, before: null },
    ]);
  });

  test("no change, no rows", () => {
    expect(getEventChangeSummary(thursday, { ...thursday }, options)).toEqual(
      [],
    );
  });
});
