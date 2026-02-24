// src/components/MeetingCalendar.jsx
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Calendar, dateFnsLocalizer } from "react-big-calendar";
import {
  format,
  parse,
  startOfWeek,
  getDay,
  startOfMonth,
  endOfMonth,
  isPast,
  isFriday,
  startOfDay,
  endOfDay,
  isToday,
  differenceInMinutes,
  addHours,
  setHours,
  setMinutes,
  isSameDay,
} from "date-fns";
import { enUS } from "date-fns/locale";
import "react-big-calendar/lib/css/react-big-calendar.css";
import PropTypes from "prop-types";

/**
 * Fully functional MeetingCalendar
 *
 * Props:
 *  - events: [{ id, title, start: Date, end: Date, room_id, raw, status }]
 *  - loading: boolean
 *  - initialDate: Date (optional) initial shown date
 *  - initialView: "month"|"week"|"day"|"agenda" optional
 *  - onSelectEvent(event)
 *  - onDoubleClickEvent(event)
 *  - onSelectSlot(slotInfo) -> called when user selects a slot (start,end)
 *  - onNavigate(date, view) -> called when user navigates (prev/next/today or programmatically)
 *  - onView(view) -> called when view changes
 *  - onRangeChange(startDate, endDate) -> called when visible range changes (use to refetch events)
 *
 * Notes:
 *  - onRangeChange is called on mount and whenever the user navigates/views changes
 *  - This component keeps date and view as internal state to ensure react-big-calendar acts consistently
 */

const locales = { "en-US": enUS };
const localizer = dateFnsLocalizer({
  format,
  parse: (value, formatString) =>
    parse(value, formatString, new Date(), { locale: enUS }),
  startOfWeek: () => startOfWeek(new Date(), { locale: enUS }),
  getDay,
  locales,
});

// deterministic color palette for rooms
const ROOM_COLORS = [
  "#4e73df",
  "#1cc88a",
  "#36b9cc",
  "#f6c23e",
  "#ff6b6b",
  "#6f42c1",
  "#fd7e14",
  "#20c997",
  "#0d6efd",
  "#6610f2",
];

function roomColor(room_id, fallback = "#6c757d") {
  if (!room_id && room_id !== 0) return fallback;
  const idx = Math.abs(Number(room_id)) % ROOM_COLORS.length;
  return ROOM_COLORS[idx] || fallback;
}

