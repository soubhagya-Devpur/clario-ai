const STORAGE_KEY = 'clario_product_events';

function getTopicCategory(question) {
  const text = String(question || '').toLowerCase();
  if (/\b(binary search|tree|graph|sorting|algorithm|data structure)\b/.test(text)) return 'algorithms';
  if (/\b(consensus|distributed|cache|database|http|network)\b/.test(text)) return 'systems';
  if (/\b(react|javascript|typescript|css|html|frontend|component)\b/.test(text)) return 'frontend';
  if (/\b(python|java|golang|c\+\+|function|code|program)\b/.test(text)) return 'programming';
  if (/\b(ai|machine learning|neural|model|llm)\b/.test(text)) return 'ai';
  return 'other';
}

export function logLearningEvent(type, metadata = {}) {
  const allowedTypes = new Set([
    'topic_learned',
    'model_choice',
    'follow_up_click',
    'request_error',
    'drop_off',
    'feedback_up',
    'feedback_down',
    'wrong_answer_reported',
  ]);
  if (!allowedTypes.has(type)) return;

  let events = [];
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(stored)) events = stored;
  } catch {
    events = [];
  }

  const event = {
    type,
    at: new Date().toISOString(),
    ...(metadata.category ? { category: metadata.category } : {}),
    ...(metadata.model ? { model: metadata.model } : {}),
    ...(metadata.depth ? { depth: metadata.depth } : {}),
    ...(metadata.language ? { language: metadata.language } : {}),
  };
  events.push(event);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(events.slice(-300)));
}

export { getTopicCategory };
