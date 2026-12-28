import { initBotId } from "botid/client/core";

initBotId({ protect: [{ path: "/api/games", method: "POST" }] });
