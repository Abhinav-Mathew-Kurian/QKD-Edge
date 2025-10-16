// models/User.js
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  tenantId: { type: String, required: true }, // links user to tenant
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("User", userSchema);
