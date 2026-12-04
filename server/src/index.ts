import "dotenv/config";
import express from "express";
import cors from "cors";
import { randomUUID } from "node:crypto";
import { askClaude, parseJson } from "./claude.js";
import { ASK_SYSTEM, PLAN_SYSTEM, QUIZ_SYSTEM } from "./prompts.js";
import {
  buildChunks,
  formatContext,
  retrieve,
  sampleChunks,
  type Note,
} from "./rag.js";

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Notes live in memory for this demo, so they reset when the server restarts.
const notes: Note[] = [];

const MAX_NOTE_CHARS = 50_000;

function requireNotes(res: express.Response): boolean {
  if (notes.length === 0) {
    res.status(400).json({ error: "Add at least one note first." });
    return false;
  }
  return true;
}

function handleError(res: express.Response, err: unknown) {
  const message = err instanceof Error ? err.message : "Something went wrong.";
  console.error(message);
  res.status(500).json({ error: message });
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, notes: notes.length });
});

app.get("/api/notes", (_req, res) => {
  res.json(notes.map(({ id, title, text }) => ({ id, title, words: text.split(/\s+/).length })));
});

app.post("/api/notes", (req, res) => {
  const { title, text } = req.body ?? {};
  if (typeof text !== "string" || text.trim().length < 20) {
    return res.status(400).json({ error: "Notes need at least a couple of sentences." });
  }
  if (text.length > MAX_NOTE_CHARS) {
    return res.status(400).json({ error: `Notes are limited to ${MAX_NOTE_CHARS} characters.` });
  }
  const note: Note = {
    id: randomUUID().slice(0, 8),
    title: typeof title === "string" && title.trim() ? title.trim() : "Untitled notes",
    text: text.trim(),
  };
  notes.push(note);
  res.status(201).json({ id: note.id, title: note.title });
});

app.delete("/api/notes/:id", (req, res) => {
  const index = notes.findIndex((n) => n.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: "Note not found." });
  notes.splice(index, 1);
  res.status(204).end();
});

app.post("/api/ask", async (req, res) => {
  if (!requireNotes(res)) return;
  const question = String(req.body?.question ?? "").trim();
  if (!question) return res.status(400).json({ error: "Enter a question." });
  try {
    const hits = retrieve(buildChunks(notes), question, 5);
    if (hits.length === 0) {
      return res.json({
        answer: "I couldn't find anything related to that in your notes. Try different wording or add notes on this topic.",
        sources: [],
      });
    }
    const answer = await askClaude(
      ASK_SYSTEM,
      `Notes:\n${formatContext(hits)}\n\nQuestion: ${question}`
    );
    res.json({
      answer,
      sources: hits.map((h, i) => ({ label: `Source ${i + 1}`, note: h.noteTitle, excerpt: h.text.slice(0, 160) })),
    });
  } catch (err) {
    handleError(res, err);
  }
});

app.post("/api/quiz", async (req, res) => {
  if (!requireNotes(res)) return;
  const topic = String(req.body?.topic ?? "").trim();
  const count = Math.min(10, Math.max(1, Number(req.body?.count) || 5));
  try {
    const all = buildChunks(notes);
    const hits = topic ? retrieve(all, topic, 6) : sampleChunks(all, 6);
    if (hits.length === 0) {
      return res.status(400).json({ error: "No notes matched that topic." });
    }
    const raw = await askClaude(
      QUIZ_SYSTEM,
      `Notes:\n${formatContext(hits)}\n\nWrite ${count} multiple-choice questions.`,
      2500
    );
    const parsed = parseJson<{ questions: unknown[] }>(raw);
    res.json(parsed);
  } catch (err) {
    handleError(res, err);
  }
});

app.post("/api/plan", async (req, res) => {
  if (!requireNotes(res)) return;
  const days = Math.min(30, Math.max(1, Number(req.body?.days) || 7));
  const minutesPerDay = Math.min(480, Math.max(15, Number(req.body?.minutesPerDay) || 60));
  try {
    const context = formatContext(sampleChunks(buildChunks(notes), 10));
    const raw = await askClaude(
      PLAN_SYSTEM,
      `Notes:\n${context}\n\nBuild a ${days}-day plan with about ${minutesPerDay} minutes per day.`,
      2500
    );
    res.json(parseJson(raw));
  } catch (err) {
    handleError(res, err);
  }
});

const port = Number(process.env.PORT ?? 3001);
app.listen(port, () => console.log(`AI Study Coach server on http://localhost:${port}`));
