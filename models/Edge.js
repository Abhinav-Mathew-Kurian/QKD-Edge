// models/Edge.js - UPDATED VERSION
const mongoose = require('mongoose');

const sensorSchema = new mongoose.Schema({
  sensorId: { type: String, required: true },
  keyBase64: { type: String, required: true },
  frequencyMs: { type: Number, default: 1000 },
  source: { 
    type: String, 
    enum: ['csv', 'custom', 'static'], 
    default: 'custom' 
  },
  meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  
  // CSV-specific configuration
  csvConfig: {
    columnName: { type: String }, // Which column to read from
    filePath: { type: String }     // Path to CSV file (optional, can be edge-level)
  },
  
  // Custom generator configuration
  customConfig: {
    minValue: { type: Number, default: 0 },
    maxValue: { type: Number, default: 100 },
    startValue: { type: Number },
    incrementMode: { 
      type: String, 
      enum: ['fixed', 'random'], 
      default: 'fixed' 
    },
    incrementValue: { type: Number, default: 1 },
    incrementMin: { type: Number, default: 0.1 },
    incrementMax: { type: Number, default: 5 },
    decrementMode: { 
      type: String, 
      enum: ['fixed', 'random'], 
      default: 'fixed' 
    },
    decrementValue: { type: Number, default: 1 },
    decrementMin: { type: Number, default: 0.1 },
    decrementMax: { type: Number, default: 5 },
    direction: { 
      type: String, 
      enum: ['increment', 'decrement', 'random'], 
      default: 'increment' 
    },
    cycleMode: { 
      type: String, 
      enum: ['bounce', 'wrap'], 
      default: 'bounce' 
    }
  }
});

const edgeSchema = new mongoose.Schema({
  tenantId: { type: String, required: true, index: true },
  edgeId: { type: String, required: true, unique: true },
  name: { type: String, default: '' },
  sensors: { type: [sensorSchema], default: [] },
  links: { type: [String], default: [] },
  
  // Edge-level CSV file path (shared by all CSV sensors)
  csvFilePath: { type: String },
  
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Edge', edgeSchema);