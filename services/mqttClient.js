const mqtt = require('mqtt');

// connect to local or remote broker
const brokerUrl = process.env.MQTT_BROKER_URL || 'mqtt://localhost:1883';
const mqttClient = mqtt.connect(brokerUrl);

mqttClient.on('connect', () => {
  console.log(`✅ MQTT connected to ${brokerUrl}`);
});

mqttClient.on('error', (err) => {
  console.error('❌ MQTT connection error:', err);
});

module.exports = mqttClient;
