export interface NoteSummary {
  id: string;
  title: string;
  words: number;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface PlanDay {
  day: number;
  focus: string;
  tasks: string[];
  minutes: number;
}

export interface Source {
  label: string;
  note: string;
  excerpt: string;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Request failed.");
  return data as T;
}

export const api = {
  listNotes: () => request<NoteSummary[]>("/api/notes"),
  addNote: (title: string, text: string) =>
    request<{ id: string }>("/api/notes", { method: "POST", body: JSON.stringify({ title, text }) }),
  deleteNote: (id: string) => request<void>(`/api/notes/${id}`, { method: "DELETE" }),
  ask: (question: string) =>
    request<{ answer: string; sources: Source[] }>("/api/ask", { method: "POST", body: JSON.stringify({ question }) }),
  quiz: (topic: string, count: number) =>
    request<{ questions: QuizQuestion[] }>("/api/quiz", { method: "POST", body: JSON.stringify({ topic, count }) }),
  plan: (days: number, minutesPerDay: number) =>
    request<{ days: PlanDay[] }>("/api/plan", { method: "POST", body: JSON.stringify({ days, minutesPerDay }) }),
};
