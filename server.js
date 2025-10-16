require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const authRoutes = require("./routes/auth");
const edgesRoute = require('./routes/edges');
const edgeConfigRoute = require('./routes/edgeConfig');
const edgeSimulatorRoute = require('./routes/edgeSimulatorRoute');


const { initializeEdgeSubscriptions } = require('./services/mqttSubscriberService');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Routes
app.use("/api/auth", authRoutes);
app.use('/api/edges', edgesRoute);
app.use('/api/edgeConfig', edgeConfigRoute);
app.use('/api/edgeSim', edgeSimulatorRoute);


// MongoDB Connection
mongoose
  .connect(process.env.MONGO_URI)
  .then(async () => {
    console.log("✅ MongoDB connected");
    
    // Initialize MQTT subscriptions for all edges
    await initializeEdgeSubscriptions();
    console.log("✅ MQTT subscriptions initialized");
  })
  .catch((err) => console.error("❌ MongoDB connection error:", err));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
