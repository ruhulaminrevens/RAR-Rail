import { describe, expect, it } from 'vitest';
import { readExtensionFileName } from '../shared/extension-files';
import { signSessionToken } from '../worker/src/crypto';
import type { Env } from '../worker/src/env';
import worker from '../worker/src/index';
import { createTestDb } from './helpers/d1';

const SECRET = 'test-secret';
const ZIP = new Uint8Array([0x50, 0x4b, 3, 4, 0, 255, 7]);
const PRO = 'RAR-Rail-Assist-Pro-v0.10.0-extension.zip';

function setup() {
  const { DB, addUser } = createTestDb();
  addUser('boss', { role: 'admin' });
  addUser('member');
  addUser('waiting', { status: 'pending' });
  const env = { DB, SESSION_SECRET: SECRET } as unknown as Env;
  return async (user: string | null, path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (user) headers.set('cookie', `rar_rail_session=${await signSessionToken(user, SECRET)}`);
    const request = new Request(`https://rail.freebangla.com${path}`, { ...init, headers });
    return worker.fetch(request, env, {} as ExecutionContext);
  };
}

describe('Extension file name', () => {
  it('gives the extension and version, also for a second download', () => {
    expect(readExtensionFileName(PRO)).toEqual({ kind: 'pro', version: '0.10.0', fileName: PRO });
    expect(readExtensionFileName('RAR-Rail-Assist-v7.2.0-extension (1).zip')).toEqual({
      kind: 'assist',
      version: '7.2.0',
      fileName: 'RAR-Rail-Assist-v7.2.0-extension.zip',
    });
  });

  it('refuses other files, the Firefox package included', () => {
    for (const name of ['photo.zip', 'RAR-Rail-Assist-Pro-v0.10.0-firefox.zip', `../${PRO}`, `${PRO}"`]) {
      expect(readExtensionFileName(name)).toBeNull();
    }
  });
});

describe('Extension download', () => {
  const put = (name: string, body: Uint8Array) => [`/api/admin/extensions/${encodeURIComponent(name)}`, { method: 'PUT', body }] as const;

  it('gives an approved member exactly the file the admin put up, and the newer one after an update', async () => {
    const call = setup();
    expect((await call('boss', ...put(PRO, ZIP))).status).toBe(200);
    const res = await call('member', '/api/extensions/pro');
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(ZIP);
    expect(res.headers.get('content-disposition')).toBe(`attachment; filename="${PRO}"`);

    await call('boss', ...put('RAR-Rail-Assist-Pro-v0.10.1-extension.zip', ZIP));
    const { files } = (await (await call('member', '/api/extensions')).json()) as { files: Array<{ version: string }> };
    expect(files.map((f) => f.version)).toEqual(['0.10.1']);
  });

  it('is closed to visitors and to people waiting for approval', async () => {
    const call = setup();
    await call('boss', ...put(PRO, ZIP));
    expect((await call(null, '/api/extensions/pro')).status).toBe(401);
    expect((await call('waiting', '/api/extensions/pro')).status).toBe(403);
    expect((await call('waiting', '/api/extensions')).status).toBe(403);
  });

  it('takes files only from the admin, and only release ZIPs', async () => {
    const call = setup();
    expect((await call('member', ...put(PRO, ZIP))).status).toBe(403);
    expect((await call('boss', ...put('photo.zip', ZIP))).status).toBe(400);
    expect((await call('boss', ...put(PRO, new Uint8Array([1, 2, 3, 4])))).status).toBe(400);
    expect((await call('boss', ...put(PRO, new Uint8Array(1_000_001)))).status).toBe(413);
    expect((await call('member', '/api/extensions/pro')).status).toBe(404);
  });
});
