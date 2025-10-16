
const Edge = require('../models/Edge');
const { createEdge } = require('../services/edgeProvisionService');
const { enqueueSensorJobs, stopSensorJobs } = require('../services/mqttPropagationService');

exports.createEdgeController = async (req, res) => {
  try {
    const tenantId = req.user && req.user.tenantId;
    if (!tenantId) return res.status(403).json({ message: 'Tenant missing' });

    let { name, sensors = [], links = [] } = req.body;
    if (!Array.isArray(sensors) || sensors.length < 1) {
      return res.status(400).json({ message: 'Provide sensors array with at least 1 sensor' });
    }

    // Validate and structure sensors
    sensors = sensors.map(s => {
      const sensor = {
        sensorId: s.sensorId,
        keyBase64: s.keyBase64,
        frequencyMs: s.frequencyMs || 1000,
        source: s.source || 'static',
        meta: s.meta || {}
      };

      // Add CSV config if source is csv
      if (s.source === 'csv' && s.csvConfig) {
        sensor.csvConfig = {
          columnName: s.csvConfig.columnName,
          filePath: s.csvConfig.filePath
        };
      }

      // Add custom config if source is custom
      if (s.source === 'custom' && s.customConfig) {
        sensor.customConfig = {
          minValue: s.customConfig.minValue ?? 0,
          maxValue: s.customConfig.maxValue ?? 100,
          startValue: s.customConfig.startValue,
          incrementMode: s.customConfig.incrementMode || 'fixed',
          incrementValue: s.customConfig.incrementValue ?? 1,
          incrementMin: s.customConfig.incrementMin ?? 0.1,
          incrementMax: s.customConfig.incrementMax ?? 5,
          decrementMode: s.customConfig.decrementMode || 'fixed',
          decrementValue: s.customConfig.decrementValue ?? 1,
          decrementMin: s.customConfig.decrementMin ?? 0.1,
          decrementMax: s.customConfig.decrementMax ?? 5,
          direction: s.customConfig.direction || 'increment',
          cycleMode: s.customConfig.cycleMode || 'bounce'
        };
      }

      return sensor;
    });

    const { edge, config } = await createEdge({ 
      tenantId, 
      name, 
      sensorsConfig: sensors, 
      links 
    });

    res.status(201).json({ 
      edgeId: edge.edgeId, 
      config,
      message: 'Edge created successfully. Upload CSV if using CSV sensors.' 
    });
  } catch (err) {
    console.error('create edge err', err);
    res.status(500).json({ message: 'Failed to create edge' });
  }
};

/**
 * Update sensor configuration
 */
exports.updateSensorController = async (req, res) => {
  try {
    const { edgeId, sensorId } = req.params;
    const tenantId = req.user.tenantId;
    const updates = req.body;

    const edge = await Edge.findOne({ edgeId, tenantId });
    if (!edge) return res.status(404).json({ message: 'Edge not found' });

    const sensor = edge.sensors.find(s => s.sensorId === sensorId);
    if (!sensor) return res.status(404).json({ message: 'Sensor not found' });

    // Update allowed fields
    if (updates.frequencyMs) sensor.frequencyMs = updates.frequencyMs;
    if (updates.source) sensor.source = updates.source;
    if (updates.meta) sensor.meta = { ...sensor.meta, ...updates.meta };

    // Update CSV config
    if (updates.csvConfig && sensor.source === 'csv') {
      sensor.csvConfig = {
        columnName: updates.csvConfig.columnName || sensor.csvConfig?.columnName,
        filePath: updates.csvConfig.filePath || sensor.csvConfig?.filePath
      };
    }

    // Update custom config
    if (updates.customConfig && sensor.source === 'custom') {
      sensor.customConfig = {
        ...sensor.customConfig,
        ...updates.customConfig
      };
    }

    await edge.save();

    res.json({ 
      message: 'Sensor updated successfully',
      sensor 
    });
  } catch (err) {
    console.error('Update sensor error:', err);
    res.status(500).json({ message: 'Failed to update sensor' });
  }
};

/**
 * Get edge configuration (for edge devices)
 */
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
          keyBase64: s.keyBase64, // Include for edge devices
          frequencyMs: s.frequencyMs,
          source: s.source,
          csvConfig: s.csvConfig,
          customConfig: s.customConfig,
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

/**
 * Get edge info (for frontend - no sensitive data)
 */
exports.getEdgeInfoController = async (req, res) => {
  const { edgeId } = req.params;
  const tenantId = req.user.tenantId;

  try {
    const edge = await Edge.findOne({ edgeId, tenantId });
    if (!edge) return res.status(404).json({ message: 'Edge not found' });

    const info = {
      tenantId: edge.tenantId,
      edgeId: edge.edgeId,
      name: edge.name,
      csvFilePath: edge.csvFilePath,
      sensors: edge.sensors.map(s => ({
        sensorId: s.sensorId,
        frequencyMs: s.frequencyMs,
        source: s.source,
        csvConfig: s.csvConfig,
        customConfig: s.customConfig,
        meta: s.meta
        // Note: keyBase64 NOT included for security
      })),
      links: edge.links,
      createdAt: edge.createdAt
    };

    res.json(info);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

/**
 * Link two edges together (bidirectional)
 */
exports.linkEdgesController = async (req, res) => {
  try {
    const { sourceEdgeId, targetEdgeId } = req.body;
    const tenantId = req.user.tenantId;

    const sourceEdge = await Edge.findOne({ edgeId: sourceEdgeId, tenantId });
    const targetEdge = await Edge.findOne({ edgeId: targetEdgeId, tenantId });

    if (!sourceEdge || !targetEdge) {
      return res.status(404).json({ message: 'One or both edges not found' });
    }

    // Add bidirectional links
    if (!sourceEdge.links.includes(targetEdgeId)) {
      sourceEdge.links.push(targetEdgeId);
      await sourceEdge.save();
    }

    if (!targetEdge.links.includes(sourceEdgeId)) {
      targetEdge.links.push(sourceEdgeId);
      await targetEdge.save();
    }

    // Reinitialize MQTT subscriptions
    const { initializeEdgeSubscriptions } = require('../services/mqttSubscriberService');
    await initializeEdgeSubscriptions();

    res.json({ 
      message: 'Edges linked successfully',
      links: {
        [sourceEdgeId]: sourceEdge.links,
        [targetEdgeId]: targetEdge.links
      }
    });
  } catch (err) {
    console.error('Link edges error:', err);
    res.status(500).json({ message: 'Failed to link edges' });
  }
};

/**
 * Start simulation
 */
exports.startEdgeSimulationController = async (req, res) => {
  try {
    const { edgeId } = req.params;
    const tenantId = req.user.tenantId;

    const edge = await Edge.findOne({ edgeId, tenantId });
    if (!edge) return res.status(404).json({ message: 'Edge not found' });

    // Validate CSV sensors have CSV file
    const csvSensors = edge.sensors.filter(s => s.source === 'csv');
    if (csvSensors.length > 0 && !edge.csvFilePath) {
      return res.status(400).json({ 
        message: 'CSV file required. Please upload CSV before starting simulation.' 
      });
    }

    await enqueueSensorJobs(edge);

    res.json({ message: `Simulation started for edge ${edgeId}` });
  } catch (err) {
    console.error('Edge simulation start error:', err);
    res.status(500).json({ message: 'Failed to start edge simulation', error: err.message });
  }
};

/**
 * Stop simulation
 */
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