import { useEffect, useState } from "react";
import { ApiError, getChapter } from "../api.js";
import { chapterKey } from "../progress.js";
import { chapterHref, href } from "../router.js";

const SIZE_KEY = "abide.textSize";
const SIZES = ["s", "m", "l", "xl"];

function loadSize() {
  try {
    return SIZES.includes(localStorage.getItem(SIZE_KEY)) ? localStorage.getItem(SIZE_KEY) : "m";
  } catch {
    return "m";
  }
}

const title = (b, c) => `${b === "Psalms" ? "Psalm" : b} ${c}`;

export default function Chapter({ book, chapter, highlight, translation, progress, onOpened, onMarkRead }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [size, setSize] = useState(loadSize);

  const requestKey = `${book}|${chapter}|${translation}`;

  useEffect(() => {
    let active = true;
    setError(null);
    getChapter(book, chapter, translation)
      .then((d) => {
        if (!active) return;
        setData({ ...d, requestKey: `${book}|${chapter}|${translation}` });
        onOpened(d.book, d.chapter);
      })
      .catch((e) => active && setError(e instanceof ApiError ? e.message : "Couldn't load this chapter."));
    return () => {
      active = false;
    };
  }, [book, chapter, translation, onOpened]);

  useEffect(() => {
    try {
      localStorage.setItem(SIZE_KEY, size);
    } catch {
      /* ignore */
    }
  }, [size]);

  // Scroll to a verse when arriving from a "Read the whole chapter" link.
  useEffect(() => {
    if (data && highlight) {
      document.getElementById(`v${highlight}`)?.scrollIntoView({ block: "center" });
    }
  }, [data, highlight]);

  if (error) {
    return (
      <div className="page-chapter">
        <a className="back-link" href="#/read">All books</a>
        <div className="notice" role="alert"><p>{error}</p></div>
      </div>
    );
  }
  if (!data || data.requestKey !== requestKey) {
    return <p className="loading" role="status">Opening {title(book, chapter)}…</p>;
  }

  const done = progress.chapters[chapterKey(data.book, data.chapter)];
  const sizeIndex = SIZES.indexOf(size);

  return (
    <div className="page-chapter">
      <div className="chapter-top">
        <a className="back-link" href={href("read", data.book)}>{data.book === "Psalms" ? "Psalms" : data.book}</a>
        <div className="size-control" role="group" aria-label="Text size">
          <button type="button" onClick={() => setSize(SIZES[sizeIndex - 1])} disabled={sizeIndex === 0} aria-label="Smaller text">A−</button>
          <button type="button" onClick={() => setSize(SIZES[sizeIndex + 1])} disabled={sizeIndex === SIZES.length - 1} aria-label="Larger text">A+</button>
        </div>
      </div>

      <h1 className="chapter-title">{data.title}</h1>
      <p className="chapter-sub">{data.translation.name}</p>

      <div className={`scripture size-${size}`}>
        {data.verses.map((v) => (
          <span key={v.number} id={`v${v.number}`} className={`v${Number(highlight) === v.number ? " is-highlight" : ""}`}>
            <sup className="vnum">{v.number}</sup>
            {v.text}{" "}
          </span>
        ))}
      </div>

      <section className="card finish">
        {done?.best != null ? (
          <>
            <h2 className="finish-title">You finished this chapter</h2>
            <p>Your best quiz score is {done.best} out of {done.total}. Want to try for a better one?</p>
          </>
        ) : done ? (
          <>
            <h2 className="finish-title">Marked as read</h2>
            <p>Take the quiz to see how much you remember.</p>
          </>
        ) : (
          <>
            <h2 className="finish-title">Finished reading?</h2>
            <p>Answer {data.has_hand_written_quiz ? "a few questions about what happened and what it means" : "5 quick questions"} to help it stick.</p>
          </>
        )}
        <div className="finish-actions">
          <a className="btn btn-gold" href={href("quiz", data.book, String(data.chapter))}>
            {done?.best != null ? "Retake the quiz" : "Take the quiz"}
          </a>
          {!done && (
            <button type="button" className="btn btn-ghost" onClick={() => onMarkRead(data.book, data.chapter)}>
              Mark as read
            </button>
          )}
        </div>
      </section>

      <nav className="chapter-nav" aria-label="Chapters">
        {data.previous ? (
          <a className="chapter-step" href={chapterHref(data.previous.book, data.previous.chapter)}>
            <span className="chapter-step-label">Previous</span>
            {title(data.previous.book, data.previous.chapter)}
          </a>
        ) : <span />}
        {data.next && (
          <a className="chapter-step is-next" href={chapterHref(data.next.book, data.next.chapter)}>
            <span className="chapter-step-label">Next</span>
            {title(data.next.book, data.next.chapter)}
          </a>
        )}
      </nav>
    </div>
  );
}
