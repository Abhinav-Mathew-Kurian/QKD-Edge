const Edge = require('../models/Edge');

exports.getEdgeConfigController = async (req, res) => {
  const { edgeId } = req.params;
  const tenantId = req.user.tenantId;

  try {
    const edge = await Edge.findOne({ edgeId, tenantId });
    if (!edge) return res.status(404).json({ message: 'Edge not found' });

    const config = {
      tenantId: edge.tenantId,
      edgeId: edge.edgeId,
      name: edge.name,
      sensors: edge.sensors.reduce((acc, s) => {
        acc[s.sensorId] = {
          keyBase64: s.keyBase64,
          frequencyMs: s.frequencyMs,
          source: s.source,
          meta: s.meta
        };
        return acc;
      }, {}),
      links: edge.links,
      topics: {
        publishPattern: `/tenant/${edge.tenantId}/edge/${edge.edgeId}/sensor/{sensorId}/data`,
        inboxPattern: `/tenant/${edge.tenantId}/edge/${edge.edgeId}/sensor/{sensorId}/inbox`
      }
    };

    res.json(config);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};
