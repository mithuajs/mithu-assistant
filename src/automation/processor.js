
const {
  getAllActiveItems,
  updateItem,
  getUserSettings
} = require("./repository");

const {
  getBangladeshDate,
  getBangladeshMinutes,
  parseTimeInput,
  isQuietHours,
  REMINDER_INTERVAL
} = require("./engine");

const {
  sendTaskNotification
} = require("./notifications");

let processing = false;

async function processAutomation(bot) {
  if (processing) return;

  processing = true;

  try {
    const today = getBangladeshDate();
    const currentMinutes = getBangladeshMinutes();

    const items = await getAllActiveItems();
    const settingsCache = new Map();

    for (const item of items) {
      try {
        if (!item.userId || !item.title || !item.time) continue;

        if (item.completedForDate === today) continue;

        if (item.status === "paused") continue;

        if (item.status === "completed") {
          await updateItem(item.id, item.userId, {
            status: "pending"
          });

          item.status = "pending";
        }

        if (!settingsCache.has(item.userId)) {
          settingsCache.set(
            item.userId,
            await getUserSettings(item.userId)
          );
        }

        const settings = settingsCache.get(item.userId);

        if (isQuietHours(settings.quietHours)) continue;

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

        const normalizedTime = parseTimeInput(item.time);

        if (!normalizedTime) {
          console.error(
            `Invalid automation time for item ${item.id}:`,
            item.time
          );
          continue;
        }

        const [hour, minute] = normalizedTime.split(":").map(Number);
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

            console.log(
              `First notification sent: ${item.title} | ${today}`
            );
          }

          continue;
        }

        // Task: every 60 minutes
        // Routine and Reminder: existing 20-minute interval
        const repeatInterval =
          item.type === "task" ? 60 : REMINDER_INTERVAL;

        const lastNotifiedAt = Number(item.lastNotifiedAt || 0);

        const elapsedMinutes =
          (Date.now() - lastNotifiedAt) / 60000;

        if (elapsedMinutes >= repeatInterval) {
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

            console.log(
              `Repeat notification sent: ${item.title}`
            );
          }
        }

      } catch (error) {
        console.error(
          `Automation Item Error (${item.id}):`,
          error.message
        );
      }
    }

  } catch (error) {
    console.error("Automation Processor Error:", error.message);

  } finally {
    processing = false;
  }
}

module.exports = { processAutomation };
