import { useEffect, useState, type FormEvent } from 'react';
import { BD_TRAIN_TRACKING_PLAY_URL, buildOfficial16318SmsUri } from '../../../../shared/booking-window';
import { TRAIN_BY_NUMBER } from '../../../../shared/br-data';
import type { FamilyCheckin, TrainDefinition } from '../../../../shared/types';
import { api } from '../../lib/api';
import { errorText, shareOnWhatsApp, stationName, stopOptions, timeAgo, trainLabel, trainOptions } from '../../lib/format';
import { loadLastTrain } from '../../lib/storage';
import { useUi } from '../../lib/ui';
import { Inp, Seg, Sel } from '../fields';
import { Icon } from '../Icon';
import { Pick } from '../Pick';

/** Telling the family by hand where one is, for a phone without a location, and the latest such messages. */
export function FamilyCheckins() {
  const { lang, T, online, say, trip } = useUi();
  const [checkins, setCheckins] = useState<FamilyCheckin[]>([]);
  const [rideTrain, setRideTrain] = useState(loadLastTrain);
  const rideDefinition: TrainDefinition | undefined = TRAIN_BY_NUMBER[rideTrain];
  const [rideStation, setRideStation] = useState(rideDefinition?.stops[0].stationId ?? '');
  const [delay, setDelay] = useState(0);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const delayText = delay > 0 ? T(`${delay} মিনিট দেরি`, `${delay} min late`) : T('সময়মতো', 'on time');

  useEffect(() => {
    if (!online) return;
    api
      .getCheckins()
      .then((res) => setCheckins(res.checkins))
      .catch(() => {});
  }, [online]);

  function changeRide(number: string) {
    setRideTrain(number);
    const { stops } = TRAIN_BY_NUMBER[number];
    if (!stops.some((s) => s.stationId === rideStation)) setRideStation(stops[0].stationId);
  }

  async function sendCheckin(e: FormEvent) {
    e.preventDefault();
    if (!online) {
      say(T('অবস্থান জানাতে ইন্টারনেট আর লগইন লাগবে।', 'Sharing your position needs the internet and a signed-in account.'));
      return;
    }
    if (!rideDefinition) {
      say(T('আগে ট্রেন বাছুন।', 'Choose the train first.'));
      return;
    }
    setSending(true);
    try {
      const res = await api.createCheckin({ trainNumber: rideTrain, stationId: rideStation, delayMinutes: delay, note });
      setCheckins((prev) => [res.checkin, ...prev]);
      setNote('');
      say(T('পরিবারকে জানানো হয়েছে।', 'Your family has been told.'));
    } catch (err) {
      say(errorText(err, T));
    } finally {
      setSending(false);
    }
  }

  const checkinText = [
    trainLabel(rideTrain, lang),
    T(`এখন ${stationName(rideStation, 'bn')}`, `Now at ${stationName(rideStation, 'en')}`) + `, ${delayText}`,
    note.trim(),
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <div className="cols ch">
      <section className="card">
        <div className="ph">
          <h2>{T('হাতে লিখে জানান', 'Tell them by hand')}</h2>
          <p className="mu sm">
            {T('Location না পাঠিয়েও স্টেশন আর দেরি জানানো যায়। শুধু অনুমোদিত সদস্যরা দেখবে।', 'Share a station and the delay without your location. Only approved members see it.')}
          </p>
        </div>
        <form className="net" onSubmit={sendCheckin}>
          <div className="g2">
            <Pick
              kind="train"
              wide
              label={T('ট্রেন', 'Train')}
              placeholder={T('ট্রেন বাছুন', 'Choose a train')}
              value={rideTrain}
              options={trainOptions(lang, trip.from, trip.to)}
              onChange={changeRide}
            />
            {rideDefinition && (
              <Sel
                wide
                label={T('এখন যে স্টেশনে', 'Station now')}
                value={rideStation}
                options={stopOptions(rideDefinition, lang, [], true)}
                onChange={setRideStation}
              />
            )}
          </div>
          <Seg
            label={T('কত মিনিট দেরি', 'Minutes late')}
            value={delay}
            options={[
              [0, T('সময়মতো', 'On time')],
              [10, '10'],
              [30, '30'],
              [60, '60'],
            ]}
            onChange={setDelay}
          />
          <div className="g2">
            <Inp
              label={T('ঠিক কত মিনিট', 'Exact minutes')}
              type="number"
              inputMode="numeric"
              min={0}
              max={1440}
              value={delay}
              onChange={(v) => setDelay(Math.max(0, Math.min(1440, Math.floor(Number(v) || 0))))}
            />
            <Inp
              label={T('ছোট বার্তা', 'Short note')}
              value={note}
              maxLength={200}
              onChange={setNote}
              placeholder={T('স্টেশনে নিতে আসো', 'Pick me up')}
            />
          </div>
          <button type="submit" className="b1" disabled={sending}>
            <Icon name="share" /> {T('পরিবারকে জানান', 'Tell the family')}
          </button>
          <button type="button" className="b2" disabled={!rideDefinition} onClick={() => shareOnWhatsApp(checkinText)}>
            <Icon name="whatsapp" /> {T('WhatsApp-এ পাঠান', 'Send on WhatsApp')}
          </button>
        </form>
      </section>

      <section className="card">
        <h2>{T('পরিবারের কে কোথায়', 'Who is where')}</h2>
        {checkins.length === 0 ? (
          <p className="mu">{T('এখনো কেউ অবস্থান জানায়নি।', 'Nobody has shared a position yet.')}</p>
        ) : (
          <div>
            {checkins.map((c) => (
              <div key={c.id} className="li">
                <span className="mark">
                  <Icon name="pin" />
                </span>
                <div className="gr">
                  <b>
                    {c.userName} · {stationName(c.stationId, lang)}
                  </b>
                  <div className="mu sm">
                    {trainLabel(c.trainNumber, lang)} · {timeAgo(c.createdAt, T)}
                    {c.note && <div>{c.note}</div>}
                  </div>
                </div>
                <span className={c.delayMinutes > 0 ? 'tag a' : 'tag g'}>
                  {c.delayMinutes > 0 ? T(`${c.delayMinutes} মি দেরি`, `${c.delayMinutes}m late`) : T('সময়মতো', 'On time')}
                </span>
              </div>
            ))}
          </div>
        )}
        <div className="g2">
          <a className="b2" href={rideTrain ? buildOfficial16318SmsUri(rideTrain) : 'sms:16318'}>
            <Icon name="message" /> 16318 SMS
          </a>
          <a className="b2" href={BD_TRAIN_TRACKING_PLAY_URL} target="_blank" rel="noopener noreferrer">
            <Icon name="external" /> BD Train Tracking
          </a>
        </div>
      </section>
    </div>
  );
}
