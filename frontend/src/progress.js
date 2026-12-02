// Reading progress, quiz scores and the daily streak, saved in this browser.
import { useCallback, useEffect, useState } from "react";

const KEY = "abide.progress";
const EMPTY = { chapters: {}, lastRead: null, streak: { count: 0, lastDay: null } };

const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time

function load() {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return EMPTY;
  }
}

function bumpStreak(streak) {
  const day = today();
  if (streak.lastDay === day) return streak;
  const yesterday = new Date(Date.now() - 864e5).toLocaleDateString("en-CA");
  return { count: streak.lastDay === yesterday ? streak.count + 1 : 1, lastDay: day };
}

export const chapterKey = (book, chapter) => `${book} ${chapter}`;

export function useProgress() {
  const [progress, setProgress] = useState(load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(progress));
    } catch {
      /* private mode: progress lasts for this visit only */
    }
  }, [progress]);

  const markOpened = useCallback((book, chapter) => {
    setProgress((p) => ({ ...p, lastRead: { book, chapter } }));
  }, []);

  const markRead = useCallback((book, chapter, quizScore = null, quizTotal = null) => {
    setProgress((p) => {
      const key = chapterKey(book, chapter);
      const prev = p.chapters[key] || {};
      const best = quizScore == null ? prev.best ?? null : Math.max(prev.best ?? 0, quizScore);
      return {
        ...p,
        chapters: { ...p.chapters, [key]: { done: true, best, total: quizTotal ?? prev.total ?? null } },
        streak: bumpStreak(p.streak),
      };
    });
  }, []);

  // A streak only counts if you read today or yesterday.
  const streak =
    progress.streak.lastDay === today() ||
    progress.streak.lastDay === new Date(Date.now() - 864e5).toLocaleDateString("en-CA")
      ? progress.streak.count
      : 0;

  return { progress, streak, markOpened, markRead };
}
