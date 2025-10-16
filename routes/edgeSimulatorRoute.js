const express = require('express');
const router = express.Router();
const verifyToken = require('../middleware/authMiddleware');
const {
  startEdgeSimulationController,
  stopEdgeSimulationController
} = require('../controllers/edgeSimulatorController');

// Start simulation
router.post('/:edgeId/start', verifyToken, startEdgeSimulationController);

// Stop simulation
router.post('/:edgeId/stop', verifyToken, stopEdgeSimulationController);

module.exports = router;
