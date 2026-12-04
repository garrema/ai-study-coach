import { describe, it, expect } from "vitest";
import {
  chunkText,
  tokenize,
  buildChunks,
  retrieve,
  sampleChunks,
} from "./rag.js";

describe("tokenize", () => {
  it("lowercases and removes stopwords", () => {
    expect(tokenize("The Mitochondria is the powerhouse")).toEqual([
      "mitochondria",
      "powerhouse",
    ]);
  });
});

describe("chunkText", () => {
  it("returns no chunks for empty text", () => {
    expect(chunkText("   ")).toEqual([]);
  });

  it("keeps short text in one chunk", () => {
    expect(chunkText("one two three")).toEqual(["one two three"]);
  });

  it("splits long text into overlapping chunks", () => {
    const text = Array.from({ length: 300 }, (_, i) => `w${i}`).join(" ");
    const chunks = chunkText(text, 100, 20);
    expect(chunks.length).toBeGreaterThan(2);
    // overlap: last words of chunk 0 appear at the start of chunk 1
    const first = chunks[0].split(" ");
    const second = chunks[1].split(" ");
    expect(second[0]).toBe(first[80]);
  });
});

describe("retrieve", () => {
  const notes = [
    {
      id: "n1",
      title: "Biology",
      text: "Mitochondria produce ATP through cellular respiration in eukaryotic cells.",
    },
    {
      id: "n2",
      title: "History",
      text: "The Treaty of Versailles ended World War One and imposed reparations on Germany.",
    },
  ];
  const chunks = buildChunks(notes);

  it("ranks the relevant note first", () => {
    const results = retrieve(chunks, "What produces ATP in cells?", 1);
    expect(results[0].noteTitle).toBe("Biology");
  });

  it("returns nothing when no terms match", () => {
    expect(retrieve(chunks, "quantum chromodynamics", 3)).toEqual([]);
  });

  it("returns empty for an empty store", () => {
    expect(retrieve([], "anything")).toEqual([]);
  });
});

describe("sampleChunks", () => {
  it("returns everything when under the limit", () => {
    const chunks = buildChunks([{ id: "a", title: "A", text: "hello world" }]);
    expect(sampleChunks(chunks, 6)).toHaveLength(1);
  });
});
