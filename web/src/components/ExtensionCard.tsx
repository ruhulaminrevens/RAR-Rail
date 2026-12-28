import { useEffect, useRef, useState } from 'react';
import { readExtensionFileName, type ExtensionInfo } from '../../../shared/extension-files';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';
import { useUi } from '../lib/ui';
import { Icon } from './Icon';

const TAKEN_KEY = 'rar-rail-extension-taken-v1';

export function ExtensionCard() {
  const { T, say, user } = useUi();
  const [info, setInfo] = useState<ExtensionInfo | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  // The version last downloaded in this browser, to point out a newer one
  const [taken, setTaken] = useState(() => localStorage.getItem(TAKEN_KEY));
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.getExtension().then(setInfo, () => setFailed(true));
  }, []);

  const file = info?.file;

  const upload = async (picked: File) => {
    if (!readExtensionFileName(picked.name)) {
      say(T(`এটা Assist Pro-র release ZIP নয়: ${picked.name}`, `Not an Assist Pro release ZIP: ${picked.name}`));
      return;
    }
    setBusy(true);
    try {
      const saved = (await api.adminPutExtension(picked)).file;
      setInfo((prev) => ({ autoUpdate: prev?.autoUpdate ?? false, file: saved }));
      say(T(`${saved.version} রাখা হয়েছে`, `${saved.version} is up`));
    } catch {
      say(T('ZIP রাখা যায়নি। আবার চেষ্টা করুন।', 'The ZIP could not be saved. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  const checkNow = async () => {
    setBusy(true);
    try {
      const res = await api.adminSyncExtension();
      setInfo({ autoUpdate: true, file: res.file });
      say(
        res.updated
          ? T(`নতুন version ${res.file?.version} এসেছে`, `Version ${res.file?.version} is in`)
          : T('এটাই সবচেয়ে নতুন version', 'This is already the newest version'),
      );
    } catch {
      say(T('GitHub থেকে আনা যায়নি। Token-এর মেয়াদ বা অনুমতি দেখুন।', 'Could not read GitHub. Check the token and its access.'));
    } finally {
      setBusy(false);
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

  const remember = () => {
    if (!file) return;
    localStorage.setItem(TAKEN_KEY, file.version);
    setTaken(file.version);
  };

  return (
    <section className="card">
      <h2>{T('Extension download', 'Download the extension')}</h2>
      <div className="li">
        <div className="gr">
          <b>Assist Pro {file?.version}</b>
          <div className="mu sm">
            {file
              ? T(`${formatDate(file.updatedAt.slice(0, 10))} তারিখে এসেছে`, `Added ${formatDate(file.updatedAt.slice(0, 10))}`)
              : T('PC-র Chrome বা Edge-এর জন্য', 'For Chrome or Edge on a PC')}
          </div>
        </div>
        {file ? (
          <a className="b1" href="/api/extension/file" download={file.fileName} onClick={remember}>
            <Icon name="download" /> Download
          </a>
        ) : (
          <span className="tag">{info || failed ? T('এখনো নেই', 'Not up yet') : '…'}</span>
        )}
      </div>
      {file && taken && taken !== file.version && (
        <p className="sm">
          {T(
            `আপনি শেষবার ${taken} নামিয়েছিলেন। নতুনটা নামিয়ে নিচের update-এর ধাপ দেখুন।`,
            `You last downloaded ${taken}. Get the new one and follow the update steps below.`,
          )}
        </p>
      )}
      {failed && (
        <p className="mu sm">{T('তথ্য আনা যায়নি। পাতাটি আবার খুলুন।', 'This could not be loaded. Open the page again.')}</p>
      )}
      <p className="mu sm">
        {T(
          'PC-র Chrome বা Edge-এর জন্য। আগের RAR Rail Assist install করা থাকলে বন্ধ রাখুন, নইলে একই পাতায় দুটি panel আসে।',
          'For Chrome or Edge on a PC. If the older RAR Rail Assist is installed, turn it off, otherwise two panels appear on the page.',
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

      {user?.role === 'admin' && info && (
        <div className="li">
          <div className="gr">
            <b>{info.autoUpdate ? T('নিজে update হয়', 'Updates by itself') : T('ZIP রাখুন', 'Put up a ZIP')}</b>
            <div className="mu sm">
              {info.autoUpdate
                ? T('GitHub-এ নতুন version এলে 5 মিনিটের মধ্যে এখানে আসে।', 'A new version on GitHub arrives here within 5 minutes.')
                : T('GitHub token বসানো হয়নি, তাই হাতে দিতে হবে।', 'No GitHub token is set, so add it by hand.')}
            </div>
          </div>
          <button
            type="button"
            className="b2"
            disabled={busy}
            onClick={() => (info.autoUpdate ? void checkNow() : input.current?.click())}
          >
            {busy ? T('একটু…', 'Wait…') : info.autoUpdate ? T('এখনই দেখুন', 'Check now') : T('ZIP বাছুন', 'Choose ZIP')}
          </button>
          <input
            ref={input}
            type="file"
            accept=".zip"
            hidden
            aria-label="Extension ZIP"
            onChange={(e) => {
              const picked = e.target.files?.[0];
              e.target.value = '';
              if (picked) void upload(picked);
            }}
          />
        </div>
      )}
    </section>
  );
}
