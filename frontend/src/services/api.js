import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 60000,
});

function getStoredUser() {
  const storedUser = localStorage.getItem('clario_user');
  if (!storedUser) return null;

  try {
    return JSON.parse(storedUser);
  } catch {
    localStorage.removeItem('clario_user');
    return null;
  }
}

api.interceptors.request.use((config) => {
  const user = getStoredUser();
  if (user?.token) config.headers.Authorization = `Bearer ${user.token}`;
  return config;
});

export async function registerUser(name, email, password) {
  const response = await api.post('/auth/register', { name, email, password });
  return response.data;
}

export async function loginUser(email, password) {
  const response = await api.post('/auth/login', { email, password });
  return response.data;
}

export async function loginDemo() {
  const response = await api.post('/auth/demo');
  return response.data;
}

/**
 * Send a question to the backend and receive slide data.
 * @param {string} question
 * @param {string} [userId] - Optional user ID for saving history
 * @param {string} [model='groq-fast']
 * @returns {Promise<{question: string, slides: Array<{title: string, content: string}>, followUps: string[], mode: string, depth: string, usedModel: string, responseTimeMs?: number, demoRemaining?: number}>}
 */
export async function explainQuestion(
  question,
  userId,
  mode = 'explain',
  model = 'groq-fast',
  depth = 'intermediate',
  language = 'python',
  verificationFeedback = '',
) {
  const response = await api.post('/ask', {
    question,
    userId,
    mode,
    depth,
    language,
    model,
    verificationFeedback,
    deferHistory: true,
  });
  if (Array.isArray(response.data)) {
    return {
      question,
      slides: response.data,
      followUps: [],
      mode,
      depth,
      usedModel: 'groq-fast',
    };
  }
  if (!Array.isArray(response.data?.slides)) {
    throw new Error('The explanation response did not contain a slides array.');
  }
  return {
    question: typeof response.data.question === 'string' ? response.data.question : question,
    slides: response.data.slides,
    followUps: Array.isArray(response.data.followUps)
      ? response.data.followUps.filter((followUp) => typeof followUp === 'string').map((followUp) => followUp.trim()).filter(Boolean).slice(0, 3)
      : [],
    mode: response.data.mode === 'code' ? 'code' : mode,
    depth: ['beginner', 'intermediate', 'advanced'].includes(response.data.depth)
      ? response.data.depth
      : depth,
    usedModel: ['groq-fast', 'groq-reasoning', 'gemini-flash'].includes(response.data.usedModel)
      ? response.data.usedModel
      : 'groq-fast',
    ...(Number.isFinite(response.data.responseTimeMs) && response.data.responseTimeMs >= 0
      ? { responseTimeMs: response.data.responseTimeMs }
      : {}),
    ...(Number.isInteger(response.data.demoRemaining)
      ? { demoRemaining: response.data.demoRemaining }
      : {}),
  };
}

/**
 * Fetch a user's explanation history
 * @param {string} userId
 * @returns {Promise<Array<any>>}
 */
export async function getUserHistory(userId) {
  const storedUser = getStoredUser();
  const isDemoUser = typeof storedUser?.email === 'string'
    && storedUser.email.toLowerCase() === 'demo@clario.ai';
  if (isDemoUser && (
    storedUser.isDemo !== true
    || typeof storedUser.demoSessionId !== 'string'
    || !storedUser.demoSessionId
  )) {
    return [];
  }

  const historyOwnerId = isDemoUser ? storedUser.demoSessionId : userId;
  const response = await api.get(`/history/${encodeURIComponent(historyOwnerId)}`);
  if (!Array.isArray(response.data)) {
    throw new Error('The history response was not a list.');
  }
  return response.data.map((item) => ({
    ...item,
    slides: Array.isArray(item.slides) ? item.slides : [],
    followUps: Array.isArray(item.followUps)
      ? item.followUps.filter((followUp) => typeof followUp === 'string').map((followUp) => followUp.trim()).filter(Boolean).slice(0, 3)
      : [],
    mode: item.mode === 'code' ? 'code' : 'explain',
    depth: ['beginner', 'intermediate', 'advanced'].includes(item.depth) ? item.depth : 'intermediate',
  }));
}

export async function deleteUserHistoryItem(userId, historyId) {
  await api.delete(`/history/${encodeURIComponent(userId)}/${encodeURIComponent(historyId)}`);
}

export async function saveVerifiedAnswer(userId, answer) {
  const response = await api.post(`/history/${encodeURIComponent(userId)}`, answer);
  return response.data;
}
