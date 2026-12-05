const express = require('express');
const router = express.Router();
const { generateExplanation } = require('../controllers/explainController');

// POST /api/explain and /api/ask
router.post('/explain', generateExplanation);
router.post('/ask', generateExplanation);

module.exports = router;
