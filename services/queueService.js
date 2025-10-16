const { Queue } = require('bullmq');
const { redisConnection } = require('./redisConnection');

const mqttPublishQueue = new Queue('mqttPublish', { connection: redisConnection });

module.exports = { mqttPublishQueue };
