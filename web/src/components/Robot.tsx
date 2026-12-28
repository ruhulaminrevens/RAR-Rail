import { useId } from 'react';

/**
 * The RAR AI helper: the same drawing, colours and movement as the bot in the Nabiad app (its "smile" face).
 * The full figure waves from the corner; the face alone is its portrait in the chat.
 */
export function Robot({ size, face }: { size: number; face?: boolean }) {
  const id = useId();
  const shell = `url(#${id}s)`;
  return (
    <svg
      className="robot"
      viewBox={face ? '0 2 100 70' : '0 0 100 110'}
      width={size}
      height={face ? size * 0.7 : size * 1.1}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2=".6" y2="1">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#c3cbe6" />
        </linearGradient>
        <linearGradient id={`${id}v`} x1="0" y1="0" x2="0" y2="1">
          <stop style={{ stopColor: 'var(--bot1, #1a2fa8)' }} />
          <stop offset="1" style={{ stopColor: 'var(--bot2, #3f6bff)' }} />
        </linearGradient>
      </defs>
      <g className="bob">
        <path d="M17 27 21 7q4-2 5 1l1 21zM83 27 79 7q-4-2-5 1l-1 21z" fill="#15a3af" />
        <rect x="5" y="27" width="18" height="24" rx="9" fill="#b4bddb" />
        <rect x="77" y="27" width="18" height="24" rx="9" fill="#b4bddb" />
        {!face && (
          <>
            <path d="M27 70Q10 72 10 88q0 8 7 6 9-4 14-14z" fill={shell} />
            <path d="M27 64h46q3 24-9 36-14 10-28 0-12-12-9-36z" fill={shell} />
            <path d="M38 78h24q2 13-12 17-14-4-12-17z" fill="#15a3af" />
          </>
        )}
        <rect x="41" y="4" width="18" height="12" rx="5" fill="#e6eaf7" />
        <rect x="13" y="9" width="74" height="60" rx="29" fill={shell} />
        <rect x="21" y="19" width="58" height="40" rx="19" fill={`url(#${id}v)`} stroke="#5ce1f0" strokeWidth="2" />
        <path d="M52 22h9q13 1 15 13-14 1-24-13z" fill="#fff" opacity=".16" />
        <g fill="none" stroke="#e9fdff" strokeLinecap="round" strokeLinejoin="round">
          <path className="eyes" d="M32 38q5-7 10 0M58 38q5-7 10 0" strokeWidth="4.5" />
          <path d="M43 48q7 6 14 0" strokeWidth="3.5" />
        </g>
        {!face && (
          <path className="wave" d="M71 84q18 0 25-15 2-9-6-9-11 2-20 13z" fill={shell} stroke="#aeb8da" strokeWidth=".8" />
        )}
      </g>
    </svg>
  );
}
