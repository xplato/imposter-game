import { isCode } from "../game/code";
import type { Env } from "./env";
import { isAllowedOrigin } from "./origins";

export { GameRoom } from "./game-room";
export { Registry } from "./registry";

const SOCKET_PATH = /^\/games\/([^/]+)\/socket$/;

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (pathname === "/games" && request.method === "POST") return createGame(request, env);

    const socketMatch = pathname.match(SOCKET_PATH);
    if (socketMatch) return connect(request, env, socketMatch[1]);

    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;

async function createGame(request: Request, env: Env): Promise<Response> {
  if (!(await isAuthorized(request, env))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = await request.json<{ client?: unknown }>().catch(() => null);
  if (typeof body?.client !== "string" || body.client.length > 128) {
    return Response.json({ error: "bad-request" }, { status: 400 });
  }

  const reservation = await env.REGISTRY.getByName("global").reserve(body.client);
  if (!reservation.ok) {
    const status = reservation.reason === "busy" ? 503 : 429;
    return Response.json({ error: reservation.reason }, { status });
  }
  await env.GAME_ROOM.getByName(reservation.code).create(reservation.code);
  return Response.json({ code: reservation.code }, { status: 201 });
}

async function connect(request: Request, env: Env, code: string): Promise<Response> {
  if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
    return new Response("Expected a WebSocket", { status: 426 });
  }
  if (!isAllowedOrigin(request.headers.get("Origin"), env.ALLOWED_ORIGINS)) {
    return new Response("Forbidden", { status: 403 });
  }
  if (!isCode(code)) return new Response("Not found", { status: 404 });

  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const { success } = await env.CONNECT_LIMIT.limit({ key: ip });
  if (!success) return new Response("Slow down", { status: 429 });

  return env.GAME_ROOM.getByName(code).fetch(request);
}

async function isAuthorized(request: Request, env: Env): Promise<boolean> {
  if (!env.GAME_SERVER_SECRET) return false;
  const digest = (value: string) =>
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  const [given, expected] = await Promise.all([
    digest(request.headers.get("Authorization") ?? ""),
    digest(`Bearer ${env.GAME_SERVER_SECRET}`),
  ]);
  return crypto.subtle.timingSafeEqual(given, expected);
}
