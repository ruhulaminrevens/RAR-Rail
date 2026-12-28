import { useEffect, useRef, useState } from 'react';
import type { ExtensionFile, ExtensionKind } from '../../../shared/extension-files';
import { readExtensionFileName } from '../../../shared/extension-files';
import { api } from '../lib/api';
import { useUi } from '../lib/ui';
import { Icon } from './Icon';

export function ExtensionCard() {
  const { T, say, user } = useUi();
  const [files, setFiles] = useState<ExtensionFile[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.getExtensions().then(
      (r) => setFiles(r.files),
      () => setFailed(true),
    );
  }, []);

  const upload = async (picked: File[]) => {
    setSaving(true);
    try {
      for (const file of picked) {
        if (!readExtensionFileName(file.name)) {
          say(T(`এটা extension-এর release ZIP নয়: ${file.name}`, `Not an extension release ZIP: ${file.name}`));
          continue;
        }
        const saved = (await api.adminPutExtension(file)).file;
        setFiles((prev) => [...(prev ?? []).filter((f) => f.kind !== saved.kind), saved]);
        setFailed(false);
        say(T(`${saved.version} রাখা হয়েছে`, `${saved.version} is up`));
      }
    } catch {
      say(T('ZIP রাখা যায়নি। আবার চেষ্টা করুন।', 'The ZIP could not be saved. Try again.'));
    } finally {
      setSaving(false);
    }
  };

  const copyAddress = async (address: string) => {
    try {
      await navigator.clipboard.writeText(address);
      say(T('Copy হয়েছে। নতুন tab-এ paste করে Enter দিন।', 'Copied. Paste it in a new tab and press Enter.'));
    } catch {
      say(address);
    }
  };

  const kinds: Array<[ExtensionKind, string, string]> = [
    [
      'pro',
      'Assist Pro',
      T(
        'Main extension: test-এ বেশি বার পুরো সিট পেয়েছে',
        'Main extension: got the full group more often in tests',
      ),
    ],
    [
      'assist',
      'Assist',
      T('Comfort mode, আলাদা 2 সিট বা সব বগি তুলনা লাগলে', 'For comfort mode, two separate seats or comparing all coaches'),
    ],
  ];

  return (
    <section className="card">
      <h2>{T('Extension download', 'Download the extension')}</h2>
      {kinds.map(([kind, name, detail]) => {
        const file = files?.find((f) => f.kind === kind);
        return (
          <div key={kind} className="li">
            <div className="gr">
              <b>
                {name} {file?.version}
              </b>
              <div className="mu sm">{detail}</div>
            </div>
            {file ? (
              <a className={kind === 'pro' ? 'b1' : 'b2'} href={`/api/extensions/${kind}`} download={file.fileName}>
                <Icon name="download" /> Download
              </a>
            ) : (
              <span className="tag">{files || failed ? T('এখনো নেই', 'Not up yet') : '…'}</span>
            )}
          </div>
        );
      })}
      {failed && (
        <p className="mu sm">{T('তালিকা আনা যায়নি। পাতাটি আবার খুলুন।', 'The list could not be loaded. Open the page again.')}</p>
      )}
      <p className="mu sm">
        {T(
          'PC-র Chrome বা Edge-এর জন্য। একসাথে একটাই চালু রাখুন, নইলে একই পাতায় দুটি panel আসে।',
          'For Chrome or Edge on a PC. Keep only one of them on, otherwise two panels appear on the page.',
        )}
      </p>

      <details className="fold">
        <summary>{T('প্রথমবার install', 'First install')}</summary>
        <ol className="how sm">
          <li>{T('Download চাপুন। ZIP-এ right-click করে Extract All দিন।', 'Press Download. Right-click the ZIP and choose Extract All.')}</li>
          <li>
            {T(
              'Folder-টা স্থায়ী জায়গায় রাখুন, যেমন Documents। পরে মুছবেন না বা সরাবেন না।',
              'Keep the folder somewhere permanent, such as Documents. Do not delete or move it later.',
            )}
          </li>
          <li>
            {T('Extensions পাতার ঠিকানা copy করে নতুন tab-এ paste করুন:', 'Copy the extensions page address and paste it in a new tab:')}
            <div className="bt">
              <button type="button" className="b2" onClick={() => copyAddress('chrome://extensions')}>
                {T('Chrome copy', 'Copy for Chrome')}
              </button>
              <button type="button" className="b2" onClick={() => copyAddress('edge://extensions')}>
                {T('Edge copy', 'Copy for Edge')}
              </button>
            </div>
          </li>
          <li>{T('Developer mode চালু করুন।', 'Turn on Developer mode.')}</li>
          <li>
            {T(
              'Load unpacked চেপে folder-টা বেছে নিন, যার ভেতরে manifest.json আছে।',
              'Press Load unpacked and choose the folder that has manifest.json in it.',
            )}
          </li>
          <li>
            {T('রেলওয়ের পাতা Refresh করুন। ডান দিকে panel আসবে।', 'Refresh the railway page. The panel appears on the right.')}
          </li>
        </ol>
      </details>
      <details className="fold">
        <summary>{T('নতুন version-এ update', 'Update to a new version')}</summary>
        <ol className="how sm">
          <li>{T('নতুন ZIP Extract করুন।', 'Extract the new ZIP.')}</li>
          <li>{T('সব file আগের folder-এ replace করুন।', 'Replace all files in the old folder.')}</li>
          <li>
            {T(
              'Extensions পাতায় Reload (↻) চাপুন, তারপর রেলওয়ের পাতা Refresh করুন।',
              'Press Reload (↻) on the extensions page, then refresh the railway page.',
            )}
          </li>
        </ol>
        <p className="mu sm">
          {T('Remove করবেন না, করলে save করা পছন্দ মুছে যায়।', 'Do not press Remove: it deletes your saved choices.')}
        </p>
      </details>
      <details className="fold">
        <summary>{T('Shortcut ও diagnostics', 'Shortcuts and diagnostics')}</summary>
        <div className="net sm">
          <p>Alt+Shift+R: Run · Alt+Shift+S: Stop · Alt+Shift+H: panel</p>
          <p>
            {T(
              'সিট Preview, পেজ আবার পড়া, Diagnostics আর Timing সেভ করার button extension-এর panel-এ আছে।',
              'Seat preview, reading the page again, and saving diagnostics or timing are in the extension panel.',
            )}
          </p>
        </div>
      </details>

      {user?.role === 'admin' && (
        <div className="li">
          <div className="gr">
            <b>{T('নতুন ZIP রাখুন', 'Put up a new ZIP')}</b>
            <div className="mu sm">
              {T('শুধু admin দেখে। আগেরটার জায়গায় বসবে।', 'Only the admin sees this. It replaces the old one.')}
            </div>
          </div>
          <button type="button" className="b2" disabled={saving} onClick={() => input.current?.click()}>
            {saving ? T('রাখছি…', 'Saving…') : T('ZIP বাছুন', 'Choose ZIP')}
          </button>
          <input
            ref={input}
            type="file"
            accept=".zip"
            multiple
            hidden
            aria-label={T('Extension ZIP', 'Extension ZIP')}
            onChange={(e) => {
              const picked = [...(e.target.files ?? [])];
              e.target.value = '';
              if (picked.length) void upload(picked);
            }}
          />
        </div>
      )}
    </section>
  );
}
