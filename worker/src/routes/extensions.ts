import { EXTENSION_FILE_LIMIT, readExtensionFileName, type ExtensionFile } from '../../../shared/extension-files';
import { json } from '../auth';
import type { Env } from '../env';

export async function handleListExtensions(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    'SELECT kind, version, file_name AS fileName, size, updated_at AS updatedAt FROM extension_files ORDER BY kind DESC',
  ).all<ExtensionFile>();
  return json({ files: results });
}

export async function handleDownloadExtension(kind: string, env: Env): Promise<Response> {
  const row = await env.DB.prepare('SELECT file_name, file FROM extension_files WHERE kind = ? LIMIT 1')
    .bind(kind)
    .first<{ file_name: string; file: ArrayLike<number> }>();
  if (!row) return json({ error: 'NOT_FOUND' }, 404);
  return new Response(new Uint8Array(row.file), {
    headers: {
      'content-type': 'application/zip',
      'content-disposition': `attachment; filename="${row.file_name}"`,
      'cache-control': 'private, no-store',
    },
  });
}

export async function handleAdminPutExtension(name: string, request: Request, env: Env): Promise<Response> {
  const file = readExtensionFileName(name);
  if (!file) return json({ error: 'BAD_FILE_NAME' }, 400);
  if (Number(request.headers.get('content-length')) > EXTENSION_FILE_LIMIT) return json({ error: 'FILE_TOO_LARGE' }, 413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > EXTENSION_FILE_LIMIT) return json({ error: 'FILE_TOO_LARGE' }, 413);
  // Every ZIP with content starts with "PK\x03\x04"
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 3 || bytes[3] !== 4) return json({ error: 'NOT_A_ZIP' }, 400);

  const updatedAt = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO extension_files (kind, version, file_name, size, file, updated_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(kind) DO UPDATE SET version = excluded.version, file_name = excluded.file_name,
       size = excluded.size, file = excluded.file, updated_at = excluded.updated_at`,
  )
    .bind(file.kind, file.version, file.fileName, bytes.length, bytes, updatedAt)
    .run();
  return json({ file: { ...file, size: bytes.length, updatedAt } });
}
