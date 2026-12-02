
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

async function sendNotification(bot, userId, message) {
  try {
    await bot.telegram.sendMessage(
      String(userId),
      message,
      { parse_mode: "HTML" }
    );

    return true;
  } catch (error) {
    console.error(
      "Notification Failed:",
      error.response?.description || error.message
    );

    return false;
  }
}

async function sendTaskNotification(bot, userId, title, type) {
  const safeTitle = escapeHtml(title);
  const safeType = escapeHtml(type);

  const message =
    `🔔 <b>${safeType}</b>\n\n` +
    `📝 ${safeTitle}\n\n` +
    `⏳ কাজটি এখনো Complete হয়নি।`;

  return sendNotification(bot, userId, message);
}

module.exports = {
  sendNotification,
  sendTaskNotification
};
