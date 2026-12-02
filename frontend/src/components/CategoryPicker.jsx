export default function CategoryPicker({ categories, onPick, heading, headingLevel = "h2", type }) {
  const items = type ? categories.filter((c) => c.type === type) : categories;
  if (!items.length) return null;
  const Heading = headingLevel;
  const headingId = `picker-${type || "all"}-${heading.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <section className="picker" aria-labelledby={headingId}>
      <Heading id={headingId} className="picker-heading">{heading}</Heading>
      <ul className="chips">
        {items.map((c) => (
          <li key={c.id}>
            <button type="button" className="chip" onClick={() => onPick(c.id)}>
              <span className="chip-emoji" aria-hidden="true">{c.emoji}</span>
              {c.label}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
