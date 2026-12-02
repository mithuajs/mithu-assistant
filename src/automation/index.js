const { startScheduler, stopScheduler } = require("./scheduler");
const { processAutomation } = require("./processor");
const { registerAutomationHandlers } = require("./handlers");

function startAutomation(bot) {
  console.log("Starting MITHU Automation...");

  registerAutomationHandlers(bot);

  startScheduler(async () => {
    await processAutomation(bot);
  });
}

function stopAutomation() {
  stopScheduler();
}

module.exports = {
  startAutomation,
  stopAutomation
};