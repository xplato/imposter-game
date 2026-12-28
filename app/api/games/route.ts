import { checkBotId } from "botid/server";
import { createHmac } from "node:crypto";

const MESSAGES: Record<number, string> = {
  429: "You’ve started a lot of games. Give it a few minutes.",
  503: "Every table is taken right now. Try again in a bit.",
};

export async function POST(request: Request) {
  const { isBot } = await checkBotId();
  if (isBot) {
    return Response.json({ error: "That looked automated. Please try again." }, { status: 403 });
  }

  const secret = process.env.GAME_SERVER_SECRET;
  const server = process.env.NEXT_PUBLIC_GAME_SERVER_URL;
  if (!secret || !server) {
    console.error("GAME_SERVER_SECRET or NEXT_PUBLIC_GAME_SERVER_URL is not set");
    return failure();
  }

  // Enough to count games per visitor without the game server ever seeing an IP address.
  const ip = request.headers.get("x-real-ip") ?? "unknown";
  const client = createHmac("sha256", secret).update(ip).digest("hex");

  try {
    const response = await fetch(new URL("/games", server), {
      method: "POST",
      headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
      body: JSON.stringify({ client }),
      signal: AbortSignal.timeout(8_000),
    });
    if (response.ok) {
      const { code } = (await response.json()) as { code: string };
      return Response.json({ code }, { status: 201 });
    }
    const message = MESSAGES[response.status];
    if (message) return Response.json({ error: message }, { status: response.status });
    console.error(`Game server responded with ${response.status}`);
  } catch (error) {
    console.error("Couldn't reach the game server", error);
  }
  return failure();
}

function failure() {
  return Response.json(
    { error: "Couldn’t start a game. Please try again in a moment." },
    { status: 502 },
  );
}
