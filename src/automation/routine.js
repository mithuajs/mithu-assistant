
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
  getBangladeshDate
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

  bot.action("auto_routine", async (ctx) => {
    await ctx.answerCbQuery();
    await routineMenu(ctx);
  });

  // Add Routine
  bot.action("routine_add", async (ctx) => {
    await ctx.answerCbQuery();

    setInputState(ctx.from.id, "routine_add");

    await ctx.reply(
      "Enter routine in this format:\n\n07:00 | Wake Up"
    );
  });

  // View Routines
  bot.action("routine_view", async (ctx) => {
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
          ? "completed"
          : item.status === "completed"
            ? "pending"
            : item.status;

        const message =
          `⏰ ${item.time}\n` +
          `📝 ${item.title}\n` +
          `Status: ${status}`;

        // Completed routines have no action buttons
        if (completedToday) {
          await ctx.reply(message);
          continue;
        }

        const buttons = [
          [
            Markup.button.callback(
              "✅ Complete",
              `routine_complete_${item.id}`
            )
          ]
        ];

        if (status === "paused") {
          buttons.push([
            Markup.button.callback(
              "▶️ Resume",
              `routine_resume_${item.id}`
            )
          ]);
        } else {
          buttons.push([
            Markup.button.callback(
              "⏸ Pause",
              `routine_pause_${item.id}`
            )
          ]);
        }

        await ctx.reply(
          message,
          Markup.inlineKeyboard(buttons)
        );
      }

    } catch (error) {
      console.error("Routine View Error:", error.message);
      await ctx.reply("❌ Could not load routines.");
    }
  });

  // Complete Routine
  bot.action(/^routine_complete_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const success = await completeItem(ctx.match[1], ctx.from.id);

    await ctx.reply(
      success
        ? "✅ Routine completed for today!"
        : "❌ Routine not found."
    );
  });

  // Pause Routine
  bot.action(/^routine_pause_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const success = await pauseItem(ctx.match[1], ctx.from.id);

    await ctx.reply(
      success
        ? "⏸ Routine paused."
        : "❌ Routine not found or already completed today."
    );
  });

  // Resume Routine
  bot.action(/^routine_resume_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const success = await resumeItem(ctx.match[1], ctx.from.id);

    await ctx.reply(
      success
        ? "▶️ Routine resumed."
        : "❌ Routine not found or already completed today."
    );
  });

  // Receive Routine Text
  bot.on("text", async (ctx, next) => {
    if (getInputState(ctx.from.id) !== "routine_add") {
      return next();
    }

    const input = ctx.message.text.trim();
    const match = input.match(/^([0-2]\d):([0-5]\d)\s*\|\s*(.+)$/);

    if (!match || Number(match[1]) > 23) {
      return ctx.reply(
        "❌ Invalid format!\n\nExample: 07:00 | Wake Up"
      );
    }

    const time = `${match[1]}:${match[2]}`;
    const title = match[3].trim();

    if (!title) {
      return ctx.reply("Please enter a routine name.");
    }

    try {
      await createItem(ctx.from.id, {
        type: "routine",
        title,
        time,
        repeat: "daily"
      });

      clearInputState(ctx.from.id);

      await ctx.reply("✅ Daily Routine added successfully!");
    } catch (error) {
      console.error("Routine Error:", error.message);
      await ctx.reply("❌ Could not save routine. Try again.");
    }
  });
}

module.exports = {
  registerRoutineAutomation
};
