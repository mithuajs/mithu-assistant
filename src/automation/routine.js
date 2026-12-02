
const { Markup } = require("telegraf");

const {
  createItem,
  getUserItems,
  deleteItem,
  getUserSettings
} = require("./repository");

const {
  completeItem,
  pauseItem,
  resumeItem
} = require("./actions");

const {
  getBangladeshDate,
  parseTimeInput,
  formatTime12h,
  TIMEZONE,
  isTimeInQuietHours
} = require("./engine");

const {
  setInputState,
  getInputState,
  clearInputState
} = require("./input-state");

function routineMenu(ctx) {
  return ctx.reply(
    "⏰ Daily Routine\n\nChoose an option:",
    Markup.inlineKeyboard([
      [Markup.button.callback("➕ Add Routine", "routine_add")],
      [Markup.button.callback("📋 View Routines", "routine_view")],
      [Markup.button.callback("🏠 Automation Menu", "automation")]
    ])
  );
}

function registerRoutineAutomation(bot) {
  bot.action("auto_routine", async ctx => {
    await ctx.answerCbQuery();
    await routineMenu(ctx);
  });

  bot.action("routine_add", async ctx => {
    await ctx.answerCbQuery();
    setInputState(ctx.from.id, "routine_add");

    await ctx.reply(
      "Enter routine in this format:\n\n" +
      "07:00 AM | Wake Up\n\n" +
      "Example: 08:30 PM | Study Java\n\n" +
      "🌙 Sleep Time / Quiet Hours: 10:00 PM – 05:00 AM\n" +
      "⚠️ এই সময়ের মধ্যে Routine যোগ করা যাবে না.\n\n" +
      "Timezone: Asia/Dhaka"
    );
  });

  bot.action("routine_view", async ctx => {
    await ctx.answerCbQuery();

    try {
      const items = await getUserItems(ctx.from.id, "routine");

      if (!items.length) {
        return ctx.reply("No routines found.");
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
          `⏰ ${formatTime12h(item.time)}\n` +
          `📝 ${item.title}\n` +
          `🔁 Repeat: Daily\n` +
          `🌍 Timezone: ${TIMEZONE}\n` +
          `Status: ${status}`;

        const buttons = [];

        if (!completedToday) {
          buttons.push([
            Markup.button.callback("✅ Complete", `routine_complete_${item.id}`)
          ]);

          buttons.push([
            item.status === "paused"
              ? Markup.button.callback("▶️ Resume", `routine_resume_${item.id}`)
              : Markup.button.callback("⏸ Pause", `routine_pause_${item.id}`)
          ]);
        }

        buttons.push([
          Markup.button.callback("🗑 Delete", `routine_delete_${item.id}`)
        ]);

        await ctx.reply(message, Markup.inlineKeyboard(buttons));
      }
    } catch (error) {
      console.error("Routine View Error:", error.message);
      await ctx.reply("❌ Could not load routines.");
    }
  });

  bot.action(/^routine_complete_(.+)$/, async ctx => {
    await ctx.answerCbQuery();

    try {
      const success = await completeItem(ctx.match[1], ctx.from.id);
      await ctx.reply(
        success
          ? "✅ Routine completed for today!"
          : "❌ Routine not found."
      );
    } catch (error) {
      console.error("Routine Complete Error:", error.message);
      await ctx.reply("❌ Could not complete routine.");
    }
  });

  bot.action(/^routine_pause_(.+)$/, async ctx => {
    await ctx.answerCbQuery();

    try {
      const success = await pauseItem(ctx.match[1], ctx.from.id);
      await ctx.reply(
        success ? "⏸ Routine paused." : "❌ Routine not found."
      );
    } catch (error) {
      console.error("Routine Pause Error:", error.message);
      await ctx.reply("❌ Could not pause routine.");
    }
  });

  bot.action(/^routine_resume_(.+)$/, async ctx => {
    await ctx.answerCbQuery();

    try {
      const success = await resumeItem(ctx.match[1], ctx.from.id);

      await ctx.reply(
        success
          ? "▶️ Routine resumed."
          : "❌ Routine not found or already completed today."
      );
    } catch (error) {
      console.error("Routine Resume Error:", error.message);
      await ctx.reply("❌ Could not resume routine.");
    }
  });

  // Delete request
  bot.action(/^routine_delete_(?!confirm_)([A-Za-z0-9]+)$/, async ctx => {
    await ctx.answerCbQuery();

    const itemId = ctx.match[1];

    setInputState(ctx.from.id, `routine_delete_${itemId}`);

    await ctx.reply(
      "🗑 Are you sure you want to delete this routine?",
      Markup.inlineKeyboard([
        [
          Markup.button.callback(
            "✅ Yes, Delete",
            `routine_delete_confirm_${itemId}`
          ),
          Markup.button.callback(
            "❌ Cancel",
            "routine_delete_cancel"
          )
        ]
      ])
    );
  });

  // Cancel deletion
  bot.action("routine_delete_cancel", async ctx => {
    await ctx.answerCbQuery("Deletion cancelled.");
    clearInputState(ctx.from.id);
    await routineMenu(ctx);
  });

  // Confirm deletion
  bot.action(/^routine_delete_confirm_([A-Za-z0-9]+)$/, async ctx => {
    await ctx.answerCbQuery();

    try {
      const itemId = ctx.match[1];
      const success = await deleteItem(itemId, ctx.from.id);

      clearInputState(ctx.from.id);

      await ctx.reply(
        success
          ? "🗑 Routine deleted successfully."
          : "❌ Routine not found."
      );

      if (success) {
        const items = await getUserItems(ctx.from.id, "routine");

        await ctx.reply("📋 Updated Routine List:");

        if (!items.length) {
          await ctx.reply("No routines found.");
        } else {
          for (const item of items) {
            await ctx.reply(
              `⏰ ${formatTime12h(item.time)}\n📝 ${item.title}`
            );
          }
        }
      }
    } catch (error) {
      console.error("Routine Delete Error:", error.message);
      await ctx.reply("❌ Could not delete routine.");
    }
  });

  // Add routine text handler
  bot.on("text", async (ctx, next) => {
    if (getInputState(ctx.from.id) !== "routine_add") {
      return next();
    }

    const input = ctx.message.text.trim();
    const match = input.match(/^(.+?)\s*\|\s*(.+)$/);

    if (!match) {
      return ctx.reply(
        "❌ Invalid format!\nExample: 07:00 AM | Wake Up"
      );
    }

    const time = parseTimeInput(match[1]);
    const title = match[2].trim();

    if (!time || !title) {
      return ctx.reply(
        "❌ Invalid input!\nExample: 07:00 AM | Wake Up"
      );
    }

    try {
      const settings = await getUserSettings(ctx.from.id);

      if (isTimeInQuietHours(time, settings.quietHours)) {
        return ctx.reply(
          "🌙 Sleep Time / 🔕 Quiet Hours\n\n" +
          "10:00 PM – 05:00 AM\n\n" +
          "❌ এই সময়ের মধ্যে Routine যোগ করা যাবে না।\n" +
          "05:00 AM থেকে 10:00 PM-এর মধ্যে সময় দিন।"
        );
      }

      await createItem(ctx.from.id, {
        type: "routine",
        title,
        time,
        repeat: "daily"
      });

      clearInputState(ctx.from.id);

      await ctx.reply(
        "✅ Daily Routine added successfully!\n\n" +
        `📝 ${title}\n` +
        `⏰ Time: ${formatTime12h(time)}\n` +
        "🔁 Repeat: Every day\n" +
        `🌍 Timezone: ${TIMEZONE}`
      );
    } catch (error) {
      console.error("Routine Error:", error.message);
      await ctx.reply("❌ Could not save routine. Try again.");
    }
  });
}

module.exports = { registerRoutineAutomation };
