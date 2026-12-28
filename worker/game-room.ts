import { DurableObject } from "cloudflare:workers";
import {
  activePlayers,
  addChat,
  castVote,
  closeVote,
  createGame,
  findBySeat,
  GameError,
  giveClue,
  joinGame,
  nextRound,
  passHost,
  playAgain,
  previewOf,
  removePlayer,
  skipTurn,
  startGame,
  updateProfile,
  updateSettings,
  viewFor,
  type DealContext,
  type GameState,
} from "../game/engine";
import {
  parseClientMessage,
  type ClientMessage,
  type GoneReason,
  type ServerMessage,
} from "../game/protocol";
import { WORDS } from "../game/words";
import type { Env } from "./env";
import { secureRandomInt } from "./random";
import { MAX_GAME_LIFETIME } from "./registry";

const SECOND = 1000;
const MINUTE = 60 * SECOND;

const EMPTY_TTL = 10 * MINUTE;
const IDLE_TTL = 3 * 60 * MINUTE;
const HOST_GRACE = 60 * SECOND;

const MAX_SOCKETS = 40;
const MAX_MESSAGE_LENGTH = 2048;
const MESSAGE_BURST = 20;
const MESSAGES_PER_SECOND = 4;

interface Attachment {
  playerId: string | null;
}

interface Meta {
  createdAt: number;
  lastActivityAt: number;
  hostAwaySince: number | null;
}

