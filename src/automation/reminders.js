
const { Markup } = require("telegraf");

const {
  createItem,
  getUserItems,
  deleteItem
} = require("./repository");

const {
  completeItem,
  pauseItem,
  resumeItem
} = require("./actions");

const {
  parseTimeInput,
  formatTime12h,
  TIMEZONE,
  getBangladeshDate
} = require("./engine");

const {
  setInputState,
  getInputState,
  clearInputState
} = require("./input-state");

function remindersMenu(ctx) {
  return ctx.reply(
    "🔔 Reminders\n\nChoose an option:",
    Markup.inlineKeyboard([
      [Markup.button.callback("➕ Add Reminder", "reminder_add")],
      [Markup.button.callback("📋 View Reminders", "reminder_view")],
      [Markup.button.callback("🏠 Automation Menu", "automation")]
    ])
  );
}

function registerReminderAutomation(bot) {
  bot.action("auto_reminders", async (ctx) => {
    await ctx.answerCbQuery();
    await remindersMenu(ctx);
  });

  bot.action("reminder_add", async (ctx) => {
    await ctx.answerCbQuery();
    setInputState(ctx.from.id, "reminder_add");

    await ctx.reply(
      "Enter reminder in this format:\n\n" +
      "08:30 AM | Study Java\n\n" +
      "Example: 08:30 PM | Take Medicine\n\n" +
      "Timezone: Asia/Dhaka"
    );
  });

  bot.action("reminder_view", async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const items = await getUserItems(ctx.from.id, "reminder");

      if (!items.length) {
        return ctx.reply("No reminders found.");
      }

      const today = getBangladeshDate();

      for (const item of items) {
        const completedToday = item.completedForDate === today;

        const status = completedToday
          ? "Completed"
          : item.status === "completed"
            ? "Pending"
            : item.status || "pending";

        const message =
          `🔔 ${formatTime12h(item.time)}\n` +
          `📝 ${item.title}\n` +
          `🔁 Repeat: Daily\n` +
          `🌍 Timezone: ${TIMEZONE}\n` +
          `Status: ${status}`;

        const buttons = [];

        if (!completedToday) {
          buttons.push([
            Markup.button.callback(
              "✅ Complete",
              `reminder_complete_${item.id}`
            )
          ]);

          buttons.push([
            item.status === "paused"
              ? Markup.button.callback("▶️ Resume", `reminder_resume_${item.id}`)
              : Markup.button.callback("⏸ Pause", `reminder_pause_${item.id}`)
          ]);
        }

        buttons.push([
          Markup.button.callback("🗑 Delete", `reminder_delete_${item.id}`)
        ]);

        await ctx.reply(message, Markup.inlineKeyboard(buttons));
      }
    } catch (error) {
      console.error("Reminder View Error:", error.message);
      await ctx.reply("❌ Could not load reminders.");
    }
  });

  bot.action(/^reminder_complete_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const success = await completeItem(ctx.match[1], ctx.from.id);
      await ctx.reply(
        success ? "✅ Reminder completed for today!" : "❌ Reminder not found."
      );
    } catch (error) {
      console.error("Reminder Complete Error:", error.message);
      await ctx.reply("❌ Could not complete reminder.");
    }
  });

  bot.action(/^reminder_pause_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const success = await pauseItem(ctx.match[1], ctx.from.id);
      await ctx.reply(success ? "⏸ Reminder paused." : "❌ Reminder not found.");
    } catch (error) {
      console.error("Reminder Pause Error:", error.message);
      await ctx.reply("❌ Could not pause reminder.");
    }
  });

  bot.action(/^reminder_resume_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const success = await resumeItem(ctx.match[1], ctx.from.id);
      await ctx.reply(
        success
          ? "▶️ Reminder resumed."
          : "❌ Reminder not found or already completed today."
      );
    } catch (error) {
      console.error("Reminder Resume Error:", error.message);
      await ctx.reply("❌ Could not resume reminder.");
    }
  });

  bot.action(/^reminder_delete_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const itemId = ctx.match[1];

    await ctx.reply(
      "Are you sure you want to delete this reminder?",
      Markup.inlineKeyboard([
        [
          Markup.button.callback("🗑 Yes, Delete", `reminder_delete_confirm_${itemId}`),
          Markup.button.callback("❌ Cancel", "reminder_view")
        ]
      ])
    );
  });

  bot.action(/^reminder_delete_confirm_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const success = await deleteItem(ctx.match[1], ctx.from.id);
      await ctx.reply(
        success ? "🗑 Reminder deleted successfully." : "❌ Reminder not found."
      );
    } catch (error) {
      console.error("Reminder Delete Error:", error.message);
      await ctx.reply("❌ Could not delete reminder.");
    }
  });

  bot.on("text", async (ctx, next) => {
    if (getInputState(ctx.from.id) !== "reminder_add") {
      return next();
    }

    const input = ctx.message.text.trim();
    const match = input.match(/^(.+?)\s*\|\s*(.+)$/);

    if (!match) {
      return ctx.reply("❌ Invalid format!\nExample: 08:30 AM | Study Java");
    }

    const time = parseTimeInput(match[1]);
    const title = match[2].trim();

    if (!time || !title) {
      return ctx.reply("❌ Invalid input!\nExample: 08:30 AM | Study Java");
    }

    try {
      await createItem(ctx.from.id, {
        type: "reminder",
        title,
        time,
        repeat: "daily"
      });

      clearInputState(ctx.from.id);

      await ctx.reply(
        "✅ Daily Reminder added successfully!\n\n" +
        `📝 ${title}\n` +
        `⏰ Time: ${formatTime12h(time)}\n` +
        "🔁 Repeat: Every day\n" +
        `🌍 Timezone: ${TIMEZONE}`
      );
    } catch (error) {
      console.error("Reminder Error:", error.message);
      await ctx.reply("❌ Could not save reminder. Try again.");
    }
  });
}

module.exports = { registerReminderAutomation };
