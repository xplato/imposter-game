import type { GameRoom } from "./game-room";
import type { Registry } from "./registry";

export interface Env {
  GAME_ROOM: DurableObjectNamespace<GameRoom>;
  REGISTRY: DurableObjectNamespace<Registry>;
  CONNECT_LIMIT: RateLimit;
  MAX_ACTIVE_GAMES: number;
  /** Shared with the Next.js server, which is the only thing allowed to create games. */
  GAME_SERVER_SECRET: string;
  /** Comma-separated site origins. `*` matches within one host label. */
  ALLOWED_ORIGINS: string;
}
