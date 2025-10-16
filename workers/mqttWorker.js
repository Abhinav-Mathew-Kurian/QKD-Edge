// workers/mqttPublishWorker.js - CORRECTED VERSION
const { Worker } = require('bullmq');
const mqttClient = require('../services/mqttClient');
const { redisConnection } = require('../services/redisConnection');
const { encryptPayload } = require('../services/cryptoService');
const { dataSourceService } = require('../services/dataSourceService');

// Create BullMQ worker for publishing
const mqttWorker = new Worker(
  'mqttPublish',
  async (job) => {
    const { 
      topic, 
      payload, 
      keyBase64,
      source,
      csvConfig,
      customConfig
    } = job.data;

    console.log('📩 Worker publishing job:', {
      topic,
      sensorId: payload.sensorId,
      source: source || 'static',
      keyPresent: !!keyBase64
    });

    if (!topic || !payload || !keyBase64) {
      throw new Error('Job data incomplete: topic, payload, or keyBase64 missing!');
    }

    try {
      let value;

      // Generate value based on source type
      switch (source) {
        case 'csv':
          if (!csvConfig || !csvConfig.columnName) {
            throw new Error(`CSV config missing for sensor ${payload.sensorId}`);
          }
          value = dataSourceService.getNextCSVValue(
            payload.edgeId, 
            payload.sensorId, 
            csvConfig.columnName
          );
          break;

        case 'custom':
          // Check if generator exists, if not initialize with defaults
          const stateKey = `${payload.edgeId}-${payload.sensorId}`;
          if (!dataSourceService.customStates.has(stateKey)) {
            console.log(`⚠️ Generator not found, initializing with config for ${stateKey}`);
            const config = customConfig || {
              minValue: 0,
              maxValue: 100,
              startValue: null,
              incrementMode: 'fixed',
              incrementValue: 1,
              direction: 'increment',
              cycleMode: 'bounce'
            };
            dataSourceService.initializeCustomGenerator(
              payload.edgeId,
              payload.sensorId,
              config
            );
          }
          value = dataSourceService.getNextCustomValue(
            payload.edgeId, 
            payload.sensorId
          );
          break;

        case 'static':
        default:
          // Static/random fallback (original behavior)
          value = Math.random().toFixed(3);
          break;
      }

      // Update payload with generated value
      const updatedPayload = {
        ...payload,
        ts: new Date().toISOString(), // Fresh timestamp
        value,
        source: source || 'static'
      };

      // Encrypt using centralized service
      const encrypted = encryptPayload(updatedPayload, keyBase64);

      // Publish via MQTT
      await new Promise((resolve, reject) => {
        mqttClient.publish(topic, JSON.stringify(encrypted), { qos: 0 }, (err) => {
          if (err) {
            console.error(`❌ Failed MQTT publish to ${topic}`, err);
            reject(err);
          } else {
            console.log(`🔐 Encrypted message published -> ${topic} | Value: ${value} | Source: ${source || 'static'}`);
            resolve();
          }
        });
      });

      return { success: true, value };
    } catch (err) {
      console.error(`❌ Error in worker for ${topic}:`, err.message);
      throw err;
    }
  },
  { 
    connection: redisConnection,
    concurrency: 10 // Process up to 10 jobs simultaneously
  }
);

mqttWorker.on('completed', (job) => {
  console.log(`✅ Publish job completed: ${job.data.topic}`);
});

mqttWorker.on('failed', (job, err) => {
  console.error(`❌ Publish job failed for ${job?.data?.topic}:`, err.message);
});

module.exports = mqttWorker;