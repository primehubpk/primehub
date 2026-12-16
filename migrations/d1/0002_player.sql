-- Homepage shopping player: likes, comments and admin music/naat tracks.
-- D1 database: primehub-player (binding PLAYER_DB). Firestore Admin cannot run on Cloudflare Workers.
CREATE TABLE IF NOT EXISTS player_tracks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('song', 'naat')),
  url TEXT NOT NULL,
  r2_key TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_player_tracks_created ON player_tracks (created_at DESC);

CREATE TABLE IF NOT EXISTS player_counts (
  product_id TEXT PRIMARY KEY,
  like_count INTEGER NOT NULL DEFAULT 0,
  comment_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS player_likes (
  product_id TEXT NOT NULL,
  device_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (product_id, device_hash)
);

CREATE TABLE IF NOT EXISTS player_comments (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  parent_id TEXT,
  name TEXT NOT NULL,
  text TEXT NOT NULL,
  is_admin INTEGER NOT NULL DEFAULT 0,
  device_hash TEXT,
  ip_hash TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_player_comments_product ON player_comments (product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_player_comments_created ON player_comments (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_player_comments_parent ON player_comments (parent_id);
CREATE INDEX IF NOT EXISTS idx_player_comments_device ON player_comments (device_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_player_comments_ip ON player_comments (ip_hash, created_at DESC);

-- Rate-limit events (hashed IP only), pruned after two hours.
CREATE TABLE IF NOT EXISTS player_rate (
  ip_hash TEXT NOT NULL,
  kind TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_player_rate ON player_rate (ip_hash, kind, created_at);
