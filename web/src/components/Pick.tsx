import { useId, useMemo, useRef, useState } from 'react';
import type { Option } from '../lib/format';
import { useUi } from '../lib/ui';
import { Icon } from './Icon';

/** Search matches the start of words, so "DHA" does not find SNIGDHA. */
const fold = (text: string) =>
  text
    .toLowerCase()
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/[-_()·→,]+/g, ' ');

/** A field that opens a searchable list. For long lists (trains, stations) and coaches that may not be on our list. */
export function Pick({
  label,
  value,
  options,
  onChange,
  placeholder,
  allowOther = false,
  wide = false,
}: {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  /** Shown while nothing is chosen. */
  placeholder: string;
  /** Lets a short code that is not in the list be used as typed. */
  allowOther?: boolean;
  wide?: boolean;
}) {
  const { T } = useUi();
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const chosen = options.find((o) => o.value === value);

  const found = useMemo(() => {
    const words = fold(query).split(/\s+/).filter(Boolean);
    const hits = options.filter((o) => {
      const text = fold(` ${o.label} ${o.note ?? ''} ${o.search ?? ''}`);
      return words.every((w) => text.includes(` ${w}`));
    });
    // A typed coach code or train number comes first, so "CHA" gives coach CHA and not a "Chair" coach
    const exact = (o: Option) => fold(o.value).trim() === words.join(' ');
    return [...hits.filter(exact), ...hits.filter((o) => !exact(o))];
  }, [options, query]);
  const other = query.trim().toUpperCase();
  const offerOther = allowOther && other.length > 0 && other.length <= 8 && !options.some((o) => o.value === other);

  function show() {
    setQuery('');
    setOpen(true);
    dialogRef.current?.showModal();
  }

  function choose(next: string) {
    dialogRef.current?.close();
    if (next !== value) onChange(next);
  }

  return (
    <div className={wide ? 'f wide' : 'f'}>
      <span id={`${id}-l`}>{label}</span>
      <button type="button" className="pick" aria-haspopup="dialog" aria-labelledby={`${id}-l ${id}-v`} onClick={show}>
        <span id={`${id}-v`} className={value ? 'gr' : 'gr mu'}>
          {chosen?.label ?? (value || placeholder)}
        </span>
        <Icon name="search" size={18} />
      </button>
      <dialog
        ref={dialogRef}
        className="sheet"
        aria-labelledby={`${id}-l`}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        {open && (
          <div className="sheet-in">
            <div className="row">
              <h2 className="gr">{label}</h2>
              <button type="button" className="ib" onClick={() => dialogRef.current?.close()} aria-label={T('বন্ধ করুন', 'Close')}>
                <Icon name="x" />
              </button>
            </div>
            <input
              className="in"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                // Enter takes the first match, and must not submit the form around this field
                e.preventDefault();
                if (query.trim() && found.length) choose(found[0].value);
                else if (offerOther) choose(other);
              }}
              aria-label={T('খুঁজুন', 'Search')}
              placeholder={allowOther ? T('খুঁজুন বা নিজে লিখুন', 'Search or type your own') : T('নাম বা নম্বর লিখে খুঁজুন', 'Search by name or number')}
            />
            <ul>
              {found.map((o) => (
                <li key={o.value}>
                  <button type="button" className={o.value === value ? 'on' : ''} aria-pressed={o.value === value} onClick={() => choose(o.value)}>
                    <span className="gr">
                      {o.label}
                      {o.note && <small>{o.note}</small>}
                    </span>
                    {o.value === value && <Icon name="check" size={18} />}
                  </button>
                </li>
              ))}
              {offerOther && (
                <li>
                  <button type="button" onClick={() => choose(other)}>
                    <Icon name="plus" size={18} />
                    <span className="gr">{T(`“${other}” ব্যবহার করুন`, `Use “${other}”`)}</span>
                  </button>
                </li>
              )}
              {found.length === 0 && !offerOther && <li className="mu">{T('কিছু পাওয়া যায়নি।', 'Nothing found.')}</li>}
            </ul>
          </div>
        )}
      </dialog>
    </div>
  );
}
