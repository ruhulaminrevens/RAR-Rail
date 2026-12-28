import { useState, type FormEvent } from 'react';
import { answerRailQuery, type RailAssistantAnswer } from '../../../shared/nl-query';
import type { Lang } from '../i18n';

interface RailAssistantBarProps {
  lang: Lang;
  onJumpToSplit: (trainNumber: string, fromId: string, toId: string) => void;
  onJumpToCoach: (trainNumber: string) => void;
}

const EXAMPLE_QUERIES_BN = [
  'ঢাকা থেকে সান্তাহার ট্রেন',
  '৭০৫ এর CHA বগি কোথায়?',
  '৭৫৩ টিকিট কখন খুলবে?',
  'ঢাকা স্টেশন বোর্ড',
];

const EXAMPLE_QUERIES_EN = [
  'Dhaka to Santahar trains',
  'Where is coach CHA on 705?',
  'When do tickets open for 753?',
  'Dhaka station board',
];

export function RailAssistantBar({ lang, onJumpToSplit, onJumpToCoach }: RailAssistantBarProps) {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<RailAssistantAnswer | null>(null);

  function runQuery(text: string) {
    const clean = text.trim();
    if (!clean) return;
    setQuery(clean);
    setResult(answerRailQuery(clean));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    runQuery(query);
  }

  const examples = lang === 'bn' ? EXAMPLE_QUERIES_BN : EXAMPLE_QUERIES_EN;

  return (
    <section className="card" aria-label="Bangla and English Rail Assistant">
      <div className="card-header" style={{ marginBottom: '10px' }}>
        <div>
          <h2 className="section-title">
            ✨ {lang === 'bn' ? 'RAR Rail অ্যাসিস্ট্যান্ট (তাৎক্ষণিক অফলাইন উত্তর)' : 'RAR Rail Instant Assistant (Zero-Cost Offline)'}
          </h2>
          <p className="muted" style={{ margin: '2px 0 0' }}>
            {lang === 'bn'
              ? 'বাংলা বা ইংরেজিতে ট্রেন, বগি, ৭-দিনের টিকিট খোলার সময় বা স্টেশন বোর্ড জিজ্ঞাসা করুন।'
              : 'Ask in Bangla or English about routes, 7-day drop times, coach positions, or station boards.'}
          </p>
        </div>
        <span className="badge badge-info">Read-Only · RAR-AI Ready</span>
      </div>

      <form onSubmit={handleSubmit} className="row-actions" style={{ marginBottom: '10px' }}>
        <input
          className="input"
          style={{ flex: '1 1 240px' }}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={
            lang === 'bn'
              ? 'যেমন: শুক্রবার ঢাকা থেকে রাজশাহী ট্রেন কখন?'
              : 'e.g. Dhaka to Rajshahi trains Friday or coach CHA on 705'
          }
        />
        <button type="submit" className="btn btn-primary">
          {lang === 'bn' ? 'জিজ্ঞাসা করুন' : 'Ask'}
        </button>
      </form>

      <div className="row-actions" style={{ gap: '6px' }}>
        {examples.map((ex) => (
          <button key={ex} type="button" className="btn btn-sm" onClick={() => runQuery(ex)}>
            {ex}
          </button>
        ))}
      </div>

      {result && (
        <div className="card-subtle" style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ fontSize: '0.92rem', fontWeight: 500 }}>
            {lang === 'bn' ? result.answerBn : result.answerEn}
          </div>
          <div className="row-actions">
            {result.portalUrl && (
              <a href={result.portalUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
                ⚡ {lang === 'bn' ? 'অফিশিয়াল পোর্টাল' : 'Official Portal'}
              </a>
            )}
            {result.smsUri && (
              <a href={result.smsUri} className="btn btn-sm">
                📱 16318 SMS
              </a>
            )}
            {result.suggestedAction?.tab === 'split' &&
              result.suggestedAction.trainNumber &&
              result.suggestedAction.fromStationId &&
              result.suggestedAction.toStationId && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() =>
                    onJumpToSplit(
                      result.suggestedAction!.trainNumber!,
                      result.suggestedAction!.fromStationId!,
                      result.suggestedAction!.toStationId!,
                    )
                  }
                >
                  🧭 {lang === 'bn' ? 'স্প্লিট ম্যাট্রিক্স খুলুন' : 'Open Split Matrix'}
                </button>
              )}
            {result.suggestedAction?.tab === 'board' && result.suggestedAction.trainNumber && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onJumpToCoach(result.suggestedAction!.trainNumber!)}
              >
                🚃 {lang === 'bn' ? 'বগি ম্যাপ দেখুন' : 'View Coach Map'}
              </button>
            )}
            <span className="muted mono" style={{ marginLeft: 'auto', fontSize: '0.74rem' }}>
              {result.datasetRevision} · sameCoachVerified: false
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
