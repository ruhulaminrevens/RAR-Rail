import { useState } from 'react';
import { normalizeBengaliDigits } from '../../../shared/nl-query';
import type { RouteNotice } from '../../../shared/types';
import { useUi } from '../lib/ui';
import { Icon } from './Icon';

const FALLBACK_NOTICE: RouteNotice = {
  id: 'local-jan-2027-rule',
  titleBn: '1 জানুয়ারি 2027 থেকে 7 দিন আগে টিকিট',
  titleEn: 'From 1 January 2027 tickets open 7 days ahead',
  bodyBn: 'আন্তঃনগর ট্রেনের অগ্রিম টিকিট 10 দিনের বদলে 7 দিন আগে, সকাল 8টায় খুলবে। স্ট্যান্ডিং টিকিটে কোচ নম্বর থাকবে।',
  bodyEn: 'Intercity advance tickets open 7 days ahead instead of 10, at 8 AM. Standing tickets will show a coach number.',
  severity: 'warning',
  active: true,
  createdAt: '2026-12-27T00:00:00.000Z',
};

const TONE = { info: 'note', warning: 'note a', critical: 'note r' } as const;

export function NoticeBanner({ notices }: { notices: RouteNotice[] }) {
  const { T } = useUi();
  const [hidden, setHidden] = useState<string[]>([]);
  const list = (notices.length > 0 ? notices : [FALLBACK_NOTICE]).filter((n) => !hidden.includes(n.id));
  return (
    <>
      {list.map((notice) => (
        <div key={notice.id} className={TONE[notice.severity]} role={notice.severity === 'critical' ? 'alert' : 'status'}>
          <Icon name={notice.severity === 'info' ? 'info' : 'alert'} />
          <div className="gr">
            <b>{T(normalizeBengaliDigits(notice.titleBn), normalizeBengaliDigits(notice.titleEn))}</b>
            <div className="note-t">{T(normalizeBengaliDigits(notice.bodyBn), normalizeBengaliDigits(notice.bodyEn))}</div>
            {notice.sourceUrl && (
              <a href={notice.sourceUrl} target="_blank" rel="noopener noreferrer">
                {T('railway.gov.bd-এ মূল নোটিশ', 'Original on railway.gov.bd')}
              </a>
            )}
          </div>
          <button
            type="button"
            className="b3"
            onClick={() => setHidden((prev) => [...prev, notice.id])}
            aria-label={T('নোটিশ বন্ধ করুন', 'Hide notice')}
          >
            <Icon name="x" />
          </button>
        </div>
      ))}
    </>
  );
}
