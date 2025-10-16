// services/mqttPropagationService.js - FIXED STOP BUG
const { mqttPublishQueue } = require('./queueService');
const { redisClient } = require('./redisConnection');
const { dataSourceService } = require('./dataSourceService');

// 🟢 Enqueue simulation jobs for all sensors in an edge
async function enqueueSensorJobs(edge) {
  const { tenantId, edgeId, sensors, csvFilePath } = edge;

  if (!Array.isArray(sensors) || sensors.length === 0) {
    console.error(`No sensors found for edge ${edgeId}`);
    return;
  }

  console.log(`📡 Enqueuing jobs for Edge: ${edgeId}`);

  // 🔁 Before adding new jobs, auto-stop any old ones for this edge
  await stopSensorJobs(edgeId);

  // Load CSV if this edge uses CSV data
  const csvSensors = sensors.filter(s => s.source === 'csv');
  if (csvSensors.length > 0 && csvFilePath) {
    try {
      await dataSourceService.loadCSV(csvFilePath, edgeId);
      console.log(`📊 Loaded CSV data for edge ${edgeId}`);
    } catch (err) {
      console.error(`Failed to load CSV for edge ${edgeId}:`, err);
      throw new Error('CSV file required but could not be loaded');
    }
  }

  // Initialize custom generators BEFORE creating jobs
  for (const sensor of sensors) {
    if (sensor.source === 'custom') {
      // Ensure customConfig exists with defaults
      const config = sensor.customConfig || {
        minValue: 0,
        maxValue: 100,
        startValue: null,
        incrementMode: 'fixed',
        incrementValue: 1,
        direction: 'increment',
        cycleMode: 'bounce'
      };
      
      dataSourceService.initializeCustomGenerator(
        edgeId, 
        sensor.sensorId, 
        config
      );
      console.log(`🎲 Initialized custom generator for sensor ${sensor.sensorId}`);
    }
  }

  // Get all existing repeatable jobs BEFORE adding new ones
  const beforeJobs = await mqttPublishQueue.getRepeatableJobs();
  const beforeKeys = new Set(beforeJobs.map(j => j.key));

  // Now create jobs
  for (const sensor of sensors) {
    const topic = `/tenant/${tenantId}/edge/${edgeId}/sensor/${sensor.sensorId}/data`;
    const jobId = `${edgeId}-${sensor.sensorId}`;

    // Create a repeatable job with UNIQUE jobId
    await mqttPublishQueue.add(
      'sensorPublish',
      {
        topic,
        payload: {
          sensorId: sensor.sensorId,
          tenantId,
          edgeId,
          ts: new Date().toISOString(),
          value: 0,
          meta: sensor.meta || {}
        },
        keyBase64: sensor.keyBase64,
        source: sensor.source,
        csvConfig: sensor.csvConfig,
        customConfig: sensor.customConfig
      },
      {
        repeat: { every: sensor.frequencyMs || 1000 },
        jobId // This creates a unique repeatable job
      }
    );

    console.log(`🧩 Enqueued job for sensor ${sensor.sensorId} (source: ${sensor.source || 'static'})`);
  }

  // Get all repeatable jobs AFTER adding new ones
  const afterJobs = await mqttPublishQueue.getRepeatableJobs();
  
  // Find NEW keys (the ones we just added)
  const newKeys = afterJobs
    .filter(job => !beforeKeys.has(job.key))
    .map(job => job.key);

  console.log(`🆕 Found ${newKeys.length} new job keys for edge ${edgeId}`);

  // Store ALL new keys for this edge
  if (newKeys.length > 0) {
    for (const key of newKeys) {
      await redisClient.sadd(`edge:${edgeId}:repeatKeys`, key);
      console.log(`🧠 Stored repeatable key ${key} for edge ${edgeId}`);
    }
  } else {
    console.warn(`⚠️ No new keys found for edge ${edgeId} - this might be a problem!`);
  }

  console.log(`✅ All sensor jobs queued for edge ${edgeId} (${sensors.length} sensors, ${newKeys.length} keys stored)`);
}

// 🛑 Stop all running repeatable jobs for a given edge
async function stopSensorJobs(edgeId) {
  try {
    const storedKeys = await redisClient.smembers(`edge:${edgeId}:repeatKeys`);

    if (!storedKeys || storedKeys.length === 0) {
      console.log(`⚠️ No stored repeatable keys found for edge ${edgeId}`);
      return false;
    }

    console.log(`🧾 Found ${storedKeys.length} keys to remove for edge ${edgeId}`);

    let successCount = 0;
    let failCount = 0;

    for (const key of storedKeys) {
      try {
        const removed = await mqttPublishQueue.removeRepeatableByKey(key);
        if (removed) {
          successCount++;
          console.log(`🛑 Removed repeatable job key: ${key}`);
        } else {
          failCount++;
          console.warn(`⚠️ Key not found in queue (might be already removed): ${key}`);
        }
      } catch (err) {
        failCount++;
        console.error(`❌ Failed to remove repeatable job key ${key}:`, err.message);
      }
    }

    // Always clear the Redis set, even if some removals failed
    await redisClient.del(`edge:${edgeId}:repeatKeys`);
    
    // Clear data source cache for this edge
    dataSourceService.clearEdgeData(edgeId);
    
    console.log(`✅ Cleared repeatable key mappings for edge ${edgeId} (${successCount} removed, ${failCount} failed)`);
    return successCount > 0;
  } catch (err) {
    console.error(`Error stopping jobs for edge ${edgeId}:`, err);
    return false;
  }
}

module.exports = { enqueueSensorJobs, stopSensorJobs };