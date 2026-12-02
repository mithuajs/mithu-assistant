
const TIMEZONE = "Asia/Dhaka";

const REMINDER_INTERVAL = 20;

const DEFAULT_QUIET_HOURS = {
  enabled: true,
  start: "22:00",
  end: "05:00"
};

// Parse 12-hour or 24-hour time into HH:mm
function parseTimeInput(input) {
  if (typeof input !== "string") return null;

  const value = input.trim().toUpperCase();

  const match12 = value.match(
    /^(0?[1-9]|1[0-2]):([0-5]\d)\s*(AM|PM)$/
  );

  if (match12) {
    let hour = Number(match12[1]);
    const minute = Number(match12[2]);
    const period = match12[3];

    if (period === "AM" && hour === 12) hour = 0;
    if (period === "PM" && hour !== 12) hour += 12;

    return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  }

  const match24 = value.match(/^([01]\d|2[0-3]):([0-5]\d)$/);

  if (match24) return value;

  return null;
}

// Format HH:mm into 12-hour AM/PM
function formatTime12h(time) {
  const normalized = parseTimeInput(time);
  if (!normalized) return time;

  const [hour, minute] = normalized.split(":").map(Number);

  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;

  return `${String(displayHour).padStart(2, "0")}:${String(minute).padStart(2, "0")} ${period}`;
}

// Current Bangladesh date
function getBangladeshDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());

  const values = {};

  for (const part of parts) {
    values[part.type] = part.value;
  }

  return `${values.year}-${values.month}-${values.day}`;
}

// Current Bangladesh time in HH:mm
function getBangladeshClock() {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).format(new Date());
}

// Current Bangladesh time in minutes
function getBangladeshMinutes() {
  const [hour, minute] = getBangladeshClock().split(":").map(Number);
  return hour * 60 + minute;
}

// Check whether current time is inside Quiet Hours
function isQuietHours(quietHours = DEFAULT_QUIET_HOURS) {
  if (!quietHours || !quietHours.enabled) return false;

  const start = parseTimeInput(quietHours.start);
  const end = parseTimeInput(quietHours.end);

  if (!start || !end) return false;

  const current = getBangladeshMinutes();

  const [startHour, startMinute] = start.split(":").map(Number);
  const [endHour, endMinute] = end.split(":").map(Number);

  const startMinutes = startHour * 60 + startMinute;
  const endMinutes = endHour * 60 + endMinute;

  if (startMinutes === endMinutes) return true;

  if (startMinutes < endMinutes) {
    return current >= startMinutes && current < endMinutes;
  }

  return current >= startMinutes || current < endMinutes;
}

// Check whether a scheduled time is inside Quiet Hours
function isTimeInQuietHours(time, quietHours = DEFAULT_QUIET_HOURS) {
  if (!quietHours || !quietHours.enabled) return false;

  const normalized = parseTimeInput(time);
  const start = parseTimeInput(quietHours.start);
  const end = parseTimeInput(quietHours.end);

  if (!normalized || !start || !end) return false;

  const toMinutes = value => {
    const [hour, minute] = value.split(":").map(Number);
    return hour * 60 + minute;
  };

  const current = toMinutes(normalized);
  const startMinutes = toMinutes(start);
  const endMinutes = toMinutes(end);

  if (startMinutes === endMinutes) return true;

  if (startMinutes < endMinutes) {
    return current >= startMinutes && current < endMinutes;
  }

  return current >= startMinutes || current < endMinutes;
}

module.exports = {
  TIMEZONE,
  REMINDER_INTERVAL,
  DEFAULT_QUIET_HOURS,
  parseTimeInput,
  formatTime12h,
  getBangladeshTime: getBangladeshClock,
  getBangladeshClock,
  getBangladeshMinutes,
  getBangladeshDate,
  isQuietHours,
  isTimeInQuietHours
};
