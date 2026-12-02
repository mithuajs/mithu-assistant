
const fs = require("fs");
const path = require("path");
const { Markup } = require("telegraf");

const dataDir = path.join(__dirname, "data");
const dataFile = path.join(dataDir, "routines.json");

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

if (!fs.existsSync(dataFile)) {
  fs.writeFileSync(dataFile, JSON.stringify({}, null, 2));
}

function getRoutines() {
  return JSON.parse(fs.readFileSync(dataFile, "utf8"));
}

function saveRoutines(data) {
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
}

const userStates = new Map();

function routineMenu(ctx) {
  return ctx.reply(
    "📅 DAILY ROUTINE\n\nManage your daily schedule:",
    Markup.inlineKeyboard([
      [Markup.button.callback("➕ Add Routine", "routine_add")],
      [Markup.button.callback("📋 View Routine", "routine_view")],
      [Markup.button.callback("🗑 Delete Routine", "routine_delete")],
      [Markup.button.callback("🔙 Back", "personal")],
    ])
  );
}

function registerRoutine(bot) {
  bot.action("routine", async (ctx) => {
    await ctx.answerCbQuery();
    await routineMenu(ctx);
  });

  bot.action("routine_add", async (ctx) => {
    await ctx.answerCbQuery();

    userStates.set(ctx.from.id, "add");

    await ctx.reply(
      "➕ ADD DAILY ROUTINE\n\nSend your routine in this format:\n\n07:00 | Wake Up\n08:00 | Breakfast\n10:00 | Study"
    );
  });

  bot.action("routine_view", async (ctx) => {
    await ctx.answerCbQuery();

    const data = getRoutines();
    const routines = data[ctx.from.id] || [];

    if (routines.length === 0) {
      return ctx.reply("📋 You have no saved routines yet.");
    }

    const list = routines
      .map((item, index) => `${index + 1}. ${item.time} — ${item.activity}`)
      .join("\n");

    await ctx.reply(`📅 YOUR DAILY ROUTINE\n\n${list}`);
  });

  bot.action("routine_delete", async (ctx) => {
    await ctx.answerCbQuery();

    const data = getRoutines();
    const routines = data[ctx.from.id] || [];

    if (routines.length === 0) {
      return ctx.reply("You have no routines to delete.");
    }

    userStates.set(ctx.from.id, "delete");

    await ctx.reply(
      "🗑 DELETE ROUTINE\n\n" +
      routines.map((item, index) =>
        `${index + 1}. ${item.time} — ${item.activity}`
      ).join("\n") +
      "\n\nSend the routine number you want to delete."
    );
  });

  bot.action("personal", async (ctx) => {
    await ctx.answerCbQuery();
    userStates.delete(ctx.from.id);
    await ctx.reply(
      "👤 PERSONAL ASSISTANT\n\nChoose an option:",
      Markup.inlineKeyboard([
        [Markup.button.callback("📅 Daily Routine", "routine")],
        [Markup.button.callback("⏰ Reminders", "reminders")],
        [Markup.button.callback("✅ Task Management", "tasks")],
        [Markup.button.callback("📝 Personal Notes", "notes")],
        [Markup.button.callback("🔙 Main Menu", "main_menu")]
      ])
    );
  });

  bot.on("text", async (ctx, next) => {
    const state = userStates.get(ctx.from.id);

    if (!state) return next();

    const data = getRoutines();
    const userId = String(ctx.from.id);

    if (state === "add") {
      const match = ctx.message.text.match(
        /^(\d{1,2}:\d{2})\s*\|\s*(.+)$/
      );

      if (!match) {
        return ctx.reply(
          "Invalid format!\nExample: 07:00 | Wake Up"
        );
      }

      const [_, time, activity] = match;
      const [hours, minutes] = time.split(":").map(Number);

      if (hours > 23 || minutes > 59) {
        return ctx.reply("Invalid time! Please use 24-hour format.");
      }

      if (!data[userId]) data[userId] = [];

      data[userId].push({
        time,
        activity
      });

      data[userId].sort((a, b) => a.time.localeCompare(b.time));

      saveRoutines(data);
      userStates.delete(ctx.from.id);

      return ctx.reply("✅ Routine saved successfully!");
    }

    if (state === "delete") {
      const routines = data[userId] || [];
      const number = Number(ctx.message.text);

      if (!Number.isInteger(number) || number < 1 || number > routines.length) {
        return ctx.reply("Invalid number! Please try again.");
      }

      routines.splice(number - 1, 1);

      data[userId] = routines;
      saveRoutines(data);
      userStates.delete(ctx.from.id);

      return ctx.reply("🗑 Routine deleted successfully!");
    }
  });
}

module.exports = { registerRoutine };
