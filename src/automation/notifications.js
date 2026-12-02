
const { Markup } = require("telegraf");

async function sendNotification(bot, userId, message) {
  try {
    await bot.telegram.sendMessage(
      Number(userId),
      message,
      {
        parse_mode: "HTML"
      }
    );

    return true;
  } catch (error) {
    console.error(
      "Notification Failed:",
      error.message
    );

    return false;
  }
}

async function sendTaskNotification(
  bot,
  userId,
  title,
  type
) {
  const message =
    `🔔 <b>${type}</b>\n\n` +
    `📝 ${title}\n\n` +
    `⏳ কাজটি এখনো Complete হয়নি।`;

  return sendNotification(
    bot,
    userId,
    message
  );
}

module.exports = {
  sendNotification,
  sendTaskNotification
};
