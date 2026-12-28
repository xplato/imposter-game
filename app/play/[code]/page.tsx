import type { Metadata } from "next";
import { Suspense } from "react";
import { Dealing, Room } from "@/components/game/room";

// The same for every code, so link previews never have to touch the game server.
export const metadata: Metadata = {
  title: "Join the game",
  robots: { index: false },
};

export default function PlayPage() {
  return (
    <Suspense fallback={<Dealing />}>
      <Room />
    </Suspense>
  );
}
