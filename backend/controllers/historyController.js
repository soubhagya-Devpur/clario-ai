const History = require('../models/History');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const { getDataDirectory } = require('../services/dataDirectory');

const DATA_DIR = getDataDirectory();
const HISTORY_FILE = path.join(DATA_DIR, 'history.json');
const DEMO_EMAIL = 'demo@clario.ai';
const VALID_DEPTHS = new Set(['beginner', 'intermediate', 'advanced']);
const normalizeFollowUps = (followUps) => (
  Array.isArray(followUps)
    ? followUps.filter((followUp) => typeof followUp === 'string').map((followUp) => followUp.trim()).filter(Boolean).slice(0, 3)
    : []
);

const normalizeHistoryItem = (item) => {
  const historyItem = typeof item.toObject === 'function' ? item.toObject() : item;
  return {
    ...historyItem,
    followUps: normalizeFollowUps(historyItem.followUps),
    mode: historyItem.mode === 'code' ? 'code' : 'explain',
    depth: VALID_DEPTHS.has(historyItem.depth) ? historyItem.depth : 'intermediate',
  };
};

const DEMO_HISTORY_ITEMS = [
  {
    question: 'How do distributed systems reach consensus?',
    slides: [
      {
        title: 'Agreement across nodes',
        content: 'Consensus lets independent computers agree on one value, even when messages are delayed or a node goes offline.',
      },
      {
        title: 'From proposal to decision',
        content: 'Nodes exchange proposals and votes. Once a quorum agrees, the value is committed and shared by the system.',
      },
    ],
  },
  {
    question: 'Why do databases use indexes?',
    slides: [
      {
        title: 'A faster way to find data',
        content: 'An index keeps selected values in an ordered structure so the database can locate matching rows without scanning every record.',
      },
      {
        title: 'A space and speed trade-off',
        content: 'Indexes use extra storage and take time to update, so they work best for fields that are searched or sorted often.',
      },
    ],
  },
  {
    question: 'How does a cache stay fresh?',
    slides: [
      {
        title: 'Keep a nearby copy',
        content: 'A cache stores recently used data close to the application, reducing repeated work and speeding up reads.',
      },
      {
        title: 'Refresh or expire',
        content: 'A time-to-live, an explicit invalidation, or a version check helps replace stale values with current data.',
      },
    ],
  },
];

// Helper to initialize local DB
const initLocalDB = () => {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(HISTORY_FILE)) {
    fs.writeFileSync(HISTORY_FILE, JSON.stringify([]));
  }
};

const getLocalHistory = () => {
  initLocalDB();
  const data = fs.readFileSync(HISTORY_FILE, 'utf8');
  return data ? JSON.parse(data) : [];
};

const saveLocalHistory = (historyArr) => {
  initLocalDB();
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(historyArr, null, 2));
};

const isMongooseConnected = () => mongoose.connection.readyState === 1;

const ensureDemoHistory = async (userId) => {
  if (isMongooseConnected()) {
    const existing = await History.exists({ userId });
    if (!existing) {
      await History.insertMany(
        DEMO_HISTORY_ITEMS.map((item) => ({ ...item, userId })),
      );
    }
    return;
  }

  const historyArr = getLocalHistory();
  if (historyArr.some((item) => String(item.userId) === String(userId))) {
    return;
  }

  const createdAt = new Date().toISOString();
  const timestamp = Date.now();
  const demoHistory = DEMO_HISTORY_ITEMS.map((item, index) => ({
    ...item,
    _id: `demo-${timestamp}-${index + 1}`,
    userId,
    createdAt,
  }));
  saveLocalHistory([...historyArr, ...demoHistory]);
};

// Exported helper for explainController to save new history item
const addHistoryItem = async (
  userId,
  question,
  slides,
  followUps = [],
  mode = 'explain',
  depth = 'intermediate',
) => {
  if (!userId) return null;

  const savedFields = {
    userId,
    question,
    slides,
    followUps: normalizeFollowUps(followUps),
    mode: mode === 'code' ? 'code' : 'explain',
    depth: VALID_DEPTHS.has(depth) ? depth : 'intermediate',
  };

  try {
    if (isMongooseConnected()) {
      return await History.create(savedFields);
    } else {
      const historyArr = getLocalHistory();
      const newHistory = {
        _id: Date.now().toString(),
        ...savedFields,
        createdAt: new Date().toISOString(),
      };
      historyArr.push(newHistory);
      saveLocalHistory(historyArr);
      return newHistory;
    }
  } catch (err) {
    console.error('Error saving history:', err.message);
    return null;
  }
};

// @desc    Get user history
// @route   GET /api/history/:userId
// @access  Public
const getHistory = async (req, res) => {
  try {
    const { userId } = req.params;
    let historyUserId = userId;
    const authorization = req.headers.authorization;
    
    if (authorization) {
      const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i);
      if (!tokenMatch) {
        return res.status(401).json({ message: 'Invalid authorization token.' });
      }

      let claims;
      try {
        claims = jwt.verify(tokenMatch[1], process.env.JWT_SECRET || 'fallback_secret_key');
      } catch {
        return res.status(401).json({ message: 'Invalid authorization token.' });
      }

      if (claims.isDemo === true) {
        if (
          typeof claims.email !== 'string'
          || claims.email.toLowerCase() !== DEMO_EMAIL
          || typeof claims.demoSessionId !== 'string'
          || !claims.demoSessionId
        ) {
          return res.status(401).json({ message: 'Invalid demo session.' });
        }
        historyUserId = claims.demoSessionId;
      } else if (typeof claims.id === 'string' && claims.id) {
        historyUserId = claims.id;
      }
    }

    if (isMongooseConnected()) {
      const history = await History.find({ userId: historyUserId }).sort({ createdAt: -1 });
      return res.json(history.map(normalizeHistoryItem));
    } else {
      const historyArr = getLocalHistory();
      const userHistory = historyArr
        .filter((item) => String(item.userId) === String(historyUserId))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .map(normalizeHistoryItem);
      return res.json(userHistory);
    }
  } catch (err) {
    console.error('History Error:', err.message);
    res.status(500).json({ error: 'Server Error' });
  }
};

module.exports = {
  addHistoryItem,
  ensureDemoHistory,
  getHistory
};
