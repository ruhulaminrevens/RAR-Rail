import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../worker/src/env';
import { getExtensionFile, syncExtension } from '../worker/src/extension-sync';
import { crc32, makeZip } from '../worker/src/zip';
import { createTestDb } from './helpers/d1';

const SHA = 'a'.repeat(40);

/** A small stand-in for the GitHub API with the files of one commit. */
function github(files: Record<string, string>) {
  const calls: Array<{ path: string; auth: string | null }> = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const path = url.replace('https://api.github.com/repos/ruhulaminrevens/RAR-Rail-Assist-Pro/', '');
    calls.push({ path, auth: new Headers(init.headers).get('authorization') });
    if (path === 'commits/main') return new Response(SHA);
    if (path.startsWith('git/trees/')) {
      const tree = Object.keys(files).map((p) => ({ path: p, type: 'blob', mode: '100644', size: files[p].length }));
      return Response.json({ tree, truncated: false });
    }
    const name = decodeURIComponent(path.replace('contents/', '').split('?')[0]);
    return name in files ? new Response(files[name]) : new Response('', { status: 404 });
  });
  return calls;
}

const repo = (version: string, extra: Record<string, string> = {}) => ({
  'README.md': 'not part of the extension',
  'extension/manifest.json': JSON.stringify({ version, content_scripts: [{ js: ['engine.js'] }], icons: { 16: 'icons/a.png' } }),
  'extension/engine.js': `// ${version}`,
  'extension/icons/a.png': 'png',
  ...extra,
});

const setup = () => ({ DB: createTestDb().DB, GITHUB_EXTENSION_TOKEN: 'read-only' }) as unknown as Env;

async function storedNames(env: Env): Promise<string[]> {
  const row = await env.DB.prepare('SELECT file FROM extension_files').first<{ file: Uint8Array }>();
  const text = new TextDecoder('latin1').decode(row!.file);
  return [...text.matchAll(/PK\x01\x02[^]{42}([\w./-]+?)(?=PK)/g)].map((m) => m[1]);
}

afterEach(() => vi.unstubAllGlobals());

describe('Extension from its repository', () => {
  it('takes a first and then a newer version, with only the extension files', async () => {
    const env = setup();
    const calls = github(repo('0.10.0'));
    expect(await syncExtension(env)).toMatchObject({ updated: true, file: { version: '0.10.0' } });
    expect(await storedNames(env)).toEqual(['engine.js', 'icons/a.png', 'manifest.json']);
    expect(calls.every((c) => c.auth === 'Bearer read-only')).toBe(true);
    expect(calls.filter((c) => c.path.startsWith('contents/')).slice(1).every((c) => c.path.endsWith(SHA))).toBe(true);

    github(repo('0.11.0'));
    expect((await syncExtension(env)).updated).toBe(true);
    expect((await getExtensionFile(env))?.version).toBe('0.11.0');
  });

  it('asks GitHub once when nothing is new, and never goes back to an older version', async () => {
    const env = setup();
    github(repo('0.10.0'));
    await syncExtension(env);
    const calls = github(repo('0.9.4'));
    expect((await syncExtension(env)).updated).toBe(false);
    expect(calls).toHaveLength(1);
    expect((await getExtensionFile(env))?.version).toBe('0.10.0');
  });

  it('keeps the old file when the new version is incomplete or GitHub refuses', async () => {
    const env = setup();
    github(repo('0.10.0'));
    await syncExtension(env);
    const { 'extension/engine.js': _gone, ...broken } = repo('0.11.0');
    github(broken);
    await expect(syncExtension(env)).rejects.toThrow('engine.js');
    vi.stubGlobal('fetch', async () => new Response('', { status: 401 }));
    await expect(syncExtension(env)).rejects.toThrow('401');
    expect((await getExtensionFile(env))?.version).toBe('0.10.0');
  });

  it('does nothing without a token', async () => {
    const calls = github(repo('0.10.0'));
    const env = { DB: createTestDb().DB } as unknown as Env;
    expect(await syncExtension(env)).toEqual({ updated: false, file: null });
    expect(calls).toHaveLength(0);
  });
});

describe('ZIP', () => {
  it('has the standard checksum', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('opens in another program with the same content', () => {
    const dir = mkdtempSync(join(tmpdir(), 'zip-'));
    try {
      const data = new Uint8Array(5000).map((_, i) => (i * 7) % 256);
      writeFileSync(join(dir, 'a.zip'), makeZip([{ name: 'icons/নমুনা.png', data }, { name: 'empty.js', data: new Uint8Array() }]));
      execFileSync('python3', ['-m', 'zipfile', '-t', join(dir, 'a.zip')]);
      execFileSync('python3', ['-m', 'zipfile', '-e', join(dir, 'a.zip'), dir]);
      expect(new Uint8Array(readFileSync(join(dir, 'icons/নমুনা.png')))).toEqual(data);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});
