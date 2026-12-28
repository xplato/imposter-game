# Imposter

A bluffing game for 3 to 10 friends. Everyone sees the same secret word, except the imposter. Take turns saying one related word each, then vote on who was faking it.

Play in person, saying your words out loud, or online, with typed words and a chat. There are no accounts and no ads.

## Running it locally

You need Node.js 22.19 or later and pnpm.

```bash
pnpm install
cp .env.example .env.local
# Set GAME_SERVER_SECRET in .env.local to the output of: openssl rand -hex 32
pnpm dev
```

This starts the website on http://localhost:3000 and the game server on http://localhost:8787.

A game needs at least three players. To play all of them yourself, open the join link in several tabs and add `?player=2`, `?player=3` and so on. This only works in development.

| Command              | What it does                                  |
| -------------------- | --------------------------------------------- |
| `pnpm dev`           | Runs the website and the game server together |
| `pnpm test`          | Tests the rules and the message validation    |
| `pnpm typecheck`     | Type-checks the website and the game server   |
| `pnpm lint`          | Runs ESLint                                   |
| `pnpm deploy:server` | Deploys the game server to Cloudflare         |

## How it's built

- **Website** (`app/`, `components/`): Next.js, hosted on Vercel.
- **Game server** (`worker/`): a Cloudflare Worker. Each game is a [Durable Object](https://developers.cloudflare.com/durable-objects/) that browsers connect to over a WebSocket.
- **Rules** (`game/`): plain TypeScript with no I/O, shared by both. The secret words are in `game/words.ts`.

The server builds a separate view of the game for each player. The imposter's browser never receives the word, and nobody's browser learns who the imposter is until the vote is over.

## Limits

There are no accounts, so these keep bots from running up a bill:

- Creating a game goes through [Vercel BotID](https://vercel.com/docs/botid), and the game server only accepts new games from the website.
- Each visitor can create 10 games every 10 minutes, and there can be 200 games at a time across the site (`MAX_ACTIVE_GAMES` in `wrangler.jsonc`).
- Games are deleted after 3 hours without activity, or after 10 minutes if nobody joins.
- Each connection can only send so many messages, and text lengths are capped.

On the free plans of Vercel and Cloudflare, going over a limit stops the service instead of costing money. If you move to a paid plan, set a spending limit.

## Deploying

1. Deploy the game server, then set its two secrets.

   ```bash
   pnpm wrangler login
   pnpm wrangler secret put GAME_SERVER_SECRET
   pnpm wrangler secret put ALLOWED_ORIGINS   # e.g. https://your-site.example
   pnpm deploy:server
   ```

2. Import the repository into Vercel and set these environment variables:

   - `NEXT_PUBLIC_GAME_SERVER_URL`: the address of the Worker you just deployed
   - `GAME_SERVER_SECRET`: the same value as in step 1

3. If your site's address changes, update `ALLOWED_ORIGINS` to match.
