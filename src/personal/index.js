
const { Markup } = require("telegraf");

function personalMenu(ctx) {
  return ctx.reply(
    "👤 PERSONAL ASSISTANT\n\nManage your personal activities:",
    Markup.inlineKeyboard([
      [Markup.button.callback("📅 Daily Routine", "routine")],
      [Markup.button.callback("⏰ Reminders", "reminders")],
      [Markup.button.callback("✅ Task Management", "tasks")],
      [Markup.button.callback("📝 Personal Notes", "notes")],
      [Markup.button.callback("🔙 Main Menu", "main_menu")]
    ])
  );
}

module.exports = { personalMenu };
