
const fs = require("fs");
const path = require("path");
const cron = require("node-cron");
const { Markup } = require("telegraf");

const dataDir = path.join(__dirname, "data");
const dataFile = path.join(dataDir, "reminders.json");

const TIMEZONE = "Asia/Dhaka";
const ONE_DAY = 24 * 60 * 60 * 1000;
const BD_OFFSET = 6 * 60 * 60 * 1000;

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

if (!fs.existsSync(dataFile)) {
  fs.writeFileSync(dataFile, JSON.stringify({}, null, 2));
}

function getReminders() {
  return JSON.parse(fs.readFileSync(dataFile, "utf8"));
}

function saveReminders(data) {
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
}

const userStates = new Map();

function getBangladeshTimestamp(date, hour, minute) {
  const [year, month, day] = date.split("-").map(Number);
  const checkDate = new Date(Date.UTC(year, month - 1, day));

  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    return null;
  }

  return Date.UTC(year, month - 1, day, hour, minute) - BD_OFFSET;
}

function getBangladeshDateTime(timestamp) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(new Date(timestamp));

  const values = {};
  for (const part of parts) {
    values[part.type] = part.value;
  }

  const hour = Number(values.hour);
  const displayHour = hour % 12 || 12;
  const period = hour >= 12 ? "PM" : "AM";

  return `${values.year}-${values.month}-${values.day} ` +
    `${String(displayHour).padStart(2, "0")}:${values.minute} ${period}`;
}

function remindersMenu(ctx) {
  return ctx.reply(
    "⏰ REMINDERS\n\nManage your reminders:",
    Markup.inlineKeyboard([
      [Markup.button.callback("➕ Add Reminder", "reminder_add")],
      [Markup.button.callback("📋 View Reminders", "reminder_view")],
      [Markup.button.callback("🗑 Delete Reminder", "reminder_delete")],
      [Markup.button.callback("🔙 Back", "personal")]
    ])
  );
}

