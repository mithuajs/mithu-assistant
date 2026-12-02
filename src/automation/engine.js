
const TIMEZONE = "Asia/Dhaka";

const REMINDER_INTERVAL = 20; // minutes

const DEFAULT_QUIET_HOURS = {
  enabled: true,
  start: "23:00",
  end: "07:00"
};

// Get current Bangladesh date and time
function getBangladeshTime() {
  return new Date(
    new Date().toLocaleString("en-US", {
      timeZone: TIMEZONE
    })
  );
}

// Get Bangladesh date in YYYY-MM-DD format
function getBangladeshDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());

  const values = {};

  parts.forEach((part) => {
    values[part.type] = part.value;
  });

  return `${values.year}-${values.month}-${values.day}`;
}

// Check Quiet Hours
function isQuietHours(
  quietHours = DEFAULT_QUIET_HOURS
) {
  if (!quietHours.enabled) return false;

  const now = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).format(new Date());

  const [currentHour, currentMinute] =
    now.split(":").map(Number);

  const [startHour, startMinute] =
    quietHours.start.split(":").map(Number);

  const [endHour, endMinute] =
    quietHours.end.split(":").map(Number);

  const current = currentHour * 60 + currentMinute;
  const start = startHour * 60 + startMinute;
  const end = endHour * 60 + endMinute;

  if (start < end) {
    return current >= start && current < end;
  }

  return current >= start || current < end;
}

module.exports = {
  TIMEZONE,
  REMINDER_INTERVAL,
  DEFAULT_QUIET_HOURS,
  getBangladeshTime,
  getBangladeshDate,
  isQuietHours
};
