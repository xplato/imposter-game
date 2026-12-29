import { describe, expect, it } from "vitest";
import {
  addChat,
  castVote,
  closeVote,
  createGame,
  currentPlayerId,
  GameError,
  giveClue,
  joinGame,
  nextRound,
  passHost,
  playAgain,
  removePlayer,
  skipTurn,
  startGame,
  updateSettings,
  viewFor,
  type GameState,
} from "./engine";
import { LIMITS } from "./limits";
import type { Settings } from "./protocol";

const WORDS = ["Beach", "Piano", "Volcano"];
const everyone = (state: GameState) => new Set(state.players.map((player) => player.id));

const last = (max: number) => max - 1;
const first = () => 0;

function lobby(ids = ["a", "b", "c", "d"], settings: Partial<Settings> = {}): GameState {
  const state = ids.reduce(
    (game, id) =>
      joinGame(game, {
        id,
        seat: `seat-of-${id}`,
        profile: { name: id.toUpperCase(), color: "sky", emoji: "🦊" },
      }),
    createGame("ABCDEFGH"),
  );
  return updateSettings(state, "a", { mode: "irl", rounds: 2, cluesPerPlayer: 2, ...settings });
}

function deal(state: GameState, randomInt = last): GameState {
  return startGame(state, "a", { words: WORDS, randomInt, presentIds: everyone(state) });
}

function sayEverything(state: GameState): GameState {
  let next = state;
  for (let id = currentPlayerId(next); id; id = currentPlayerId(next)) {
    const turn = next.round!.clues.length;
    next = giveClue(next, id, turn, `clue${turn}`);
  }
  return next;
}

function vote(state: GameState, votes: Record<string, string>): GameState {
  return Object.entries(votes).reduce((next, [voter, suspect]) => castVote(next, voter, suspect), state);
}

const scores = (state: GameState) =>
  Object.fromEntries(state.players.map((player) => [player.id, player.score]));

describe("lobby", () => {
  it("makes the first person to join the host", () => {
    expect(lobby().hostId).toBe("a");
  });

  it("keeps names distinct without exceeding the length limit", () => {
    const long = "x".repeat(LIMITS.nameLength);
    let state = createGame("ABCDEFGH");
    for (const id of ["a", "b", "c"]) {
      state = joinGame(state, { id, seat: id, profile: { name: long, color: "sky", emoji: "🦊" } });
    }
    const names = state.players.map((player) => player.name);
    expect(new Set(names).size).toBe(3);
    expect(names.every((name) => name.length <= LIMITS.nameLength)).toBe(true);
  });

  it("turns people away when full", () => {
    const ids = Array.from({ length: LIMITS.maxPlayers }, (_, i) => `p${i}`);
    const full = ids.reduce(
      (game, id) =>
        joinGame(game, { id, seat: id, profile: { name: id, color: "sky", emoji: "🦊" } }),
      createGame("ABCDEFGH"),
    );
    expect(() =>
      joinGame(full, { id: "z", seat: "z", profile: { name: "z", color: "sky", emoji: "🦊" } }),
    ).toThrow(GameError);
  });

  it("only lets the host start, and only with enough people present", () => {
    const state = lobby();
    const context = { words: WORDS, randomInt: last, presentIds: everyone(state) };
    expect(() => startGame(state, "b", context)).toThrow(GameError);
    expect(() =>
      startGame(state, "a", { ...context, presentIds: new Set(["a", "b"]) }),
    ).toThrow(GameError);
  });

  it("deals in only the people who are here", () => {
    const state = lobby();
    const started = startGame(state, "a", {
      words: WORDS,
      randomInt: last,
      presentIds: new Set(["a", "b", "c"]),
    });
    expect(started.round!.order).toEqual(["a", "b", "c"]);
    expect(viewFor(started, "d", everyone(started)).round!.role).toBe("spectator");
  });
});

describe("dealing", () => {
  const drawing = (...draws: number[]) => (max: number) => draws.shift() ?? last(max);
  // The first draw picks the word, and the rest leave the order as it was.
  const unshuffled = [0, 3, 2, 1];

  it("rarely has the imposter go first, and otherwise treats every position the same", () => {
    const counts = [0, 0, 0, 0];
    for (let pick = 0; pick < 4; pick++) {
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 3; j++) {
          for (let k = 0; k < 2; k++) {
            const { order, imposterId } = deal(lobby(), drawing(...unshuffled, pick, i, j, k)).round!;
            counts[order.indexOf(imposterId)]++;
          }
        }
      }
    }
    expect(counts).toEqual([6, 30, 30, 30]);
  });

  it("rarely picks the same imposter twice in a row, even in a new game", () => {
    let state = vote(sayEverything(deal(lobby(undefined, { rounds: 1 }))), {
      a: "d",
      b: "d",
      c: "d",
      d: "d",
    });
    state = nextRound(state, "a", { words: WORDS, randomInt: last, presentIds: everyone(state) });
    state = playAgain(state, "a");

    const counts: Record<string, number> = { a: 0, b: 0, c: 0, d: 0 };
    for (let pick = 0; pick < 4; pick++) {
      for (let redraw = 0; redraw < 4; redraw++) {
        counts[deal(state, drawing(...unshuffled, pick, redraw)).round!.imposterId]++;
      }
    }
    expect(counts).toEqual({ a: 5, b: 5, c: 5, d: 1 });
  });
});

