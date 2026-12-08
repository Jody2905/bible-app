import { useEffect, useState } from "react";
import { getVerseOfTheDay } from "../api.js";
import CategoryPicker from "../components/CategoryPicker.jsx";
import { PLANS, dayTitle, planStatus } from "../data/plans.js";
import { chapterHref } from "../router.js";

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "Still up?";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const EXAMPLES = ["I feel anxious because I might fall back into sin", "My mom passed away and I feel so alone"];

function chapterTitle(book, chapter) {
  return `${book === "Psalms" ? "Psalm" : book} ${chapter}`;
}

export default function Today({ translation, categories, categoriesError, onRetryCategories, onSubmitText, onPick, progress, streak }) {
  const [text, setText] = useState("");
  const [verse, setVerse] = useState(null);

  useEffect(() => {
    let active = true;
    getVerseOfTheDay(translation)
      .then((v) => active && setVerse(v))
      .catch(() => active && setVerse(null));
    return () => {
      active = false;
    };
  }, [translation]);

  const submit = (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (trimmed) onSubmitText(trimmed);
  };

  const chaptersRead = Object.values(progress.chapters).filter((c) => c.done).length;
  const last = progress.lastRead;
  const activePlan = PLANS.filter((p) => progress.plans[p.id])
    .map((plan) => ({ plan, ...planStatus(plan, progress.chapters) }))
    .find((p) => p.next >= 0);

  return (
    <div className="today">
      <section className="hero">
        <p className="hero-greeting">{greeting()}</p>
        <form className="ask" onSubmit={submit}>
          <label htmlFor="feeling" className="hero-question">What's on your heart?</label>
          <div className="ask-box">
            <textarea
              id="feeling"
              rows={3}
              maxLength={1000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) submit(e);
              }}
              placeholder="Tell me how you're feeling, in your own words…"
              aria-describedby="feeling-hint"
            />
            <div className="ask-actions">
              <p id="feeling-hint" className="ask-hint">
                Try{" "}
                <button type="button" className="text-button" onClick={() => setText(EXAMPLES[0])}>
                  “{EXAMPLES[0]}”
                </button>
              </p>
              <button type="submit" className="btn btn-gold" disabled={!text.trim()}>
                Find verses
              </button>
            </div>
          </div>
        </form>
      </section>

      {categoriesError ? (
        <div className="notice" role="alert">
          <p>{categoriesError}</p>
          <button type="button" className="btn btn-ghost" onClick={onRetryCategories}>Try again</button>
        </div>
      ) : (
        <div className="pickers">
          <CategoryPicker categories={categories} type="feeling" heading="Or choose a feeling" onPick={onPick} />
          <CategoryPicker categories={categories} type="topic" heading="Or choose a topic" onPick={onPick} />
        </div>
      )}

      <div className="today-grid">
        {verse && (
          <article className="card daily">
            <h2 className="card-heading">Verse for today</h2>
            <blockquote className="daily-text">{verse.text}</blockquote>
            <p className="daily-ref">{verse.reference}</p>
          </article>
        )}

        <article className="card journey">
          <h2 className="card-heading">Your reading</h2>
          {activePlan ? (
            <>
              <p className="journey-line">
                Day {activePlan.next + 1} of <strong>{activePlan.plan.title}</strong>: {dayTitle(activePlan.plan.days[activePlan.next])}
              </p>
              <a
                className="btn btn-gold"
                href={`${chapterHref(activePlan.plan.days[activePlan.next].book, activePlan.plan.days[activePlan.next].chapter)}?plan=${activePlan.plan.id}`}
              >
                Read today's chapter
              </a>
            </>
          ) : last ? (
            <>
              <p className="journey-line">
                Pick up where you left off in <strong>{chapterTitle(last.book, last.chapter)}</strong>, or start a reading plan.
              </p>
              <div className="journey-actions">
                <a className="btn btn-ghost" href={chapterHref(last.book, last.chapter)}>Continue reading</a>
                <a className="action action-link" href="#/plans">Browse plans</a>
              </div>
            </>
          ) : (
            <>
              <p className="journey-line">Follow a reading plan, one chapter a day, with a short quiz to help it stick.</p>
              <div className="journey-actions">
                <a className="btn btn-ghost" href="#/plans">Choose a plan</a>
                <a className="action action-link" href={chapterHref("John", 1)}>Or start with John 1</a>
              </div>
            </>
          )}
          {(chaptersRead > 0 || streak > 0) && (
            <p className="journey-stats">
              <span>
                <strong>{streak}</strong> day{streak === 1 ? "" : "s"} in a row
              </span>
              <span>
                <strong>{chaptersRead}</strong> chapter{chaptersRead === 1 ? "" : "s"} finished
              </span>
            </p>
          )}
        </article>
      </div>
    </div>
  );
}
