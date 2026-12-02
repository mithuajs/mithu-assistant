
require("dotenv").config();

const { Telegraf, Markup } = require("telegraf");

const { personalMenu } = require("./personal/index");
const { registerRoutine } = require("./personal/routine");
const { registerReminders } = require("./personal/reminders");
const { registerTasks } = require("./personal/tasks");

const bot = new Telegraf(process.env.BOT_TOKEN);

// Main Menu
function mainMenu(ctx) {
  return ctx.reply(
    "🤖 Welcome to MITHU ASSISTANT!\n\nChoose a service below:",
    Markup.inlineKeyboard([
      [Markup.button.callback("👤 Personal Assistant", "personal")],
      [Markup.button.callback("📚 Study Assistant", "study")],
      [Markup.button.callback("📁 File Management", "files")],
      [Markup.button.callback("💬 Automatic Reply", "autoreply")]
    ])
  );
}

// Start
bot.start((ctx) => mainMenu(ctx));

// Personal Assistant
bot.action("personal", async (ctx) => {
  await ctx.answerCbQuery();
  await personalMenu(ctx);
});

// Study Assistant
bot.action("study", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply("📚 Study Assistant\n\nComing Soon!");
});

// File Management
bot.action("files", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply("📁 File Management\n\nComing Soon!");
});

// Automatic Reply
bot.action("autoreply", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply("💬 Automatic Reply\n\nComing Soon!");
});

// Back to Main Menu
bot.action("main_menu", async (ctx) => {
  await ctx.answerCbQuery();
  await mainMenu(ctx);
});

// Register Modules
registerRoutine(bot);
registerReminders(bot);
registerTasks(bot);

// Launch
bot.launch();

console.log("MITHU ASSISTANT BOT is running...");
