// Small spot illustrations share the same ink, paper and lacquer as the lesson cover.
const illustrations = [
  <g key="words">
    <rect x="10" y="9" width="32" height="38" rx="4" fill="#f59683" transform="rotate(-14 26 28)" />
    <g transform="rotate(9 33 30)">
      <rect x="17" y="11" width="32" height="38" rx="4" fill="#fff8e8" />
      <circle cx="22" cy="16" r="1.5" fill="currentColor" stroke="none" />
      <path
        d="M26 24q6 1 14-2m-8-3q-3 12 1 20m5-13c-2 10-13 19-14 12-2-8 17-16 18-5q1 6-6 8"
        stroke="#c2344a"
        strokeWidth="2.4"
      />
    </g>
  </g>,
  <g key="book">
    <path d="M5 15 26 17 49 14v31q-9-1-22 3-10-4-22-3Z" fill="#84aecf" />
    <path d="M8 11q10-2 19 4 10-6 19-4v30q-10-1-19 4-10-5-19-4Z" fill="#fff9e9" />
    <path d="M27 15v30M13 20l8 2m-8 5 8 2m-8 5 5 1m14-5 9-3m-9 9 9-3" strokeWidth="1.8" />
    <path d="M34 12q5-2 7-1v12l-3-2-4 4Z" fill="#ed735e" />
  </g>,
  <g key="audio">
    <path d="M8 32C2 2 50-4 48 31h-5C44 4 9 9 13 32Z" fill="#97b6d4" />
    <path d="M10 28q-7 1-4 11t12 6l-4-18Zm36 0q7 1 4 11t-12 6l4-18Z" fill="#f5bc73" />
    <rect x="12" y="25" width="7" height="22" rx="3" transform="rotate(-13 16 36)" fill="#ffedd9" />
    <rect x="37" y="25" width="7" height="22" rx="3" transform="rotate(13 40 36)" fill="#ffedd9" />
    <path d="M24 32v5m4-9v13m4-11v8" stroke="#d6535d" />
  </g>,
  <g key="quiz">
    <g transform="rotate(-7 25 27)">
      <rect x="9" y="8" width="31" height="39" rx="4" fill="#fffae9" />
      <rect x="17" y="5" width="14" height="7" rx="2" fill="#99bfd5" />
      <path d="m15 21 3 3 5-6m-8 15 3 3 5-6" stroke="#d6535d" strokeWidth="2.4" />
      <path d="M27 21h7m-7 12h4" />
    </g>
    <path d="m34 37 12-18 6 4-12 18-8 5Z" fill="#f8bb70" />
    <path d="m46 19 2-3q2-2 5 0t1 4l-2 3Z" fill="#ec7667" />
    <path d="m34 37 6 4-8 5Z" fill="#fff9e9" />
  </g>,
  <g key="stats">
    <rect x="7" y="9" width="42" height="38" rx="6" fill="#fff9e9" />
    <rect x="14" y="29" width="7" height="12" rx="2" fill="#97b6d4" />
    <rect x="24.5" y="23" width="7" height="18" rx="2" fill="#f5bc73" />
    <rect x="35" y="16" width="7" height="25" rx="2" fill="#ed735e" />
    <path d="M13 24l11-6 8 3 9-8" stroke="#c2344a" strokeWidth="2.2" />
    <path d="M36 13h5v5" stroke="#c2344a" strokeWidth="2.2" />
    <path d="M12 41h32" strokeWidth="1.9" />
  </g>,
];

export function ShortcutArt({ index }: { index: number }) {
  return (
    <svg
      className="shortcut-art"
      aria-hidden="true"
      viewBox="0 0 56 56"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {illustrations[index]}
    </svg>
  );
}
