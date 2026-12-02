import { useEffect, useState } from "react";
import { getVerseOfTheDay } from "../api.js";
import CategoryPicker from "./CategoryPicker.jsx";

const EXAMPLES = ["I'm worried about my exams", "I can't sleep tonight"];

export default function Home({ translation, categories, categoriesError, onRetryCategories, onSubmitText, onPick }) {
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

  const onKeyDown = (e) => {
    // Enter sends, Shift+Enter adds a new line.
    if (e.key === "Enter" && !e.shiftKey) submit(e);
  };

  return (
    <div className="home">
      <form className="journal" onSubmit={submit}>
        <label htmlFor="feeling" className="journal-question">
          How are you feeling today?
        </label>
        <textarea
          id="feeling"
          className="journal-input"
          rows={3}
          maxLength={1000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Write a few words about what's on your heart…"
          aria-describedby="feeling-hint"
        />
        <div className="journal-footer">
          <p id="feeling-hint" className="journal-hint">
            For example: <button type="button" className="link-button" onClick={() => setText(EXAMPLES[0])}>“{EXAMPLES[0]}”</button>{" "}
            or <button type="button" className="link-button" onClick={() => setText(EXAMPLES[1])}>“{EXAMPLES[1]}”</button>
          </p>
          <button type="submit" className="button-primary" disabled={!text.trim()}>
            Find verses
          </button>
        </div>
      </form>

      {categoriesError ? (
        <div className="notice" role="alert">
          <p>{categoriesError}</p>
          <button type="button" className="button-secondary" onClick={onRetryCategories}>Try again</button>
        </div>
      ) : (
        <div className="pickers">
          <CategoryPicker categories={categories} type="feeling" heading="Or choose a feeling" onPick={onPick} />
          <CategoryPicker categories={categories} type="topic" heading="Or choose a topic" onPick={onPick} />
        </div>
      )}

      {verse && (
        <aside className="daily" aria-labelledby="daily-heading">
          <h2 id="daily-heading" className="daily-heading">Verse for today</h2>
          <blockquote className="daily-text">
            <p>{verse.text}</p>
          </blockquote>
          <p className="daily-ref">{verse.reference}</p>
        </aside>
      )}
    </div>
  );
}
