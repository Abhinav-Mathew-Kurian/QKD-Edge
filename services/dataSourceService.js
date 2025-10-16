// services/dataSourceService.js
const fs = require('fs').promises;
const path = require('path');
const Papa = require('papaparse');

class DataSourceService {
  constructor() {
    this.csvCache = new Map(); // Cache parsed CSV data
    this.customStates = new Map(); // Track state for custom generators
  }

  /**
   * Parse and cache CSV file
   */
  async loadCSV(filePath, edgeId) {
    try {
      const fileContent = await fs.readFile(filePath, 'utf8');
      const parsed = Papa.parse(fileContent, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: true
      });

      if (parsed.errors.length > 0) {
        throw new Error(`CSV parsing errors: ${JSON.stringify(parsed.errors)}`);
      }

      this.csvCache.set(edgeId, {
        data: parsed.data,
        columns: parsed.meta.fields,
        currentIndex: 0
      });

      return {
        columns: parsed.meta.fields,
        rowCount: parsed.data.length
      };
    } catch (err) {
      console.error(`Failed to load CSV for edge ${edgeId}:`, err);
      throw err;
    }
  }

  /**
   * Get next value from CSV for a specific column
   */
  getNextCSVValue(edgeId, sensorId, columnName) {
    const csvData = this.csvCache.get(edgeId);
    
    if (!csvData) {
      throw new Error(`No CSV data loaded for edge ${edgeId}`);
    }

    if (!csvData.columns.includes(columnName)) {
      throw new Error(`Column ${columnName} not found in CSV`);
    }

    // Get current row
    const row = csvData.data[csvData.currentIndex];
    const value = row[columnName];

    // Move to next row (cycle back to start if at end)
    csvData.currentIndex = (csvData.currentIndex + 1) % csvData.data.length;

    return value;
  }

  /**
   * Initialize custom data generator state
   */
  initializeCustomGenerator(edgeId, sensorId, config) {
    const {
      minValue = 0,
      maxValue = 100,
      startValue = null,
      incrementMode = 'fixed', // 'fixed', 'random'
      incrementValue = 1,
      incrementMin = 0.1,
      incrementMax = 5,
      decrementMode = 'fixed',
      decrementValue = 1,
      decrementMin = 0.1,
      decrementMax = 5,
      direction = 'increment', // 'increment', 'decrement', 'random'
      cycleMode = 'bounce' // 'bounce' (reverse), 'wrap' (restart from min/max)
    } = config;

    const stateKey = `${edgeId}-${sensorId}`;
    
    this.customStates.set(stateKey, {
      current: startValue !== null ? startValue : minValue,
      minValue,
      maxValue,
      incrementMode,
      incrementValue,
      incrementMin,
      incrementMax,
      decrementMode,
      decrementValue,
      decrementMin,
      decrementMax,
      direction: direction === 'random' ? (Math.random() > 0.5 ? 'increment' : 'decrement') : direction,
      cycleMode
    });

    return this.customStates.get(stateKey).current;
  }

  /**
   * Get next value from custom generator
   */
  getNextCustomValue(edgeId, sensorId) {
    const stateKey = `${edgeId}-${sensorId}`;
    const state = this.customStates.get(stateKey);

    if (!state) {
      throw new Error(`No custom generator initialized for ${stateKey}`);
    }

    let { current, minValue, maxValue, direction, cycleMode } = state;
    
    // Calculate increment/decrement amount
    let delta;
    if (direction === 'increment') {
      delta = state.incrementMode === 'random'
        ? Math.random() * (state.incrementMax - state.incrementMin) + state.incrementMin
        : state.incrementValue;
    } else {
      delta = state.decrementMode === 'random'
        ? Math.random() * (state.decrementMax - state.decrementMin) + state.decrementMin
        : state.decrementValue;
      delta = -delta; // Make it negative for decrement
    }

    // Calculate next value
    let next = current + delta;

    // Handle bounds
    if (next > maxValue) {
      if (cycleMode === 'bounce') {
        next = maxValue;
        state.direction = 'decrement';
      } else { // wrap
        next = minValue + (next - maxValue);
      }
    } else if (next < minValue) {
      if (cycleMode === 'bounce') {
        next = minValue;
        state.direction = 'increment';
      } else { // wrap
        next = maxValue - (minValue - next);
      }
    }

    // Update state
    state.current = next;
    
    return Number(next.toFixed(3));
  }

  /**
   * Clear cached data for an edge
   */
  clearEdgeData(edgeId) {
    this.csvCache.delete(edgeId);
    
    // Clear all custom states for this edge
    for (const key of this.customStates.keys()) {
      if (key.startsWith(`${edgeId}-`)) {
        this.customStates.delete(key);
      }
    }
  }

  /**
   * Get available columns for a CSV
   */
  getCSVColumns(edgeId) {
    const csvData = this.csvCache.get(edgeId);
    return csvData ? csvData.columns : [];
  }

  /**
   * Check if CSV is loaded for edge
   */
  hasCSVData(edgeId) {
    return this.csvCache.has(edgeId);
  }
}

// Singleton instance
const dataSourceService = new DataSourceService();

module.exports = { dataSourceService };