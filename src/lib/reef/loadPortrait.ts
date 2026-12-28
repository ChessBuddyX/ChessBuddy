import { readFileSync } from "node:fs";
import { join } from "node:path";

export function loadPortrait({ id }: { id: string }) {
  return readFileSync(join(process.cwd(), "public", "reef", id + ".svg"), "utf8");
}
