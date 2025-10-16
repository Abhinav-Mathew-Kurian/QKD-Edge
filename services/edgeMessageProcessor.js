const { encryptPayload } = require('./cryptoService');
const mqttClient = require('./mqttClient');
const Edge = require('../models/Edge');

/**
 * Process incoming message and trigger edge-specific logic
 * This is where you implement your business rules
 */
async function processEdgeMessage(receivingEdge, sourceEdgeId, sourceSensorId, payload) {
  console.log(`🧠 Processing message for edge ${receivingEdge.edgeId}`);
  
  // Example business logic: Alert on high values
  if (payload.value > 0.7) {
    console.log(`🚨 High value detected by ${receivingEdge.edgeId}! Sending response...`);
    
    await sendResponseToEdge(
      receivingEdge.edgeId,
      sourceEdgeId,
      sourceSensorId,
      {
        action: 'alert',
        threshold: 0.7,
        receivedValue: payload.value,
        respondingEdge: receivingEdge.edgeId,
        timestamp: new Date().toISOString()
      }
    );
  }

  // You can add more business logic here:
  // - Store in database
  // - Trigger webhooks
  // - Update edge state
  // - Cascade to other edges
}

/**
 * Send encrypted response back to another edge
 */
async function sendResponseToEdge(fromEdgeId, toEdgeId, toSensorId, responseData) {
  try {
    // Get the target edge to find the sensor's encryption key
    const targetEdge = await Edge.findOne({ edgeId: toEdgeId });
    if (!targetEdge) {
      console.error(`❌ Target edge not found: ${toEdgeId}`);
      return;
    }

    const targetSensor = targetEdge.sensors.find(s => s.sensorId === toSensorId);
    if (!targetSensor) {
      console.error(`❌ Target sensor not found: ${toSensorId}`);
      return;
    }

    // Encrypt the response
    const encrypted = encryptPayload(responseData, targetSensor.keyBase64);

    // Publish to target edge's inbox
    const responseTopic = `/tenant/${targetEdge.tenantId}/edge/${toEdgeId}/sensor/${toSensorId}/inbox`;
    
    mqttClient.publish(responseTopic, JSON.stringify(encrypted), { qos: 1 }, (err) => {
      if (err) {
        console.error(`❌ Failed to send response to ${toEdgeId}:`, err);
      } else {
        console.log(`📤 Response sent from ${fromEdgeId} to ${toEdgeId}/${toSensorId}`);
      }
    });

  } catch (err) {
    console.error('❌ Error sending response:', err);
  }
}

module.exports = { 
  processEdgeMessage,
  sendResponseToEdge 
};