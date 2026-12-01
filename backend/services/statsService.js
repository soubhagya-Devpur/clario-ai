const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Stats = require('../models/Stats');
const { getDataDirectory } = require('./dataDirectory');

const DATA_DIR = getDataDirectory();
const STATS_FILE = path.join(DATA_DIR, 'stats.json');
const GLOBAL_STATS_ID = 'global';
const DEFAULT_STATS = Object.freeze({
  totalExplanations: 0,
  explainModeCount: 0,
  codeModeCount: 0,
  demoLogins: 0,
  registeredUsers: 0,
  totalResponseTimeMs: 0,
});
const COUNTER_NAMES = Object.keys(DEFAULT_STATS);

function isMongooseConnected() {
  return mongoose.connection.readyState === 1;
}

function normalizeStats(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Usage stats data must be a JSON object.');
  }

  return COUNTER_NAMES.reduce((stats, name) => {
    const count = value[name] ?? 0;
    if (!Number.isSafeInteger(count) || count < 0) {
      throw new Error(`Usage stats counter "${name}" must be a non-negative integer.`);
    }
    stats[name] = count;
    return stats;
  }, {});
}

function readLocalStats() {
  fs.mkdirSync(DATA_DIR, { recursive: true });

  if (!fs.existsSync(STATS_FILE)) {
    fs.writeFileSync(STATS_FILE, JSON.stringify(DEFAULT_STATS, null, 2));
  }

  const contents = fs.readFileSync(STATS_FILE, 'utf8');
  return normalizeStats(JSON.parse(contents));
}

function writeLocalStats(stats) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STATS_FILE, JSON.stringify(stats, null, 2));
}

function validateIncrements(increments) {
  if (!increments || typeof increments !== 'object' || Array.isArray(increments)) {
    throw new Error('Usage stats increments must be an object.');
  }

  const validated = {};
  for (const [name, amount] of Object.entries(increments)) {
    if (!COUNTER_NAMES.includes(name)) {
      throw new Error(`Unknown usage stats counter "${name}".`);
    }
    if (!Number.isSafeInteger(amount) || amount < 0) {
      throw new Error(`Usage stats increment "${name}" must be a non-negative integer.`);
    }
    validated[name] = amount;
  }

  if (Object.keys(validated).length === 0) {
    throw new Error('At least one usage stats increment is required.');
  }

  return validated;
}

async function incrementStats(increments) {
  const validated = validateIncrements(increments);

  if (isMongooseConnected()) {
    await Stats.findOneAndUpdate(
      { _id: GLOBAL_STATS_ID },
      { $inc: validated },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).exec();
    return;
  }

  const stats = readLocalStats();
  for (const [name, amount] of Object.entries(validated)) {
    stats[name] += amount;
  }
  writeLocalStats(stats);
}

async function getStats() {
  if (isMongooseConnected()) {
    const stats = await Stats.findById(GLOBAL_STATS_ID).lean().exec();
    return normalizeStats(stats || DEFAULT_STATS);
  }

  return readLocalStats();
}

module.exports = { incrementStats, getStats };
