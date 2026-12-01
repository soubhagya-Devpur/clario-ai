const { getStats } = require('../services/statsService');

async function getUsageStats(_req, res) {
  try {
    const {
      totalExplanations,
      explainModeCount,
      codeModeCount,
      demoLogins,
      registeredUsers,
      totalResponseTimeMs,
    } = await getStats();

    return res.json({
      totalExplanations,
      explainModeCount,
      codeModeCount,
      demoLogins,
      registeredUsers,
      avgLatencyMs: totalExplanations
        ? Math.round(totalResponseTimeMs / totalExplanations)
        : 0,
    });
  } catch (err) {
    console.error('Stats Error:', err.message);
    return res.status(500).json({ error: 'Could not retrieve usage stats.' });
  }
}

module.exports = { getUsageStats };
