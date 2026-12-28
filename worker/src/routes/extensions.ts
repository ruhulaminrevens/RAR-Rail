import { EXTENSION_FILE_LIMIT, readExtensionFileName, type ExtensionInfo } from '../../../shared/extension-files';
import { json } from '../auth';
import type { Env } from '../env';
import { getExtensionFile, saveExtensionFile, syncExtension } from '../extension-sync';

export async function handleGetExtension(env: Env): Promise<Response> {
  const info: ExtensionInfo = { file: await getExtensionFile(env), autoUpdate: Boolean(env.GITHUB_EXTENSION_TOKEN) };
  return json(info);
}

export async function handleDownloadExtension(env: Env): Promise<Response> {
  const row = await env.DB.prepare(`SELECT file_name, file FROM extension_files WHERE kind = 'pro' LIMIT 1`).first<{
    file_name: string;
    file: ArrayLike<number>;
  }>();
  if (!row) return json({ error: 'NOT_FOUND' }, 404);
  return new Response(new Uint8Array(row.file), {
    headers: {
      'content-type': 'application/zip',
      'content-disposition': `attachment; filename="${row.file_name}"`,
      'cache-control': 'private, no-store',
    },
  });
}

/** The admin's "check now"; the five-minute run does the same by itself. */
export async function handleAdminSyncExtension(env: Env): Promise<Response> {
  try {
    return json(await syncExtension(env));
  } catch (err) {
    console.error('Extension sync:', err instanceof Error ? err.message : 'unknown');
    return json({ error: 'SYNC_FAILED' }, 502);
  }
}

export async function handleAdminPutExtension(name: string, request: Request, env: Env): Promise<Response> {
  const version = readExtensionFileName(name);
  if (!version) return json({ error: 'BAD_FILE_NAME' }, 400);
  if (Number(request.headers.get('content-length')) > EXTENSION_FILE_LIMIT) return json({ error: 'FILE_TOO_LARGE' }, 413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > EXTENSION_FILE_LIMIT) return json({ error: 'FILE_TOO_LARGE' }, 413);
  // Every ZIP with content starts with "PK\x03\x04"
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 3 || bytes[3] !== 4) return json({ error: 'NOT_A_ZIP' }, 400);
  return json({ file: await saveExtensionFile(env, version, bytes) });
}
