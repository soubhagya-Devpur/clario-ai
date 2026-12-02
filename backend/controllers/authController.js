const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { ensureDemoHistory } = require('./historyController');
const { incrementStats } = require('../services/statsService');
const { getDataDirectory } = require('../services/dataDirectory');
const { createDemoSession, DEMO_QUESTION_LIMIT } = require('../services/demoUsageService');

const DATA_DIR = getDataDirectory();
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const DEMO_EMAIL = 'demo@clario.ai';
const DEMO_NAME = 'Demo Explorer';

// Helper to initialize local DB
const initLocalDB = () => {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, JSON.stringify([]));
  }
};

// Helper to read users from local DB
const getLocalUsers = () => {
  initLocalDB();
  const data = fs.readFileSync(USERS_FILE, 'utf8');
  return data ? JSON.parse(data) : [];
};

// Helper to write users to local DB
const saveLocalUsers = (users) => {
  initLocalDB();
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
};

// Helper to check if Mongoose is connected
const isMongooseConnected = () => mongoose.connection.readyState === 1;

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const normalizedName = typeof name === 'string' ? name.trim() : '';

    if (!normalizedName || !normalizedEmail || !password) {
      return res.status(400).json({ error: 'Please add all fields' });
    }

    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    // Check if user exists
    let userExists;
    if (isMongooseConnected()) {
      userExists = await User.findOne({ email: normalizedEmail });
    } else {
      const users = getLocalUsers();
      userExists = users.find(u => u.email?.toLowerCase() === normalizedEmail);
    }

    if (userExists) {
      return res.status(400).json({ error: 'User already exists' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create user
    let user;
    if (isMongooseConnected()) {
      user = await User.create({
        name,
        email: normalizedEmail,
        password: hashedPassword,
      });
    } else {
      const users = getLocalUsers();
      user = {
        _id: Date.now().toString(),
        name: normalizedName,
        email: normalizedEmail,
        password: hashedPassword
      };
      // Provide an id alias since some frontend code checks user.id
      user.id = user._id;
      users.push(user);
      saveLocalUsers(users);
    }

    if (user) {
      try {
        await incrementStats({ registeredUsers: 1 });
      } catch (statsError) {
        console.error('Registration stats tracking error:', statsError.message);
      }

      res.status(201).json({
        _id: user._id || user.id,
        name: user.name,
        email: user.email,
        token: generateToken(user._id || user.id),
      });
    } else {
      res.status(400).json({ error: 'Invalid user data' });
    }
  } catch (err) {
    console.error('Registration Error:', err.message);
    res.status(500).json({ error: 'Server Error' });
  }
};

// @desc    Authenticate a user
// @route   POST /api/auth/login
// @access  Public
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (!normalizedEmail || typeof password !== 'string') {
      return res.status(400).json({ error: 'Please add email and password' });
    }

    // Check for user email
    let user;
    if (isMongooseConnected()) {
      user = await User.findOne({ email: normalizedEmail });
    } else {
      const users = getLocalUsers();
      user = users.find(u => u.email?.toLowerCase() === normalizedEmail);
    }

    if (user && (await bcrypt.compare(password, user.password))) {
      res.json({
        _id: user._id || user.id,
        name: user.name,
        email: user.email,
        token: generateToken(user._id || user.id),
      });
    } else {
      res.status(401).json({ error: 'Invalid credentials' });
    }
  } catch (err) {
    console.error('Login Error:', err.message);
    res.status(500).json({ error: 'Server Error' });
  }
};

// @desc    Start a demo session with sample history
// @route   POST /api/auth/demo
// @access  Public
const demoLogin = async (_req, res) => {
  try {
    let user;

    if (isMongooseConnected()) {
      user = await User.findOne({ email: DEMO_EMAIL });
      if (!user) {
        const password = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
        try {
          user = await User.create({ name: DEMO_NAME, email: DEMO_EMAIL, password });
        } catch (err) {
          if (err.code !== 11000) throw err;
          user = await User.findOne({ email: DEMO_EMAIL });
          if (!user) throw err;
        }
      }

      if (user.name !== DEMO_NAME) {
        user.name = DEMO_NAME;
        await user.save();
      }
    } else {
      const users = getLocalUsers();
      user = users.find((item) => item.email?.toLowerCase() === DEMO_EMAIL);
      if (!user) {
        user = {
          _id: `demo-${Date.now()}`,
          name: DEMO_NAME,
          email: DEMO_EMAIL,
          password: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10),
        };
        user.id = user._id;
        users.push(user);
        saveLocalUsers(users);
      } else if (user.name !== DEMO_NAME) {
        user.name = DEMO_NAME;
        saveLocalUsers(users);
      }
    }

    const userId = user._id || user.id;
    await ensureDemoHistory(String(userId));
    const demoSessionId = crypto.randomUUID();
    await createDemoSession(demoSessionId);

    try {
      await incrementStats({ demoLogins: 1 });
    } catch (statsError) {
      console.error('Demo login stats tracking error:', statsError.message);
    }

    return res.json({
      _id: userId,
      name: user.name,
      email: user.email,
      isDemo: true,
      demoSessionId,
      demoRemaining: DEMO_QUESTION_LIMIT,
      token: generateToken(userId, {
        isDemo: true,
        demoSessionId,
        email: DEMO_EMAIL,
      }),
    });
  } catch (err) {
    console.error('Demo Login Error:', err.message);
    return res.status(500).json({ error: 'Could not start the demo. Please try again.' });
  }
};

// Generate JWT
const generateToken = (id, claims = {}) => {
  return jwt.sign({ id, ...claims }, process.env.JWT_SECRET || 'fallback_secret_key', {
    expiresIn: '30d',
  });
};

module.exports = {
  registerUser,
  loginUser,
  demoLogin,
};

