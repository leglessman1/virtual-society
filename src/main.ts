import { GameClient } from "./game/client";

const canvas = document.querySelector<HTMLCanvasElement>("#game");
if (!canvas) throw new Error("Missing canvas");

const game = new GameClient(canvas);
game.start();
