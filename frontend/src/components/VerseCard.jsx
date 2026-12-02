import { useState } from "react";
import { chapterHref } from "../router.js";

// "Philippians 4:6-7" -> { book: "Philippians", chapter: 4, verse: 6 }
function parseRef(reference) {
  const m = reference.match(/^(.+?)\s+(\d+):(\d+)/);
  if (!m) return null;
  return { book: m[1] === "Psalm" ? "Psalms" : m[1], chapter: Number(m[2]), verse: Number(m[3]) };
}

export default function VerseCard({ verse, translation }) {
  const [copied, setCopied] = useState(false);
  const ref = parseRef(verse.reference);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`“${verse.text}” ${verse.reference} (${translation.toUpperCase()})`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <article className="card verse">
      <h3 className="verse-ref">{verse.reference}</h3>
      <blockquote className="verse-text">{verse.text}</blockquote>
      {verse.note && <p className="verse-note">{verse.note}</p>}
      <div className="verse-actions">
        {ref && (
          <a className="text-button" href={chapterHref(ref.book, ref.chapter, ref.verse)}>
            Read the whole chapter
          </a>
        )}
        <button type="button" className="text-button" onClick={copy} aria-live="polite">
          {copied ? "Copied" : "Copy verse"}
        </button>
      </div>
    </article>
  );
}
