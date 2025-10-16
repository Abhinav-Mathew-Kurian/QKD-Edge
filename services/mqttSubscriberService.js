const mqttClient = require('./mqttClient');
const Edge = require('../models/Edge');
const { decryptPayload } = require('./cryptoService');
const { processEdgeMessage } = require('./edgeMessageProcessor');

/**
 * Initialize MQTT subscriptions for all edges
 * This runs when server starts
 */
async function initializeEdgeSubscriptions() {
  try {
    // Get all edges from database
    const edges = await Edge.find({});
    
    console.log(`📡 Initializing subscriptions for ${edges.length} edges`);

    edges.forEach(edge => {
      // Subscribe to this edge's linked edges
      edge.links.forEach(linkedEdgeId => {
        const topic = `/tenant/${edge.tenantId}/edge/${linkedEdgeId}/sensor/+/data`;
        
        mqttClient.subscribe(topic, (err) => {
          if (!err) {
            console.log(`✅ Edge ${edge.edgeId} subscribed to: ${topic}`);
          } else {
            console.error(`❌ Subscription failed for ${edge.edgeId}:`, err);
          }
        });
      });

      // Subscribe to this edge's inbox for responses
      const inboxTopic = `/tenant/${edge.tenantId}/edge/${edge.edgeId}/sensor/+/inbox`;
      mqttClient.subscribe(inboxTopic, (err) => {
        if (!err) {
          console.log(`📬 Edge ${edge.edgeId} inbox subscribed: ${inboxTopic}`);
        }
      });
    });

  } catch (err) {
    console.error('❌ Failed to initialize subscriptions:', err);
  }
}

/**
 * Handle incoming MQTT messages
 * Decrypt and route to appropriate edge handler
 */
async function handleIncomingMQTTMessage(topic, messageBuffer) {
  try {
    const encryptedData = JSON.parse(messageBuffer.toString());
    
    // Parse topic to extract metadata
    const topicParts = topic.split('/');
    const tenantId = topicParts[2];
    const sourceEdgeId = topicParts[4];
    const sensorId = topicParts[6];
    const messageType = topicParts[7]; // 'data' or 'inbox'

    console.log(`📩 Received ${messageType} from ${sourceEdgeId}/${sensorId}`);

    // Find the source edge to get decryption key
    const sourceEdge = await Edge.findOne({ edgeId: sourceEdgeId, tenantId });
    if (!sourceEdge) {
      console.warn(`⚠️ Source edge not found: ${sourceEdgeId}`);
      return;
    }

    // Find the sensor and its key
    const sensor = sourceEdge.sensors.find(s => s.sensorId === sensorId);
    if (!sensor) {
      console.warn(`⚠️ Sensor not found: ${sensorId}`);
      return;
    }

    // Decrypt the message
    const decryptedPayload = decryptPayload(encryptedData, sensor.keyBase64);
    console.log(`🔓 Decrypted message:`, decryptedPayload);

    // Find all edges that are linked to this source edge
    const subscribedEdges = await Edge.find({
      tenantId,
      links: sourceEdgeId
    });

    console.log(`📤 Broadcasting to ${subscribedEdges.length} subscribed edges`);

    // Process message for each subscribed edge
    for (const edge of subscribedEdges) {
      await processEdgeMessage(edge, sourceEdgeId, sensorId, decryptedPayload);
    }

  } catch (err) {
    console.error('❌ Error handling MQTT message:', err);
  }
}

// Attach message handler to MQTT client
mqttClient.on('message', handleIncomingMQTTMessage);

module.exports = { 
  initializeEdgeSubscriptions,
  handleIncomingMQTTMessage 
};