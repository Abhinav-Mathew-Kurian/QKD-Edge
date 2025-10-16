const { mqttPublishQueue } = require('../services/queueService');

(async () => {
  const repeatableJobs = await mqttPublishQueue.getRepeatableJobs();
  console.log(`🧾 Found ${repeatableJobs.length} repeatable jobs.`);

  for (const job of repeatableJobs) {
    await mqttPublishQueue.removeRepeatableByKey(job.key);
    console.log(`🧹 Removed repeatable job: ${job.key}`);
  }

  console.log('✅ All repeatable jobs cleared. You can safely restart the worker.');
  process.exit(0);
})();
