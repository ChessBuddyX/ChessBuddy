import OpeningsCatalogView from "@/app/components/opening/OpeningsCatalogView";
import { getOpeningsCatalog } from "@/backend/lib/openings/openingCatalog";
import { BEST_AGAINST_RECOMMENDATIONS } from "@/backend/lib/openings/openingInsights";
import { OPENING_TRAPS } from "@/backend/lib/openings/openingTraps";

export const metadata = { title: "Openings" };

export default function OpeningsPage() {
  const openings = getOpeningsCatalog();
  const trapCountsBySlug: Record<string, number> = {};

  for (const trap of OPENING_TRAPS) {
    trapCountsBySlug[trap.openingSlug] =
      (trapCountsBySlug[trap.openingSlug] ?? 0) + 1;
  }

  return (
    <OpeningsCatalogView
      openings={openings}
      recommendations={BEST_AGAINST_RECOMMENDATIONS}
      trapCountsBySlug={trapCountsBySlug}
      totalTraps={OPENING_TRAPS.length}
    />
  );
}
