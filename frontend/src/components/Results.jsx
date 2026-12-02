import { useEffect, useRef, useState } from "react";
import CategoryPicker from "./CategoryPicker.jsx";

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked; nothing useful to show */
    }
  };
  return (
    <button type="button" className="copy-button" onClick={copy} aria-live="polite">
      {copied ? "Copied" : "Copy verse"}
    </button>
  );
}

function Verse({ verse, translation }) {
  const shareText = `“${verse.text}” ${verse.reference} (${translation.toUpperCase()})`;
  return (
    <article className="verse">
      <h3 className="verse-ref">{verse.reference}</h3>
      <div className="verse-body">
        <blockquote className="verse-text">
          <p>{verse.text}</p>
        </blockquote>
        {verse.note && <p className="verse-note">{verse.note}</p>}
        <CopyButton text={shareText} />
      </div>
    </article>
  );
}

function Crisis({ crisis, titleRef }) {
  return (
    <section className="crisis" aria-labelledby="crisis-heading">
      <h1 id="crisis-heading" className="result-title" tabIndex={-1} ref={titleRef}>You're not alone</h1>
      <p className="crisis-message">{crisis.message}</p>
      <blockquote className="crisis-verse">
        <p>{crisis.verse.text}</p>
        <footer>{crisis.verse.reference}</footer>
      </blockquote>
    </section>
  );
}

export default function Results({ query, result, loading, error, categories, onPick, onRetry, onStartOver }) {
  const titleRef = useRef(null);

  // Move focus to the new heading so keyboard and screen-reader users land on the result.
  useEffect(() => {
    if (result && !loading) titleRef.current?.focus();
  }, [result, loading]);

  const startOverButton = (
    <button type="button" className="back-button" onClick={onStartOver}>
      Start over
    </button>
  );

  if (error) {
    return (
      <div className="result">
        {startOverButton}
        <div className="notice" role="alert">
          <p>{error}</p>
          <button type="button" className="button-secondary" onClick={onRetry}>Try again</button>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="result">
        {startOverButton}
        <p className="loading" role="status">Finding verses for you…</p>
      </div>
    );
  }

  if (result.crisis) {
    return (
      <div className="result">
        {startOverButton}
        <Crisis crisis={result.crisis} titleRef={titleRef} />
      </div>
    );
  }

  if (!result.matched) {
    return (
      <div className="result">
        {startOverButton}
        <h1 className="result-title" tabIndex={-1} ref={titleRef}>Let's find the right verses</h1>
        <p className="result-intro">{result.message}</p>
        <CategoryPicker categories={categories} type="feeling" heading="Feelings" onPick={onPick} />
        <CategoryPicker categories={categories} type="topic" heading="Topics" onPick={onPick} />
      </div>
    );
  }

  const { guidance, also_consider: alsoConsider = [] } = result;
  return (
    <div className={`result${loading ? " is-refreshing" : ""}`} aria-busy={loading}>
      {startOverButton}

      <header className="result-header">
        {query.kind === "text" && <p className="you-wrote">You wrote “{query.text}”</p>}
        <h1 className="result-title" tabIndex={-1} ref={titleRef}>
          <span className="result-emoji" aria-hidden="true">{guidance.category.emoji}</span>
          {guidance.category.label}
        </h1>
        <p className="result-intro">{guidance.intro}</p>
      </header>

      <section aria-label={`Verses from the ${guidance.translation.name}`} className="verses">
        {guidance.verses.map((v) => (
          <Verse key={v.reference} verse={v} translation={guidance.translation.id} />
        ))}
      </section>

      <section className="prayer" aria-labelledby="prayer-heading">
        <h2 id="prayer-heading" className="prayer-heading">A prayer you can pray</h2>
        <p className="prayer-text">{guidance.prayer}</p>
      </section>

      {alsoConsider.length > 0 && (
        <CategoryPicker categories={alsoConsider} heading="This might fit too" onPick={onPick} />
      )}

      <p className="translation-credit">Verses shown in the {guidance.translation.name}.</p>
    </div>
  );
}
