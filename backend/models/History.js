const mongoose = require('mongoose');

const HistorySchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true,
  },
  question: {
    type: String,
    required: true,
  },
  slides: {
    type: Array,
    required: true,
  },
  followUps: {
    type: [String],
    default: [],
  },
  mode: {
    type: String,
    enum: ['explain', 'code'],
    default: 'explain',
  },
  depth: {
    type: String,
    enum: ['beginner', 'intermediate', 'advanced'],
    default: 'intermediate',
  },
}, { timestamps: true });

module.exports = mongoose.model('History', HistorySchema);
