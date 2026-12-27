export type ColorSchemePref = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'rar-rail-color-scheme';

export function getStoredColorScheme(): ColorSchemePref {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // ignore storage restriction
  }
  return 'system';
}

export function applyColorScheme(pref: ColorSchemePref): void {
  const meta = document.querySelector('meta[name="color-scheme"]');
  const content = pref === 'system' ? 'light dark' : pref;
  if (meta) meta.setAttribute('content', content);

  try {
    if (pref === 'system') {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, pref);
    }
  } catch {
    // still applied to document even if persistence fails
  }
}

export function syncColorSchemeAcrossTabs(onChange: (pref: ColorSchemePref) => void): () => void {
  const handler = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      const next = getStoredColorScheme();
      applyColorScheme(next);
      onChange(next);
    }
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}
