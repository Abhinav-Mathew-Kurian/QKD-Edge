// workers/listRepeatableJobs.js
const { mqttPublishQueue } = require('../services/queueService');

(async () => {
  try {
    const repeatableJobs = await mqttPublishQueue.getRepeatableJobs();
    console.log('🧾 Repeatable jobs count:', repeatableJobs.length);
    repeatableJobs.forEach((j, i) => {
      console.log(i + 1, {
        key: j.key,
        name: j.name,
        every: j.every,
        next: j.next,
      });
    });
  } catch (err) {
    console.error('Failed to fetch repeatable jobs', err);
  } finally {
    process.exit(0);
  }
})();
