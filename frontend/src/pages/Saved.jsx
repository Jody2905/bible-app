import { VerseActions, parseRef } from "../components/VerseCard.jsx";
import { useProgress } from "../progress.js";
import { chapterHref } from "../router.js";

export default function Saved() {
  const { progress } = useProgress();
  const saved = progress.saved;

  return (
    <div className="page-saved">
      <h1 className="page-title">Saved verses</h1>
      {saved.length === 0 ? (
        <div className="card empty-card">
          <p className="lede">
            Tap <strong>Save</strong> on any verse, in your results or while reading a chapter, and it will be kept here so you can come back to it.
          </p>
          <a className="btn btn-gold" href="#/">Find verses for today</a>
        </div>
      ) : (
        <>
          <p className="lede">
            {saved.length} verse{saved.length === 1 ? "" : "s"} you've kept. They're saved in this browser.
          </p>
          <div className="verse-list">
            {saved.map((v) => {
              const ref = parseRef(v.reference);
              return (
                <article key={`${v.reference}-${v.translation}`} className="card verse">
                  <h2 className="verse-ref">
                    {v.reference} <span className="verse-translation">{v.translation.toUpperCase()}</span>
                  </h2>
                  <blockquote className="verse-text">{v.text}</blockquote>
                  <VerseActions
                    verse={v}
                    translation={v.translation}
                    extra={
                      ref && (
                        <a className="action action-link" href={chapterHref(ref.book, ref.chapter, ref.verse)}>
                          Read chapter
                        </a>
                      )
                    }
                  />
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
