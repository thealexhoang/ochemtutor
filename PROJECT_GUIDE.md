# Organic Chemistry Tutor – Project Guide

This guide walks you through building an **AI-based organic chemistry tutor web app** from scratch, with options at each step. You can choose what fits your experience and goals.

---

## Part 1: What We're Building

**Scope (v1 – good first version):**
- A web app where users can ask organic chemistry questions (text).
- An AI answers in a tutor style: explains concepts, gives examples, can quiz or hint.
- Simple, clean UI: chat-like or question/answer screen.
- Optional later: reaction drawing, flashcards, progress tracking.

**Out of scope for now:** Mobile app, complex molecule editor, paid API usage at scale (we’ll use free tiers or local options where possible).

---

## Part 2: Tech Stack Options

You need: **frontend** (what users see) + **backend** (server, API, AI) + **AI provider**.

### Option A – Easiest (recommended to start)
- **Frontend:** React (with Vite) – very common, lots of tutorials.
- **Backend:** Node.js with Express – same language (JavaScript/TypeScript) everywhere.
- **AI:** OpenAI API (GPT-4 or GPT-3.5) or a similar “chat” API – minimal setup.
- **Why:** One language, great docs, quick to get something working.

### Option B – Full-stack framework
- **Frontend + Backend:** Next.js (React-based) – one project, API routes built in.
- **AI:** Same as above (OpenAI or compatible API).
- **Why:** Fewer moving parts; good if you’re okay learning Next.js from the start.

### Option C – Python backend
- **Frontend:** React (Vite) or simple HTML/JS.
- **Backend:** Python (FastAPI or Flask).
- **AI:** OpenAI Python SDK, or local LLM (e.g. Ollama).
- **Why:** Best if you’re more comfortable in Python or want to add chemistry libraries (e.g. RDKit) later.

**Recommendation:** Start with **Option A** (React + Node/Express + OpenAI). You can switch or add Python later for chemistry-specific logic.

---

## Part 3: AI Provider Options

| Option | Pros | Cons |
|--------|------|------|
| **OpenAI (GPT-4 / 3.5)** | Best quality, easy API, good for tutoring | Paid (small cost per request; free tier limited) |
| **Anthropic (Claude)** | Strong reasoning, long context | Similar cost model |
| **Ollama (local)** | Free, private, no API key | Needs install, less “tutor-like” unless you tune |
| **OpenAI-compatible APIs** (e.g. Groq, Together) | Often cheaper/free tier | Slightly different setup |

**Recommendation:** Start with **OpenAI** (GPT-3.5 or 4) using an API key and a system prompt that says “You are an organic chemistry tutor.” Store the API key in environment variables (never in code). Later you can add a local model (e.g. Ollama) as an option.

---

## Part 4: Project Structure (Best Practices)

We’ll keep things clear and scalable:

```
ochemtutor/
├── client/                 # Frontend (React + Vite)
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── hooks/
│   │   └── ...
│   └── package.json
├── server/                 # Backend (Node + Express)
│   ├── src/
│   │   ├── routes/
│   │   ├── services/
│   │   └── ...
│   └── package.json
├── .env.example            # Template for API keys (no real secrets!)
├── README.md
└── PROJECT_GUIDE.md        # This file
```

**Practices we’ll follow:**
- **Environment variables** for API keys and config.
- **Single responsibility:** one main job per file/module.
- **API contract:** backend exposes clear endpoints (e.g. `POST /api/chat`); frontend only talks to those.
- **Error handling:** backend returns proper status codes and messages; frontend shows user-friendly errors.

---

## Part 5: Step-by-Step Plan

1. **Initialize the repo** – Create `client` and `server` folders with package managers (npm).
2. **Backend first** – Express server, one route e.g. `POST /api/chat` that receives a message and calls the AI, returns the reply. Use a system prompt: “You are a patient organic chemistry tutor.”
3. **Frontend** – React + Vite app: input box, send button, area to show conversation. Call your backend `/api/chat` from the frontend.
4. **Environment** – Add `.env` and `.env.example`; put `OPENAI_API_KEY` in `.env` (and in `.gitignore`).
5. **Polish** – Basic styling, loading state, simple error messages.
6. **Optional** – Add a few “example questions” buttons to help users get started.

---

## Part 6: What You Need to Have

- **Node.js** (LTS) – [nodejs.org](https://nodejs.org)
- **Code editor** – You’re in Cursor; that’s perfect.
- **OpenAI API key** – From [platform.openai.com](https://platform.openai.com) (you’ll add it to `.env` when we build the backend).

---

## Next Step

Tell me which you prefer:

1. **Option A** – React + Node/Express + OpenAI (recommended), and I’ll generate the initial `client` and `server` scaffold and the first “hello tutor” flow.
2. **Option B** – Next.js single project; I’ll scaffold that instead.
3. **Option C** – Python backend (FastAPI) + React frontend; I’ll scaffold that.

Once you pick, I’ll create the folders, `package.json` files, a minimal Express (or FastAPI) route, a minimal React (or Next) page, and a README with run instructions. After that we’ll go step by step (e.g. “add the real AI call,” then “connect the frontend to the backend”).
