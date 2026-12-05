CREATE TABLE IF NOT EXISTS files (
  id TEXT PRIMARY KEY,
  sha256 TEXT NOT NULL UNIQUE,
  storage_key TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL,
  size INTEGER NOT NULL CHECK (size >= 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS links (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL COLLATE BINARY UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('url', 'file')),
  target_url TEXT,
  file_id TEXT,
  title TEXT NOT NULL,
  interstitial INTEGER NOT NULL DEFAULT 1 CHECK (interstitial IN (0, 1)),
  expires_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  access_count INTEGER NOT NULL DEFAULT 0,
  last_accessed_at TEXT,
  CHECK (
    (kind = 'url' AND target_url IS NOT NULL AND file_id IS NULL) OR
    (kind = 'file' AND target_url IS NULL AND file_id IS NOT NULL)
  ),
  CHECK (length(code) BETWEEN 4 AND 32)
);

CREATE INDEX IF NOT EXISTS idx_links_expires_at ON links(expires_at);
CREATE INDEX IF NOT EXISTS idx_links_created_at ON links(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_links_file_id ON links(file_id);
