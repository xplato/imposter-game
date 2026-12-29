import { LIMITS } from "./limits";
import type {
  ChatMessage,
  Clue,
  GamePreview,
  GameView,
  Phase,
  Profile,
  Role,
  RoundResult,
  Settings,
} from "./protocol";

export interface Player extends Profile {
  id: string;
  /** Secret held by the player's browser. Must never appear in a view. */
  seat: string;
  score: number;
  left: boolean;
}

export interface Round {
  number: number;
  word: string;
  imposterId: string;
  order: string[];
  clues: Clue[];
  votes: Record<string, string>;
  result: RoundResult | null;
}

export interface GameState {
  code: string;
  settings: Settings;
  phase: Phase;
  hostId: string | null;
  players: Player[];
  round: Round | null;
  /** Words already seen by this group, including in earlier games. */
  usedWords: string[];
  /** Missing from games saved before this was tracked. */
  lastImposterId?: string | null;
  chat: ChatMessage[];
  nextChatId: number;
}

export type RandomInt = (maxExclusive: number) => number;

export class GameError extends Error {}

export const DEFAULT_SETTINGS: Settings = {
  mode: "irl",
  rounds: 3,
  cluesPerPlayer: 2,
};

export function createGame(code: string): GameState {
  return {
    code,
    settings: DEFAULT_SETTINGS,
    phase: "lobby",
    hostId: null,
    players: [],
    round: null,
    usedWords: [],
    lastImposterId: null,
    chat: [],
    nextChatId: 1,
  };
}

export function activePlayers(state: GameState): Player[] {
  return state.players.filter((player) => !player.left);
}

export function findBySeat(state: GameState, seat: string): Player | undefined {
  return activePlayers(state).find((player) => player.seat === seat);
}

export function currentPlayerId(state: GameState): string | null {
  const { round, phase, settings } = state;
  if (!round || phase !== "clues") return null;
  const given = countClues(round);
  for (let lap = 1; lap <= settings.cluesPerPlayer; lap++) {
    const next = round.order.find((id) => (given.get(id) ?? 0) < lap);
    if (next) return next;
  }
  return null;
}

function countClues(round: Round): Map<string, number> {
  const counts = new Map<string, number>();
  for (const { playerId } of round.clues) {
    counts.set(playerId, (counts.get(playerId) ?? 0) + 1);
  }
  return counts;
}

export function joinGame(
  state: GameState,
  { id, seat, profile }: { id: string; seat: string; profile: Profile },
): GameState {
  if (activePlayers(state).length >= LIMITS.maxPlayers) {
    throw new GameError("This game is full.");
  }
  const player: Player = {
    ...profile,
    name: uniqueName(state, profile.name),
    id,
    seat,
    score: 0,
    left: false,
  };
  return {
    ...state,
    players: [...state.players, player],
    hostId: state.hostId ?? id,
  };
}

export function updateProfile(
  state: GameState,
  playerId: string,
  profile: Profile,
): GameState {
  requirePhase(state, "lobby");
  return {
    ...state,
    players: state.players.map((player) =>
      player.id === playerId
        ? {
            ...player,
            ...profile,
            name: uniqueName(state, profile.name, playerId),
          }
        : player,
    ),
  };
}

