const express = require('express');
const { getUsageStats } = require('../controllers/statsController');

const router = express.Router();

router.get('/', getUsageStats);

module.exports = router;
