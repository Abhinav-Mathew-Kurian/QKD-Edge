// controllers/csvController.js
const multer = require('multer');
const path = require('path');
const Edge = require('../models/Edge');
const { dataSourceService } = require('../services/dataSourceService');

// Configure multer for CSV uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/csv/'); // Make sure this directory exists
  },
  filename: (req, file, cb) => {
    const uniqueName = `${req.user.tenantId}-${Date.now()}-${file.originalname}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || path.extname(file.originalname) === '.csv') {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'));
    }
  },
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

/**
 * Upload CSV file for an edge
 */
exports.uploadCSVController = [
  upload.single('csvFile'),
  async (req, res) => {
    try {
      const { edgeId } = req.params;
      const tenantId = req.user.tenantId;

      if (!req.file) {
        return res.status(400).json({ message: 'No CSV file uploaded' });
      }

      const edge = await Edge.findOne({ edgeId, tenantId });
      if (!edge) {
        return res.status(404).json({ message: 'Edge not found' });
      }

      const filePath = req.file.path;

      // Parse CSV and get column info
      const csvInfo = await dataSourceService.loadCSV(filePath, edgeId);

      // Update edge with CSV file path
      edge.csvFilePath = filePath;
      await edge.save();

      res.json({
        message: 'CSV uploaded successfully',
        filePath,
        columns: csvInfo.columns,
        rowCount: csvInfo.rowCount
      });
    } catch (err) {
      console.error('CSV upload error:', err);
      res.status(500).json({ message: 'Failed to upload CSV', error: err.message });
    }
  }
];

/**
 * Get CSV columns for an edge
 */
exports.getCSVColumnsController = async (req, res) => {
  try {
    const { edgeId } = req.params;
    const tenantId = req.user.tenantId;

    const edge = await Edge.findOne({ edgeId, tenantId });
    if (!edge) {
      return res.status(404).json({ message: 'Edge not found' });
    }

    if (!edge.csvFilePath) {
      return res.status(404).json({ message: 'No CSV file uploaded for this edge' });
    }

    // Load CSV if not already loaded
    if (!dataSourceService.hasCSVData(edgeId)) {
      await dataSourceService.loadCSV(edge.csvFilePath, edgeId);
    }

    const columns = dataSourceService.getCSVColumns(edgeId);

    res.json({ columns });
  } catch (err) {
    console.error('Get CSV columns error:', err);
    res.status(500).json({ message: 'Failed to get CSV columns', error: err.message });
  }
};