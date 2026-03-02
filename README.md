# Organic Chemistry Tutor

AI-based organic chemistry tutor web app (React + Node/Express) with **AI provider switching**: OpenAI, OpenRouter, or Google Gemini.

## Project location

**Use a local drive** (e.g. `C:\Users\<you>\ochemtutor` or `~/ochemtutor`). Running the project from a network or synced folder (e.g. OneDrive, Syncthing, mapped NAS drive) can cause the dev server’s file watcher to crash on Windows. Clone or copy the repo to a folder on your local disk before running.

## Prerequisites

- **Node.js** (LTS) — [nodejs.org](https://nodejs.org)
- **At least one API key** — OpenAI, OpenRouter, or Gemini (see [.env.example](.env.example))

## Setup

### 1. Environment

In the project root (`ochemtutor/`), copy the example env file and add your API key(s):

```powershell
copy .env.example .env
```

Edit `.env` and set at least one of:

- `OPENAI_API_KEY` — [platform.openai.com/api-keys](https://platform.openai.com/api-keys)
- `OPENROUTER_API_KEY` — [openrouter.ai/keys](https://openrouter.ai/keys)
- `GEMINI_API_KEY` — [aistudio.google.com/apikey](https://aistudio.google.com/apikey)

Optional: `AI_PROVIDER=openai` | `openrouter` | `gemini` (default used when the app loads). You can still switch providers in the UI.

### 2. Install dependencies

**Backend:**

```bash
cd server
npm install
```

**Frontend:**

```bash
cd client
npm install
```

### 3. Run the app

**Terminal 1 — start the API:**

```bash
cd server
npm run dev
```

You should see: `Server running at http://localhost:3001`

**Terminal 2 — start the frontend:**

```bash
cd client
npm run dev
```

Then open **http://localhost:5173** in your browser. Choose an AI provider from the dropdown (only providers with keys in `.env` appear), then type a question and click Send.

## Project structure

```
ochemtutor/
├── client/          # React (Vite) frontend
│   ├── src/
│   │   ├── components/
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
├── server/          # Express API (OpenAI, OpenRouter, Gemini)
│   ├── src/
│   │   ├── routes/
│   │   ├── services/
│   │   └── index.js
│   └── package.json
├── .env.example
├── .gitignore
├── PROJECT_GUIDE.md  # Design and options
└── README.md
```

## API

- `GET /health` — Health check
- `GET /api/providers` — List configured AI providers and default  
  - Response: `{ "providers": ["openai", "openrouter", "gemini"], "default": "openai" }`
- `POST /api/chat` — Send a message, get tutor reply  
  - Body: `{ "message": "Your question", "provider": "openai" }` (provider optional)  
  - Response: `{ "reply": "Tutor's answer" }`

## Next steps

See **PROJECT_GUIDE.md** for the full plan and ideas (conversation history, example questions, etc.).
