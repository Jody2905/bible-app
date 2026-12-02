const OPTIONS = [
  { id: "kjv", short: "KJV", name: "King James Version" },
  { id: "web", short: "WEB", name: "World English Bible" },
];

export default function Header({ translation, onTranslationChange, onHome }) {
  return (
    <header className="header">
      <a className="skip-link" href="#main">Skip to content</a>
      <button type="button" className="wordmark" onClick={onHome} aria-label="Lamp, back to start">
        <svg className="wordmark-flame" viewBox="6 2 20 24" aria-hidden="true">
          <path d="M16 3c3.4 4.4 5.6 7.2 5.6 10.6a5.6 5.6 0 0 1-11.2 0C10.4 10.2 12.6 7.4 16 3z" />
        </svg>
        Lamp
      </button>

      <fieldset className="translation-switch">
        <legend className="visually-hidden">Bible translation</legend>
        {OPTIONS.map((o) => (
          <label key={o.id} className={translation === o.id ? "is-active" : undefined} title={o.name}>
            <input
              type="radio"
              name="translation"
              value={o.id}
              checked={translation === o.id}
              onChange={() => onTranslationChange(o.id)}
            />
            <span aria-hidden="true">{o.short}</span>
            <span className="visually-hidden">{o.name}</span>
          </label>
        ))}
      </fieldset>
    </header>
  );
}
