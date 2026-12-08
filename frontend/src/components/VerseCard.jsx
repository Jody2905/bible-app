import { useState } from "react";
import { useProgress } from "../progress.js";
import { chapterHref } from "../router.js";
import ShareImage from "./ShareImage.jsx";

// "Philippians 4:6-7" -> { book: "Philippians", chapter: 4, verse: 6 }
export function parseRef(reference) {
  const m = reference.match(/^(.+?)\s+(\d+):(\d+)/);
  if (!m) return null;
  return { book: m[1] === "Psalm" ? "Psalms" : m[1], chapter: Number(m[2]), verse: Number(m[3]) };
}

export function HeartIcon({ filled }) {
  return (
    <svg viewBox="0 0 24 24" className="action-icon" aria-hidden="true">
      <path
        d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"
        fill={filled ? "currentColor" : "none"}
      />
    </svg>
  );
}

export function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" className="action-icon" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="3" fill="none" />
      <path d="M4 16l4.5-4.5 3.5 3.5 2.5-2.5L20 18" fill="none" />
      <circle cx="15.5" cy="8.5" r="1.5" />
    </svg>
  );
}

/** Save / Share image / Copy, used on verse cards, saved verses and in the reader. */
export function VerseActions({ verse, translation, extra = null }) {
  const { isSaved, toggleSaved } = useProgress();
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState(false);
  const saved = isSaved(verse.reference, translation);
  const full = { reference: verse.reference, text: verse.text, translation };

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
    <div className="verse-actions">
      <button type="button" className={`action${saved ? " is-on" : ""}`} onClick={() => toggleSaved(full)} aria-pressed={saved}>
        <HeartIcon filled={saved} />
        {saved ? "Saved" : "Save"}
      </button>
      <button type="button" className="action" onClick={() => setSharing(true)}>
        <ShareIcon />
        Share image
      </button>
      <button type="button" className="action" onClick={copy} aria-live="polite">
        {copied ? "Copied" : "Copy"}
      </button>
      {extra}
      {sharing && <ShareImage verse={full} onClose={() => setSharing(false)} />}
    </div>
  );
}

export default function VerseCard({ verse, translation }) {
  const ref = parseRef(verse.reference);
  return (
    <article className="card verse">
      <h3 className="verse-ref">{verse.reference}</h3>
      <blockquote className="verse-text">{verse.text}</blockquote>
      {verse.note && <p className="verse-note">{verse.note}</p>}
      <VerseActions
        verse={verse}
        translation={translation}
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
}
