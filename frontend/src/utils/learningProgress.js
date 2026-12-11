const STORAGE_KEY = 'clario_learning_progress';

function getTopic(question) {
  const topic = String(question || '')
    .trim()
    .replace(/[?!.,\s]+$/g, '')
    .replace(/^(?:please\s+)?(?:explain|describe|define|write|implement|create|code|build|generate)\s+/i, '')
    .replace(/^(?:what\s+(?:is|are)|how\s+(?:does|do|is|are)|why\s+(?:does|do|is|are))\s+/i, '')
    .replace(/\s+(?:work|works|with an example)$/i, '')
    .trim();
  return topic.slice(0, 60) || 'New topic';
}

export function readLearningProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      streak: Number.isInteger(saved.streak) ? saved.streak : 0,
      lastLearnedDate: typeof saved.lastLearnedDate === 'string' ? saved.lastLearnedDate : '',
      topics: Array.isArray(saved.topics) ? saved.topics : [],
    };
  } catch {
    return { streak: 0, lastLearnedDate: '', topics: [] };
  }
}

export function recordLearnedTopic(question) {
  const progress = readLearningProgress();
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const streak = progress.lastLearnedDate === today
    ? progress.streak
    : progress.lastLearnedDate === yesterday
      ? progress.streak + 1
      : 1;
  const topic = getTopic(question);
  const learnedAt = Date.now();
  const topics = [
    {
      topic,
      learnedAt: new Date(learnedAt).toISOString(),
      reviewSchedule: [1, 3, 7].map((days) => new Date(learnedAt + days * 86400000).toISOString()),
    },
    ...progress.topics.filter((item) => item.topic.toLowerCase() !== topic.toLowerCase()),
  ].slice(0, 100);
  const updated = { streak, lastLearnedDate: today, topics };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return updated;
}
