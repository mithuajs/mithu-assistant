const {
  getAllActiveItems,
  updateItem,
  getUserSettings
} = require("./repository");

const {
  getBangladeshDate,
  isQuietHours,
  REMINDER_INTERVAL
} = require("./engine");

const {
  sendTaskNotification
} = require("./notifications");

async function processAutomation(bot) {
  const today = getBangladeshDate();

  const timeParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).format(new Date()).split(":");

  const currentMinutes =
    Number(timeParts[0]) * 60 + Number(timeParts[1]);

  const items = await getAllActiveItems();
  const settingsCache = new Map();

  for (const item of items) {
    try {
      if (!item.userId || !item.title || !item.time) continue;

      if (item.status === "paused") continue;

      // Load user settings once per user
      if (!settingsCache.has(item.userId)) {
        settingsCache.set(
          item.userId,
          await getUserSettings(item.userId)
        );
      }

      const settings = settingsCache.get(item.userId);

      // Respect user's Quiet Hours
      if (isQuietHours(settings.quietHours)) continue;

      // Skip completed items for today
      if (item.completedForDate === today) continue;

      // Reset previous day's completed status
      if (item.status === "completed") {
        await updateItem(item.id, item.userId, {
          status: "pending"
        });
        item.status = "pending";
      }

      // Mark expired tasks as overdue
      if (
        item.type === "task" &&
        item.deadline &&
        item.deadline < today &&
        item.status !== "overdue"
      ) {
        await updateItem(item.id, item.userId, {
          status: "overdue"
        });
        item.status = "overdue";
      }

      const [hour, minute] = item.time.split(":").map(Number);

      if (
        !Number.isInteger(hour) ||
        !Number.isInteger(minute) ||
        hour < 0 || hour > 23 ||
        minute < 0 || minute > 59
      ) continue;

      const scheduledMinutes = hour * 60 + minute;

      if (currentMinutes < scheduledMinutes) continue;

      const lastDate = item.lastReminderDate || "";

      // First notification of the day
      if (lastDate !== today) {
        const sent = await sendTaskNotification(
          bot,
          item.userId,
          item.title,
          item.type || "Reminder"
        );

        if (sent) {
          await updateItem(item.id, item.userId, {
            lastReminderDate: today,
            lastNotifiedAt: Date.now()
          });
        }

        continue;
      }

      // Repeat every 20 minutes
      const elapsedMinutes =
        (Date.now() - (item.lastNotifiedAt || 0)) / 60000;

      if (elapsedMinutes >= REMINDER_INTERVAL) {
        const sent = await sendTaskNotification(
          bot,
          item.userId,
          item.title,
          item.type || "Reminder"
        );

        if (sent) {
          await updateItem(item.id, item.userId, {
            lastNotifiedAt: Date.now()
          });
        }
      }

    } catch (error) {
      console.error("Automation Error:", error.message);
    }
  }
}

module.exports = { processAutomation };