// Custom event component to show title and time in small font
const CustomEvent = ({ event }) => {
  const isPastEvent = isPast(event.end);

  // Always show 12-hour format with leading zeros and lowercase am/pm:
  // "01:00 pm to 02:00 pm"
  const timeText = `${format(event.start, "hh:mm a").toLowerCase()} to ${format(
    event.end,
    "hh:mm a",
  ).toLowerCase()}`;

  return (
    <div
      className="rbc-event-content"
      style={{
        textDecoration: isPastEvent ? "line-through" : "none",
        opacity: isPastEvent ? 0.7 : 1,
      }}
    >
      <div
        className="rbc-event-title"
        style={{
          fontSize: "0.78rem",
          fontWeight: 600,
          lineHeight: "1.05",
          marginBottom: "2px",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {event.title}
      </div>
      <div
        className="rbc-event-time"
        style={{
          fontSize: "0.72rem",
          opacity: 0.9,
          lineHeight: "1",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {timeText}
      </div>
    </div>
  );
};

CustomEvent.propTypes = {
  event: PropTypes.object,
};

// Custom toolbar to ensure navigation events propagate reliably
function CustomToolbar({ label, onView, onNavigate, view }) {
  return (
    <div className="rbc-toolbar d-flex justify-content-between align-items-center mb-3 calendar-toolbar">
      <div className="d-flex align-items-center flex-column flex-md-row gap-2">
        <div className="btn-group me-3" role="group" aria-label="navigation">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => onNavigate("PREV")}
          >
            Prev
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => onNavigate("TODAY")}
          >
            Today
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => onNavigate("NEXT")}
          >
            Next
          </button>
        </div>
        <h5 className="m-0 calendar-label">{label}</h5>
      </div>

      <div>
        <div className="btn-group" role="group" aria-label="views">
          <button
            className={`btn btn-sm ${view === "month" ? "btn-primary" : "btn-outline-primary"}`}
            onClick={() => onView("month")}
          >
            Month
          </button>
          <button
            className={`btn btn-sm ${view === "week" ? "btn-primary" : "btn-outline-primary"}`}
            onClick={() => onView("week")}
          >
            Week
          </button>
          <button
            className={`btn btn-sm ${view === "day" ? "btn-primary" : "btn-outline-primary"}`}
            onClick={() => onView("day")}
          >
            Day
          </button>
          <button
            className={`btn btn-sm ${view === "agenda" ? "btn-primary" : "btn-outline-primary"}`}
            onClick={() => onView("agenda")}
          >
            Agenda
          </button>
        </div>
      </div>
    </div>
  );
}

CustomToolbar.propTypes = {
  label: PropTypes.string,
  onView: PropTypes.func,
  onNavigate: PropTypes.func,
  view: PropTypes.string,
};

// Custom month date cell wrapper for faded dates
const CustomMonthDateCellWrapper = ({ children, value }) => {
  const isPastDate = isPast(startOfDay(value)) && !isToday(value);
  const isFridayDate = isFriday(value);
  const isTodayDate = isToday(value);

  let className = children.props.className || "";
  let style = { ...children.props.style };

  if (isPastDate || isFridayDate) {
    className += " rbc-date-disabled";
  }

  if (isTodayDate) {
    className += " rbc-date-today";
  }

  return React.cloneElement(React.Children.only(children), {
    className,
    style,
  });
};

CustomMonthDateCellWrapper.propTypes = {
  children: PropTypes.node,
  value: PropTypes.instanceOf(Date),
};

// Helper function to round up to the next hour
const roundUpToNextHour = (date) => {
  const newDate = new Date(date);
  const minutes = newDate.getMinutes();
  const hours = newDate.getHours();

  // If minutes are 0, we're already at the hour mark, so add 1 hour
  if (minutes === 0) {
    newDate.setHours(hours + 1, 0, 0, 0);
  } else {
    // Round up to the next hour
    newDate.setHours(hours + 1, 0, 0, 0);
  }

  return newDate;
};

export default function MeetingCalendar({
  events = [],
  loading = false,
  initialDate = new Date(),
  initialView = "month",
  onSelectEvent,
  onDoubleClickEvent,
  onSelectSlot,
  onNavigate,
  onView,
  onRangeChange,
}) {
  // controlled date and view so navigation behaves predictably
  const [date, setDate] = useState(initialDate);
  const [view, setView] = useState(initialView);

  // map incoming events (ensure Date objects)
  const mappedEvents = useMemo(() => {
    return (events || []).map((e) => ({
      id: e.id,
      title: e.title || `#${e.id}`,
      start: e.start instanceof Date ? e.start : new Date(e.start),
      end: e.end instanceof Date ? e.end : new Date(e.end),
      room_id: e.room_id ?? (e.raw && e.raw.room_id) ?? null,
      raw: e.raw ?? e,
      status: e.status ?? (e.raw && e.raw.status) ?? null,
    }));
  }, [events]);

  // FILTER: only show meetings where status is "approve"
  // Accept both "approve" and "approved" to be forgiving
  const filteredEvents = useMemo(() => {
    return mappedEvents.filter((ev) => {
      const s = (ev.status || "").toString().toLowerCase();
      return s === "approve" || s === "approved";
    });
  }, [mappedEvents]);

  // --- NEW: group filteredEvents by month (only months that have approved meetings) ---
  const monthBuckets = useMemo(() => {
    const map = {};
    (filteredEvents || []).forEach((ev) => {
      const mStart = startOfMonth(ev.start);
      const key = format(mStart, "yyyy-MM");
      if (!map[key]) {
        map[key] = {
          monthStart: mStart,
          monthLabel: format(mStart, "MMMM yyyy"),
          events: [],
          key,
        };
      }
      map[key].events.push(ev);
    });
    const arr = Object.values(map).sort((a, b) => a.monthStart - b.monthStart);
    arr.forEach((b) => (b.events = b.events.sort((x, y) => x.start - y.start)));
    return arr;
  }, [filteredEvents]);
  // --- end new section ---

  // Determine which accordion month should be open: match current month (today)
  const todayMonthKey = format(startOfMonth(new Date()), "yyyy-MM");

  // call range change callback depending on view & date
  const notifyRangeChange = useCallback(
    (currentDate, currentView) => {
      if (typeof onRangeChange !== "function") return;
      // For month view compute startOfMonth / endOfMonth
      if (currentView === "month") {
        const start = startOfMonth(currentDate);
        const end = endOfMonth(currentDate);
        onRangeChange(start, end);
        return;
      }
      // For day/week/agenda — ask parent to derive; we provide a 7-day window for week, 1 day for day
      if (currentView === "week") {
        // react-big-calendar uses its own week start; we request +/- 3 days window
        const start = new Date(currentDate);
        start.setDate(start.getDate() - 3);
        const end = new Date(currentDate);
        end.setDate(end.getDate() + 3);
        onRangeChange(start, end);
        return;
      }
      if (currentView === "day") {
        const start = new Date(currentDate);
        start.setHours(0, 0, 0, 0);
        const end = new Date(currentDate);
        end.setHours(23, 59, 59, 999);
        onRangeChange(start, end);
        return;
      }
      // default fallback: provide +/- 15 days
      const start = new Date(currentDate);
      start.setDate(start.getDate() - 15);
      const end = new Date(currentDate);
      end.setDate(end.getDate() + 15);
      onRangeChange(start, end);
    },
    [onRangeChange],
  );

  // call initial range change on mount
  useEffect(() => {
    notifyRangeChange(date, view);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Check if a slot is selectable (not Friday and not in the past)
  const isSlotSelectable = useCallback((start, end) => {
    const now = startOfDay(new Date());
    const startDay = startOfDay(start);

    // Treat end as exclusive: subtract 1ms to get the last included moment
    const effectiveEnd = end ? new Date(end.getTime() - 1) : start;
    const effectiveEndDay = startOfDay(effectiveEnd);

    // Check if any part of the selection is in the past (excluding today)
    const isPastSlot =
      (isPast(effectiveEndDay) && !isToday(effectiveEndDay)) ||
      (startDay < now && !isToday(startDay));

    // Check if any day between start and effective end is a Friday
    let current = new Date(startDay);
    const endCheck = new Date(effectiveEndDay);
    let hasFriday = false;

    // Check each day in the range (inclusive of both startDay and effectiveEndDay)
    while (current <= endCheck) {
      if (isFriday(current)) {
        hasFriday = true;
        break;
      }
      current.setDate(current.getDate() + 1);
    }

    return !isPastSlot && !hasFriday;
  }, []);

  // Check if a specific date/time is selectable for creating meetings
  const isDateTimeSelectable = useCallback((dateTime) => {
    return (
      !(isPast(startOfDay(dateTime)) && !isToday(dateTime)) &&
      !isFriday(startOfDay(dateTime))
    );
  }, []);

  // event style: color by room, strikethrough if past
  const eventStyleGetter = useCallback((event) => {
    const bg = roomColor(event.room_id);
    const isPastEvent = isPast(event.end);

    return {
      style: {
        backgroundColor: isPastEvent ? "#e9ecef" : bg,
        color: isPastEvent ? "#6c757d" : "#fff",
        borderRadius: "8px",
        border: "none",
        padding: "6px 8px",
        fontSize: "0.82rem",
        minHeight: "36px",
        opacity: isPastEvent ? 0.7 : 1,
        textDecoration: isPastEvent ? "line-through" : "none",
        boxShadow: isPastEvent ? "none" : "0 1px 3px rgba(0,0,0,0.08)",
      },
    };
  }, []);

  // slot style: soft white for past and Friday slots, soft green for today, soft blue for future
  const slotPropGetter = useCallback((date) => {
    const now = startOfDay(new Date());
    const dateDay = startOfDay(date);
    const isPastSlot =
      (isPast(dateDay) && !isToday(dateDay)) ||
      (dateDay < now && !isToday(dateDay));
    const isFridaySlot = isFriday(dateDay);
    const isTodaySlot = isToday(dateDay);

    if (isPastSlot || isFridaySlot) {
      return {
        style: {
          backgroundColor: "#ffffff", // Soft white for past and Friday
          color: "#e0e0e0", // Very light gray text
          cursor: "not-allowed",
          pointerEvents: "none",
          opacity: 0.3, // Very low opacity to make them disappear
        },
        className: "rbc-slot-disabled",
      };
    }

    if (isTodaySlot) {
      return {
        style: {
          backgroundColor: "#f0fff4", // Very soft green for today
        },
      };
    }

    // Future dates (not today, not past, not Friday) - soft blue
    return {
      style: {
        backgroundColor: "#f0f8ff", // Soft blue for available future dates
      },
    };
  }, []);

  // Custom day prop getter for month view
  const dayPropGetter = useCallback((date) => {
    const dateDay = startOfDay(date);
    const now = startOfDay(new Date());
    const isPastDate =
      (isPast(dateDay) && !isToday(dateDay)) ||
      (dateDay < now && !isToday(dateDay));
    const isFridayDate = isFriday(dateDay);
    const isTodayDate = isToday(dateDay);

    if (isPastDate || isFridayDate) {
      return {
        className: "rbc-date-disabled",
        style: {
          opacity: 0.3, // Very low opacity to make them disappear
          backgroundColor: "#ffffff", // Soft white
          color: "#e0e0e0", // Very light gray text
        },
      };
    }

    if (isTodayDate) {
      return {
        className: "rbc-date-today",
        style: {
          backgroundColor: "#f0fff4", // Very soft green for today
          fontWeight: "700",
          color: "#2d3748", // Darker text for better contrast
        },
      };
    }

    // Future dates (not today, not past, not Friday) - soft blue
    return {
      style: {
        backgroundColor: "#f0f8ff", // Soft blue for available future dates
      },
    };
  }, []);

  // handle user navigation (prev/next/today). rbc gives a date param for navigate
  const handleNavigate = useCallback(
    (newDate, action) => {
      // if action comes as 'PREV'/'NEXT'/'TODAY' we still receive a Date from rbc
      setDate(newDate);
      // notify parent
      if (typeof onNavigate === "function") onNavigate(newDate, view);
      // update visible range for data loading
      notifyRangeChange(newDate, view);
    },
    [onNavigate, view, notifyRangeChange],
  );

  // handle view change
  const handleView = useCallback(
    (nextView) => {
      setView(nextView);
      if (typeof onView === "function") onView(nextView);
      notifyRangeChange(date, nextView);
    },
    [onView, date, notifyRangeChange],
  );

  // Calendar's onRangeChange gives different shapes depending on view; normalized handler:
  const handleRangeChange = useCallback(
    (range) => {
      if (!onRangeChange) return;
      // range can be an array of dates (month view) or object with start/end (depending on rbc version)
      if (Array.isArray(range) && range.length) {
        // find min and max
        const sorted = [...range].sort((a, b) => a - b);
        onRangeChange(sorted[0], sorted[sorted.length - 1]);
        return;
      }
      if (range && range.start && range.end) {
        onRangeChange(range.start, range.end);
        return;
      }
      // else fallback: call notifier based on current date/view
      notifyRangeChange(date, view);
    },
    [onRangeChange, notifyRangeChange, date, view],
  );

  // wrapper handlers for selection
  const handleSelectEvent = useCallback(
    (ev) => {
      if (typeof onSelectEvent === "function") onSelectEvent(ev);
    },
    [onSelectEvent],
  );

  const handleDoubleClick = useCallback(
    (ev) => {
      if (typeof onDoubleClickEvent === "function") onDoubleClickEvent(ev);
    },
    [onDoubleClickEvent],
  );

  const handleSelectSlot = useCallback(
    (slotInfo) => {
      let { start, end } = slotInfo;

      // Treat end as exclusive when checking days (react-big-calendar often provides end at next-day 00:00)
      const startDay = startOfDay(start);
      const effectiveEnd = end ? new Date(end.getTime() - 1) : start;
      const endDay = startOfDay(effectiveEnd);

      // Check if the slot is selectable (not Friday and not in the past, but today IS allowed)
      const now = startOfDay(new Date());
      const isPastSlot =
        (isPast(endDay) && !isToday(endDay)) ||
        (startDay < now && !isToday(startDay));

      // Check if any day in the inclusive range is Friday
      let current = new Date(startDay);
      const endCheck = new Date(endDay);
      let isFridaySlot = false;

      while (current <= endCheck) {
        if (isFriday(current)) {
          isFridaySlot = true;
          break;
        }
        current.setDate(current.getDate() + 1);
      }

      if (isPastSlot || isFridaySlot) {
        let errorMessage = "This time slot is not available for booking.";

        if (isFridaySlot) {
          errorMessage = "Meetings cannot be scheduled on Fridays.";
        } else if (isPastSlot) {
          errorMessage = "Cannot schedule meetings in the past.";
        }

        // Show alert for disabled slots
        alert(errorMessage);
        return;
      }

      // If selecting a slot on today, auto-set the time to next hour from now
      if (isToday(startDay)) {
        const now = new Date();
        const roundedStart = roundUpToNextHour(now);
        const roundedEnd = addHours(roundedStart, 1);

        // Update the slotInfo with auto-set times
        start = roundedStart;
        end = roundedEnd;

        // Create updated slotInfo with auto-set times
        const updatedSlotInfo = {
          ...slotInfo,
          start,
          end,
          autoSet: true, // Add flag to indicate time was auto-set
          originalStart: slotInfo.start, // Keep original for reference
          originalEnd: slotInfo.end,
        };

        // If valid, call the parent's onSelectSlot with auto-set times
        if (typeof onSelectSlot === "function") onSelectSlot(updatedSlotInfo);
        return;
      }

      // If valid and not today, call the parent's onSelectSlot with original slotInfo
      if (typeof onSelectSlot === "function") onSelectSlot(slotInfo);
    },
    [onSelectSlot],
  );

  return (
    <div className="meeting-calendar-container">
      {loading ? (
        <div className="text-center py-5">Loading calendar...</div>
      ) : (
        <Calendar
          localizer={localizer}
          events={filteredEvents}
          startAccessor="start"
          endAccessor="end"
          titleAccessor="title"
          style={{ height: "720px" }}
          selectable
          resizable={false}
          onNavigate={handleNavigate}
          onView={handleView}
          view={view}
          date={date}
          components={{
            toolbar: (toolbarProps) => (
              <CustomToolbar
                {...toolbarProps}
                onView={(v) => toolbarProps.onView(v) || handleView(v)}
                onNavigate={(action) => {
                  toolbarProps.onNavigate(action);
                }}
                view={view}
              />
            ),
            // Use custom components for events and date cells
            event: CustomEvent,
            month: {
              dateCellWrapper: CustomMonthDateCellWrapper,
            },
          }}
          onRangeChange={handleRangeChange}
          eventPropGetter={eventStyleGetter}
          slotPropGetter={slotPropGetter}
          dayPropGetter={dayPropGetter}
          onSelectEvent={handleSelectEvent}
          onDoubleClickEvent={handleDoubleClick}
          onSelectSlot={handleSelectSlot}
          popup
          // Additional props for better event display
          formats={{
            timeGutterFormat: (date, culture, localizer) =>
              // show 12-hour in gutter with leading zero and lowercase am/pm
              localizer.format(date, "hh:mm a", culture).toLowerCase(),
            eventTimeRangeFormat: ({ start, end }, culture, localizer) =>
              `${localizer.format(start, "hh:mm a", culture).toLowerCase()} to ${localizer
                .format(end, "hh:mm a", culture)
                .toLowerCase()}`,
          }}
        />
      )}

      {/* Accordion showing only months that have approved meetings */}
      <div className="mt-4">
        <div className="card">
          <div className="card-body">
            <h6 className="card-title mb-3">Months with meetings</h6>

            {monthBuckets.length === 0 ? (
              <div className="text-muted">No approved meetings available.</div>
            ) : (
              <div className="accordion" id="meetingAccordion">
                {monthBuckets.map((bucket, idx) => {
                  const collapseId = `collapseMonth${idx}`;
                  const headerId = `headingMonth${idx}`;

                  const isOpen = bucket.key === todayMonthKey;

                  return (
                    <div className="accordion-item" key={bucket.monthLabel}>
                      <h2 className="accordion-header" id={headerId}>
                        <button
                          className={`accordion-button ${isOpen ? "" : "collapsed"}`}
                          type="button"
                          data-bs-toggle="collapse"
                          data-bs-target={`#${collapseId}`}
                          aria-expanded={isOpen ? "true" : "false"}
                          aria-controls={collapseId}
                        >
                          <div className="d-flex w-100 justify-content-between align-items-center">
                            <div>
                              <strong>{bucket.monthLabel}</strong>
                            </div>
                            <div className="text-muted small">
                              {bucket.events.length} meeting
                              {bucket.events.length !== 1 ? "s" : ""}
                            </div>
                          </div>
                        </button>
                      </h2>
                      <div
                        id={collapseId}
                        className={`accordion-collapse collapse ${isOpen ? "show" : ""}`}
                        aria-labelledby={headerId}
                        data-bs-parent="#meetingAccordion"
                      >
                        <div className="accordion-body p-2">
                          <div className="list-group list-group-flush">
                            {bucket.events.map((ev) => (
                              <div
                                key={ev.id}
                                className="list-group-item list-group-item-action d-flex justify-content-between align-items-center"
                                style={{ cursor: "pointer" }}
                                onClick={() => {
                                  if (typeof onSelectEvent === "function")
                                    onSelectEvent(ev);
                                }}
                              >
                                {/* Left: title */}
                                <div style={{ flex: "1 1 35%", minWidth: 140 }}>
                                  <div style={{ fontWeight: 600 }}>
                                    {ev.title}
                                  </div>
                                </div>

                                {/* Middle: date and time (AM/PM) */}
                                <div
                                  style={{
                                    flex: "1 1 50%",
                                    textAlign: "center",
                                  }}
                                >
                                  <div className="small text-muted">
                                    {format(
                                      ev.start,
                                      "dd MMM, hh:mm a",
                                    ).toLowerCase()}{" "}
                                    - {format(ev.end, "hh:mm a").toLowerCase()}
                                  </div>
                                </div>

                                {/* Right: room badge */}
                                <div
                                  style={{
                                    flex: "0 0 120px",
                                    textAlign: "right",
                                  }}
                                >
                                  <div
                                    className="badge"
                                    style={{
                                      backgroundColor:
                                        ev.room_id !== null &&
                                        ev.room_id !== undefined
                                          ? roomColor(ev.room_id)
                                          : "#6c757d",
                                      color: "#fff",
                                      padding: "6px 8px",
                                      borderRadius: "8px",
                                      fontSize: "0.75rem",
                                    }}
                                  >
                                    {ev.room_id !== null &&
                                    ev.room_id !== undefined
                                      ? `Room ${ev.room_id}`
                                      : "No room"}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Custom CSS for calendar styling */}
      <style>{`
        .meeting-calendar-container {
          font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial;
        }

        /* Toolbar enhancements */
        .calendar-toolbar {
          padding: 10px;
          background: linear-gradient(90deg, rgba(255,255,255,0.85), rgba(248,249,250,0.85));
          border-radius: 10px;
          box-shadow: 0 6px 18px rgba(17,24,39,0.04);
        }

        .calendar-label {
          margin-left: 6px;
          font-size: 1.05rem;
          letter-spacing: -0.2px;
        }

        /* Calendar container card feel */
        .rbc-calendar {
          background: #ffffff;
          border-radius: 12px;
          padding: 12px;
          box-shadow: 0 8px 30px rgba(9,30,66,0.04);
        }

        /* Disabled slots */
        .rbc-slot-disabled {
          opacity: 0.3 !important;
        }

        /* Disabled dates (past and Friday) in month view - very faded */
        .rbc-date-disabled .rbc-button-link {
          color: #e0e0e0 !important;
          opacity: 0.3;
        }

        /* Today highlight with soft green */
        .rbc-date-today .rbc-button-link {
          color: #2d3748 !important;
          font-weight: 700;
        }

        /* Today cell styling */
        .rbc-today {
          background-color: #f0fff4 !important; /* Very soft green */
        }

        /* Event styling */
        .rbc-event {
          min-height: 36px !important;
          padding: 6px 8px !important;
          border-radius: 8px !important;
          transition: transform 0.12s ease, box-shadow 0.12s ease;
        }

        .rbc-event:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 18px rgba(22,28,45,0.08);
        }

        .rbc-event-content {
          display: flex;
          flex-direction: column;
          justify-content: center;
          height: 100%;
        }

        /* Small font for events in month view */
        .rbc-month-view .rbc-event {
          font-size: 0.82rem !important;
        }

        /* Agenda view event styling */
        .rbc-agenda-view table.rbc-agenda-table {
          font-size: 0.95rem;
          border-collapse: separate;
          border-spacing: 0 8px;
        }

        .rbc-agenda-view .rbc-agenda-table tbody > tr > td {
          padding: 10px 14px;
        }

        /* Time gutter styling */
        .rbc-time-gutter .rbc-timeslot-group {
          font-size: 0.78rem;
          color: #6c757d;
        }

        /* Day column headers */
        .rbc-header {
          font-size: 0.9rem;
          font-weight: 700;
          padding: 10px 6px;
          background: transparent;
        }

        /* Day cell backgrounds */
        .rbc-day-bg {
          transition: background-color 0.2s ease;
        }

        /* Future dates (not past, not Friday) - soft blue */
        .rbc-day-bg:not(.rbc-off-range-bg):not(.rbc-today) {
          background-color: #f0f8ff !important; /* Soft blue for available future dates */
        }

        /* Today cell - very soft green */
        .rbc-day-bg.rbc-today {
          background-color: #f0fff4 !important; /* Very soft green for today */
        }

        /* Disabled dates (past and Friday) - soft white (almost invisible) */
        .rbc-day-bg.rbc-off-range-bg,
        .rbc-date-disabled .rbc-day-bg {
          background-color: #ffffff !important; /* Soft white for disabled dates */
          opacity: 0.3;
        }

        /* Past events in agenda view */
        .rbc-agenda-view .rbc-event.rbc-event-past {
          text-decoration: line-through;
          opacity: 0.7;
        }

        /* Disable pointer events for past/Friday dates */
        .rbc-day-slot.rbc-slot-disabled {
          pointer-events: none;
        }

        /* Month view date cells */
        .rbc-month-row .rbc-date-cell {
          padding: 6px !important;
        }

        .rbc-month-row .rbc-date-cell button {
          font-size: 0.875rem;
          width: 28px;
          height: 28px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 6px;
        }

        /* Event tooltip styling */
        .rbc-overlay {
          font-size: 0.95rem;
          padding: 14px;
          border-radius: 8px;
          box-shadow: 0 10px 30px rgba(2,6,23,0.1);
        }

        .rbc-overlay .rbc-event-content {
          font-size: 0.95rem;
        }

        /* Make the popup event list look nicer */
        .rbc-overlay .rbc-event {
          margin-bottom: 8px;
          padding: 8px 10px;
          border-radius: 6px;
        }

        /* Week and Day view time slots */
        .rbc-time-slot {
          background-color: #f8fafc;
        }

        /* Available future time slots - soft blue */
        .rbc-time-slot:not(.rbc-slot-disabled) {
          background-color: #f0f8ff;
        }

        /* Today's time slots - very soft green */
        .rbc-time-slot.rbc-today-slot:not(.rbc-slot-disabled) {
          background-color: #f0fff4;
        }

        /* Friday column header - faded to indicate not available */
        .rbc-header:has(+ .rbc-header + .rbc-header + .rbc-header + .rbc-header) {
          opacity: 0.5;
        }

        /* Slight spacing improvements for small screens */
        @media (max-width: 768px) {
          .calendar-toolbar {
            flex-direction: column;
            gap: 8px;
          }
          .rbc-calendar {
            padding: 8px;
          }
          .rbc-toolbar .btn {
            font-size: 0.78rem;
          }
        }

        /* Accordion custom tweaks */
        .accordion-button {
          font-size: 0.95rem;
          padding: 0.75rem 1rem;
        }
        .accordion-item + .accordion-item {
          margin-top: 6px;
        }
        .list-group-item {
          border: none;
          border-radius: 8px;
          margin-bottom: 6px;
          background: #ffffff;
          box-shadow: 0 4px 12px rgba(9,30,66,0.04);
        }
        .card .card-body h6 {
          font-weight: 700;
        }
      `}</style>
    </div>
  );
}

MeetingCalendar.propTypes = {
  events: PropTypes.array,
  loading: PropTypes.bool,
  initialDate: PropTypes.instanceOf(Date),
  initialView: PropTypes.string,
  onSelectEvent: PropTypes.func,
  onDoubleClickEvent: PropTypes.func,
  onSelectSlot: PropTypes.func,
  onNavigate: PropTypes.func,
  onView: PropTypes.func,
  onRangeChange: PropTypes.func,
};
