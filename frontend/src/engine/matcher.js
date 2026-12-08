// JavaScript copy of backend/app/guidance.py's matcher, so the GitHub Pages
// version understands sentences exactly the same way. Keep the two in step.

const NEGATIONS = new Set(["not", "no", "never", "dont", "don't", "isnt", "isn't", "arent", "aren't",
  "wasnt", "wasn't", "barely", "hardly", "nor", "without"]);
const NEGATION_WINDOW = 3;
const MAX_MATCHES = 2;

export function stem(word) {
  let w = word.toLowerCase().replace(/’/g, "'");
  if (w.endsWith("'s")) w = w.slice(0, -2);
  w = w.replace(/'/g, "");
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.length > 4 && w.endsWith("ied")) return w.slice(0, -3) + "y";
  if (w.length > 5 && w.endsWith("ing")) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith("ed")) w = w.slice(0, -2);
  else if (w.length > 4 && w.endsWith("sses")) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) w = w.slice(0, -1);
  if (w.length > 3 && w[w.length - 1] === w[w.length - 2] && !"lsz".includes(w[w.length - 1])) w = w.slice(0, -1);
  return w;
}

export function tokenize(text) {
  return text.toLowerCase().match(/[a-z]+(?:['’][a-z]+)?/g) || [];
}

function find(needle, hay, start = 0) {
  const n = needle.length;
  outer: for (let i = start; i <= hay.length - n; i++) {
    for (let j = 0; j < n; j++) if (hay[i + j] !== needle[j]) continue outer;
    return i;
  }
  return -1;
}

export function createMatcher(categories, crisisKeywords) {
  const phrases = categories
    .flatMap((cat) => cat.keywords.map((kw) => ({ kw, stems: tokenize(kw).map(stem), cat })))
    .sort((a, b) => b.stems.length - a.stems.length); // stable, longest first
  const crisis = crisisKeywords.map((k) => tokenize(k).map(stem)).filter((p) => p.length);
  const order = new Map(categories.map((c, i) => [c.id, i]));

  const negated = (raw, index) => {
    const window = raw.slice(Math.max(0, index - NEGATION_WINDOW), index);
    if (window.some((t) => NEGATIONS.has(t.replace(/’/g, "'")))) return true;
    return window.slice(-2).join(" ") === "no longer";
  };

  return {
    isCrisis(text) {
      const stems = tokenize(text).map(stem);
      return crisis.some((p) => find(p, stems) >= 0);
    },

    match(text) {
      const raw = tokenize(text);
      const stems = raw.map(stem);
      const used = new Array(stems.length).fill(false);
      const found = new Map();

      for (const { kw, stems: kwStems, cat } of phrases) {
        if (!kwStems.length) continue;
        let pos = find(kwStems, stems);
        while (pos >= 0) {
          const span = [...Array(kwStems.length).keys()].map((i) => pos + i);
          if (!span.some((i) => used[i]) && !negated(raw, pos)) {
            span.forEach((i) => (used[i] = true));
            if (!found.has(cat.id)) found.set(cat.id, { category: cat, score: 0, keywords: [], first: pos });
            const hit = found.get(cat.id);
            hit.score += kwStems.length;
            hit.keywords.push(kw);
            hit.first = Math.min(hit.first, pos);
          }
          pos = find(kwStems, stems, pos + 1);
        }
      }

      const ranked = [...found.values()].sort(
        (a, b) =>
          b.score - a.score ||
          (a.category.type !== "feeling") - (b.category.type !== "feeling") ||
          order.get(a.category.id) - order.get(b.category.id)
      );
      const hits = ranked.slice(0, MAX_MATCHES).sort((a, b) => a.first - b.first);
      return { hits, runnersUp: ranked.slice(MAX_MATCHES, MAX_MATCHES + 2).map((h) => h.category) };
    },
  };
}
