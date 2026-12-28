/** The RAR AI helper. The full figure waves from the corner; the face alone is its portrait in the chat. */
export function Robot({ size, face }: { size: number; face?: boolean }) {
  return (
    <svg
      className="robot"
      viewBox={face ? '7 1 66 56' : '4 0 72 84'}
      width={size}
      height={face ? (size * 56) / 66 : (size * 84) / 72}
      aria-hidden="true"
    >
      {!face && (
        <>
          <ellipse cx="17" cy="62" rx="6.5" ry="10" transform="rotate(24 17 62)" fill="#dfe7f3" />
          <g className="wave">
            <ellipse cx="64" cy="55" rx="6.5" ry="11.5" transform="rotate(50 64 55)" fill="#eef3fa" />
          </g>
          <path d="M23 50h34v14a17 17 0 0 1-34 0z" fill="#eef3fa" />
          <path d="M32 58h16v5c0 5-4 8-8 10-4-2-8-5-8-10z" fill="#1fb5a0" />
        </>
      )}
      <path d="M20 17 17 5M60 17l3-12" stroke="#1fb5a0" strokeWidth="5" strokeLinecap="round" />
      <rect x="8" y="22" width="12" height="20" rx="6" fill="#c3cfe2" />
      <rect x="60" y="22" width="12" height="20" rx="6" fill="#c3cfe2" />
      <rect x="33" y="2" width="14" height="10" rx="4" fill="#dfe7f3" />
      <rect x="13" y="6" width="54" height="49" rx="24" fill="#fff" />
      <rect x="19" y="16" width="42" height="29" rx="14" fill="#0b57e3" stroke="#22c3ee" strokeWidth="2.5" />
      <path
        d="M26 30q4-7 8 0M46 30q4-7 8 0M34 36q6 6 12 0"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
