"use client";

import { WebSocket as ReconnectingWebSocket } from "partysocket";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type {
  ClientMessage,
  GamePreview,
  GameView,
  GoneReason,
  ServerMessage,
} from "@/game/protocol";
import { forgetSeat, seatFor } from "@/lib/profile";

const PING_INTERVAL = 25_000;
const PONG_TIMEOUT = 4_000;

export interface Room {
  /** True once we've been connected and lost it, rather than while first connecting. */
  reconnecting: boolean;
  preview: GamePreview | null;
  view: GameView | null;
  gone: GoneReason | null;
}

const INITIAL: Room = { reconnecting: false, preview: null, view: null, gone: null };

function socketUrl(code: string): string {
  const url = new URL(`/games/${code}/socket`, process.env.NEXT_PUBLIC_GAME_SERVER_URL);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.href;
}

export function useRoom(code: string) {
  const [room, setRoom] = useState<Room>(INITIAL);
  const socketRef = useRef<ReconnectingWebSocket | null>(null);

  useEffect(() => {
    const socket = new ReconnectingWebSocket(socketUrl(code), undefined, {
      minReconnectionDelay: 400 + Math.random() * 600,
      maxReconnectionDelay: 8_000,
      connectionTimeout: 6_000,
      // A tap made while offline shouldn't take effect at some later moment.
      maxEnqueuedMessages: 0,
    });
    socketRef.current = socket;
    let pongTimer: ReturnType<typeof setTimeout> | undefined;

    socket.addEventListener("open", () => {
      socket.send(JSON.stringify({ type: "hello", seat: seatFor(code) } satisfies ClientMessage));
      setRoom((current) => ({ ...current, reconnecting: false }));
    });

    socket.addEventListener("close", () => {
      clearTimeout(pongTimer);
      setRoom((current) => (current.gone ? current : { ...current, reconnecting: true }));
    });

    socket.addEventListener("message", ({ data }: MessageEvent<string>) => {
      if (data === "pong") {
        clearTimeout(pongTimer);
        return;
      }
      const message = JSON.parse(data) as ServerMessage;
      switch (message.type) {
        case "preview":
          setRoom((current) => ({ ...current, preview: message.preview, view: null }));
          break;
        case "state":
          setRoom((current) => ({ ...current, view: message.view }));
          break;
        case "error":
          toast(message.message);
          break;
        case "gone":
          forgetSeat(code);
          setRoom({ ...INITIAL, gone: message.reason });
          socket.close();
          break;
      }
    });

    const checkAlive = () => {
      if (document.hidden || socket.readyState !== ReconnectingWebSocket.OPEN) return;
      clearTimeout(pongTimer);
      socket.send("ping");
      pongTimer = setTimeout(() => socket.reconnect(), PONG_TIMEOUT);
    };
    const pinger = setInterval(checkAlive, PING_INTERVAL);
    document.addEventListener("visibilitychange", checkAlive);
    window.addEventListener("online", checkAlive);

    return () => {
      clearInterval(pinger);
      clearTimeout(pongTimer);
      document.removeEventListener("visibilitychange", checkAlive);
      window.removeEventListener("online", checkAlive);
      socket.close();
      socketRef.current = null;
    };
  }, [code]);

  const send = useCallback((message: ClientMessage) => {
    const socket = socketRef.current;
    if (socket?.readyState !== ReconnectingWebSocket.OPEN) {
      toast("Hang on, reconnecting…");
      return;
    }
    socket.send(JSON.stringify(message));
  }, []);

  return { room, send };
}
