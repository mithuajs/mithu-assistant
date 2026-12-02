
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
  parseTimeInput,
  formatTime12h,
  TIMEZONE,
  getBangladeshDate,
  isTimeInQuietHours
} = require("./engine");

const {
  setInputState,
  getInputState,
  clearInputState
} = require("./input-state");

async function showTasks(ctx) {
  const items = await getUserItems(ctx.from.id);
  const tasks = items.filter(item => item.type === "task");

  if (!tasks.length) {
    return ctx.reply("📭 No tasks found.");
  }

  const today = getBangladeshDate();

  for (const task of tasks) {
    const completedToday = task.completedForDate === today;

    const status = completedToday
      ? "✅ Completed"
      : task.status === "paused"
        ? "⏸ Paused"
        : "🔔 Pending";

    const buttons = [];

    if (!completedToday) {
      buttons.push([
        Markup.button.callback("✅ Complete", `task_complete_${task.id}`)
      ]);

      buttons.push([
        Markup.button.callback(
          task.status === "paused" ? "▶️ Resume" : "⏸ Pause",
          task.status === "paused"
            ? `task_resume_${task.id}`
            : `task_pause_${task.id}`
        )
      ]);
    }

    buttons.push([
      Markup.button.callback("🗑 Delete", `task_delete_${task.id}`)
    ]);

    await ctx.reply(
      `📋 <b>${task.title}</b>\n\n` +
      `🕒 Time: ${formatTime12h(task.time)}\n` +
      `⚡ Priority: ${task.priority || "Medium"}\n` +
      `📅 Deadline: ${task.deadline || "Not set"}\n` +
      `🔁 Repeat: Daily\n` +
      `🌍 Timezone: ${TIMEZONE}\n` +
      `📌 Status: ${status}`,
      {
        parse_mode: "HTML",
        ...Markup.inlineKeyboard(buttons)
      }
    );
  }
}

