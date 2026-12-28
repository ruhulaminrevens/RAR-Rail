import { useId, useMemo, useRef, useState } from 'react';
import { searchOptions } from '../../../shared/search';
import type { Option } from '../lib/format';
import { remember, toggleFavourite, useFavourites, useRecent, type PickKind } from '../lib/trains';
import { useUi } from '../lib/ui';
import { Icon } from './Icon';

const SUGGESTED = 4;

/** A train's star. Marked trains are listed first wherever a train is chosen. */
export function Star({ number }: { number: string }) {
  const { T } = useUi();
  const on = useFavourites().includes(number);
  return (
    <button
      type="button"
      className={on ? 'star on' : 'star'}
      aria-pressed={on}
      aria-label={T(`${number} পছন্দের তালিকায়`, `${number} in favourites`)}
      onClick={() => toggleFavourite(number)}
    >
      <Icon name="star" size={20} />
    </button>
  );
}

/** A field that opens a searchable list. For long lists (trains, stations) and coaches that may not be on our list. */
export function Pick({
  label,
  value,
  options,
  onChange,
  placeholder,
  allowOther = false,
  wide = false,
  bare = false,
  kind,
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
  /** Keeps the label for screen readers only, where the place already says what it is. */
  bare?: boolean;
  /** Remembers the last choices and suggests them; trains can also be marked as favourites. */
  kind?: PickKind;
}) {
  const { T } = useUi();
  const favourites = useFavourites();
  const recent = useRecent(kind ?? 'train');
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const chosen = options.find((o) => o.value === value);

  const byValue = useMemo(() => new Map(options.map((o) => [o.value, o])), [options]);
  const found = useMemo(() => searchOptions(options, query), [options, query]);
  const searching = query.trim() !== '';
  const marked = kind === 'train' ? favourites.flatMap((v) => byValue.get(v) ?? []) : [];
  const suggested = kind ? recent.flatMap((v) => (v === value ? [] : (byValue.get(v) ?? []))).slice(0, SUGGESTED) : [];
  const other = query.trim().toUpperCase();
  const offerOther = allowOther && other.length > 0 && other.length <= 8 && !options.some((o) => o.value === other);

  function show() {
    setQuery('');
    setOpen(true);
    dialogRef.current?.showModal();
  }

  function choose(next: string) {
    dialogRef.current?.close();
    if (kind) remember(kind, next);
    if (next !== value) onChange(next);
  }

  const row = (o: Option) => (
    <li key={o.value} className={kind === 'train' ? 'has-star' : undefined}>
      <button type="button" className={o.value === value ? 'on' : ''} aria-pressed={o.value === value} onClick={() => choose(o.value)}>
        <span className="gr">
          {o.label}
          {o.note && <small>{o.note}</small>}
        </span>
        {o.value === value && <Icon name="check" size={18} />}
      </button>
      {kind === 'train' && <Star number={o.value} />}
    </li>
  );

  return (
    <div className={wide ? 'f wide' : 'f'}>
      <span id={`${id}-l`} className={bare ? 'vh' : undefined}>
        {label}
      </span>
      <button type="button" className="pick" aria-haspopup="dialog" aria-labelledby={`${id}-l ${id}-v`} onClick={show}>
        <Icon name="search" size={18} />
        <span id={`${id}-v`} className={value ? 'gr' : 'gr mu'}>
          {(kind === 'station' ? chosen?.label.split(' · ')[0] : chosen?.label) ?? (value || placeholder)}
        </span>
      </button>
      {suggested.length > 0 && kind === 'train' && (
        <div className="hints" role="group" aria-label={T('সাম্প্রতিক ট্রেন', 'Recent trains')}>
          <Icon name="history" size={15} />
          {suggested.map((o) => (
            <button key={o.value} type="button" onClick={() => choose(o.value)}>
              {o.label.replace(/ · /, ' ').replace(/ (এক্সপ্রেস|Express)$/, '')}
            </button>
          ))}
        </div>
      )}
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
              placeholder={
                allowOther
                  ? T('খুঁজুন বা নিজে লিখুন', 'Search or type your own')
                  : kind === 'train'
                    ? T('ট্রেনের নাম, নম্বর বা স্টেশন', 'Train name, number or station')
                    : T('বাংলা বা English নাম লিখুন', 'Type a name in Bangla or English')
              }
            />
            <ul>
              {!searching && suggested.length > 0 && (
                <>
                  <li className="sec">{T('সাম্প্রতিক', 'Recent')}</li>
                  <li className="hints big">
                    {suggested.map((o) => (
                      <button key={o.value} type="button" onClick={() => choose(o.value)}>
                        {o.label.split(' · ').slice(0, kind === 'train' ? 2 : 1).join(' ')}
                      </button>
                    ))}
                  </li>
                </>
              )}
              {!searching && marked.length > 0 && (
                <>
                  <li className="sec">{T('পছন্দের ট্রেন', 'Favourite trains')}</li>
                  {marked.map(row)}
                </>
              )}
              {!searching && kind && (
                <li className="sec">
                  {kind === 'train' ? T(`সব ট্রেন (${options.length})`, `All trains (${options.length})`) : T(`স্টেশন (${options.length})`, `Stations (${options.length})`)}
                </li>
              )}
              {(searching ? found : options.filter((o) => !marked.includes(o))).map(row)}
              {offerOther && (
                <li>
                  <button type="button" onClick={() => choose(other)}>
                    <Icon name="plus" size={18} />
                    <span className="gr">{T(`“${other}” ব্যবহার করুন`, `Use “${other}”`)}</span>
                  </button>
                </li>
              )}
              {found.length === 0 && !offerOther && <li className="mu">{T('কিছু পাওয়া যায়নি। বানান একটু বদলে দেখুন।', 'Nothing found. Try another spelling.')}</li>}
            </ul>
          </div>
        )}
      </dialog>
    </div>
  );
}
