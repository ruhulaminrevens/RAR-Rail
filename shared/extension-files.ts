export interface ExtensionFile {
  version: string;
  fileName: string;
  size: number;
  updatedAt: string;
}

/** `autoUpdate` is true once the server can read the extension's repository by itself. */
export interface ExtensionInfo {
  file: ExtensionFile | null;
  autoUpdate: boolean;
}

export const EXTENSION_FILE_LIMIT = 1_000_000;

const VERSION = /^\d{1,5}(\.\d{1,5}){1,3}$/;

export const extensionFileName = (version: string): string => `RAR-Rail-Assist-Pro-v${version}-extension.zip`;

/** The version of a release ZIP, from the name its build gives it. A browser may add " (1)" to a second download. */
export function readExtensionFileName(name: string): string | null {
  const version = name.match(/^RAR-Rail-Assist-Pro-v([\d.]+)-extension(?: ?\(\d+\))?\.zip$/)?.[1];
  return version && VERSION.test(version) ? version : null;
}

/** Browsers compare extension versions number by number, so 0.10.0 is newer than 0.9.4. */
export function isNewerVersion(next: string, current: string): boolean {
  if (!VERSION.test(next)) return false;
  const [a, b] = [next, current].map((v) => v.split('.').map(Number));
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff) return diff > 0;
  }
  return false;
}
