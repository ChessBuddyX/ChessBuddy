import { readFileSync } from "node:fs";
import { join } from "node:path";
import { forest } from "./cast";

export function loadForestPortraits() {
  return forest.map(bot => readFileSync(join(process.cwd(), "public", "forest", bot.id + ".svg"), "utf8"));
}
