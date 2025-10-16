// services/edgeProvisionService.js
const { nanoid } = require('nanoid');
const Edge = require('../models/Edge');
const { generateSensorKeyBase64 } = require('./keyService');

async function createEdge({ tenantId, name, sensorsConfig = [], links = [] }) {
  // Unique edge ID prefixed with tenant
  const edgeId = `${tenantId}-edge-${nanoid(8)}`;

 const sensors = sensorsConfig.map(s => {
  const sensorId = `${tenantId}-${nanoid(10)}`; // generate unique sensorId
  const keyBase64 = generateSensorKeyBase64();

  return {
    sensorId,
    keyBase64,
    frequencyMs: s.frequencyMs || 1000,
    source: s.source || 'custom',
    meta: s.meta || {},
    csvConfig: s.csvConfig || undefined,
    customConfig: s.customConfig || undefined
  };
});


  const edgeDoc = new Edge({
    tenantId,
    edgeId,
    name: name || edgeId,
    sensors,
    links
  });

  await edgeDoc.save();

  // Build dynamic config response
  const config = {
    tenantId,
    edgeId,
    name: edgeDoc.name,
    sensors: sensors.reduce((acc, s) => {
      acc[s.sensorId] = {
        keyBase64: s.keyBase64,
        frequencyMs: s.frequencyMs,
        source: s.source,
        meta: s.meta
      };
      return acc;
    }, {}),
    topics: {
      publishPattern: `/tenant/${tenantId}/edge/${edgeId}/sensor/{sensorId}/data`,
      inboxPattern: `/tenant/${tenantId}/edge/${edgeId}/sensor/{sensorId}/inbox`
    },
    links
  };

  return { edge: edgeDoc, config };
}

module.exports = { createEdge };
