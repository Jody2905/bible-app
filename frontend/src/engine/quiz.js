// JavaScript copy of backend/app/quiz.py. Same rules: hand-written questions first,
// then "fill in the missing word" and "which verse comes next" made from the chapter.

const QUIZ_LENGTH = 5;
const MAX_HAND_WRITTEN = 3;

const STOPWORDS = new Set(`
a about above after again against all also am an and any are as at be because been before
being below between both but by came come could did do does doing down during each even
every few for from further had has have having he her here hers herself him himself his how
i if in into is it its itself just let like made make many may me might more most much must
my myself no nor not now of off on once one only or other our ours ourselves out over own
said same say saying says shall she should so some such than that the their theirs them
themselves then there these they this those through thus to too under unto until up upon
us very was we were what when where which while who whom why will with would ye yea yet you
your yours yourself yourselves thee thou thy thine hath doth art shalt wilt hast didst
neither either whatsoever whosoever therefore wherefore behold also because into among
again things thing went go goes going gone come cometh came saith spake
`.split(/\s+/).filter(Boolean));

const WORD_RE = /[A-Za-z][A-Za-z’']*[A-Za-z]|[A-Za-z]/g;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Small seeded random generator, so a chapter's quiz is the same every time.
function seededRandom(seedText) {
  let h = 1779033703 ^ seedText.length;
  for (let i = 0; i < seedText.length; i++) {
    h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    choice: (arr) => arr[Math.floor(next() * arr.length)],
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    },
    sample(arr, k) {
      return this.shuffle([...arr]).slice(0, k);
    },
  };
}

const cleanWord = (w) => w.replace(/^[’']+|[’']+$/g, "");

function candidateWords(text) {
  return (text.match(WORD_RE) || [])
    .map(cleanWord)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w.toLowerCase()) && !/[’']/.test(w));
}

const snippet = (text, words = 12) => {
  const parts = text.split(/\s+/);
  return parts.length <= words ? text : parts.slice(0, words).join(" ") + "…";
};

const ref = (book, chapter, verse) => `${book === "Psalms" ? "Psalm" : book} ${chapter}:${verse}`;

/**
 * chapter: { book, chapter, verses: [{number, text}] }
 * neighbours: async () => [text, ...] from the previous/next chapters (only used for tiny chapters)
 */
export async function makeQuiz(chapter, translation, handWritten = [], neighbours = async () => []) {
  const rng = seededRandom(`${chapter.book}|${chapter.chapter}|${translation}`);
  const questions = [];

  handWritten.slice(0, MAX_HAND_WRITTEN).forEach((q, i) => {
    const correct = q.options[q.answer];
    const options = rng.shuffle([...q.options]);
    questions.push({
      id: `m${i}`, kind: "meaning", prompt: q.prompt, passage: null, options,
      answer_index: options.indexOf(correct), explanation: q.explanation, reference: q.ref ?? null,
    });
  });

  const verses = chapter.verses;
  let pool = verses.flatMap((v) => candidateWords(v.text));
  if (pool.length < 30) pool = pool.concat((await neighbours()).flatMap(candidateWords));

  const used = new Set();

  const fillBlank = (qid) => {
    const choices = verses.filter((v) => !used.has(v.number) && v.text.split(/\s+/).length >= 8 && candidateWords(v.text).length);
    if (!choices.length) return null;
    const { number, text } = rng.choice(choices);
    const all = (text.match(WORD_RE) || []).map((w) => w.toLowerCase().replace(/[’']s$/, ""));
    const words = candidateWords(text).filter((w) => all.filter((x) => x === w.toLowerCase()).length === 1);
    if (!words.length) {
      used.add(number);
      return null;
    }
    words.sort((a, b) => b.length - a.length);
    const answer = rng.choice(words.slice(0, Math.max(1, Math.min(3, words.length))));
    const inVerse = new Set(candidateWords(text).map((w) => w.toLowerCase()));
    const distinct = new Map();
    for (const w of pool) {
      const isName = (s) => s[0] === s[0].toUpperCase();
      if (!inVerse.has(w.toLowerCase()) && w.toLowerCase() !== answer.toLowerCase() && isName(w) === isName(answer)) {
        if (!distinct.has(w.toLowerCase())) distinct.set(w.toLowerCase(), w);
      }
    }
    const near = [...distinct.values()]
      .sort((a, b) => Math.abs(a.length - answer.length) - Math.abs(b.length - answer.length) || (a < b ? -1 : a > b ? 1 : 0))
      .slice(0, 12);
    if (near.length < 3) return null;
    const options = rng.shuffle([...rng.sample(near, 3), answer]);
    used.add(number);
    const r = ref(chapter.book, chapter.chapter, number);
    return {
      id: qid, kind: "fill_blank", prompt: "Which word completes this verse?",
      passage: text.replace(new RegExp(`(?<![A-Za-z])${escapeRe(answer)}(?![A-Za-z])`), "_____"),
      options, answer_index: options.indexOf(answer), explanation: `${r} reads: “${text}”`, reference: r,
    };
  };

  const whatNext = (qid) => {
    if (verses.length < 5) return null;
    const pairs = [];
    for (let i = 0; i < verses.length - 1; i++) {
      if (!used.has(verses[i].number) && verses[i + 1].number === verses[i].number + 1) pairs.push([verses[i], verses[i + 1]]);
    }
    if (!pairs.length) return null;
    const [cur, nxt] = rng.choice(pairs);
    const answer = snippet(nxt.text);
    const seen = new Set([answer.toLowerCase()]);
    const others = [];
    for (const v of verses) {
      const s = snippet(v.text);
      if (v.number !== cur.number && v.number !== nxt.number && !seen.has(s.toLowerCase())) {
        seen.add(s.toLowerCase());
        others.push(s);
      }
    }
    if (others.length < 3) return null;
    const options = rng.shuffle([...rng.sample(others, 3), answer]);
    used.add(cur.number);
    const r = ref(chapter.book, chapter.chapter, cur.number);
    return {
      id: qid, kind: "what_next", prompt: "Which verse comes right after this one?",
      passage: `${cur.text} (${r})`, options, answer_index: options.indexOf(answer),
      explanation: `Verse ${nxt.number} continues: “${nxt.text}”`, reference: ref(chapter.book, chapter.chapter, nxt.number),
    };
  };

  const makers = [fillBlank, whatNext];
  for (let attempt = 0; questions.length < QUIZ_LENGTH && attempt < 20; attempt++) {
    const q = makers[attempt % 2](`a${attempt}`);
    if (q) questions.push(q);
  }
  return questions;
}
