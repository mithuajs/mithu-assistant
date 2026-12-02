const userStates = new Map();

function setInputState(userId, state) {
  userStates.set(String(userId), state);
}

function getInputState(userId) {
  return userStates.get(String(userId));
}

function clearInputState(userId) {
  userStates.delete(String(userId));
}

module.exports = {
  setInputState,
  getInputState,
  clearInputState
};