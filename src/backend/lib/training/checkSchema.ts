import { z } from "zod";
import { MAX_DECISIONS } from "./combination";

const uci = z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/);
const evaluation = z.number().min(-100000).max(100000);
export const puzzleChecksSchema = z.array(z.object({
  move: uci, score: evaluation, alternative: uci.optional(), second: evaluation.optional(),
})).max(MAX_DECISIONS);
