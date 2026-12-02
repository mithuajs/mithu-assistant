const { automationMenu } = require("./menus");

const { registerRoutineAutomation } = require("./routine");
const { registerReminderAutomation } = require("./reminders");
const { registerTaskAutomation } = require("./tasks");
const { registerHistoryAutomation } = require("./history");
const { registerSettingsAutomation } = require("./settings");

function registerAutomationHandlers(bot) {

  bot.action("automation", async (ctx) => {
    await ctx.answerCbQuery();
    await automationMenu(ctx);
  });

  registerRoutineAutomation(bot);
  registerReminderAutomation(bot);
  registerTaskAutomation(bot);
  registerHistoryAutomation(bot);
  registerSettingsAutomation(bot);
}

module.exports = { registerAutomationHandlers };