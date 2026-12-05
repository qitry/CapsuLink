CREATE TABLE IF NOT EXISTS links (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL COLLATE BINARY UNIQUE,
  target_url TEXT NOT NULL,
  title TEXT NOT NULL,
  interstitial INTEGER NOT NULL DEFAULT 0 CHECK (interstitial IN (0, 1)),
  expires_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  access_count INTEGER NOT NULL DEFAULT 0,
  last_accessed_at TEXT,
  CHECK (length(code) BETWEEN 4 AND 32)
);

CREATE INDEX IF NOT EXISTS idx_links_expires_at ON links(expires_at);
CREATE INDEX IF NOT EXISTS idx_links_created_at ON links(created_at DESC);
