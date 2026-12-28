export type ExtensionKind = 'pro' | 'assist';

export interface ExtensionFile {
  kind: ExtensionKind;
  version: string;
  fileName: string;
  size: number;
  updatedAt: string;
}

export const EXTENSION_FILE_LIMIT = 1_000_000;

/** Which extension and version a release ZIP is, from the name its build gives it. A browser may add " (1)" to a second download. */
export function readExtensionFileName(name: string): { kind: ExtensionKind; version: string; fileName: string } | null {
  const match = name.match(/^RAR-Rail-Assist(-Pro)?-v(\d{1,4}\.\d{1,4}\.\d{1,4})-extension(?: ?\(\d+\))?\.zip$/);
  if (!match) return null;
  const [, pro = '', version] = match;
  return { kind: pro ? 'pro' : 'assist', version, fileName: `RAR-Rail-Assist${pro}-v${version}-extension.zip` };
}
