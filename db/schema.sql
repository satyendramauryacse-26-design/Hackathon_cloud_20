-- CloudWise — PostgreSQL Schema (Neon Free / Supabase Free compatible)
-- Run once in the Neon SQL Editor or Supabase SQL Editor (the app also runs
-- CREATE TABLE IF NOT EXISTS automatically on first API write/read).

CREATE TABLE IF NOT EXISTS scenarios (
  id VARCHAR(16) PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  author_note VARCHAR(240),
  workload_json JSONB NOT NULL,
  estimate_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scenarios_created_at
  ON scenarios (created_at DESC);
