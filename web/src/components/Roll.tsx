const DIGITS = Array.from({ length: 10 }, (_, n) => <b key={n}>{n}</b>);

/** Text whose digits roll to their new value. Everything that is not a digit stays plain. */
export function Roll({ text }: { text: string }) {
  return (
    <span className="rl">
      <span className="rl-t">{text}</span>
      <span aria-hidden="true">
        {[...text].map((c, i) =>
          /\d/.test(c) ? (
            <span key={text.length - i} className="rl-d" style={{ '--n': c } as React.CSSProperties}>
              <span>{DIGITS}</span>
            </span>
          ) : (
            <span key={text.length - i}>{c}</span>
          ),
        )}
      </span>
    </span>
  );
}
