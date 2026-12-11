const express = require('express');
const router = express.Router();
const {
  deleteHistoryItem,
  getHistory,
  saveVerifiedHistoryItem,
} = require('../controllers/historyController');

// GET /api/history/:userId
router.get('/:userId', getHistory);
router.post('/:userId', saveVerifiedHistoryItem);
router.delete('/:userId/:historyId', deleteHistoryItem);

module.exports = router;
