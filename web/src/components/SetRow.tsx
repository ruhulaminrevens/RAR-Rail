import type { ReactNode } from 'react';

/** One setting: what it is on the left, its control on the right. */
export function SetRow({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="set">
      <div className="gr">
        <b>{title}</b>
        {hint && <div className="mu sm">{hint}</div>}
      </div>
      <div className="set-c">{children}</div>
    </div>
  );
}