function registerTaskAutomation(bot) {
  bot.action("auto_tasks", async ctx => {
    await ctx.answerCbQuery();

    return ctx.reply(
      "📋 Task Manager\n\nChoose an option:",
      Markup.inlineKeyboard([
        [Markup.button.callback("➕ Add Task", "task_add")],
        [Markup.button.callback("📋 View Tasks", "task_view")],
        [Markup.button.callback("⬅️ Automation Menu", "automation_menu")]
      ])
    );
  });

  bot.action("task_add", async ctx => {
    await ctx.answerCbQuery();

    setInputState(ctx.from.id, "add_task");

    return ctx.reply(
      "📝 Send task details in this format:\n\n" +
      "08:30 PM | High | 2026-12-05 | Finish Project\n\n" +
      "Priority: High / Medium / Low\n" +
      "Deadline: YYYY-MM-DD or -\n\n" +
      "🌙 Sleep Time / Quiet Hours: 10:00 PM – 05:00 AM\n" +
      "⚠️ এই সময়ের মধ্যে Task যোগ করা যাবে না।"
    );
  });

  bot.action("task_view", async ctx => {
    await ctx.answerCbQuery();

    try {
      await showTasks(ctx);
    } catch (error) {
      console.error("Task View Error:", error.message);
      await ctx.reply("❌ Could not load tasks.");
    }
  });

  bot.action(/^task_complete_(.+)$/, async ctx => {
    await ctx.answerCbQuery();

    try {
      const success = await completeItem(ctx.match[1], ctx.from.id);

      return ctx.reply(
        success ? "✅ Task completed for today!" : "❌ Task not found."
      );
    } catch (error) {
      console.error("Task Complete Error:", error.message);
      return ctx.reply("❌ Could not complete task.");
    }
  });

  bot.action(/^task_pause_(.+)$/, async ctx => {
    await ctx.answerCbQuery();

    try {
      const success = await pauseItem(ctx.match[1], ctx.from.id);

      return ctx.reply(
        success ? "⏸ Task paused." : "❌ Task not found."
      );
    } catch (error) {
      console.error("Task Pause Error:", error.message);
      return ctx.reply("❌ Could not pause task.");
    }
  });

  bot.action(/^task_resume_(.+)$/, async ctx => {
    await ctx.answerCbQuery();

    try {
      const success = await resumeItem(ctx.match[1], ctx.from.id);

      return ctx.reply(
        success
          ? "▶️ Task resumed."
          : "❌ Task not found or already completed."
      );
    } catch (error) {
      console.error("Task Resume Error:", error.message);
      return ctx.reply("❌ Could not resume task.");
    }
  });

  // Delete request
  bot.action(/^task_delete_(?!confirm_)([A-Za-z0-9]+)$/, async ctx => {
    await ctx.answerCbQuery();

    const id = ctx.match[1];

    setInputState(ctx.from.id, `task_delete_${id}`);

    return ctx.reply(
      "🗑 Are you sure you want to delete this task?",
      Markup.inlineKeyboard([
        [
          Markup.button.callback(
            "✅ Yes, Delete",
            `task_delete_confirm_${id}`
          ),
          Markup.button.callback(
            "❌ Cancel",
            "task_delete_cancel"
          )
        ]
      ])
    );
  });

  // Cancel deletion
  bot.action("task_delete_cancel", async ctx => {
    await ctx.answerCbQuery("Deletion cancelled.");
    clearInputState(ctx.from.id);

    try {
      await showTasks(ctx);
    } catch (error) {
      console.error("Task Cancel Error:", error.message);
      await ctx.reply("❌ Could not load tasks.");
    }
  });

  // Confirm deletion
  bot.action(/^task_delete_confirm_([A-Za-z0-9]+)$/, async ctx => {
    await ctx.answerCbQuery();

    try {
      const id = ctx.match[1];
      const success = await deleteItem(id, ctx.from.id);

      clearInputState(ctx.from.id);

      await ctx.reply(
        success
          ? "🗑 Task deleted successfully."
          : "❌ Task not found."
      );

      if (success) {
        await showTasks(ctx);
      }
    } catch (error) {
      console.error("Task Delete Error:", error.message);
      await ctx.reply("❌ Could not delete task.");
    }
  });

  // Add task text handler
  bot.on("text", async (ctx, next) => {
    if (getInputState(ctx.from.id) !== "add_task") {
      return next();
    }

    const match = ctx.message.text.trim().match(
      /^(.+?)\s*\|\s*(High|Medium|Low)\s*\|\s*(\d{4}-\d{2}-\d{2}|-)\s*\|\s*(.+)$/i
    );

    if (!match) {
      return ctx.reply(
        "❌ Invalid format!\n\n" +
        "Example:\n08:30 PM | High | 2026-12-05 | Finish Project"
      );
    }

    const time = parseTimeInput(match[1]);
    const priority = match[2].toLowerCase();
    const deadline = match[3];
    const title = match[4].trim();

    if (!time || !title) {
      return ctx.reply("❌ Invalid time or task title. Try again.");
    }

    if (deadline !== "-") {
      const date = new Date(`${deadline}T00:00:00Z`);

      if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== deadline
      ) {
        return ctx.reply("❌ Invalid deadline. Use YYYY-MM-DD.");
      }
    }

    try {
      const settings = await getUserSettings(ctx.from.id);

      if (isTimeInQuietHours(time, settings.quietHours)) {
        return ctx.reply(
          "🌙 Sleep Time / 🔕 Quiet Hours\n\n" +
          "10:00 PM – 05:00 AM\n\n" +
          "❌ এই সময়ের মধ্যে Task যোগ করা যাবে না।\n" +
          "05:00 AM থেকে 10:00 PM-এর মধ্যে সময় দিন।"
        );
      }

      const formattedPriority =
        priority.charAt(0).toUpperCase() + priority.slice(1);

      await createItem(ctx.from.id, {
        type: "task",
        title,
        time,
        priority: formattedPriority,
        deadline: deadline === "-" ? null : deadline,
        repeat: "daily",
        status: "pending",
        active: true
      });

      clearInputState(ctx.from.id);

      return ctx.reply(
        "✅ Task added successfully!\n\n" +
        `📝 Task: ${title}\n` +
        `🕒 Time: ${formatTime12h(time)}\n` +
        `⚡ Priority: ${formattedPriority}\n` +
        `📅 Deadline: ${deadline === "-" ? "Not set" : deadline}\n` +
        "🔁 Repeat: Daily\n" +
        `🌍 Timezone: ${TIMEZONE}`
      );
    } catch (error) {
      console.error("Task Error:", error.message);
      return ctx.reply("❌ Could not save task. Try again.");
    }
  });
}

module.exports = { registerTaskAutomation };
