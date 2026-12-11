const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const DemoSession = require('../models/DemoSession');
const { getDataDirectory } = require('./dataDirectory');

const DEMO_QUESTION_LIMIT = 3;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const DATA_DIR = getDataDirectory();
const SESSIONS_FILE = path.join(DATA_DIR, 'demo-sessions.json');

function isMongooseConnected() {
  return mongoose.connection.readyState === 1;
}

function readLocalSessions() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(SESSIONS_FILE)) {
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify([]));
  }
  const contents = fs.readFileSync(SESSIONS_FILE, 'utf8');
  return contents ? JSON.parse(contents) : [];
}

function writeLocalSessions(sessions) {
  fs.writeFileSync(SESSIONS_FILE, JSON.stringify(sessions, null, 2));
}

async function createDemoSession(sessionId) {
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  if (isMongooseConnected()) {
    await DemoSession.create({ sessionId, usedCount: 0, expiresAt });
    return;
  }

  const sessions = readLocalSessions().filter((session) => new Date(session.expiresAt).getTime() > Date.now());
  sessions.push({ sessionId, usedCount: 0, expiresAt: expiresAt.toISOString() });
  writeLocalSessions(sessions);
}

async function reserveDemoQuestion(sessionId) {
  if (isMongooseConnected()) {
    const session = await DemoSession.findOneAndUpdate(
      {
        sessionId,
        expiresAt: { $gt: new Date() },
        usedCount: { $lt: DEMO_QUESTION_LIMIT },
      },
      { $inc: { usedCount: 1 } },
      { new: true },
    );
    if (!session) return { allowed: false, remaining: 0 };
    return {
      allowed: true,
      remaining: Math.max(0, DEMO_QUESTION_LIMIT - session.usedCount),
    };
  }

  const sessions = readLocalSessions();
  const session = sessions.find((item) => item.sessionId === sessionId);
  if (!session || new Date(session.expiresAt).getTime() <= Date.now()) {
    return { allowed: false, remaining: 0 };
  }
  if (session.usedCount >= DEMO_QUESTION_LIMIT) {
    return { allowed: false, remaining: 0 };
  }

  session.usedCount += 1;
  writeLocalSessions(sessions);
  return {
    allowed: true,
    remaining: Math.max(0, DEMO_QUESTION_LIMIT - session.usedCount),
  };
}

async function releaseDemoQuestion(sessionId) {
  if (isMongooseConnected()) {
    await DemoSession.findOneAndUpdate(
      { sessionId, usedCount: { $gt: 0 } },
      { $inc: { usedCount: -1 } },
      { new: true },
    );
    return;
  }

  const sessions = readLocalSessions();
  const session = sessions.find((item) => item.sessionId === sessionId);
  if (!session || session.usedCount <= 0) return;
  session.usedCount -= 1;
  writeLocalSessions(sessions);
}

module.exports = {
  DEMO_QUESTION_LIMIT,
  createDemoSession,
  reserveDemoQuestion,
  releaseDemoQuestion,
};
