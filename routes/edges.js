const express = require('express');
const router = express.Router();
const verifyToken = require('../middleware/authMiddleware'); // ✅ no curly braces

const {
  createEdgeController,
  getEdgeConfigController,
  getEdgeInfoController,
  updateSensorController,
  linkEdgesController,
  startEdgeSimulationController,
  stopEdgeSimulationController
} = require('../controllers/edgeController');

const {
  uploadCSVController,
  getCSVColumnsController
} = require('../controllers/csvController');

// Edge management
router.post('/create', verifyToken, createEdgeController);
router.get('/:edgeId/config', verifyToken, getEdgeConfigController);
router.get('/:edgeId/info', verifyToken, getEdgeInfoController);
router.post('/link', verifyToken, linkEdgesController);

// Sensor management
router.patch('/:edgeId/sensors/:sensorId', verifyToken, updateSensorController);

// CSV management
router.post('/:edgeId/csv/upload', verifyToken, uploadCSVController);
router.get('/:edgeId/csv/columns', verifyToken, getCSVColumnsController);

// Simulation control
router.post('/:edgeId/simulation/start', verifyToken, startEdgeSimulationController);
router.post('/:edgeId/simulation/stop', verifyToken, stopEdgeSimulationController);

module.exports = router;
