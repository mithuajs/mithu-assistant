const { Markup } = require("telegraf");

function automationMenu(ctx) {
  return ctx.reply(
    "⚙️ Daily Automation\n\nChoose a section:",
    Markup.inlineKeyboard([
      [
        Markup.button.callback("⏰ Daily Routine", "auto_routine")
      ],
      [
        Markup.button.callback("🔔 Reminders", "auto_reminders")
      ],
      [
        Markup.button.callback("📋 Task Management", "auto_tasks")
      ],
      [
        Markup.button.callback("📜 History", "auto_history")
      ],
      [
        Markup.button.callback("⚙️ Settings", "auto_settings")
      ],
      [
        Markup.button.callback("🏠 Main Menu", "main_menu")
      ]
    ])
  );
}

module.exports = { automationMenu };