import type { InputHTMLAttributes, ReactNode } from 'react';
import type { Option } from '../lib/format';

export function Sel({
  label,
  value,
  options,
  onChange,
  wide = false,
}: {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  /** Takes the full row of a two-column form on phones, for options that would be cut off. */
  wide?: boolean;
}) {
  return (
    <label className={wide ? 'f wide' : 'f'}>
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

type InpProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
};

export function Inp({ label, value, onChange, className, ...rest }: InpProps) {
  return (
    <label className={className ? `f ${className}` : 'f'}>
      <span>{label}</span>
      <input {...rest} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function Area({
  label,
  value,
  onChange,
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return (
    <label className="f">
      <span>{label}</span>
      <textarea value={value} required={required} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** A row of buttons where exactly one is chosen. */
export function Seg<V extends string | number>({
  label,
  value,
  options,
  onChange,
  twoRows = false,
  bare = false,
}: {
  label: string;
  value: V;
  options: ReadonlyArray<readonly [V, string]>;
  onChange: (value: V) => void;
  twoRows?: boolean;
  /** Keeps the label for screen readers only, where the buttons explain themselves. */
  bare?: boolean;
}) {
  return (
    <div className="f">
      {!bare && <span>{label}</span>}
      <div className={twoRows ? 'seg two' : 'seg'} role="group" aria-label={label}>
        {options.map(([v, text]) => (
          <button key={v} type="button" className={v === value ? 'on' : ''} aria-pressed={v === value} onClick={() => onChange(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Tgl({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="tg">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
    </label>
  );
}
