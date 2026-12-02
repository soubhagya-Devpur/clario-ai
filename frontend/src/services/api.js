import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 60000,
});

api.interceptors.request.use((config) => {
  const storedUser = localStorage.getItem('clario_user');
  if (!storedUser) return config;

  try {
    const user = JSON.parse(storedUser);
    if (user?.token) config.headers.Authorization = `Bearer ${user.token}`;
  } catch {
    localStorage.removeItem('clario_user');
  }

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
 * @param {string} [depth='intermediate']
 * @returns {Promise<{slides: Array<{title: string, content: string}>, followUps: string[], demoRemaining?: number}>}
 */
export async function explainQuestion(question, userId, mode = 'explain', depth = 'intermediate') {
  const response = await api.post('/explain', { question, userId, mode, depth });
  if (Array.isArray(response.data)) {
    return { slides: response.data, followUps: [] };
  }
  if (!Array.isArray(response.data?.slides)) {
    throw new Error('The explanation response did not contain a slides array.');
  }
  return {
    slides: response.data.slides,
    followUps: Array.isArray(response.data.followUps)
      ? response.data.followUps.filter((followUp) => typeof followUp === 'string').map((followUp) => followUp.trim()).filter(Boolean).slice(0, 3)
      : [],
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
  const response = await api.get(`/history/${userId}`);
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
