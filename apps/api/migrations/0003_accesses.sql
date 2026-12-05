CREATE TABLE IF NOT EXISTS accesses (
  id TEXT PRIMARY KEY,
  link_id TEXT NOT NULL,
  code TEXT NOT NULL,
  accessed_at TEXT NOT NULL,
  path TEXT,
  country TEXT,
  region TEXT,
  city TEXT,
  colo TEXT,
  timezone TEXT,
  continent TEXT,
  latitude REAL,
  longitude REAL,
  asn INTEGER,
  as_organization TEXT,
  referrer TEXT,
  referrer_host TEXT,
  browser TEXT,
  browser_version TEXT,
  os TEXT,
  os_version TEXT,
  device_type TEXT,
  user_agent TEXT,
  visitor_hash TEXT
);

CREATE INDEX IF NOT EXISTS idx_accesses_time ON accesses(accessed_at DESC);
CREATE INDEX IF NOT EXISTS idx_accesses_link_time ON accesses(link_id, accessed_at DESC);
CREATE INDEX IF NOT EXISTS idx_accesses_country ON accesses(country);
CREATE INDEX IF NOT EXISTS idx_accesses_visitor ON accesses(visitor_hash);
