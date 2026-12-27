import { getOpeningsCatalog } from "@/backend/lib/openings/openingCatalog";
import { BEST_AGAINST_RECOMMENDATIONS } from "@/backend/lib/openings/openingInsights";
import { OPENING_TRAPS } from "@/backend/lib/openings/openingTraps";
import CardStudio from "./CardStudio";

export default function TestPage() {
  const openings = getOpeningsCatalog().map(opening => ({
    ...opening,
    trapCount: OPENING_TRAPS.filter(trap => trap.openingSlug === opening.slug).length,
  }));
  return <CardStudio openings={openings} responses={BEST_AGAINST_RECOMMENDATIONS} />;
}
