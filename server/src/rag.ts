/**
 * Minimal retrieval for "RAG over your notes".
 *
 * Notes are split into overlapping chunks, then ranked against a query with
 * BM25 (a keyword-based scoring function). The top chunks are passed to Claude
 * as context, so answers and quizzes stay grounded in the student's own notes.
 */

export interface Chunk {
  id: string;
  noteTitle: string;
  text: string;
}

export interface Note {
  id: string;
  title: string;
  text: string;
}

const STOPWORDS = new Set(
  "a an the and or of to in on for with is are was were be been it this that as at by from but not what which who how why when do does did can".split(
    " "
  )
);

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(
    (t) => !STOPWORDS.has(t) && t.length > 1
  );
}

export function chunkText(
  text: string,
  wordsPerChunk = 120,
  overlap = 20
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const chunks: string[] = [];
  const step = Math.max(1, wordsPerChunk - overlap);
  for (let start = 0; start < words.length; start += step) {
    chunks.push(words.slice(start, start + wordsPerChunk).join(" "));
    if (start + wordsPerChunk >= words.length) break;
  }
  return chunks;
}

export function buildChunks(notes: Note[]): Chunk[] {
  return notes.flatMap((note) =>
    chunkText(note.text).map((text, i) => ({
      id: `${note.id}#${i + 1}`,
      noteTitle: note.title,
      text,
    }))
  );
}

export function retrieve(chunks: Chunk[], query: string, k = 5): Chunk[] {
  if (chunks.length === 0) return [];
  const queryTerms = tokenize(query);
  if (queryTerms.length === 0) return chunks.slice(0, k);

  const docs = chunks.map((c) => tokenize(c.text));
  const avgLen = docs.reduce((sum, d) => sum + d.length, 0) / docs.length || 1;

  // document frequency per term
  const df = new Map<string, number>();
  for (const d of docs) {
    for (const term of new Set(d)) df.set(term, (df.get(term) ?? 0) + 1);
  }

  const k1 = 1.5;
  const b = 0.75;
  const N = chunks.length;

  const scored = chunks.map((chunk, i) => {
    const doc = docs[i];
    const tf = new Map<string, number>();
    for (const t of doc) tf.set(t, (tf.get(t) ?? 0) + 1);

    let score = 0;
    for (const term of queryTerms) {
      const f = tf.get(term) ?? 0;
      if (f === 0) continue;
      const n = df.get(term) ?? 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      score += (idf * (f * (k1 + 1))) / (f + k1 * (1 - b + (b * doc.length) / avgLen));
    }
    return { chunk, score };
  });

  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((s) => s.chunk);
}

/** Spread chunks across all notes when there is no specific query (e.g. a general quiz). */
export function sampleChunks(chunks: Chunk[], k = 6): Chunk[] {
  if (chunks.length <= k) return chunks;
  const step = chunks.length / k;
  return Array.from({ length: k }, (_, i) => chunks[Math.floor(i * step)]);
}

export function formatContext(chunks: Chunk[]): string {
  return chunks
    .map((c, i) => `[Source ${i + 1}: ${c.noteTitle}]\n${c.text}`)
    .join("\n\n");
}
