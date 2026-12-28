import { DurableObject } from "cloudflare:workers";
import { createCode } from "../game/code";
import type { Env } from "./env";
import { secureRandomInt } from "./random";

const MINUTE = 60_000;

export const MAX_GAME_LIFETIME = 12 * 60 * MINUTE;

const CREATE_WINDOW = 10 * MINUTE;
const CREATES_PER_WINDOW = 10;

export type Reservation =
  | { ok: true; code: string }
  | { ok: false; reason: "busy" | "too-many" };

export class Registry extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS games (code TEXT PRIMARY KEY, created_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS creations (client TEXT NOT NULL, created_at INTEGER NOT NULL);
    `);
  }

  reserve(client: string): Reservation {
    const { sql } = this.ctx.storage;
    const now = Date.now();
    sql.exec("DELETE FROM games WHERE created_at < ?", now - MAX_GAME_LIFETIME);
    sql.exec("DELETE FROM creations WHERE created_at < ?", now - CREATE_WINDOW);

    const count = (query: string, ...bindings: string[]) =>
      sql.exec<{ n: number }>(query, ...bindings).one().n;

    if (count("SELECT COUNT(*) AS n FROM games") >= this.env.MAX_ACTIVE_GAMES) {
      return { ok: false, reason: "busy" };
    }
    if (count("SELECT COUNT(*) AS n FROM creations WHERE client = ?", client) >= CREATES_PER_WINDOW) {
      return { ok: false, reason: "too-many" };
    }

    let code: string;
    do {
      code = createCode(secureRandomInt);
    } while (count("SELECT COUNT(*) AS n FROM games WHERE code = ?", code) > 0);

    sql.exec("INSERT INTO games (code, created_at) VALUES (?, ?)", code, now);
    sql.exec("INSERT INTO creations (client, created_at) VALUES (?, ?)", client, now);
    return { ok: true, code };
  }

  release(code: string): void {
    this.ctx.storage.sql.exec("DELETE FROM games WHERE code = ?", code);
  }
}
