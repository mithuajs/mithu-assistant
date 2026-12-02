const { Markup } = require("telegraf");
const { getUserHistory } = require("./repository");

function registerHistoryAutomation(bot) {
  bot.action("auto_history", async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const history = await getUserHistory(ctx.from.id);

      if (!history.length) {
        return ctx.reply(
          "📜 Automation History\n\nNo history found yet.",
          Markup.inlineKeyboard([
            [Markup.button.callback("🏠 Automation Menu", "automation")]
          ])
        );
      }

      const sortedHistory = history
        .sort((a, b) => {
          const dateA = a.createdAt?.toMillis?.() || 0;
          const dateB = b.createdAt?.toMillis?.() || 0;
          return dateB - dateA;
        })
        .slice(0, 20);

      let message = "📜 <b>Automation History</b>\n\n";

      for (const item of sortedHistory) {
        const icon =
          item.type === "routine" ? "⏰" :
          item.type === "reminder" ? "🔔" : "📋";

        message +=
          `${icon} <b>${item.title}</b>\n` +
          `Type: ${item.type}\n` +
          `Date: ${item.date}\n` +
          `Status: ${item.status}\n\n`;
      }

      await ctx.reply(message, {
        parse_mode: "HTML",
        ...Markup.inlineKeyboard([
          [Markup.button.callback("🏠 Automation Menu", "automation")]
        ])
      });

    } catch (error) {
      console.error("History Error:", error.message);
      await ctx.reply("❌ Could not load history.");
    }
  });
}

module.exports = { registerHistoryAutomation };