export class GameRoom extends DurableObject<Env> {
  private game: GameState | null;
  private meta: Meta;
  private budgets = new WeakMap<WebSocket, { tokens: number; at: number }>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.game = ctx.storage.kv.get<GameState>("game") ?? null;
    this.meta = ctx.storage.kv.get<Meta>("meta") ?? {
      createdAt: 0,
      lastActivityAt: 0,
      hostAwaySince: null,
    };
    // Lets browsers check that the line is alive without waking us up.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async create(code: string): Promise<void> {
    const now = Date.now();
    this.game = createGame(code);
    this.meta = { createdAt: now, lastActivityAt: now, hostAwaySince: null };
    this.save();
    await this.scheduleAlarm();
  }

  async fetch(): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();

    // Browsers can't read the status of a failed upgrade, so accept and then explain.
    if (!this.game) {
      server.accept();
      server.send(JSON.stringify({ type: "gone", reason: "not-found" } satisfies ServerMessage));
      server.close(4004, "not-found");
      return new Response(null, { status: 101, webSocket: client });
    }
    if (this.ctx.getWebSockets().length >= MAX_SOCKETS) {
      return new Response("Too many connections", { status: 503 });
    }

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ playerId: null } satisfies Attachment);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(socket: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (!this.game) return this.dismiss(socket, "expired");
    if (typeof raw !== "string" || raw.length > MAX_MESSAGE_LENGTH || !this.spendToken(socket)) {
      socket.close(1008, "Too much");
      return;
    }
    const message = parseClientMessage(raw);
    if (!message) return;

    try {
      await this.handle(socket, message);
    } catch (error) {
      if (!(error instanceof GameError)) throw error;
      send(socket, { type: "error", message: error.message });
    }
  }

  async webSocketClose(socket: WebSocket): Promise<void> {
    await this.disconnected(socket);
  }

  async webSocketError(socket: WebSocket): Promise<void> {
    await this.disconnected(socket);
  }

  async alarm(): Promise<void> {
    if (!this.game) return;
    if (Date.now() >= this.expiresAt()) {
      await this.destroy("expired");
      return;
    }
    if (this.watchHost()) {
      this.save();
      this.broadcast();
    }
    await this.scheduleAlarm();
  }

  private async handle(socket: WebSocket, message: ClientMessage): Promise<void> {
    if (message.type === "hello" || message.type === "join") {
      await this.seat(socket, message);
      return;
    }

    const playerId = playerOf(socket);
    if (!playerId) return;

    if (message.type === "leave" || message.type === "remove") {
      const leaving = message.type === "leave" ? playerId : message.playerId;
      if (leaving !== playerId && this.game!.hostId !== playerId) {
        throw new GameError("Only the host can do that.");
      }
      await this.vacate(leaving, message.type === "leave" ? "left" : "removed");
      return;
    }

    const before = this.game!;
    this.game = this.apply(before, playerId, message);
    if (this.game === before) return;
    await this.commit();
  }

  private apply(game: GameState, playerId: string, message: ClientMessage): GameState {
    switch (message.type) {
      case "profile":
        return updateProfile(game, playerId, message.profile);
      case "settings":
        return updateSettings(game, playerId, message.settings);
      case "start":
        return startGame(game, playerId, this.dealContext());
      case "clue":
        return giveClue(game, playerId, message.turn, message.text);
      case "skip":
        return skipTurn(game, playerId, message.turn);
      case "vote":
        return castVote(game, playerId, message.suspectId);
      case "close-vote":
        return closeVote(game, playerId);
      case "next":
        return nextRound(game, playerId, this.dealContext());
      case "again":
        return playAgain(game, playerId);
      case "chat":
        return addChat(game, playerId, message.text);
      default:
        return game;
    }
  }

  private dealContext(): DealContext {
    return { words: WORDS, randomInt: secureRandomInt, presentIds: this.presentIds() };
  }

  private async seat(
    socket: WebSocket,
    message: Extract<ClientMessage, { type: "hello" | "join" }>,
  ): Promise<void> {
    let player = findBySeat(this.game!, message.seat);
    if (!player) {
      if (message.type === "hello") {
        send(socket, { type: "preview", preview: previewOf(this.game!) });
        return;
      }
      const id = crypto.randomUUID();
      this.game = joinGame(this.game!, { id, seat: message.seat, profile: message.profile });
      player = findBySeat(this.game, message.seat)!;
    }
    socket.serializeAttachment({ playerId: player.id } satisfies Attachment);
    await this.commit();
  }

  private async vacate(playerId: string, reason: GoneReason): Promise<void> {
    this.game = removePlayer(this.game!, playerId, this.presentIds());
    for (const socket of this.ctx.getWebSockets()) {
      if (playerOf(socket) === playerId) this.dismiss(socket, reason);
    }
    if (activePlayers(this.game).length === 0) {
      await this.destroy("expired");
      return;
    }
    await this.commit();
  }

  private async disconnected(socket: WebSocket): Promise<void> {
    const playerId = playerOf(socket);
    socket.serializeAttachment({ playerId: null } satisfies Attachment);
    if (!this.game || !playerId) return;
    this.watchHost();
    this.save();
    this.broadcast();
    await this.scheduleAlarm();
  }

  private presentIds(): Set<string> {
    const ids = new Set<string>();
    for (const socket of this.ctx.getWebSockets()) {
      const id = playerOf(socket);
      if (id && socket.readyState === WebSocket.OPEN) ids.add(id);
    }
    return ids;
  }

  private watchHost(): boolean {
    const { hostId } = this.game!;
    const present = this.presentIds();
    if (!hostId || present.has(hostId)) {
      this.meta.hostAwaySince = null;
      return false;
    }
    this.meta.hostAwaySince ??= Date.now();
    const overdue = Date.now() - this.meta.hostAwaySince >= HOST_GRACE;
    if (!overdue || present.size === 0) return false;
    this.game = passHost(this.game!, present);
    this.meta.hostAwaySince = null;
    return true;
  }

  private async commit(): Promise<void> {
    this.meta.lastActivityAt = Date.now();
    this.watchHost();
    this.save();
    this.broadcast();
    await this.scheduleAlarm();
  }

  private save(): void {
    this.ctx.storage.kv.put("game", this.game);
    this.ctx.storage.kv.put("meta", this.meta);
  }

  private broadcast(): void {
    const present = this.presentIds();
    for (const socket of this.ctx.getWebSockets()) {
      const playerId = playerOf(socket);
      if (playerId) send(socket, { type: "state", view: viewFor(this.game!, playerId, present) });
      else send(socket, { type: "preview", preview: previewOf(this.game!) });
    }
  }

  private expiresAt(): number {
    const { createdAt, lastActivityAt } = this.meta;
    const ttl = activePlayers(this.game!).length === 0 ? EMPTY_TTL : IDLE_TTL;
    return Math.min(lastActivityAt + ttl, createdAt + MAX_GAME_LIFETIME);
  }

  private async scheduleAlarm(): Promise<void> {
    const { hostAwaySince } = this.meta;
    const handover =
      hostAwaySince !== null && this.presentIds().size > 0 ? hostAwaySince + HOST_GRACE : Infinity;
    const due = Math.min(this.expiresAt(), handover);
    const current = await this.ctx.storage.getAlarm();
    if (current === null || due < current) await this.ctx.storage.setAlarm(due);
  }

  private async destroy(reason: GoneReason): Promise<void> {
    const code = this.game?.code;
    this.game = null;
    for (const socket of this.ctx.getWebSockets()) this.dismiss(socket, reason);
    await this.ctx.storage.deleteAll();
    if (code) await this.env.REGISTRY.getByName("global").release(code);
  }

  private dismiss(socket: WebSocket, reason: GoneReason): void {
    send(socket, { type: "gone", reason });
    socket.serializeAttachment({ playerId: null } satisfies Attachment);
    try {
      socket.close(4000, reason);
    } catch {
      // Already closed.
    }
  }

  private spendToken(socket: WebSocket): boolean {
    const now = Date.now();
    const last = this.budgets.get(socket) ?? { tokens: MESSAGE_BURST, at: now };
    const refilled = last.tokens + ((now - last.at) / SECOND) * MESSAGES_PER_SECOND;
    const tokens = Math.min(MESSAGE_BURST, refilled) - 1;
    this.budgets.set(socket, { tokens, at: now });
    return tokens >= 0;
  }
}

function playerOf(socket: WebSocket): string | null {
  return (socket.deserializeAttachment() as Attachment | null)?.playerId ?? null;
}

function send(socket: WebSocket, message: ServerMessage): void {
  try {
    socket.send(JSON.stringify(message));
  } catch {
    // The socket is closing; its close handler will tidy up.
  }
}