describe("secrets", () => {
  it("never tells the imposter the word, or anyone who the imposter is", () => {
    let state = deal(lobby());
    const { imposterId, word } = state.round!;
    const check = () => {
      for (const { id } of state.players) {
        const view = viewFor(state, id, everyone(state));
        const json = JSON.stringify(view);
        expect(json).not.toContain("imposterId");
        expect(json).not.toContain("seat-of-");
        if (id === imposterId) expect(json).not.toContain(word);
        else expect(view.round!.word).toBe(word);
      }
    };
    check();
    state = sayEverything(state);
    check();
    state = castVote(state, "a", "b");
    check();
    expect(viewFor(state, "b", everyone(state)).round).toMatchObject({
      votedIds: ["a"],
      yourVote: null,
    });
  });

  it("doesn't tell people who joined mid-round the word either", () => {
    const state = joinGame(deal(lobby()), {
      id: "late",
      seat: "late",
      profile: { name: "Late", color: "sky", emoji: "🦊" },
    });
    const view = viewFor(state, "late", everyone(state));
    expect(view.round).toMatchObject({ role: "spectator", word: null });
    expect(JSON.stringify(view)).not.toContain(state.round!.word);
  });
});

describe("clues", () => {
  it("goes around the table the configured number of times, then opens the vote", () => {
    let state = deal(lobby(["a", "b", "c"]));
    const spoken: string[] = [];
    for (let id = currentPlayerId(state); id; id = currentPlayerId(state)) {
      spoken.push(id);
      state = giveClue(state, id, state.round!.clues.length, null);
    }
    expect(spoken).toEqual(["a", "b", "c", "a", "b", "c"]);
    expect(state.phase).toBe("vote");
  });

  it("ignores a double tap and rejects speaking out of turn", () => {
    const state = giveClue(deal(lobby()), "a", 0, null);
    expect(giveClue(state, "a", 0, null)).toBe(state);
    expect(() => giveClue(state, "a", 1, null)).toThrow(GameError);
  });

  it("rejects the secret word from innocents, but not from the imposter", () => {
    let state = deal(lobby(["a", "b", "c"], { mode: "virtual" }));
    const word = state.round!.word;
    expect(() => giveClue(state, "a", 0, ` ${word.toUpperCase()}! `)).toThrow(/secret word/);
    state = giveClue(state, "a", 0, "sand");
    expect(() => giveClue(state, "b", 1, "Sand")).toThrow(/already said/);
    state = giveClue(state, "b", 1, "waves");
    expect(() => giveClue(state, state.round!.imposterId, 2, word)).not.toThrow();
  });

  it("lets the host skip someone", () => {
    const state = skipTurn(deal(lobby()), "a", 0);
    expect(state.round!.clues).toEqual([{ playerId: "a", text: null, skipped: true }]);
    expect(currentPlayerId(state)).toBe("b");
    expect(() => skipTurn(state, "b", 1)).toThrow(GameError);
  });
});

describe("scoring", () => {
  it("gives everyone else a point when the imposter is caught", () => {
    const state = vote(sayEverything(deal(lobby())), { a: "d", b: "d", c: "a", d: "a" });
    // Two votes each: a tie isn't enough.
    expect(state.round!.result!.outcome).toBe("escaped");

    const caught = vote(sayEverything(deal(lobby())), { a: "d", b: "d", c: "d", d: "a" });
    expect(caught.round!.result!.outcome).toBe("caught");
    expect(scores(caught)).toEqual({ a: 1, b: 1, c: 1, d: 0 });
  });

  it("gives the imposter one point for escaping, or two if they went first", () => {
    const wentLast = vote(sayEverything(deal(lobby())), { a: "b", b: "a", c: "a", d: "a" });
    expect(scores(wentLast)).toMatchObject({ d: 1 });

    const dealt = deal(lobby(), first);
    const { imposterId, order } = dealt.round!;
    expect(imposterId).toBe(order[0]);
    const scapegoat = order[1];
    const wentFirst = vote(
      sayEverything(dealt),
      Object.fromEntries(order.map((id) => [id, scapegoat])),
    );
    expect(wentFirst.round!.result!.points).toEqual({ [imposterId]: 2 });
  });

  it("lets the imposter's own vote be the one that sinks them", () => {
    const state = vote(sayEverything(deal(lobby())), { a: "d", b: "c", c: "b", d: "d" });
    expect(state.round!.result).toMatchObject({ outcome: "caught", votes: { d: "d" } });
  });

  it("lets people change their mind until the last vote is in", () => {
    const state = vote(sayEverything(deal(lobby(["a", "b", "c"]))), { a: "b" });
    const changed = vote(state, { a: "c", b: "c", c: "a" });
    expect(changed.round!.result!.votes).toEqual({ a: "c", b: "c", c: "a" });
  });

  it("lets the host close the vote once at least one is in", () => {
    const open = sayEverything(deal(lobby()));
    expect(() => closeVote(open, "a")).toThrow(GameError);
    expect(closeVote(castVote(open, "a", "d"), "a").round!.result!.outcome).toBe("caught");
  });
});

