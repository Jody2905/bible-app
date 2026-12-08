// Everything Abide remembers, saved in this browser only:
// chapters read, quiz scores, daily streak, saved verses and reading plans.
import { createContext, createElement, useCallback, useContext, useEffect, useState } from "react";

const KEY = "abide.progress";
const EMPTY = { chapters: {}, lastRead: null, streak: { count: 0, lastDay: null }, saved: [], plans: {} };

const dayString = (d = new Date()) => d.toLocaleDateString("en-CA"); // YYYY-MM-DD, local time
const today = () => dayString();
const yesterday = () => dayString(new Date(Date.now() - 864e5));

function load() {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return EMPTY;
  }
}

function bumpStreak(streak) {
  if (streak.lastDay === today()) return streak;
  return { count: streak.lastDay === yesterday() ? streak.count + 1 : 1, lastDay: today() };
}

export const chapterKey = (book, chapter) => `${book} ${chapter}`;

function useProgressState() {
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

  // Saved verses: one entry per reference + translation.
  const isSaved = useCallback(
    (reference, translation) => progress.saved.some((s) => s.reference === reference && s.translation === translation),
    [progress.saved]
  );

  const toggleSaved = useCallback((verse) => {
    setProgress((p) => {
      const exists = p.saved.some((s) => s.reference === verse.reference && s.translation === verse.translation);
      return {
        ...p,
        saved: exists
          ? p.saved.filter((s) => !(s.reference === verse.reference && s.translation === verse.translation))
          : [{ reference: verse.reference, text: verse.text, translation: verse.translation, savedOn: today() }, ...p.saved],
      };
    });
  }, []);

  const startPlan = useCallback((id) => {
    setProgress((p) => ({ ...p, plans: { ...p.plans, [id]: { startedOn: today() } } }));
  }, []);

  const stopPlan = useCallback((id) => {
    setProgress((p) => {
      const plans = { ...p.plans };
      delete plans[id];
      return { ...p, plans };
    });
  }, []);

  // A streak only counts if you read today or yesterday.
  const streak = [today(), yesterday()].includes(progress.streak.lastDay) ? progress.streak.count : 0;

  return { progress, streak, markOpened, markRead, isSaved, toggleSaved, startPlan, stopPlan };
}

const ProgressContext = createContext(null);

export function ProgressProvider({ children }) {
  return createElement(ProgressContext.Provider, { value: useProgressState() }, children);
}

export function useProgress() {
  return useContext(ProgressContext);
}