function registerReminders(bot) {
  bot.action("reminders", async (ctx) => {
    await ctx.answerCbQuery();
    await remindersMenu(ctx);
  });

  // Add Reminder
  bot.action("reminder_add", async (ctx) => {
    await ctx.answerCbQuery();

    userStates.set(ctx.from.id, "add");

    await ctx.reply(
      "➕ ADD DAILY REMINDER\n\n" +
      "Send date, time and message:\n\n" +
      "AM/PM format:\n" +
      "2026-12-03 08:30 PM | Study Java\n\n" +
      "24-hour format:\n" +
      "2026-12-03 20:30 | Study Java\n\n" +
      "🔁 Reminder will repeat EVERY DAY at the same time.\n" +
      "🗑 Delete it to stop notifications.\n\n" +
      "🇧🇩 Bangladesh Time (UTC+6)"
    );
  });

  // View Reminders
  bot.action("reminder_view", async (ctx) => {
    await ctx.answerCbQuery();

    const data = getReminders();
    const reminders = data[ctx.from.id] || [];

    if (reminders.length === 0) {
      return ctx.reply("📋 You have no saved reminders.");
    }

    const list = reminders.map((item, index) =>
      `${index + 1}. ${item.dateTime} — ${item.message}\n` +
      (item.repeatDaily
        ? "🔁 Daily Repeat"
        : item.sent
          ? "✅ Sent"
          : "⏳ Pending")
    ).join("\n\n");

    await ctx.reply(`⏰ YOUR REMINDERS\n\n${list}`);
  });

  // Delete Reminder
  bot.action("reminder_delete", async (ctx) => {
    await ctx.answerCbQuery();

    const data = getReminders();
    const reminders = data[ctx.from.id] || [];

    if (reminders.length === 0) {
      return ctx.reply("You have no reminders to delete.");
    }

    userStates.set(ctx.from.id, "delete");

    await ctx.reply(
      "🗑 DELETE REMINDER\n\n" +
      reminders.map((item, index) =>
        `${index + 1}. ${item.dateTime} — ${item.message}`
      ).join("\n") +
      "\n\nSend the reminder number you want to delete."
    );
  });

  // Check reminders every minute
  cron.schedule(
    "* * * * *",
    async () => {
      const data = getReminders();
      const now = Date.now();
      let changed = false;

      for (const userId of Object.keys(data)) {
        const reminders = data[userId] || [];

        for (const reminder of reminders) {
          if (!reminder.sent && reminder.timestamp <= now) {
            try {
              await bot.telegram.sendMessage(
                Number(userId),
                `🔔 REMINDER\n\n${reminder.message}` +
                (reminder.repeatDaily
                  ? "\n\n🔁 Daily reminder"
                  : "")
              );

              if (reminder.repeatDaily) {
                do {
                  reminder.timestamp += ONE_DAY;
                } while (reminder.timestamp <= now);

                reminder.dateTime =
                  getBangladeshDateTime(reminder.timestamp);
              } else {
                reminder.sent = true;
              }

              changed = true;
            } catch (error) {
              console.error(
                "Reminder notification failed:",
                error.message
              );
            }
          }
        }
      }

      if (changed) {
        saveReminders(data);
      }
    },
    {
      timezone: TIMEZONE
    }
  );

  // Handle user messages
  bot.on("text", async (ctx, next) => {
    const state = userStates.get(ctx.from.id);

    if (!state) return next();

    const data = getReminders();
    const userId = String(ctx.from.id);

    // Save Daily Reminder
    if (state === "add") {
      const match = ctx.message.text.match(
        /^(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2})\s*(AM|PM)?\s*\|\s*(.+)$/i
      );

      if (!match) {
        return ctx.reply(
          "Invalid format!\n\n" +
          "Example:\n" +
          "2026-12-03 08:30 PM | Study Java\n" +
          "2026-12-03 20:30 | Study Java"
        );
      }

      const [, date, time, period, message] = match;

      let [hour, minute] = time.split(":").map(Number);

      if (minute > 59) {
        return ctx.reply("Invalid minute! Please try again.");
      }

      if (period) {
        if (hour < 1 || hour > 12) {
          return ctx.reply("For AM/PM, hour must be between 1 and 12.");
        }

        const upperPeriod = period.toUpperCase();

        if (upperPeriod === "AM") {
          hour = hour === 12 ? 0 : hour;
        } else {
          hour = hour === 12 ? 12 : hour + 12;
        }
      } else if (hour > 23) {
        return ctx.reply("Invalid hour! Use 00-23 or AM/PM format.");
      }

      const timestamp = getBangladeshTimestamp(date, hour, minute);

      if (timestamp === null) {
        return ctx.reply("Invalid date! Please check the date.");
      }

      if (timestamp <= Date.now()) {
        return ctx.reply(
          "This date/time is in the past. Please try again."
        );
      }

      const displayHour = hour % 12 || 12;
      const displayPeriod = hour >= 12 ? "PM" : "AM";

      const displayTime =
        `${String(displayHour).padStart(2, "0")}:` +
        `${String(minute).padStart(2, "0")} ${displayPeriod}`;

      if (!data[userId]) {
        data[userId] = [];
      }

      data[userId].push({
        dateTime: `${date} ${displayTime}`,
        message: message.trim(),
        timestamp,
        sent: false,
        repeatDaily: true
      });

      data[userId].sort((a, b) => a.timestamp - b.timestamp);

      saveReminders(data);
      userStates.delete(ctx.from.id);

      return ctx.reply(
        `✅ Daily Reminder saved successfully!\n\n` +
        `📅 Starting: ${date}\n` +
        `⏰ Time: ${displayTime} (BD Time)\n` +
        `📝 ${message.trim()}\n\n` +
        `🔁 Notification will come EVERY DAY.`
      );
    }

    // Delete Reminder
    if (state === "delete") {
      const reminders = data[userId] || [];
      const number = Number(ctx.message.text);

      if (
        !Number.isInteger(number) ||
        number < 1 ||
        number > reminders.length
      ) {
        return ctx.reply("Invalid number! Please try again.");
      }

      reminders.splice(number - 1, 1);
      data[userId] = reminders;

      saveReminders(data);
      userStates.delete(ctx.from.id);

      return ctx.reply("🗑 Reminder deleted successfully!");
    }
  });
}

module.exports = { registerReminders };
