// Checks that the in-browser engine (used on GitHub Pages) behaves like the Python backend.
// Run with: npm test
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createMatcher, stem } from "./matcher.js";
import { makeQuiz } from "./quiz.js";

const data = (p) => JSON.parse(readFileSync(new URL(`../../public/data/${p}`, import.meta.url), "utf8"));
const guidance = data("guidance.json");
const matcher = createMatcher(guidance.categories, guidance.crisis.keywords);

// Expected answers were produced by backend/app/guidance.py for the same sentences.
const cases = JSON.parse(readFileSync(new URL("./parity-cases.json", import.meta.url), "utf8"));

describe("matcher matches the Python backend", () => {
  for (const [sentence, expected] of Object.entries(cases)) {
    it(sentence, () => {
      expect(matcher.isCrisis(sentence)).toBe(expected.crisis);
      if (expected.crisis) return;
      const r = matcher.match(sentence);
      expect(r.hits.map((h) => h.category.id)).toEqual(expected.hits);
      expect(r.runnersUp.map((c) => c.id)).toEqual(expected.also);
    });
  }

  it("stems word endings the same way", () => {
    expect(["worried", "worries", "worrying", "worry"].map(stem)).toEqual(["worry", "worry", "worry", "worry"]);
  });
});

describe("quizzes for every chapter", () => {
  const books = data("books.json");
  const handWritten = data("quizzes.json");

  for (const t of ["kjv", "web"]) {
    it(`${t.toUpperCase()}: every quiz is well formed and never gives away its answer`, async () => {
      let total = 0;
      for (const book of books) {
        const chapters = data(`${t}/${book.slug}.json`);
        for (let c = 1; c <= chapters.length; c++) {
          const verses = chapters[c - 1].map((text, i) => ({ number: i + 1, text })).filter((v) => v.text);
          const hw = handWritten[`${book.name === "Psalms" ? "Psalm" : book.name} ${c}`] || [];
          const qs = await makeQuiz({ book: book.name, chapter: c, verses }, t, hw, async () =>
            (chapters[c] || chapters[c - 2] || []).filter(Boolean)
          );
          expect(qs.length).toBeGreaterThan(0);
          for (const q of qs) {
            expect(new Set(q.options.map((o) => o.toLowerCase())).size).toBe(4);
            expect(q.answer_index).toBeGreaterThanOrEqual(0);
            if (q.kind === "fill_blank") {
              const answer = q.options[q.answer_index].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
              expect(new RegExp(`(?<![A-Za-z])${answer}(?![A-Za-z])`, "i").test(q.passage)).toBe(false);
            }
          }
          total++;
        }
      }
      expect(total).toBe(1189);
    }, 60000);
  }

  it("uses hand-written questions first", async () => {
    const chapters = data("kjv/john.json");
    const verses = chapters[2].map((text, i) => ({ number: i + 1, text }));
    const qs = await makeQuiz({ book: "John", chapter: 3, verses }, "kjv", handWritten["John 3"]);
    expect(qs.slice(0, 3).map((q) => q.kind)).toEqual(["meaning", "meaning", "meaning"]);
    expect(qs[0].options[qs[0].answer_index]).toBe("Nicodemus");
    expect(qs).toHaveLength(5);
  });
});
