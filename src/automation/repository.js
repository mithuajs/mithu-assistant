
const { db } = require("../firebase");
const { FieldValue } = require("firebase-admin/firestore");
const { DEFAULT_QUIET_HOURS } = require("./engine");

const itemsCollection = db.collection("automationItems");
const historyCollection = db.collection("automationHistory");
const settingsCollection = db.collection("automationSettings");

async function createItem(userId, data) {
  const doc = await itemsCollection.add({
    ...data,
    userId: String(userId),
    status: "pending",
    active: true,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp()
  });
  return doc.id;
}

async function getUserItems(userId, type = null) {
  let query = itemsCollection.where("userId", "==", String(userId));
  if (type) query = query.where("type", "==", type);
  const snapshot = await query.get();
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

async function getItem(itemId, userId) {
  const doc = await itemsCollection.doc(itemId).get();
  if (!doc.exists) return null;
  const data = doc.data();
  if (data.userId !== String(userId)) return null;
  return { id: doc.id, ...data };
}

async function updateItem(itemId, userId, updates) {
  const item = await getItem(itemId, userId);
  if (!item) return false;
  await itemsCollection.doc(itemId).update({
    ...updates,
    updatedAt: FieldValue.serverTimestamp()
  });
  return true;
}

async function deleteItem(itemId, userId) {
  const item = await getItem(itemId, userId);
  if (!item) return false;
  await itemsCollection.doc(itemId).delete();
  return true;
}

async function addHistory(userId, data) {
  const doc = await historyCollection.add({
    ...data,
    userId: String(userId),
    createdAt: FieldValue.serverTimestamp()
  });
  return doc.id;
}

async function getUserHistory(userId, date = null) {
  let query = historyCollection.where("userId", "==", String(userId));
  if (date) query = query.where("date", "==", date);
  const snapshot = await query.get();
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

async function getAllActiveItems() {
  const snapshot = await itemsCollection.where("active", "==", true).get();
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

// User Settings
async function getUserSettings(userId) {
  const doc = await settingsCollection.doc(String(userId)).get();

  const savedQuietHours = doc.exists
    ? (doc.data().quietHours || {})
    : {};

  return {
    quietHours: {
  ...DEFAULT_QUIET_HOURS,
  ...savedQuietHours,
  start: DEFAULT_QUIET_HOURS.start,
  end: DEFAULT_QUIET_HOURS.end
}
  };
}

async function updateUserSettings(userId, updates) {
  await settingsCollection.doc(String(userId)).set({
    ...updates,
    updatedAt: FieldValue.serverTimestamp()
  }, { merge: true });

  return true;
}

module.exports = {
  createItem,
  getUserItems,
  getItem,
  updateItem,
  deleteItem,
  addHistory,
  getUserHistory,
  getAllActiveItems,
  getUserSettings,
  updateUserSettings
};
