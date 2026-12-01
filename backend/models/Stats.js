const mongoose = require('mongoose');

const StatsSchema = new mongoose.Schema({
  _id: {
    type: String,
    default: 'global',
  },
  totalExplanations: {
    type: Number,
    default: 0,
    min: 0,
  },
  explainModeCount: {
    type: Number,
    default: 0,
    min: 0,
  },
  codeModeCount: {
    type: Number,
    default: 0,
    min: 0,
  },
  demoLogins: {
    type: Number,
    default: 0,
    min: 0,
  },
  registeredUsers: {
    type: Number,
    default: 0,
    min: 0,
  },
  totalResponseTimeMs: {
    type: Number,
    default: 0,
    min: 0,
  },
}, { versionKey: false });

module.exports = mongoose.models.Stats || mongoose.model('Stats', StatsSchema);
