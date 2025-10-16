// controllers/authController.js
const User = require("../models/User");
const Tenant = require("../models/Tenant");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { nanoid } = require("nanoid"); // for generating unique tenantId

// Register User + Tenant (for simplicity, one tenant per user)
exports.register = async (req, res) => {
  try {
    const { username, email, password, tenantName } = req.body;

    if (!username || !email || !password || !tenantName)
      return res.status(400).json({ message: "All fields required" });

    const existingUser = await User.findOne({ email });
    if (existingUser) return res.status(400).json({ message: "Email already exists" });

    // Create tenant
    const tenantId = nanoid(10); // unique tenant ID
    const tenant = new Tenant({ name: tenantName, tenantId });
    await tenant.save();

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create user
    const user = new User({
      username,
      email,
      password: hashedPassword,
      tenantId,
    });

    await user.save();

    // Generate JWT
    const token = jwt.sign({ userId: user._id, tenantId }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN,
    });

    res.status(201).json({ token, tenantId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// Login User
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) return res.status(400).json({ message: "All fields required" });

    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: "Invalid credentials" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: "Invalid credentials" });

    // Generate JWT
    const token = jwt.sign({ userId: user._id, tenantId: user.tenantId }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN,
    });

    res.json({ token, tenantId: user.tenantId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
