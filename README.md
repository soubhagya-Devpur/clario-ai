# Clario

Clario is a full-stack AI learning assistant that turns a user's doubt or coding question into clear, structured explanations. It supports slide-style answers for concepts and chat-style answers for code, with authentication and saved history.

## Features

- AI-generated explanations powered by Groq
- Concept mode with slide-based answers
- Code mode with formatted code blocks and output previews
- User registration and login
- Explanation history for each user
- MongoDB support with a local JSON fallback for development
- React, Vite, and Tailwind frontend
- Express and Node.js backend

## Tech Stack

- Frontend: React, Vite, Tailwind CSS, Axios, React Router
- Backend: Node.js, Express, MongoDB, Mongoose, JWT, bcrypt
- AI: Groq SDK

## Project Structure

```text
backend/   Express API, authentication, history, and AI services
frontend/  React application
```

## Getting Started

### Backend

```bash
cd backend
npm install
copy .env.example .env
npm run dev
```

Update `backend/.env` with your own values before starting the server.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend runs on Vite and expects the backend API at `http://localhost:5000/api`.

## Environment Variables

Create `backend/.env` from `backend/.env.example`.

```env
GROQ_API_KEY=your_groq_api_key_here
MONGO_URI=mongodb://127.0.0.1:27017/clario
JWT_SECRET=replace_with_a_strong_secret
PORT=5000
```

## Scripts

Backend:

```bash
npm run dev
npm start
```

Frontend:

```bash
npm run dev
npm run build
npm run lint
```
