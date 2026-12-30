import type { OpeningDetail, OpeningLineSummary } from "@/backend/lib/openings/openingCatalog";

export function variationGroups(lines: OpeningLineSummary[]) {
  const counts = new Map<string, number>();
  for (const { variationTag } of lines) counts.set(variationTag, (counts.get(variationTag) ?? 0) + 1);
  return Array.from(counts, ([tag, count]) => ({ tag, count })).sort((a, b) =>
    Number(b.tag === "Main Line") - Number(a.tag === "Main Line") ||
    b.count - a.count || a.tag.localeCompare(b.tag));
}

// Resolve the allowance once on the entire catalog, before any UI filters.
// With no Main Line tag, keep the original starting line available.
export function guestOpening(opening: OpeningDetail): OpeningDetail {
  const groups = variationGroups(opening.lines);
  const main = groups[0]?.tag === "Main Line";
  const second = groups[1]?.tag;
  let remaining = 2;
  return { ...opening, lines: opening.lines.map((line, index) => {
    if (main ? line.variationTag === "Main Line" : index === 0) return line;
    if (line.variationTag === second && remaining > 0) {
      remaining--;
      return line;
    }
    return { ...line, pgn: "", locked: true };
  }) };
}
