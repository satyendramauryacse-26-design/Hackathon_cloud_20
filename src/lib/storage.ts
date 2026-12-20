import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";
import { estimateWorkload } from "@/lib/calculator";
import { WORKLOAD_TEMPLATES } from "@/lib/templates";
import type { SavedScenario, WorkloadInput } from "@/lib/types";

declare global {
  // eslint-disable-next-line no-var
  var __cloudwisePgPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __cloudwiseSchemaReady: boolean | undefined;
}

const LOCAL_STORE_FILE = path.join(
  process.cwd(),
  ".local-data",
  "scenarios.json"
);

export type StorageMode = "postgres" | "local-dev" | "unconfigured";

export function getStorageMode(): StorageMode {
  if (process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0) {
    return "postgres";
  }
  const allowLocal =
    process.env.NODE_ENV !== "production" &&
    process.env.ENABLE_LOCAL_STORE !== "false";
  if (allowLocal || process.env.ENABLE_LOCAL_STORE === "true") {
    return "local-dev";
  }
  return "unconfigured";
}

function getPool(): Pool {
  if (!global.__cloudwisePgPool) {
    const connectionString = process.env.DATABASE_URL!;
    const needsSsl =
      connectionString.includes("sslmode=require") ||
      connectionString.includes("neon.tech") ||
      connectionString.includes("supabase.co") ||
      connectionString.includes("supabase.com");

    global.__cloudwisePgPool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 8_000,
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });
  }
  return global.__cloudwisePgPool;
}

async function ensureSchema(pool: Pool): Promise<void> {
  if (global.__cloudwiseSchemaReady) return;
  await pool.query(`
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
  `);
  global.__cloudwiseSchemaReady = true;
}

function generateScenarioId(): string {
  return crypto.randomBytes(5).toString("hex"); // 10-char URL-safe unique ID
}

function rowToScenario(row: Record<string, unknown>): SavedScenario {
  return {
    id: String(row.id),
    name: String(row.name),
    authorNote: row.author_note ? String(row.author_note) : undefined,
    createdAt: new Date(row.created_at as string).toISOString(),
    updatedAt: new Date(row.updated_at as string).toISOString(),
    workload: row.workload_json as WorkloadInput,
    estimate: row.estimate_json as SavedScenario["estimate"],
    storageBackend: "postgres",
  };
}

async function readLocalScenarios(): Promise<SavedScenario[]> {
  try {
    const raw = await fs.readFile(LOCAL_STORE_FILE, "utf8");
    const parsed = JSON.parse(raw) as SavedScenario[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    // Seed 2 realistic starter scenarios on first local run so compare & share work out-of-the-box
    const now = new Date().toISOString();
    const seeds: SavedScenario[] = [
      {
        id: "demo-erp01",
        name: "ABES College ERP (Sample)",
        authorNote: "Seeded sample scenario — replace or delete anytime",
        createdAt: now,
        updatedAt: now,
        workload: WORKLOAD_TEMPLATES[0].workload,
        estimate: estimateWorkload(WORKLOAD_TEMPLATES[0].workload),
        storageBackend: "local-dev",
      },
      {
        id: "demo-food1",
        name: "Campus Food Delivery (Sample)",
        authorNote: "Seeded sample scenario — great for side-by-side compare",
        createdAt: now,
        updatedAt: now,
        workload: WORKLOAD_TEMPLATES[1].workload,
        estimate: estimateWorkload(WORKLOAD_TEMPLATES[1].workload),
        storageBackend: "local-dev",
      },
    ];
    await writeLocalScenarios(seeds);
    return seeds;
  }
}

async function writeLocalScenarios(items: SavedScenario[]): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_STORE_FILE), { recursive: true });
  await fs.writeFile(LOCAL_STORE_FILE, JSON.stringify(items, null, 2), "utf8");
}

export class StorageNotConfiguredError extends Error {
  constructor() {
    super(
      "Database is not configured. Set DATABASE_URL to your Neon or Supabase PostgreSQL connection string."
    );
    this.name = "StorageNotConfiguredError";
  }
}

export async function listScenarios(): Promise<{
  scenarios: SavedScenario[];
  backend: StorageMode;
}> {
  const mode = getStorageMode();
  if (mode === "unconfigured") throw new StorageNotConfiguredError();

  if (mode === "postgres") {
    const pool = getPool();
    await ensureSchema(pool);
    const result = await pool.query(
      `SELECT id, name, author_note, workload_json, estimate_json, created_at, updated_at
       FROM scenarios
       ORDER BY created_at DESC
       LIMIT 100`
    );
    return {
      scenarios: result.rows.map(rowToScenario),
      backend: "postgres",
    };
  }

  const items = await readLocalScenarios();
  items.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  return { scenarios: items, backend: "local-dev" };
}

export async function getScenarioById(
  id: string
): Promise<SavedScenario | null> {
  const mode = getStorageMode();
  if (mode === "unconfigured") throw new StorageNotConfiguredError();

  if (mode === "postgres") {
    const pool = getPool();
    await ensureSchema(pool);
    const result = await pool.query(
      `SELECT id, name, author_note, workload_json, estimate_json, created_at, updated_at
       FROM scenarios
       WHERE id = $1
       LIMIT 1`,
      [id]
    );
    if (result.rowCount === 0) return null;
    return rowToScenario(result.rows[0]);
  }

  const items = await readLocalScenarios();
  return items.find((item) => item.id === id) ?? null;
}

export async function saveScenario(params: {
  name?: string;
  authorNote?: string;
  workload: WorkloadInput;
}): Promise<SavedScenario> {
  const mode = getStorageMode();
  if (mode === "unconfigured") throw new StorageNotConfiguredError();

  const id = generateScenarioId();
  const name = (params.name || params.workload.name).trim().slice(0, 80);
  const workload: WorkloadInput = { ...params.workload, name };
  const estimate = estimateWorkload(workload);
  const now = new Date().toISOString();

  if (mode === "postgres") {
    const pool = getPool();
    await ensureSchema(pool);
    const result = await pool.query(
      `INSERT INTO scenarios (id, name, author_note, workload_json, estimate_json)
       VALUES ($1, $2, $3, $4::jsonb, $5::jsonb)
       RETURNING id, name, author_note, workload_json, estimate_json, created_at, updated_at`,
      [
        id,
        name,
        params.authorNote ?? null,
        JSON.stringify(workload),
        JSON.stringify(estimate),
      ]
    );
    return rowToScenario(result.rows[0]);
  }

  const scenario: SavedScenario = {
    id,
    name,
    authorNote: params.authorNote,
    createdAt: now,
    updatedAt: now,
    workload,
    estimate,
    storageBackend: "local-dev",
  };
  const items = await readLocalScenarios();
  items.unshift(scenario);
  await writeLocalScenarios(items);
  return scenario;
}

export async function deleteScenario(id: string): Promise<boolean> {
  const mode = getStorageMode();
  if (mode === "unconfigured") throw new StorageNotConfiguredError();

  if (mode === "postgres") {
    const pool = getPool();
    await ensureSchema(pool);
    const result = await pool.query(`DELETE FROM scenarios WHERE id = $1`, [
      id,
    ]);
    return (result.rowCount ?? 0) > 0;
  }

  const items = await readLocalScenarios();
  const next = items.filter((item) => item.id !== id);
  if (next.length === items.length) return false;
  await writeLocalScenarios(next);
  return true;
}
