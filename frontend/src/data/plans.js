// Reading plans. Each day is one chapter; a day counts as done once that chapter
// is finished (quiz taken or "Mark as read"), however you got there.

const range = (book, from, to) => Array.from({ length: to - from + 1 }, (_, i) => ({ book, chapter: from + i }));
const list = (book, chapters) => chapters.map((chapter) => ({ book, chapter }));

export const PLANS = [
  {
    id: "john",
    title: "The Gospel of John",
    blurb: "Walk with Jesus from \"In the beginning was the Word\" to breakfast by the sea, one chapter a day.",
    days: range("John", 1, 21),
  },
  {
    id: "comfort",
    title: "Psalms of comfort",
    blurb: "Seven psalms for hard seasons: the Shepherd, the refuge, the God who never sleeps.",
    days: list("Psalms", [23, 27, 34, 46, 91, 121, 139]),
  },
  {
    id: "anxious",
    title: "Peace for anxious hearts",
    blurb: "A week of passages about handing your worries to God and receiving His peace.",
    days: [
      { book: "Philippians", chapter: 4 },
      { book: "Matthew", chapter: 6 },
      { book: "Isaiah", chapter: 41 },
      { book: "John", chapter: 14 },
      { book: "1 Peter", chapter: 5 },
      { book: "Psalms", chapter: 131 },
      { book: "Romans", chapter: 8 },
    ],
  },
  {
    id: "mark",
    title: "The life of Jesus in Mark",
    blurb: "The shortest, fastest-moving Gospel. Sixteen days from the Jordan River to the empty tomb.",
    days: range("Mark", 1, 16),
  },
  {
    id: "proverbs",
    title: "Proverbs in a month",
    blurb: "One chapter of everyday wisdom for each day of the month.",
    days: range("Proverbs", 1, 31),
  },
  {
    id: "beginnings",
    title: "Beginnings: Genesis 1 to 11",
    blurb: "Creation, the fall, the flood and Babel: the opening story the rest of the Bible builds on.",
    days: range("Genesis", 1, 11),
  },
];

export const planById = (id) => PLANS.find((p) => p.id === id);

export const dayTitle = ({ book, chapter }) => `${book === "Psalms" ? "Psalm" : book} ${chapter}`;

/** { done: number of finished days, next: index of the first unfinished day (or -1 when complete) } */
export function planStatus(plan, chapters) {
  const finished = plan.days.map((d) => Boolean(chapters[`${d.book} ${d.chapter}`]?.done));
  return { finished, done: finished.filter(Boolean).length, next: finished.indexOf(false) };
}
