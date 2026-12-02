
const cron = require("node-cron");
const { TIMEZONE } = require("./engine");

let schedulerTask = null;

function startScheduler(onTick) {
  if (schedulerTask) {
    console.log("Scheduler is already running.");
    return;
  }

  schedulerTask = cron.schedule(
    "* * * * *",
    async () => {
      try {
        await onTick();
      } catch (error) {
        console.error("Scheduler Error:", error.message);
      }
    },
    {
      timezone: TIMEZONE
    }
  );

  console.log("Automation Scheduler started.");
}

function stopScheduler() {
  if (schedulerTask) {
    schedulerTask.stop();
    schedulerTask = null;
    console.log("Automation Scheduler stopped.");
  }
}

module.exports = {
  startScheduler,
  stopScheduler
};
