import { useEffect, useState } from "react";
import { api, NoteSummary, PlanDay, QuizQuestion, Source } from "./api";

type Tab = "ask" | "quiz" | "plan";

export default function App() {
  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [tab, setTab] = useState<Tab>("ask");

  const refresh = () => api.listNotes().then(setNotes).catch(() => setNotes([]));
  useEffect(() => {
    refresh();
  }, []);

  return (
    <div className="app">
      <header className="masthead">
        <h1>AI Study Coach</h1>
        <p>Paste your notes. Ask questions, get quizzed, and plan your revision.</p>
      </header>

      <div className="layout">
        <aside className="notes-panel">
          <NotesPanel notes={notes} onChange={refresh} />
        </aside>

        <main className="work-panel">
          <nav className="tabs" role="tablist">
            {(["ask", "quiz", "plan"] as Tab[]).map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                className={tab === t ? "tab active" : "tab"}
                onClick={() => setTab(t)}
              >
                {t === "ask" ? "Ask your notes" : t === "quiz" ? "Quiz me" : "Study plan"}
              </button>
            ))}
          </nav>

          {notes.length === 0 ? (
            <p className="empty">Add your first notes on the left to get started.</p>
          ) : tab === "ask" ? (
            <AskTab />
          ) : tab === "quiz" ? (
            <QuizTab />
          ) : (
            <PlanTab />
          )}
        </main>
      </div>
    </div>
  );
}

function NotesPanel({ notes, onChange }: { notes: NoteSummary[]; onChange: () => void }) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError("");
    try {
      await api.addNote(title, text);
      setTitle("");
      setText("");
      onChange();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function loadFile(file?: File) {
    if (!file) return;
    setText(await file.text());
    if (!title) setTitle(file.name.replace(/\.[^.]+$/, ""));
  }

  return (
    <section>
      <h2>Your notes</h2>
      <ul className="note-list">
        {notes.map((n) => (
          <li key={n.id}>
            <span>
              {n.title} <small>{n.words} words</small>
            </span>
            <button className="link" onClick={() => api.deleteNote(n.id).then(onChange)}>
              Remove
            </button>
          </li>
        ))}
      </ul>

      <label>
        Title
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Cell biology, week 3" />
      </label>
      <label>
        Notes
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={9} placeholder="Paste your notes here" />
      </label>
      <label className="file">
        Or load a .txt or .md file
        <input type="file" accept=".txt,.md" onChange={(e) => loadFile(e.target.files?.[0])} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={busy || text.trim().length < 20} onClick={save}>
        {busy ? "Saving…" : "Save notes"}
      </button>
    </section>
  );
}

function AskTab() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState<Source[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const res = await api.ask(question);
      setAnswer(res.answer);
      setSources(res.sources);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <label>
        Your question
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && question.trim() && submit()}
          placeholder="What does my note say about…?"
        />
      </label>
      <button className="primary" disabled={busy || !question.trim()} onClick={submit}>
        {busy ? "Thinking…" : "Ask"}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
      {answer && (
        <div className="answer">
          <p>{answer}</p>
          {sources.length > 0 && (
            <details>
              <summary>Sources from your notes</summary>
              <ul>
                {sources.map((s) => (
                  <li key={s.label}>
                    <strong>{s.label}</strong> ({s.note}): {s.excerpt}…
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </section>
  );
}

function QuizTab() {
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState(5);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function generate() {
    setBusy(true);
    setError("");
    setPicked({});
    try {
      const res = await api.quiz(topic, count);
      setQuestions(res.questions);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const answered = Object.keys(picked).length;
  const correct = questions.filter((q, i) => picked[i] === q.answerIndex).length;

  return (
    <section>
      <div className="row">
        <label>
          Topic (optional)
          <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Leave blank to cover all notes" />
        </label>
        <label className="narrow">
          Questions
          <input type="number" min={1} max={10} value={count} onChange={(e) => setCount(Number(e.target.value))} />
        </label>
      </div>
      <button className="primary" disabled={busy} onClick={generate}>
        {busy ? "Writing quiz…" : "Generate quiz"}
      </button>
      {error && <p className="error" role="alert">{error}</p>}

      {questions.map((q, i) => (
        <fieldset key={i} className="question">
          <legend>
            {i + 1}. {q.question}
          </legend>
          {q.options.map((opt, j) => {
            const chosen = picked[i] !== undefined;
            const state = !chosen ? "" : j === q.answerIndex ? "right" : picked[i] === j ? "wrong" : "";
            return (
              <button key={j} className={`option ${state}`} disabled={chosen} onClick={() => setPicked({ ...picked, [i]: j })}>
                {opt}
              </button>
            );
          })}
          {picked[i] !== undefined && <p className="explain">{q.explanation}</p>}
        </fieldset>
      ))}

      {questions.length > 0 && answered === questions.length && (
        <p className="score">
          You got {correct} of {questions.length} right.
        </p>
      )}
    </section>
  );
}

function PlanTab() {
  const [days, setDays] = useState(7);
  const [minutes, setMinutes] = useState(60);
  const [plan, setPlan] = useState<PlanDay[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function generate() {
    setBusy(true);
    setError("");
    try {
      const res = await api.plan(days, minutes);
      setPlan(res.days);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <div className="row">
        <label className="narrow">
          Days until your exam
          <input type="number" min={1} max={30} value={days} onChange={(e) => setDays(Number(e.target.value))} />
        </label>
        <label className="narrow">
          Minutes per day
          <input type="number" min={15} max={480} step={15} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
        </label>
      </div>
      <button className="primary" disabled={busy} onClick={generate}>
        {busy ? "Building plan…" : "Build study plan"}
      </button>
      {error && <p className="error" role="alert">{error}</p>}

      <ol className="plan">
        {plan.map((d) => (
          <li key={d.day}>
            <h3>
              Day {d.day}: {d.focus} <small>{d.minutes} min</small>
            </h3>
            <ul>
              {d.tasks.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
