# Clario

[Live Demo](#) · [Screenshots](#)
<img width="1050" height="710" alt="image" src="https://github.com/user-attachments/assets/14c6257e-6d45-4b6e-8899-76706080f49d" /> 

Clario is an AI-powered learning and coding assistant that turns questions into structured explanations. Choose **Explain** for concept-focused slides or **Code** for code-oriented answers, then revisit saved explanations in your profile.

## Key Features

- **Explain and Code modes:** Explain prompts Groq for 3–5 concept slides; Code prompts for 1–3 code-focused cards.
- **Structured answers:** The backend requests JSON slide objects (`title` and Markdown `content`) and validates the response before returning it.
- **Two answer views:** Explanations use navigable slide cards; code responses and answers containing fenced code use a chat-style view.
- **Slide controls:** Navigate with the left/right arrow keys, use the on-screen controls, or enable autoplay.
- **Code presentation:** Markdown formatting, inline code, separate expected-output panels, and one-click copy buttons. Expected output is model-generated; Clario does not execute submitted code.
- **Accounts:** Registration hashes passwords with bcryptjs. Login and registration return a JWT.
- **Saved history:** Explanations submitted with a `userId` are associated with that user and displayed in Profile.
- **Storage fallback:** User and history records are stored in MongoDB when Mongoose is connected, or in local JSON files otherwise.
- **One-click Instant Demo:** Visitors can explore the full workspace immediately via **Try Instant Demo** without registering, logging into a pre-seeded demo account with sample Explain and Code history.

> **Authentication note:** The API currently issues JWTs but does not verify them on its routes. History and explanation endpoints are public and use a caller-supplied `userId`; add server-side authorization before deploying with private user data.


## Tech Stack

| Area | Technologies |
| --- | --- |
| Frontend | React 19, Vite 8, Tailwind CSS 4, React Router 7, Axios, react-markdown |
| Backend | Node.js, Express 4, CORS, dotenv |
| AI integration | Groq SDK (`groq-sdk`), using the `openai/gpt-oss-20b` model ID |
| Database and auth | MongoDB via Mongoose; local JSON fallback; bcryptjs password hashing; JSON Web Tokens via `jsonwebtoken` |

The backend manifest also declares `@google/genai`, but the current runtime AI service uses Groq.

## Project Structure

```text
.
├── .gitignore
├── README.md
├── package-lock.json
├── package.json                 # Shared serverless dependencies
├── vercel.json
├── api/
│   └── index.js                 # Vercel Express handler
├── backend/
│   ├── .env.example
│   ├── package-lock.json
│   ├── package.json
│   ├── server.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── explainController.js
│   │   ├── historyController.js
│   │   └── statsController.js
│   ├── models/
│   │   ├── History.js
│   │   ├── Stats.js
│   │   └── User.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── explain.js
│   │   ├── history.js
│   │   └── stats.js
│   ├── services/
│   │   ├── aiService.js
│   │   ├── dataDirectory.js
│   │   └── statsService.js
│   ├── data/                    # Runtime JSON fallback; ignored by Git
│   │   ├── history.json
│   │   ├── stats.json
│   │   └── users.json
│   ├── list-models.js
│   └── test-sdk.js
└── frontend/
    ├── .env.example
    ├── .gitignore
    ├── package.json
    ├── vite.config.js
    ├── public/
    │   ├── favicon.svg
    │   └── icons.svg
    └── src/
        ├── App.jsx
        ├── App.css
        ├── index.css
        ├── main.jsx
        ├── assets/
        │   ├── hero.png
        │   ├── react.svg
        │   └── vite.svg
        ├── components/
        │   ├── AuthenticatedHeader.jsx
        │   ├── ChatView.jsx
        │   ├── CodeBlock.jsx
        │   ├── InputBox.jsx
        │   ├── markdownUtils.js
        │   ├── NavigationControls.jsx
        │   ├── SlideCard.jsx
        │   └── Spinner.jsx
        ├── pages/
        │   ├── Landing.jsx
        │   ├── Login.jsx
        │   ├── Profile.jsx
        │   └── Register.jsx
        └── services/
            └── api.js
```

## System Architecture & Engineering Decisions

```text
Browser (React)
    │ Axios requests to /api
    ▼
Express API
    │ POST /api/explain: question + mode
    ▼
Groq API ── returns JSON-formatted slide content
    │
    ▼
Express parses and validates [{ title, content }, ...]
    │                       │
    │ response              ├── if userId was supplied, save history
    ▼                       └── aggregate usage counters
Frontend renders cards        MongoDB when connected
                              otherwise local JSON; /tmp on Vercel
```

- `backend/services/aiService.js` prompts for JSON arrays with `title` and Markdown-friendly `content`. It extracts a JSON array from the model response, validates its shape, and returns a single raw-content answer card if parsing or validation fails.
- Explain and Code modes use different prompts and requested response lengths. Code mode asks the model to include an `Output:` section; this is expected output, not a result produced by running the code.
- API requests await MongoDB connection when `MONGO_URI` is configured. Without a connection, auth, history, and stats use local JSON files; Vercel uses `/tmp/clario-data` because its deployment filesystem is read-only and `/tmp` is ephemeral.
- Passwords are hashed with bcryptjs (10 salt rounds), and login/register responses include a JWT with a 30-day expiry. The token currently is not used to protect API routes.

## API Endpoints

All endpoints are currently public; there is no JWT-verification middleware. Requests and responses below show the relevant fields, not every possible error.

| Method | Endpoint | Auth Required | Description | Sample request / response fields |
| --- | --- | --- | --- | --- |
| `GET` | `/` | No | API health check. | Response: `{ "status": "Clario API is running ..." }` |
| `GET` | `/api/test-key` | No | Sends a short diagnostic prompt to Groq. | Response: `{ "success": true, "response": "..." }`; errors return `{ "success": false, "error": "..." }`. |
| `POST` | `/api/auth/register` | No | Create an account and hash its password. | Request: `{ "name": "...", "email": "...", "password": "..." }`; response fields: `_id`, `name`, `email`, `token`. |
| `POST` | `/api/auth/login` | No | Check credentials and issue a JWT. | Request: `{ "email": "...", "password": "..." }`; response fields: `_id`, `name`, `email`, `token`. |
| `POST` | `/api/explain` | No | Generate answer cards; save history when `userId` is supplied. | Request fields: `question`, optional `userId`, `mode` (`explain` or `code`); response: `{ "slides": [{ "title": "...", "content": "..." }] }`. |
| `GET` | `/api/history/:userId` | No | Return the selected user's explanations, newest first. | Response: `[{ "_id", "userId", "question", "slides", "createdAt" }]`. Mongoose records also include `updatedAt`; JSON fallback records do not. |
| `GET` | `/api/stats` | No | Return aggregate explanation, mode, signup, demo, and latency metrics. | Response includes `totalExplanations`, `explainModeCount`, `codeModeCount`, `demoLogins`, `registeredUsers`, and `avgLatencyMs`. |

## Local Setup & Installation

### Prerequisites

- Node.js and npm
- A Groq API key for generating explanations
- MongoDB is optional; when it is unavailable, the backend uses its JSON fallback files

### 1. Clone the repository

Replace `<repository-url>` with the URL of your Clario repository:

```bash
git clone <repository-url> clario
cd clario
```

### 2. Install and configure the backend

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` and set `GROQ_API_KEY` and a private `JWT_SECRET`. `MONGO_URI` defaults to `mongodb://127.0.0.1:27017/clario`; if MongoDB is not connected, the controllers use the local JSON fallback.

Start the API:

```bash
npm run dev
```

The backend listens on port `5000` by default. `npm start` runs it without nodemon.

### 3. Install and start the frontend

In a second terminal, from the repository root:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Vite serves the frontend on its default development port and proxies `/api` to `http://127.0.0.1:5000`. The frontend defaults to `VITE_API_URL=/api`; leave it unset on the same-origin Vercel deployment, or set it to a separate API base URL (including `/api`) when needed.

For either package in Windows PowerShell, run `Copy-Item .env.example .env` from that package directory instead of `cp .env.example .env`.

Available frontend scripts:

```bash
npm run lint
npm run build
npm run preview
```

### Environment Variables

| Variable | Location | Required | Description |
| --- | --- | --- | --- |
| `GROQ_API_KEY` | `backend/.env` | Yes, for AI generation | API key passed to the Groq SDK. |
| `MONGO_URI` | `backend/.env` / Vercel | Recommended for deployment | MongoDB connection URI. Defaults locally to `mongodb://127.0.0.1:27017/clario`; Vercel uses ephemeral `/tmp/clario-data` JSON fallback when unset. |
| `JWT_SECRET` | `backend/.env` | Set for deployment | Secret used to sign 30-day JWTs. The current code has a hard-coded fallback when unset; replace it with a strong private value. |
| `PORT` | `backend/.env` | No | Express port; defaults to `5000`. |
| `VITE_API_URL` | `frontend/.env` | No | Axios API base URL; defaults to `/api`. For a separately hosted API, use its base URL including `/api`. |

The backend reads **`MONGO_URI`**, not `MONGODB_URI`. The checked-in `.env.example` files contain placeholders/defaults only; never commit real secrets.

### Deploy to Vercel

The root `vercel.json` builds `frontend/` into `frontend/dist`, routes `/api/*` to the Express handler in `api/index.js`, and sends other paths to the React app for client-side routing. Root dependencies provide the backend packages to the serverless function.

Connect the repository to Vercel with the repository root as the project root, then assign `clario-ai-beta.vercel.app` to the project in Vercel's Domains settings. Configure `GROQ_API_KEY` and `JWT_SECRET` as Vercel environment variables. Set `MONGO_URI` to a persistent MongoDB deployment for durable account, history, and stats storage; if it is omitted, the API uses `/tmp/clario-data`, which is temporary and not suitable for persistent production data. The frontend defaults to the same-origin `/api` path, so `VITE_API_URL` can remain unset.

### Ignore Rules

The root `.gitignore` ignores `.env` files, nested `node_modules/`, generated build directories, and the backend JSON fallback data. The frontend also has its own `node_modules` and local-file ignore rules. Confirm that real environment files remain ignored and `.env.example` files remain trackable before deployment.

## Future Improvements

1. Enforce JWT verification and per-user ownership checks on explanation and history endpoints.
2. Stream generated responses so users can begin reading before the complete answer is ready.
3. Add export to Markdown or PDF for saved explanations.
