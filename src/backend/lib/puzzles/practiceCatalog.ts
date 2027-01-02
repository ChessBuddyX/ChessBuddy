import { levels } from "@/app/components/puzzles/village";
import { LEVEL_SIZE } from "../training/personal";
import catalog from "./village.json";

// The original houses are addressed by position in saved queues and previews.
// Rush can draw from the entire file without creating extra Village levels.
export const practiceCatalog = catalog.slice(0, levels.length * LEVEL_SIZE);
