# AI Study Coach

Paste your class notes, then ask questions about them, get quizzed, and generate a day-by-day study plan. Everything the AI says is grounded in your own notes using retrieval-augmented generation (RAG) and the Claude API.

## Features

- **Ask your notes:** answers use only your notes and cite which note each part came from.
- **Quiz me:** multiple-choice questions with instant feedback, explanations, and a score.
- **Study plan:** a realistic plan based on how many days and minutes per day you have.

## How it works

1. Notes are split into overlapping ~120-word chunks.
2. For a question or quiz topic, the top chunks are ranked with BM25 keyword scoring (`server/src/rag.ts`).
3. Those chunks are sent to Claude with a prompt that says to use only the provided notes.
4. The React client shows the answer, quiz, or plan.

```
client/   React + TypeScript + Vite UI
server/   Node + Express + TypeScript API (calls the Claude API)
.github/  GitHub Actions CI (typecheck, tests, build)
```

## Run it locally

You need Node.js 20+ and an Anthropic API key from https://console.anthropic.com.

```bash
# 1. Server
cd server
cp .env.example .env        # then paste your API key into .env
npm install
npm run dev                 # http://localhost:3001

# 2. Client (new terminal)
cd client
npm install
npm run dev                 # http://localhost:5173
```

Open http://localhost:5173, paste some notes, and try each tab.

## Tests

```bash
cd server
npm test
```

The tests cover tokenizing, chunking, and ranking in the retrieval code.

## Security

- The API key stays in `server/.env`, which is git-ignored. Never commit it.
- Notes are stored in memory only and are cleared when the server restarts.

## Ideas for next steps

- Swap BM25 for embeddings and a vector store for better semantic matching.
- Save notes in a database (PostgreSQL or SQLite).
- Deploy the server and client (for example, AWS Lambda + S3 with Terraform) and add a deploy job to the CI workflow.
- Add API tests with a mocked Claude client.
