const { getExplanationSlides } = require('../services/aiService');
const { incrementStats } = require('../services/statsService');
const { addHistoryItem } = require('./historyController');
const jwt = require('jsonwebtoken');
const {
  reserveDemoQuestion,
  releaseDemoQuestion,
} = require('../services/demoUsageService');

const DEMO_EMAIL = 'demo@clario.ai';
const DEMO_LIMIT_MESSAGE = "You've reached the 3-question Instant Demo limit. Create a free account for unlimited access.";

/**
 * POST /api/explain or /api/ask
 * Body: { question: string, mode?: string, depth?: string, model?: string }
 * Response: { slides: Array<{title, content}>, followUps: string[], usedModel: string }
 */
async function generateExplanation(req, res) {
  const { question, userId, mode, depth, model } = req.body;
  const normalizedMode = mode === 'code' ? 'code' : 'explain';
  const normalizedDepth = ['beginner', 'intermediate', 'advanced'].includes(depth)
    ? depth
    : 'intermediate';

  // Validate input
  if (!question || typeof question !== 'string' || question.trim().length === 0) {
    return res.status(400).json({ error: 'Please provide a valid question.' });
  }

  if (question.trim().length < 3) {
    return res.status(400).json({ error: 'Question is too short. Please be more specific.' });
  }

  let claims = null;
  const authorization = req.headers.authorization;
  if (authorization) {
    const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i);
    if (!tokenMatch) {
      return res.status(401).json({ message: 'Invalid authorization token.' });
    }

    try {
      claims = jwt.verify(tokenMatch[1], process.env.JWT_SECRET || 'fallback_secret_key');
    } catch {
      return res.status(401).json({ message: 'Invalid authorization token.' });
    }
  }

  const demoSessionId = claims?.isDemo === true ? claims.demoSessionId : null;
  if (claims?.isDemo === true && (
    claims.email?.toLowerCase() !== DEMO_EMAIL
    || typeof demoSessionId !== 'string'
    || !demoSessionId
  )) {
    return res.status(401).json({ message: 'Invalid demo session.' });
  }

  let demoRemaining;
  let demoUsageReserved = false;
  if (demoSessionId) {
    try {
      const usage = await reserveDemoQuestion(demoSessionId);
      if (!usage.allowed) {
        return res.status(403).json({
          message: DEMO_LIMIT_MESSAGE,
          code: 'DEMO_LIMIT_REACHED',
          remaining: 0,
        });
      }
      demoUsageReserved = true;
      demoRemaining = usage.remaining;
    } catch (usageError) {
      console.error('Demo usage tracking error:', usageError.message);
      return res.status(500).json({
        message: 'Could not verify demo usage. Please try again.',
        code: 'DEMO_USAGE_UNAVAILABLE',
      });
    }
  }

  try {
    const startedAt = Date.now();
    const aiResponse = await getExplanationSlides(question.trim(), normalizedMode, normalizedDepth, model);
    const slides = Array.isArray(aiResponse) ? aiResponse : aiResponse?.slides;
    const followUps = Array.isArray(aiResponse?.followUps)
      ? aiResponse.followUps.filter((followUp) => typeof followUp === 'string').map((followUp) => followUp.trim()).filter(Boolean).slice(0, 3)
      : [];
    if (!Array.isArray(slides) || slides.length === 0) {
      throw new Error('AI response did not contain a valid slides array.');
    }
    const responseTimeMs = Math.max(0, Date.now() - startedAt);

    try {
      await incrementStats({
        totalExplanations: 1,
        [normalizedMode === 'code' ? 'codeModeCount' : 'explainModeCount']: 1,
        totalResponseTimeMs: responseTimeMs,
      });
    } catch (statsError) {
      console.error('Explanation stats tracking error:', statsError.message);
    }
    
    // Save to history if userId is provided
    const historyUserId = demoSessionId || userId;
    if (historyUserId) {
      await addHistoryItem(historyUserId, question.trim(), slides, followUps, normalizedMode, normalizedDepth);
    }
    
    return res.status(200).json({
      question: question.trim(),
      slides,
      followUps,
      mode: normalizedMode,
      depth: normalizedDepth,
      usedModel: aiResponse.usedModel || 'groq-fast',
      responseTimeMs,
      ...(demoSessionId ? { demoRemaining } : {}),
    });
  } catch (err) {
    if (demoUsageReserved) {
      try {
        await releaseDemoQuestion(demoSessionId);
      } catch (releaseError) {
        console.error('Could not restore demo question allowance:', releaseError.message);
      }
    }

    // Log the FULL error so we can diagnose the real problem
    console.error('=== AI API Error ===');
    console.error('Message:', err.message);
    console.error('Status:', err.status);
    console.error('Full error:', JSON.stringify(err, Object.getOwnPropertyNames(err), 2));
    console.error('======================');

    const msg = (err.message || '').toLowerCase();

    // Invalid / missing API key
    if (
      err.status === 400 ||
      err.status === 401 ||
      err.status === 403 ||
      msg.includes('api key') ||
      msg.includes('api_key') ||
      msg.includes('invalid') ||
      msg.includes('not valid') ||
      msg.includes('permission')
    ) {
      return res.status(500).json({ error: 'Invalid Groq API key. Please check your .env file.' });
    }
    if (err.status === 429 || msg.includes('quota') || msg.includes('rate')) {
      return res.status(429).json({ error: 'Rate limit exceeded. Please try again in a moment.' });
    }
    if (err instanceof SyntaxError) {
      return res.status(500).json({ error: 'Failed to parse AI response. Please try again.' });
    }

    return res.status(500).json({ error: 'Failed to generate explanation. Please try again.' });
  }
}

module.exports = { generateExplanation };
