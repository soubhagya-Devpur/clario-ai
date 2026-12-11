const History = require('../models/History');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const { getDataDirectory } = require('../services/dataDirectory');
const { reserveDemoQuestion, releaseDemoQuestion } = require('../services/demoUsageService');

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
    if (!authorization) {
      return res.status(401).json({ message: 'A valid session is required.' });
    }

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
      if (claims.id !== userId) {
        return res.status(403).json({ message: 'You can only view your own saved questions.' });
      }
      historyUserId = claims.id;
    } else {
      return res.status(401).json({ message: 'Invalid authorization token.' });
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

const deleteHistoryItem = async (req, res) => {
  const tokenMatch = (req.headers.authorization || '').match(/^Bearer\s+(.+)$/i);
  if (!tokenMatch) return res.status(401).json({ message: 'A valid session is required.' });

  let claims;
  try {
    claims = jwt.verify(tokenMatch[1], process.env.JWT_SECRET || 'fallback_secret_key');
  } catch {
    return res.status(401).json({ message: 'Invalid authorization token.' });
  }

  const ownerId = claims.isDemo === true ? claims.demoSessionId : claims.id;
  if (typeof ownerId !== 'string' || ownerId !== req.params.userId) {
    return res.status(403).json({ message: 'You can only delete your own saved questions.' });
  }

  try {
    if (isMongooseConnected()) {
      if (!mongoose.Types.ObjectId.isValid(req.params.historyId)) {
        return res.status(404).json({ message: 'Saved question not found.' });
      }
      const deleted = await History.deleteOne({
        _id: req.params.historyId,
        userId: ownerId,
      });
      return deleted.deletedCount
        ? res.status(204).end()
        : res.status(404).json({ message: 'Saved question not found.' });
    }

    const history = getLocalHistory();
    const remaining = history.filter((item) => (
      String(item.userId) !== ownerId || String(item._id) !== req.params.historyId
    ));
    if (remaining.length === history.length) {
      return res.status(404).json({ message: 'Saved question not found.' });
    }
    saveLocalHistory(remaining);
    return res.status(204).end();
  } catch (error) {
    console.error('History delete error:', error.message);
    return res.status(500).json({ message: 'Could not delete the saved question.' });
  }
};

const saveVerifiedHistoryItem = async (req, res) => {
  const { question, slides, followUps, mode, depth } = req.body;
  if (
    typeof question !== 'string'
    || !question.trim()
    || question.trim().length > 1500
    || !Array.isArray(slides)
    || slides.length === 0
  ) {
    return res.status(400).json({ message: 'A valid verified explanation is required.' });
  }

  const tokenMatch = (req.headers.authorization || '').match(/^Bearer\s+(.+)$/i);
  if (!tokenMatch) return res.status(401).json({ message: 'A valid session is required.' });

  let claims;
  try {
    claims = jwt.verify(tokenMatch[1], process.env.JWT_SECRET || 'fallback_secret_key');
  } catch {
    return res.status(401).json({ message: 'Invalid authorization token.' });
  }

  const isDemo = claims.isDemo === true;
  if (isDemo && (claims.email?.toLowerCase() !== DEMO_EMAIL || !claims.demoSessionId)) {
    return res.status(401).json({ message: 'Invalid demo session.' });
  }
  const ownerId = isDemo ? claims.demoSessionId : claims.id;
  if (typeof ownerId !== 'string' || ownerId !== req.params.userId) {
    return res.status(403).json({ message: 'You can only save explanations to your own history.' });
  }

  let usageReserved = false;
  try {
    let remaining;
    if (isDemo) {
      const usage = await reserveDemoQuestion(ownerId);
      if (!usage.allowed) {
        return res.status(403).json({
          message: "You've reached the 5-question Instant Demo limit. Create a free account to keep learning.",
          code: 'DEMO_LIMIT_REACHED',
          remaining: 0,
        });
      }
      usageReserved = true;
      remaining = usage.remaining;
    }

    const saved = await addHistoryItem(
      ownerId,
      question.trim(),
      slides,
      normalizeFollowUps(followUps),
      mode,
      depth,
    );
    if (!saved) throw new Error('Verified explanation could not be saved.');
    return res.status(201).json({
      saved: true,
      ...(isDemo ? { demoRemaining: remaining } : {}),
    });
  } catch (error) {
    if (usageReserved) {
      try {
        await releaseDemoQuestion(ownerId);
      } catch (releaseError) {
        console.error('Could not restore demo question allowance:', releaseError.message);
      }
    }
    console.error('Verified history save error:', error.message);
    return res.status(500).json({ message: 'Could not save this verified explanation.' });
  }
};

module.exports = {
  addHistoryItem,
  getHistory,
  deleteHistoryItem,
  saveVerifiedHistoryItem,
};
