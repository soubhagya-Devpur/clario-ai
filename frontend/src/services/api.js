import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 60000,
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
 * @returns {Promise<Array<{title: string, content: string}>>}
 */
export async function explainQuestion(question, userId, mode = 'explain') {
  const response = await api.post('/explain', { question, userId, mode });
  return response.data.slides;
}

/**
 * Fetch a user's explanation history
 * @param {string} userId
 * @returns {Promise<Array<any>>}
 */
export async function getUserHistory(userId) {
  const response = await api.get(`/history/${userId}`);
  return response.data;
}
