-- The browser extension ZIPs an admin puts up for approved members to download. New table only.
CREATE TABLE IF NOT EXISTS extension_files (
  kind TEXT PRIMARY KEY,
  version TEXT NOT NULL,
  file_name TEXT NOT NULL,
  size INTEGER NOT NULL,
  file BLOB NOT NULL,
  updated_at TEXT NOT NULL
);
