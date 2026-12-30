import { guestPack, library, starter } from "@/backend/lib/puzzles/woodpecker";

export function GET() {
  return Response.json({ guestPack: guestPack(), starter, librarySize: library.length });
}
