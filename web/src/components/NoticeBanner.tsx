import type { RouteNotice } from '../../../shared/types';
import type { Lang } from '../i18n';

const FALLBACK_NOTICE: RouteNotice = {
  id: 'local-jan-2027-rule',
  titleBn: 'নতুন নিয়ম (১ জানুয়ারি ২০২৭): অগ্রিম টিকিট ৭ দিন আগে ও স্ট্যান্ডিং টিকিটে কোচ নম্বর',
  titleEn: 'New BR Rule (Jan 1, 2027): 7-Day Advance Booking & Coach-Numbered Standing Tickets',
  bodyBn:
    '১ জানুয়ারি ২০২৭ থেকে আন্তঃনগর ট্রেনের অগ্রিম টিকিট ১০ দিনের বদলে ৭ দিন আগে পাওয়া যাবে। পাশাপাশি স্ট্যান্ডিং টিকিটে নির্দিষ্ট কোচ নম্বর থাকবে।',
  bodyEn:
    'Starting Jan 1, 2027, intercity advance tickets open 7 days ahead (down from 10), and standing tickets include designated coach numbers.',
  severity: 'warning',
  active: true,
  createdAt: '2026-12-27T00:00:00.000Z',
};

export function NoticeBanner({ notices, lang }: { notices: RouteNotice[]; lang: Lang }) {
  const list = notices.length > 0 ? notices : [FALLBACK_NOTICE];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {list.map((notice) => (
        <div
          key={notice.id}
          className={`notice-banner notice-${notice.severity}`}
          role={notice.severity === 'critical' ? 'alert' : 'status'}
        >
          <span>{notice.severity === 'critical' ? '🚨' : notice.severity === 'info' ? 'ℹ️' : '⚠️'}</span>
          <div>
            <strong>{lang === 'bn' ? notice.titleBn : notice.titleEn}</strong>
            <div className="muted" style={{ marginTop: '2px' }}>
              {lang === 'bn' ? notice.bodyBn : notice.bodyEn}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
