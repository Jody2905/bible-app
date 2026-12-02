import { useEffect, useRef, useState } from "react";
import CategoryPicker from "../components/CategoryPicker.jsx";
import VerseCard from "../components/VerseCard.jsx";

function Guidance({ guidance }) {
  return (
    <div className="guidance">
      <p className="guidance-intro">{guidance.intro}</p>
      <div className="verse-list">
        {guidance.verses.map((v) => (
          <VerseCard key={v.reference} verse={v} translation={guidance.translation.id} />
        ))}
      </div>
      <section className="card prayer" aria-label={`A prayer about ${guidance.category.label.toLowerCase()}`}>
        <h3 className="card-heading">A prayer you can pray</h3>
        <p className="prayer-text">{guidance.prayer}</p>
      </section>
    </div>
  );
}

export default function Results({ query, result, loading, error, categories, onPick, onRetry }) {
  const titleRef = useRef(null);
  const [tab, setTab] = useState(0);

  useEffect(() => setTab(0), [query]);
  useEffect(() => {
    if (result && !loading) titleRef.current?.focus();
  }, [result, loading]);

  const back = (
    <a className="back-link" href="#/">
      New question
    </a>
  );

  if (error) {
    return (
      <div className="page-results">
        {back}
        <div className="notice" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-ghost" onClick={onRetry}>Try again</button>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="page-results">
        {back}
        <p className="loading" role="status">Finding verses for you…</p>
      </div>
    );
  }

  if (result.crisis) {
    return (
      <div className="page-results">
        {back}
        <h1 className="page-title" tabIndex={-1} ref={titleRef}>You're not alone</h1>
        <p className="crisis-message">{result.crisis.message}</p>
        <blockquote className="card crisis-verse">
          <p>{result.crisis.verse.text}</p>
          <footer>{result.crisis.verse.reference}</footer>
        </blockquote>
      </div>
    );
  }

  if (!result.matched) {
    return (
      <div className="page-results">
        {back}
        <h1 className="page-title" tabIndex={-1} ref={titleRef}>Let's find the right verses</h1>
        <p className="lede">{result.message}</p>
        <div className="pickers">
          <CategoryPicker categories={categories} type="feeling" heading="Feelings" onPick={onPick} />
          <CategoryPicker categories={categories} type="topic" heading="Topics" onPick={onPick} />
        </div>
      </div>
    );
  }

  const matches = result.matches?.length ? result.matches : [result.guidance];
  const current = matches[Math.min(tab, matches.length - 1)];
  const alsoConsider = result.also_consider || [];

  return (
    <div className={`page-results${loading ? " is-refreshing" : ""}`} aria-busy={loading}>
      {back}

      {query.kind === "text" && <p className="you-wrote">“{query.text}”</p>}
      <h1 className="page-title" tabIndex={-1} ref={titleRef}>
        {matches.length > 1 ? "Here's what Scripture says" : (
          <>
            <span className="title-emoji" aria-hidden="true">{current.category.emoji}</span>
            {current.category.label}
          </>
        )}
      </h1>
      {result.summary && <p className="lede">{result.summary}</p>}

      {matches.length > 1 && (
        <div className="segmented" role="tablist" aria-label="What you mentioned">
          {matches.map((m, i) => (
            <button
              key={m.category.id}
              type="button"
              role="tab"
              id={`tab-${m.category.id}`}
              aria-selected={i === tab}
              aria-controls="guidance-panel"
              className="segment"
              onClick={() => setTab(i)}
            >
              <span aria-hidden="true">{m.category.emoji}</span> {m.category.label}
            </button>
          ))}
        </div>
      )}

      <div
        id="guidance-panel"
        role={matches.length > 1 ? "tabpanel" : undefined}
        aria-labelledby={matches.length > 1 ? `tab-${current.category.id}` : undefined}
        key={current.category.id}
        className="panel"
      >
        <Guidance guidance={current} />
        {tab + 1 < matches.length && (
          <button
            type="button"
            className="btn btn-ghost next-match"
            onClick={() => {
              setTab(tab + 1);
              document.getElementById("guidance-panel")?.scrollIntoView({ block: "start" });
            }}
          >
            Next: {matches[tab + 1].category.emoji} {matches[tab + 1].category.label}
          </button>
        )}
      </div>

      {alsoConsider.length > 0 && (
        <CategoryPicker categories={alsoConsider} heading="This might fit too" onPick={onPick} />
      )}

      <p className="fineprint">Verses from the {current.translation.name}.</p>
    </div>
  );
}