function uniqueName(state: GameState, name: string, ownId?: string): string {
  const taken = new Set(
    activePlayers(state)
      .filter((player) => player.id !== ownId)
      .map((player) => player.name.toLowerCase()),
  );
  if (!taken.has(name.toLowerCase())) return name;
  for (let n = 2; ; n++) {
    const suffix = ` ${n}`;
    const base = Array.from(name)
      .slice(0, LIMITS.nameLength - suffix.length)
      .join("");
    const candidate = `${base.trimEnd()}${suffix}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}

export function removePlayer(
  state: GameState,
  playerId: string,
  presentIds: ReadonlySet<string>,
): GameState {
  if (!activePlayers(state).some((player) => player.id === playerId))
    return state;

  let next: GameState = {
    ...state,
    players: state.players.map((player) =>
      player.id === playerId ? { ...player, left: true } : player,
    ),
  };
  if (state.phase === "lobby") next = dropLeavers(next);
  if (state.hostId === playerId) next = passHost(next, presentIds);

  const { round } = next;
  const midRound = next.phase === "clues" || next.phase === "vote";
  if (!round || !midRound || !round.order.includes(playerId)) return next;

  const order = round.order.filter((id) => id !== playerId);
  const votes = Object.fromEntries(
    Object.entries(round.votes).filter(
      ([voterId, suspectId]) => voterId !== playerId && suspectId !== playerId,
    ),
  );
  next = { ...next, round: { ...round, order, votes } };

  if (playerId === round.imposterId || order.length < LIMITS.minPlayers) {
    return finishRound(next, "void");
  }
  return advance(next);
}

export function passHost(
  state: GameState,
  presentIds: ReadonlySet<string>,
): GameState {
  const candidates = activePlayers(state).filter(
    (player) => player.id !== state.hostId,
  );
  const heir =
    candidates.find((player) => presentIds.has(player.id)) ?? candidates[0];
  if (heir) return { ...state, hostId: heir.id };
  const hostStillHere = activePlayers(state).some(
    (player) => player.id === state.hostId,
  );
  return hostStillHere ? state : { ...state, hostId: null };
}

function dropLeavers(state: GameState): GameState {
  return { ...state, players: activePlayers(state) };
}

export function updateSettings(
  state: GameState,
  playerId: string,
  settings: Settings,
): GameState {
  requireHost(state, playerId);
  requirePhase(state, "lobby");
  return { ...state, settings };
}

export function startGame(
  state: GameState,
  playerId: string,
  context: DealContext,
): GameState {
  requireHost(state, playerId);
  requirePhase(state, "lobby");
  return dealRound(state, 1, context);
}

export function nextRound(
  state: GameState,
  playerId: string,
  context: DealContext,
): GameState {
  requireHost(state, playerId);
  requirePhase(state, "result");
  const { round, settings } = state;
  if (!round?.result) throw new GameError("This round isn't over yet.");
  // A round that was called off doesn't count, so play it again.
  if (round.result.outcome === "void")
    return dealRound(state, round.number, context);
  if (round.number >= settings.rounds)
    return { ...dropLeavers(state), phase: "finished" };
  return dealRound(state, round.number + 1, context);
}

export function playAgain(state: GameState, playerId: string): GameState {
  requireHost(state, playerId);
  // Also reachable from a result, so a group that's too small to go on isn't stuck.
  requirePhase(state, "finished", "result");
  const reset = dropLeavers(state);
  return {
    ...reset,
    phase: "lobby",
    round: null,
    chat: [],
    players: reset.players.map((player) => ({ ...player, score: 0 })),
  };
}

export interface DealContext {
  words: readonly string[];
  randomInt: RandomInt;
  /** Only people who are actually here get dealt in. */
  presentIds: ReadonlySet<string>;
}

function dealRound(
  state: GameState,
  number: number,
  context: DealContext,
): GameState {
  const { words, randomInt, presentIds } = context;
  const base = dropLeavers(state);
  const participants = base.players.filter((player) =>
    presentIds.has(player.id),
  );
  if (participants.length < LIMITS.minPlayers) {
    throw new GameError(`You need at least ${LIMITS.minPlayers} players.`);
  }

  const used = new Set(base.usedWords);
  const fresh = words.filter((word) => !used.has(word));
  const pool = fresh.length > 0 ? fresh : words;
  const word = pool[randomInt(pool.length)];
  const ids = participants.map((player) => player.id);
  let order = shuffle(ids, randomInt);
  const imposterId = pickImposter(order, base.lastImposterId ?? null, randomInt);
  // Going first makes the imposter easy to spot, so shuffle again if that happens.
  if (order[0] === imposterId) order = shuffle(ids, randomInt);

  return {
    ...base,
    phase: "clues",
    lastImposterId: imposterId,
    usedWords: fresh.length > 0 ? [...base.usedWords, word] : [word],
    chat: [],
    round: {
      number,
      word,
      imposterId,
      order,
      clues: [],
      votes: {},
      result: null,
    },
  };
}

function pickImposter(order: string[], lastImposterId: string | null, randomInt: RandomInt): string {
  const pick = order[randomInt(order.length)];
  // A second draw makes repeats rare. They stay possible, so nobody is ever in the clear.
  return pick === lastImposterId ? order[randomInt(order.length)] : pick;
}

function shuffle<T>(items: readonly T[], randomInt: RandomInt): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function giveClue(
  state: GameState,
  playerId: string,
  turn: number,
  text: string | null,
): GameState {
  const round = requireRound(state, "clues");
  if (turn !== round.clues.length) return state;
  if (currentPlayerId(state) !== playerId)
    throw new GameError("It's not your turn yet.");

  if (state.settings.mode === "irl") {
    return addClue(state, round, { playerId, text: null, skipped: false });
  }

  if (!text) throw new GameError("Type a word first.");
  const said = normalizeWord(text);
  if (
    round.clues.some((clue) => clue.text && normalizeWord(clue.text) === said)
  ) {
    throw new GameError("Someone already said that one.");
  }
  // Deliberately not enforced for the imposter: rejecting their guess would tell
  // them they'd just found the word.
  if (playerId !== round.imposterId && said === normalizeWord(round.word)) {
    throw new GameError("That's the secret word! Try something related.");
  }
  return addClue(state, round, { playerId, text, skipped: false });
}

export function skipTurn(
  state: GameState,
  playerId: string,
  turn: number,
): GameState {
  requireHost(state, playerId);
  const round = requireRound(state, "clues");
  const current = currentPlayerId(state);
  if (turn !== round.clues.length || !current) return state;
  return addClue(state, round, {
    playerId: current,
    text: null,
    skipped: true,
  });
}

function addClue(state: GameState, round: Round, clue: Clue): GameState {
  return advance({
    ...state,
    round: { ...round, clues: [...round.clues, clue] },
  });
}

function normalizeWord(word: string): string {
  return word
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

export function castVote(
  state: GameState,
  playerId: string,
  suspectId: string,
): GameState {
  const round = requireRound(state, "vote");
  if (!round.order.includes(playerId))
    throw new GameError("You're in from the next round.");
  if (!round.order.includes(suspectId))
    throw new GameError("You can't vote for them.");
  return advance({
    ...state,
    round: { ...round, votes: { ...round.votes, [playerId]: suspectId } },
  });
}

export function closeVote(state: GameState, playerId: string): GameState {
  requireHost(state, playerId);
  const round = requireRound(state, "vote");
  if (Object.keys(round.votes).length === 0)
    throw new GameError("Nobody has voted yet.");
  return resolveVote(state, round);
}

function resolveVote(state: GameState, round: Round): GameState {
  return finishRound(state, isCaught(round) ? "caught" : "escaped");
}

function isCaught(round: Round): boolean {
  const tally = new Map<string, number>();
  for (const suspectId of Object.values(round.votes)) {
    tally.set(suspectId, (tally.get(suspectId) ?? 0) + 1);
  }
  const against = tally.get(round.imposterId) ?? 0;
  tally.delete(round.imposterId);
  return against > Math.max(0, ...tally.values());
}

function advance(state: GameState): GameState {
  const { round, phase } = state;
  if (!round) return state;
  if (phase === "clues" && currentPlayerId(state) === null) {
    return { ...state, phase: "vote" };
  }
  if (phase === "vote" && round.order.every((id) => id in round.votes)) {
    return resolveVote(state, round);
  }
  return state;
}

function finishRound(
  state: GameState,
  outcome: RoundResult["outcome"],
): GameState {
  const round = state.round!;
  const points: Record<string, number> = {};
  if (outcome === "caught") {
    for (const id of round.order) if (id !== round.imposterId) points[id] = 1;
  } else if (outcome === "escaped") {
    // Going first with no idea what the word is deserves double.
    points[round.imposterId] = round.order[0] === round.imposterId ? 2 : 1;
  }
  return {
    ...state,
    phase: "result",
    players: state.players.map((player) => ({
      ...player,
      score: player.score + (points[player.id] ?? 0),
    })),
    round: {
      ...round,
      result: {
        outcome,
        imposterId: round.imposterId,
        word: round.word,
        votes: round.votes,
        points,
      },
    },
  };
}

export function canChat(state: Pick<GameState, "phase" | "settings">): boolean {
  return (
    state.settings.mode === "virtual" &&
    (state.phase === "vote" ||
      state.phase === "result" ||
      state.phase === "finished")
  );
}

export function addChat(
  state: GameState,
  playerId: string,
  text: string,
): GameState {
  if (!canChat(state))
    throw new GameError("Chat opens once everyone has given their words.");
  return {
    ...state,
    chat: [...state.chat, { id: state.nextChatId, playerId, text }].slice(
      -LIMITS.chatHistory,
    ),
    nextChatId: state.nextChatId + 1,
  };
}

export function viewFor(
  state: GameState,
  playerId: string,
  presentIds: ReadonlySet<string>,
): GameView {
  const { round } = state;
  const role = round ? roleOf(round, playerId) : "spectator";
  return {
    code: state.code,
    you: playerId,
    hostId: state.hostId ?? "",
    settings: state.settings,
    phase: state.phase,
    players: state.players.map(({ id, name, color, emoji, score, left }) => ({
      id,
      name,
      color,
      emoji,
      score,
      left,
      connected: presentIds.has(id),
    })),
    round: round && {
      number: round.number,
      role,
      word: role === "innocent" ? round.word : null,
      order: round.order,
      clues: round.clues,
      currentPlayerId: currentPlayerId(state),
      votedIds: Object.keys(round.votes),
      yourVote: round.votes[playerId] ?? null,
      result: round.result,
    },
    chat: state.chat,
  };
}

function roleOf(round: Round, playerId: string): Role {
  if (!round.order.includes(playerId)) return "spectator";
  return round.imposterId === playerId ? "imposter" : "innocent";
}

export function previewOf(state: GameState): GamePreview {
  const players = activePlayers(state);
  return {
    mode: state.settings.mode,
    phase: state.phase,
    full: players.length >= LIMITS.maxPlayers,
    players: players.map(({ name, color, emoji }) => ({ name, color, emoji })),
  };
}

function requireHost(state: GameState, playerId: string): void {
  if (state.hostId !== playerId)
    throw new GameError("Only the host can do that.");
}

function requirePhase(state: GameState, ...phases: Phase[]): void {
  if (!phases.includes(state.phase))
    throw new GameError("You can't do that right now.");
}

function requireRound(state: GameState, phase: Phase): Round {
  requirePhase(state, phase);
  if (!state.round) throw new GameError("There's no round in progress.");
  return state.round;
}
