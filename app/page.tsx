import { HeartIcon } from "lucide-react";
import { Wordmark } from "@/components/game/eye";
import { DealtCards } from "@/components/home/dealt-cards";
import { Start } from "@/components/home/start";

const STEPS = [
  {
    title: "Get a card",
    body: "Everyone sees the same secret word, except the imposter. They only see that they’re the imposter.",
  },
  {
    title: "Say a word",
    body: "Take turns giving one related word. Make it close enough to prove you know, but vague enough not to give it away.",
  },
  {
    title: "Point fingers",
    body: "After a few turns each, talk it over and vote on who’s been bluffing.",
  },
  {
    title: "Keep score",
    body: "Catch the imposter and everyone else gets a point. If they get away with it, they score instead, and bluffing first is worth double.",
  },
];

export default function Home() {
  return (
    <>
      <main className="flex min-h-svh flex-col bg-felt text-white">
        <header className="mx-auto flex h-18 w-full max-w-6xl items-center justify-between px-6">
          <Wordmark />
          <a
            href="#how-to-play"
            className="rounded-md font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-white/60"
          >
            How to play
          </a>
        </header>
        <div className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-x-12 gap-y-8 px-6 pb-12 lg:grid-cols-[1.3fr_1fr] lg:pb-20">
          <div className="lg:order-2">
            <DealtCards />
          </div>
          <div className="flex flex-col items-center gap-8 text-center lg:items-start lg:text-left">
            <h1 className="font-display text-[clamp(3.25rem,14vw,6.5rem)] lg:text-[clamp(4.75rem,7.4vw,6.75rem)]">
              Everyone knows <br />
              the word. <br />
              Except one.
            </h1>
            <p className="max-w-md text-lg text-balance text-white/90">
              A bluffing game for 3 to 10 friends, around a table or online. No accounts, no ads.
            </p>
            <Start />
          </div>
        </div>
      </main>
      <section id="how-to-play" className="mx-auto w-full max-w-6xl px-6 py-20 lg:py-28">
        <h2 className="font-display mb-12 text-5xl lg:text-6xl">How to play</h2>
        <ol className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ title, body }, i) => (
            <li key={title} className="flex flex-col gap-3">
              <span
                aria-hidden
                className="font-display grid aspect-5/7 w-12 place-items-center rounded-md bg-paper text-2xl text-felt shadow-card"
              >
                {i + 1}
              </span>
              <h3 className="font-display mt-2 text-3xl">{title}</h3>
              <p className="text-pretty text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>
      </section>
      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-4 px-6 pb-10">
        <Wordmark />
        <a
          href="https://www.tristan.fyi"
          className="flex items-center gap-1 rounded-md text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Made with
          <HeartIcon role="img" aria-label="love" className="size-4 fill-primary text-primary" />
          in Salt Lake City
        </a>
      </footer>
    </>
  );
}
