import { notFound } from "next/navigation";

import OpeningTrainer from "@/app/components/opening/OpeningTrainer";
import { getOpeningBySlug } from "@/backend/lib/openings/openingCatalog";
import { getRecommendationsForOpening } from "@/backend/lib/openings/openingInsights";
import { getTrapsForOpening } from "@/backend/lib/openings/openingTraps";

interface OpeningDetailPageProps {
  params: Promise<{
    slug: string;
  }>;
  searchParams: Promise<{
    tab?: string;
  }>;
}

export default async function OpeningDetailPage({
  params,
  searchParams,
}: OpeningDetailPageProps) {
  const { slug } = await params;
  const { tab } = await searchParams;

  const opening = getOpeningBySlug(slug);

  if (!opening) {
    notFound();
  }

  const recommendations = getRecommendationsForOpening(slug);
  const traps = getTrapsForOpening(slug);

  return (
    <OpeningTrainer
      opening={opening}
      recommendations={recommendations}
      traps={traps}
      initialTab={tab}
    />
  );
}
