
const { Markup } = require("telegraf");

const {
  getUserSettings,
  updateUserSettings
} = require("./repository");

const { formatTime12h, TIMEZONE } = require("./engine");

function settingsMenu(ctx, settings) {
  const quiet = settings.quietHours;

  const start = formatTime12h(quiet.start);
  const end = formatTime12h(quiet.end);

  return ctx.reply(
    "⚙️ Automation Settings\n\n" +
    "🌙 Sleep Time\n" +
    `${start} - ${end}\n\n` +
    `🔕 Quiet Hours: ${quiet.enabled ? "ON ✅" : "OFF ❌"}\n` +
    `🕚 Start: ${start}\n` +
    `🌅 End: ${end}\n\n` +
    `🌍 Timezone: ${TIMEZONE}`,
    Markup.inlineKeyboard([
      [
        Markup.button.callback(
          quiet.enabled ? "🔴 Turn OFF" : "🟢 Turn ON",
          "settings_toggle_quiet"
        )
      ],
      [
        Markup.button.callback("🔄 Refresh", "auto_settings")
      ],
      [
        Markup.button.callback("🏠 Automation Menu", "automation")
      ]
    ])
  );
}

function registerSettingsAutomation(bot) {
  bot.action("auto_settings", async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const settings = await getUserSettings(ctx.from.id);
      await settingsMenu(ctx, settings);
    } catch (error) {
      console.error("Settings Error:", error.message);
      await ctx.reply("❌ Could not load settings.");
    }
  });

  bot.action("settings_toggle_quiet", async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const settings = await getUserSettings(ctx.from.id);

      await updateUserSettings(ctx.from.id, {
        quietHours: {
          ...settings.quietHours,
          enabled: !settings.quietHours.enabled
        }
      });

      const updated = await getUserSettings(ctx.from.id);
      await settingsMenu(ctx, updated);
    } catch (error) {
      console.error("Settings Update Error:", error.message);
      await ctx.reply("❌ Could not update settings.");
    }
  });
}

module.exports = { registerSettingsAutomation };
