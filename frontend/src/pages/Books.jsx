import { useMemo, useState } from "react";
import { chapterKey } from "../progress.js";
import { chapterHref, href } from "../router.js";

const display = (name) => (name === "Psalms" ? "Psalms" : name);

export function BookList({ books, progress }) {
  const [testament, setTestament] = useState("new");
  const [filter, setFilter] = useState("");

  const shown = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return books.filter((b) => (f ? b.name.toLowerCase().includes(f) : b.testament === testament));
  }, [books, testament, filter]);

  const doneIn = (b) =>
    Array.from({ length: b.chapters }, (_, i) => progress.chapters[chapterKey(b.name, i + 1)]?.done).filter(Boolean).length;

  return (
    <div className="page-books">
      <h1 className="page-title">Read the Bible</h1>
      <p className="lede">Choose a book, read a chapter, then test yourself with a short quiz.</p>

      <div className="books-controls">
        <div className="segmented" role="group" aria-label="Testament">
          <button type="button" className="segment" aria-pressed={testament === "old" && !filter} onClick={() => { setTestament("old"); setFilter(""); }}>
            Old Testament
          </button>
          <button type="button" className="segment" aria-pressed={testament === "new" && !filter} onClick={() => { setTestament("new"); setFilter(""); }}>
            New Testament
          </button>
        </div>
        <label className="search">
          <span className="visually-hidden">Find a book</span>
          <input type="search" placeholder="Find a book" value={filter} onChange={(e) => setFilter(e.target.value)} />
        </label>
      </div>

      {shown.length === 0 ? (
        <p className="empty">No book matches “{filter}”. Check the spelling, or clear the search to see every book.</p>
      ) : (
        <ul className="book-grid">
          {shown.map((b) => {
            const done = doneIn(b);
            return (
              <li key={b.name}>
                <a className="book" href={href("read", b.name)}>
                  <span className="book-name">{display(b.name)}</span>
                  <span className="book-meta">
                    {b.chapters} chapter{b.chapters === 1 ? "" : "s"}
                    {done > 0 && <span className="book-done">, {done} done</span>}
                  </span>
                  {done > 0 && (
                    <span className="book-bar" aria-hidden="true">
                      <span style={{ width: `${(done / b.chapters) * 100}%` }} />
                    </span>
                  )}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function ChapterPicker({ book, progress }) {
  if (!book) return <p className="loading">Loading…</p>;
  return (
    <div className="page-books">
      <a className="back-link" href="#/read">All books</a>
      <h1 className="page-title">{display(book.name)}</h1>
      <p className="lede">Pick a chapter. Chapters you've finished are marked in gold.</p>
      <ol className="chapter-grid">
        {Array.from({ length: book.chapters }, (_, i) => i + 1).map((n) => {
          const done = progress.chapters[chapterKey(book.name, n)]?.done;
          return (
            <li key={n}>
              <a className={`chapter-num${done ? " is-done" : ""}`} href={chapterHref(book.name, n)} aria-label={`Chapter ${n}${done ? ", finished" : ""}`}>
                {n}
              </a>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
