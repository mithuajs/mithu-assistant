
const fs = require("fs");
const path = require("path");
const { Markup } = require("telegraf");

const dataDir = path.join(__dirname, "data");
const dataFile = path.join(dataDir, "tasks.json");

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

if (!fs.existsSync(dataFile)) {
  fs.writeFileSync(dataFile, JSON.stringify({}, null, 2));
}

function getTasks() {
  return JSON.parse(fs.readFileSync(dataFile, "utf8"));
}

function saveTasks(data) {
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
}

const userStates = new Map();

function tasksMenu(ctx) {
  return ctx.reply(
    "📋 TASK MANAGEMENT\n\nManage your tasks:",
    Markup.inlineKeyboard([
      [Markup.button.callback("➕ Add Task", "task_add")],
      [Markup.button.callback("📋 View Tasks", "task_view")],
      [Markup.button.callback("✅ Complete Task", "task_complete")],
      [Markup.button.callback("🗑 Delete Task", "task_delete")],
      [Markup.button.callback("🔙 Back", "personal")]
    ])
  );
}

function registerTasks(bot) {
  bot.action("tasks", async (ctx) => {
    await ctx.answerCbQuery();
    await tasksMenu(ctx);
  });

  // Add Task
  bot.action("task_add", async (ctx) => {
    await ctx.answerCbQuery();
    userStates.set(ctx.from.id, "add");

    await ctx.reply(
      "➕ ADD TASK\n\nSend your task name:\n\nExample:\nComplete Java Assignment"
    );
  });

  // View Tasks
  bot.action("task_view", async (ctx) => {
    await ctx.answerCbQuery();

    const data = getTasks();
    const tasks = data[ctx.from.id] || [];

    if (tasks.length === 0) {
      return ctx.reply("📋 You have no saved tasks.");
    }

    const list = tasks.map((task, index) =>
      `${index + 1}. ${task.completed ? "✅" : "⏳"} ${task.title}`
    ).join("\n");

    await ctx.reply(`📋 YOUR TASKS\n\n${list}`);
  });

  // Complete Task
  bot.action("task_complete", async (ctx) => {
    await ctx.answerCbQuery();

    const data = getTasks();
    const tasks = data[ctx.from.id] || [];

    const pending = tasks
      .map((task, index) => ({ ...task, originalIndex: index }))
      .filter((task) => !task.completed);

    if (pending.length === 0) {
      return ctx.reply("✅ No pending tasks!");
    }

    userStates.set(ctx.from.id, "complete");

    await ctx.reply(
      "✅ COMPLETE TASK\n\n" +
      pending.map((task, index) =>
        `${index + 1}. ${task.title}`
      ).join("\n") +
      "\n\nSend the task number to complete."
    );
  });

  // Delete Task
  bot.action("task_delete", async (ctx) => {
    await ctx.answerCbQuery();

    const data = getTasks();
    const tasks = data[ctx.from.id] || [];

    if (tasks.length === 0) {
      return ctx.reply("You have no tasks to delete.");
    }

    userStates.set(ctx.from.id, "delete");

    await ctx.reply(
      "🗑 DELETE TASK\n\n" +
      tasks.map((task, index) =>
        `${index + 1}. ${task.title}`
      ).join("\n") +
      "\n\nSend the task number you want to delete."
    );
  });

  // Handle user messages
  bot.on("text", async (ctx, next) => {
    const state = userStates.get(ctx.from.id);

    if (!state) return next();

    const data = getTasks();
    const userId = String(ctx.from.id);

    if (!data[userId]) {
      data[userId] = [];
    }

    const tasks = data[userId];

    // Save Task
    if (state === "add") {
      const title = ctx.message.text.trim();

      if (!title) {
        return ctx.reply("Task name cannot be empty. Try again.");
      }

      tasks.push({
        title,
        completed: false,
        createdAt: new Date().toISOString()
      });

      saveTasks(data);
      userStates.delete(ctx.from.id);

      return ctx.reply(
        `✅ Task added successfully!\n\n📝 ${title}`
      );
    }

    // Complete Task
    if (state === "complete") {
      const pending = tasks
        .map((task, index) => ({ ...task, originalIndex: index }))
        .filter((task) => !task.completed);

      const number = Number(ctx.message.text);

      if (
        !Number.isInteger(number) ||
        number < 1 ||
        number > pending.length
      ) {
        return ctx.reply("Invalid number! Please try again.");
      }

      const selected = pending[number - 1];
      tasks[selected.originalIndex].completed = true;

      saveTasks(data);
      userStates.delete(ctx.from.id);

      return ctx.reply(
        `🎉 Task completed!\n\n✅ ${selected.title}`
      );
    }

    // Delete Task
    if (state === "delete") {
      const number = Number(ctx.message.text);

      if (
        !Number.isInteger(number) ||
        number < 1 ||
        number > tasks.length
      ) {
        return ctx.reply("Invalid number! Please try again.");
      }

      const deleted = tasks.splice(number - 1, 1)[0];

      saveTasks(data);
      userStates.delete(ctx.from.id);

      return ctx.reply(
        `🗑 Task deleted successfully!\n\n${deleted.title}`
      );
    }
  });
}

module.exports = { registerTasks };
