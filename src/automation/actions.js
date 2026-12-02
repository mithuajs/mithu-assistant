
const {
  updateItem,
  getItem,
  addHistory
} = require("./repository");

const { getBangladeshDate } = require("./engine");

// Complete today's cycle
async function completeItem(itemId, userId) {
  const item = await getItem(itemId, userId);

  if (!item) return false;

  const today = getBangladeshDate();

  // Prevent duplicate completion history
  if (item.completedForDate === today) {
    return true;
  }

  await updateItem(itemId, userId, {
    completedForDate: today,
    status: "completed",
    lastNotifiedAt: null
  });

  await addHistory(userId, {
    itemId,
    title: item.title,
    type: item.type,
    date: today,
    status: "completed"
  });

  return true;
}

// Pause item
async function pauseItem(itemId, userId) {
  return updateItem(itemId, userId, {
    status: "paused"
  });
}

// Resume item
async function resumeItem(itemId, userId) {
  const item = await getItem(itemId, userId);

  if (!item) return false;

  if (item.completedForDate === getBangladeshDate()) {
    return false;
  }

  return updateItem(itemId, userId, {
    status: "pending"
  });
}

module.exports = {
  completeItem,
  pauseItem,
  resumeItem
};
