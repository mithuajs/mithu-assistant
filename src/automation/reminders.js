
const { Markup } = require("telegraf");

const {
  createItem,
  getUserItems
} = require("./repository");

const {
  completeItem,
  pauseItem,
  resumeItem
} = require("./actions");

const {
  setInputState,
  getInputState,
  clearInputState
} = require("./input-state");

function reminderMenu(ctx) {
  return ctx.reply(
    "🔔 Daily Reminders\n\nChoose an option:",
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
    await reminderMenu(ctx);
  });

  // Add Reminder
  bot.action("reminder_add", async (ctx) => {
    await ctx.answerCbQuery();

    setInputState(ctx.from.id, "reminder_add");

    await ctx.reply(
      "Enter reminder in this format:\n\n08:30 | Study Java"
    );
  });

  // View Reminders
  bot.action("reminder_view", async (ctx) => {
    await ctx.answerCbQuery();

    const items = await getUserItems(ctx.from.id, "reminder");

    if (!items.length) {
      return ctx.reply("No reminders found.");
    }

    for (const item of items) {
      await ctx.reply(
        `🔔 ${item.time}\n📝 ${item.title}\nStatus: ${item.status}`,
        Markup.inlineKeyboard([
          [
            Markup.button.callback(
              "✅ Complete",
              `reminder_complete_${item.id}`
            )
          ],
          [
            Markup.button.callback(
              item.status === "paused" ? "▶️ Resume" : "⏸ Pause",
              item.status === "paused"
                ? `reminder_resume_${item.id}`
                : `reminder_pause_${item.id}`
            )
          ]
        ])
      );
    }
  });

  // Complete Reminder
  bot.action(/^reminder_complete_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const success = await completeItem(ctx.match[1], ctx.from.id);

    await ctx.reply(
      success ? "✅ Reminder completed for today!" : "Reminder not found."
    );
  });

  // Pause Reminder
  bot.action(/^reminder_pause_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const success = await pauseItem(ctx.match[1], ctx.from.id);

    await ctx.reply(
      success ? "⏸ Reminder paused." : "Reminder not found."
    );
  });

  // Resume Reminder
  bot.action(/^reminder_resume_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const success = await resumeItem(ctx.match[1], ctx.from.id);

    await ctx.reply(
      success ? "▶️ Reminder resumed." : "Reminder not found."
    );
  });

  // Receive Reminder Text
  bot.on("text", async (ctx, next) => {
    if (getInputState(ctx.from.id) !== "reminder_add") {
      return next();
    }

    const input = ctx.message.text.trim();
    const match = input.match(/^([0-2]\d):([0-5]\d)\s*\|\s*(.+)$/);

    if (!match || Number(match[1]) > 23) {
      return ctx.reply(
        "❌ Invalid format!\n\nExample: 08:30 | Study Java"
      );
    }

    const time = `${match[1]}:${match[2]}`;
    const title = match[3].trim();

    if (!title) {
      return ctx.reply("Please enter a reminder name.");
    }

    try {
      await createItem(ctx.from.id, {
        type: "reminder",
        title,
        time,
        repeat: "daily"
      });

      clearInputState(ctx.from.id);

      await ctx.reply("✅ Daily Reminder added successfully!");
    } catch (error) {
      console.error("Reminder Error:", error.message);
      await ctx.reply("❌ Could not save reminder. Try again.");
    }
  });
}
module.exports = {
  registerReminderAutomation
};
