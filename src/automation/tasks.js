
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

function taskMenu(ctx) {
  return ctx.reply(
    "📋 Task Management\n\nChoose an option:",
    Markup.inlineKeyboard([
      [Markup.button.callback("➕ Add Task", "task_add")],
      [Markup.button.callback("📋 View Tasks", "task_view")],
      [Markup.button.callback("🏠 Automation Menu", "automation")]
    ])
  );
}

function registerTaskAutomation(bot) {

  bot.action("auto_tasks", async (ctx) => {
    await ctx.answerCbQuery();
    await taskMenu(ctx);
  });

  // Add Task
  bot.action("task_add", async (ctx) => {
    await ctx.answerCbQuery();

    setInputState(ctx.from.id, "task_add");

    await ctx.reply(
      "Enter task in this format:\n\n" +
      "20:30 | High | 2026-12-05 | Finish Project\n\n" +
      "Deadline না থাকলে তার জায়গায় - দাও।\n\n" +
      "Priority: High / Medium / Low"
    );
  });

  // View Tasks
  bot.action("task_view", async (ctx) => {
    await ctx.answerCbQuery();

    const items = await getUserItems(ctx.from.id, "task");

    if (!items.length) {
      return ctx.reply("No tasks found.");
    }

    for (const item of items) {
      await ctx.reply(
        `📋 ${item.title}\n` +
        `⏰ Time: ${item.time}\n` +
        `⭐ Priority: ${item.priority}\n` +
        `📅 Deadline: ${item.deadline || "Not set"}\n` +
        `📌 Status: ${item.status}`,
        Markup.inlineKeyboard([
          [
            Markup.button.callback(
              "✅ Complete",
              `task_complete_${item.id}`
            )
          ],
          [
            Markup.button.callback(
              item.status === "paused" ? "▶️ Resume" : "⏸ Pause",
              item.status === "paused"
                ? `task_resume_${item.id}`
                : `task_pause_${item.id}`
            )
          ]
        ])
      );
    }
  });

  // Complete Task
  bot.action(/^task_complete_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const success = await completeItem(ctx.match[1], ctx.from.id);

    await ctx.reply(
      success ? "✅ Task completed for today!" : "Task not found."
    );
  });

  // Pause Task
  bot.action(/^task_pause_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const success = await pauseItem(ctx.match[1], ctx.from.id);

    await ctx.reply(
      success ? "⏸ Task paused." : "Task not found."
    );
  });

  // Resume Task
  bot.action(/^task_resume_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const success = await resumeItem(ctx.match[1], ctx.from.id);

    await ctx.reply(
      success ? "▶️ Task resumed." : "Task not found."
    );
  });

  // Receive Task Text
  bot.on("text", async (ctx, next) => {
    if (getInputState(ctx.from.id) !== "task_add") {
      return next();
    }

    const input = ctx.message.text.trim();

    const match = input.match(
      /^([0-2]\d):([0-5]\d)\s*\|\s*(High|Medium|Low)\s*\|\s*(\d{4}-\d{2}-\d{2}|-)\s*\|\s*(.+)$/i
    );

    if (!match || Number(match[1]) > 23) {
      return ctx.reply(
        "❌ Invalid format!\n\n" +
        "Example:\n20:30 | High | 2026-12-05 | Finish Project"
      );
    }

    const time = `${match[1]}:${match[2]}`;
    const priority = match[3].toLowerCase();
    const deadline = match[4] === "-" ? null : match[4];
    const title = match[5].trim();

    if (!title) {
      return ctx.reply("Please enter a task name.");
    }

    if (deadline) {
      const date = new Date(`${deadline}T00:00:00Z`);

      if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== deadline
      ) {
        return ctx.reply("❌ Invalid deadline date.");
      }
    }

    try {
      await createItem(ctx.from.id, {
        type: "task",
        title,
        time,
        priority,
        deadline,
        repeat: "daily"
      });

      clearInputState(ctx.from.id);

      await ctx.reply("✅ Daily Task added successfully!");
    } catch (error) {
      console.error("Task Error:", error.message);
      await ctx.reply("❌ Could not save task. Try again.");
    }
  });
}

module.exports = {
  registerTaskAutomation
};