describe("leaving", () => {
  it("calls the round off if the imposter leaves, and replays it", () => {
    const dealt = deal(lobby());
    const state = removePlayer(dealt, "d", everyone(dealt));
    expect(state.phase).toBe("result");
    expect(state.round!.result!.outcome).toBe("void");
    expect(scores(state)).toEqual({ a: 0, b: 0, c: 0, d: 0 });

    const next = nextRound(state, "a", {
      words: WORDS,
      randomInt: last,
      presentIds: everyone(state),
    });
    expect(next.round!.number).toBe(1);
    expect(next.players.map((player) => player.id)).toEqual(["a", "b", "c"]);
    expect(next.round!.word).not.toBe(state.round!.word);
  });

  it("skips over an innocent who leaves on their turn", () => {
    const dealt = giveClue(deal(lobby()), "a", 0, null);
    const state = removePlayer(dealt, "b", everyone(dealt));
    expect(state.phase).toBe("clues");
    expect(currentPlayerId(state)).toBe("c");
  });

  it("finishes the vote if the person leaving was the last one out", () => {
    const voting = vote(sayEverything(deal(lobby())), { b: "d", c: "d", d: "b" });
    const state = removePlayer(voting, "a", everyone(voting));
    expect(state.round!.result!.outcome).toBe("caught");
    expect(state.hostId).toBe("b");
  });

  it("passes the host role to someone who's connected", () => {
    expect(passHost(lobby(), new Set(["c"])).hostId).toBe("c");
    expect(removePlayer(lobby(), "a", new Set(["d"])).hostId).toBe("d");
  });

  it("gives an empty game to whoever joins next", () => {
    let state = lobby(["a"]);
    state = removePlayer(state, "a", new Set());
    expect(state.hostId).toBeNull();
    state = joinGame(state, { id: "z", seat: "z", profile: { name: "Z", color: "sky", emoji: "🦊" } });
    expect(state.hostId).toBe("z");
  });
});

describe("a whole game", () => {
  it("plays every round with a fresh word, then resets for another", () => {
    let state = deal(lobby());
    const context = () => ({ words: WORDS, randomInt: last, presentIds: everyone(state) });
    const seen = [state.round!.word];
    state = vote(sayEverything(state), { a: "d", b: "d", c: "d", d: "d" });
    state = nextRound(state, "a", context());
    seen.push(state.round!.word);
    state = vote(sayEverything(state), { a: "d", b: "d", c: "d", d: "d" });
    state = nextRound(state, "a", context());
    expect(state.phase).toBe("finished");
    expect(scores(state)).toEqual({ a: 2, b: 2, c: 2, d: 0 });

    state = playAgain(state, "a");
    expect(state).toMatchObject({ phase: "lobby", round: null });
    expect(scores(state)).toEqual({ a: 0, b: 0, c: 0, d: 0 });
    state = deal(state);
    seen.push(state.round!.word);
    expect(new Set(seen).size).toBe(3);
  });
});

describe("chat", () => {
  it("opens with the vote, in virtual mode only", () => {
    const virtual = deal(lobby(["a", "b", "c"], { mode: "virtual" }));
    expect(() => addChat(virtual, "a", "hi")).toThrow(GameError);
    expect(addChat(sayEverything(virtual), "a", "hi").chat).toHaveLength(1);
    expect(() => addChat(sayEverything(deal(lobby())), "a", "hi")).toThrow(GameError);
  });

  it("keeps only recent messages", () => {
    let state = sayEverything(deal(lobby(["a", "b", "c"], { mode: "virtual" })));
    for (let i = 0; i < LIMITS.chatHistory + 5; i++) state = addChat(state, "a", `${i}`);
    expect(state.chat).toHaveLength(LIMITS.chatHistory);
    expect(state.chat.at(-1)!.text).toBe(`${LIMITS.chatHistory + 4}`);
  });
});
