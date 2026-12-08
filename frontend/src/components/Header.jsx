import Logo from "./Logo.jsx";

const TRANSLATIONS = [
  { id: "kjv", short: "KJV", name: "King James Version" },
  { id: "web", short: "WEB", name: "World English Bible" },
];

function TodayIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3v2M12 19v2M4.2 7l1.8 1M18 16l1.8 1M3 12h2M19 12h2M4.2 17l1.8-1M18 8l1.8-1" />
      <circle cx="12" cy="12" r="4" />
    </svg>
  );
}

function ReadIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 6.5C10 5 7.5 4.5 4 4.5v13c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2v-13c-3.5 0-6 .5-8 2z" />
      <path d="M12 6.5v13" />
    </svg>
  );
}

function PlansIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="5" width="16" height="15" rx="2.5" />
      <path d="M8 3v4M16 3v4M4 10h16M8.5 14.5l2 2 4-4" />
    </svg>
  );
}

function SavedIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
    </svg>
  );
}

const TABS = [
  { id: "today", label: "Today", href: "#/", Icon: TodayIcon },
  { id: "read", label: "Read", href: "#/read", Icon: ReadIcon },
  { id: "plans", label: "Plans", href: "#/plans", Icon: PlansIcon },
  { id: "saved", label: "Saved", href: "#/saved", Icon: SavedIcon },
];

function Tabs({ active, className }) {
  return (
    <nav className={className} aria-label="Main">
      {TABS.map(({ id, label, href, Icon }) => (
        <a key={id} href={href} className="tab" aria-current={active === id ? "page" : undefined}>
          <Icon />
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );
}

export function TabBar({ active }) {
  return <Tabs active={active} className="tabbar" />;
}

export default function Header({ active, translation, onTranslationChange }) {
  return (
    <header className="header">
      <a className="skip-link" href="#main">Skip to content</a>
      <a href="#/" className="header-home" aria-label="Abide home">
        <Logo />
      </a>
      <Tabs active={active} className="header-tabs" />
      <fieldset className="switch">
        <legend className="visually-hidden">Bible translation</legend>
        {TRANSLATIONS.map((t) => (
          <label key={t.id} className={translation === t.id ? "is-on" : undefined} title={t.name}>
            <input
              type="radio"
              name="translation"
              value={t.id}
              checked={translation === t.id}
              onChange={() => onTranslationChange(t.id)}
            />
            <span aria-hidden="true">{t.short}</span>
            <span className="visually-hidden">{t.name}</span>
          </label>
        ))}
      </fieldset>
    </header>
  );
}
