const config = require('../config');

const pad = (n) => String(n).padStart(2, '0');
const toHHMM = (minutes) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

// All viewing slots of a working day, e.g. ["09:00-10:00", ..., "16:00-17:00"].
function allSlots() {
  const { startHour, endHour, slotMinutes } = config.viewing;
  const slots = [];
  for (let m = startHour * 60; m + slotMinutes <= endHour * 60; m += slotMinutes) {
    slots.push(`${toHHMM(m)}-${toHHMM(m + slotMinutes)}`);
  }
  return slots;
}

const isValidDateString = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`))
  && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;

// Calendar date (YYYY-MM-DD) stored as UTC midnight so equality checks are exact.
const dateOnly = (s) => new Date(`${s}T00:00:00.000Z`);

// Absolute start time of a slot in the agency's timezone.
function slotStart(dateStr, timeSlot) {
  const start = timeSlot.split('-')[0];
  return new Date(`${dateStr}T${start}:00${config.viewing.tzOffset}`);
}

const weekday = (dateStr) => dateOnly(dateStr).getUTCDay();
const isClosedDay = (dateStr) => config.viewing.closedWeekdays.includes(weekday(dateStr));

// Validates a requested booking date/slot; returns an error message or null.
function checkBookable(dateStr, timeSlot, now = new Date()) {
  if (!isValidDateString(dateStr)) return 'Date must be in YYYY-MM-DD format';
  if (isClosedDay(dateStr)) return 'Viewings are not available on this day';
  if (timeSlot !== undefined && !allSlots().includes(timeSlot)) return `Invalid time slot. Choose one of: ${allSlots().join(', ')}`;
  const start = slotStart(dateStr, timeSlot || allSlots()[allSlots().length - 1]);
  if (start <= now) return timeSlot ? 'This time slot is in the past' : 'This date is in the past';
  const maxAhead = new Date(now.getTime() + config.viewing.maxDaysAhead * 24 * 3600 * 1000);
  if (start > maxAhead) return `Viewings can be booked at most ${config.viewing.maxDaysAhead} days ahead`;
  return null;
}

module.exports = { allSlots, isValidDateString, dateOnly, slotStart, isClosedDay, checkBookable };
