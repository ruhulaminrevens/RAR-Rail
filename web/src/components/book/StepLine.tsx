import { Icon } from '../Icon';

interface Props<K extends string> {
  steps: ReadonlyArray<readonly [key: K, name: string, note: string]>;
  at: number;
  /** Later steps open only when this one is complete. */
  open: boolean;
  onPick: (key: K) => void;
}

/** The booking as a railway line: one station for each step, and the train stands at the current one. */
export function StepLine<K extends string>({ steps, at, open, onPick }: Props<K>) {
  return (
    <ol className="stl" style={{ '--at': at, '--of': steps.length } as React.CSSProperties}>
      <li className="stl-t" aria-hidden="true">
        <i />
        <b>
          <Icon name="train" size={18} />
        </b>
      </li>
      {steps.map(([key, name, note], i) => (
        <li key={key} className={i === at ? 'on' : i < at ? 'ok' : ''}>
          <button type="button" aria-current={i === at ? 'step' : undefined} disabled={i > 0 && !open} onClick={() => onPick(key)}>
            <i>{i < at ? <Icon name="check" size={14} /> : ''}</i>
            <b>{name}</b>
            <small>{note}</small>
          </button>
        </li>
      ))}
    </ol>
  );
}
