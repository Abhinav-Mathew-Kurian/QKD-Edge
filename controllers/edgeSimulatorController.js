const Edge = require('../models/Edge');
const { enqueueSensorJobs, stopSensorJobs } = require('../services/mqttPropagationService');

// Start simulation
exports.startEdgeSimulationController = async (req, res) => {
  try {
    const { edgeId } = req.params;
    const tenantId = req.user.tenantId;

    const edge = await Edge.findOne({ edgeId, tenantId });
    if (!edge) return res.status(404).json({ message: 'Edge not found' });

    await enqueueSensorJobs(edge);

    res.json({ message: `Jobs queued for edge ${edgeId}` });
  } catch (err) {
    console.error('Edge simulation start error:', err);
    res.status(500).json({ message: 'Failed to start edge simulation' });
  }
};

// Stop simulation
exports.stopEdgeSimulationController = async (req, res) => {
  try {
    const { edgeId } = req.params;
    const tenantId = req.user.tenantId;

    const edge = await Edge.findOne({ edgeId, tenantId });
    if (!edge) return res.status(404).json({ message: 'Edge not found' });

    const stopped = await stopSensorJobs(edgeId);

    if (stopped) {
      res.json({ message: `Simulation stopped for edge ${edgeId}` });
    } else {
      res.status(400).json({ message: 'No active jobs found for this edge' });
    }
  } catch (err) {
    console.error('Edge simulation stop error:', err);
    res.status(500).json({ message: 'Failed to stop edge simulation' });
  }
};