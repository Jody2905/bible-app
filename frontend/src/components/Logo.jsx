// The Abide mark: a cross whose right arm grows a vine and leaf (John 15:4-5).
export function LogoMark({ size = 36, className = "" }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <linearGradient id="abide-tile" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#22335a" />
          <stop offset="1" stopColor="#111c33" />
        </linearGradient>
        <linearGradient id="abide-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f0d79e" />
          <stop offset="1" stopColor="#c99a4a" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#abide-tile)" />
      <rect x="0.5" y="0.5" width="39" height="39" rx="10.5" fill="none" stroke="#d8b46a" strokeOpacity="0.35" />
      {/* cross */}
      <rect x="17.6" y="7" width="4.8" height="26" rx="2.4" fill="url(#abide-gold)" />
      <rect x="10" y="13" width="20" height="4.6" rx="2.3" fill="url(#abide-gold)" />
      {/* vine curling from the base up to the right arm, ending in a leaf */}
      <path d="M22.4 29c4.6-.8 6.8-5 4.2-11.2" fill="none" stroke="#a9c99a" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M25.6 12.9c-.2-3.3 1.9-5.4 5.4-5.6.1 3.4-1.9 5.4-5.4 5.6z" fill="#a9c99a" />
      <path d="M27.3 23.6c1.9-.9 3.6-.4 4.6 1.2-1.8.8-3.5.4-4.6-1.2z" fill="#a9c99a" />
    </svg>
  );
}

export default function Logo() {
  return (
    <span className="logo">
      <LogoMark />
      <span className="logo-word">Abide</span>
    </span>
  );
}
