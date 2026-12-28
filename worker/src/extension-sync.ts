import { EXTENSION_FILE_LIMIT, extensionFileName, isNewerVersion, type ExtensionFile } from '../../shared/extension-files';
import type { Env } from './env';
import { makeZip } from './zip';

const REPO = 'https://api.github.com/repos/ruhulaminrevens/RAR-Rail-Assist-Pro';
const FOLDER = 'extension/';
/** Workers may make 50 requests per run on the free plan, and the alerts of the same run need some of them. */
const MAX_FILES = 30;

interface Manifest {
  version?: unknown;
  background?: { service_worker?: string };
  content_scripts?: Array<{ js?: string[]; css?: string[] }>;
  icons?: Record<string, string>;
  action?: { default_icon?: Record<string, string>; default_popup?: string };
  side_panel?: { default_path?: string };
}

export async function getExtensionFile(env: Env): Promise<ExtensionFile | null> {
  return env.DB.prepare(
    `SELECT version, file_name AS fileName, size, updated_at AS updatedAt FROM extension_files WHERE kind = 'pro' LIMIT 1`,
  ).first<ExtensionFile>();
}

export async function saveExtensionFile(env: Env, version: string, bytes: Uint8Array): Promise<ExtensionFile> {
  const file = { version, fileName: extensionFileName(version), size: bytes.length, updatedAt: new Date().toISOString() };
  await env.DB.prepare(
    `INSERT INTO extension_files (kind, version, file_name, size, file, updated_at) VALUES ('pro', ?, ?, ?, ?, ?)
     ON CONFLICT(kind) DO UPDATE SET version = excluded.version, file_name = excluded.file_name,
       size = excluded.size, file = excluded.file, updated_at = excluded.updated_at`,
  )
    .bind(file.version, file.fileName, file.size, bytes, file.updatedAt)
    .run();
  return file;
}

function filesTheManifestNeeds(manifest: Manifest): string[] {
  return [
    manifest.background?.service_worker,
    manifest.action?.default_popup,
    manifest.side_panel?.default_path,
    ...(manifest.content_scripts ?? []).flatMap((s) => [...(s.js ?? []), ...(s.css ?? [])]),
    ...Object.values(manifest.icons ?? {}),
    ...Object.values(manifest.action?.default_icon ?? {}),
  ].filter((name): name is string => Boolean(name));
}

/**
 * Takes the extension from the main branch of its repository when the version there is newer than the one in the app.
 * The repository's rule is the same: a new version on main is a release. Any problem throws and leaves the old file in place.
 */
export async function syncExtension(env: Env): Promise<{ updated: boolean; file: ExtensionFile | null }> {
  const current = await getExtensionFile(env);
  if (!env.GITHUB_EXTENSION_TOKEN) return { updated: false, file: current };

  const get = async (path: string, accept: string): Promise<Response> => {
    const res = await fetch(`${REPO}/${path}`, {
      headers: { authorization: `Bearer ${env.GITHUB_EXTENSION_TOKEN}`, accept, 'user-agent': 'rar-rail' },
    });
    if (!res.ok) throw new Error(`GitHub ${res.status} for ${path}`);
    return res;
  };
  const read = async (path: string, ref: string) =>
    new Uint8Array(await (await get(`contents/${path}?ref=${ref}`, 'application/vnd.github.raw+json')).arrayBuffer());
  const readManifest = async (ref: string) =>
    JSON.parse(new TextDecoder().decode(await read(`${FOLDER}manifest.json`, ref))) as Manifest;

  const isNew = (m: Manifest): boolean =>
    typeof m.version === 'string' && isNewerVersion(m.version, current?.version ?? '0.0');
  if (!isNew(await readManifest('main'))) return { updated: false, file: current };

  // From here everything comes from one commit, also when somebody pushes in the meantime
  const sha = (await (await get('commits/main', 'application/vnd.github.sha')).text()).trim();
  const manifest = await readManifest(sha);
  if (!isNew(manifest)) return { updated: false, file: current };
  const { tree, truncated } = (await (await get(`git/trees/${sha}?recursive=1`, 'application/vnd.github+json')).json()) as {
    tree: Array<{ path: string; type: string; mode: string; size?: number }>;
    truncated: boolean;
  };
  const files = tree.filter((f) => f.type === 'blob' && f.mode !== '120000' && f.path.startsWith(FOLDER));
  const names = files.map((f) => f.path.slice(FOLDER.length)).sort();
  const missing = filesTheManifestNeeds(manifest).filter((name) => !names.includes(name));
  if (truncated || missing.length) throw new Error(`Extension files missing: ${missing.join(', ') || 'list cut short'}`);
  if (names.length > MAX_FILES || files.reduce((sum, f) => sum + (f.size ?? 0), 0) > EXTENSION_FILE_LIMIT * 0.9) {
    throw new Error('Extension is too large');
  }

  const entries = await Promise.all(
    names.map(async (name) => ({ name, data: await read(FOLDER + name.split('/').map(encodeURIComponent).join('/'), sha) })),
  );
  return { updated: true, file: await saveExtensionFile(env, manifest.version as string, makeZip(entries)) };
}
