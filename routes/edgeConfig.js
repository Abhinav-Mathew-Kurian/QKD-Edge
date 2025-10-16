const express = require('express');
const router = express.Router();
const verifyToken = require('../middleware/authMiddleware');
const { getEdgeConfigController } = require('../controllers/edgeConfigController');

router.get('/:edgeId', verifyToken, getEdgeConfigController);

module.exports = router;
