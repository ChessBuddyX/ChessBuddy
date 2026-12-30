import { getAccess } from "@/backend/lib/access";
import { getAuthUser } from "@/backend/lib/auth/getAuthUser";
import { redirect, notFound } from "next/navigation";
import { Suspense } from "react";

import OpeningTrainer from "@/app/components/opening/OpeningTrainer";
import { getOpeningBySlug, starterOpenings } from "@/backend/lib/openings/openingCatalog";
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

export default function OpeningDetailPage(props: OpeningDetailPageProps) {
  return (
    <Suspense
      fallback={
        <div className="cb-loading" role="status">
          Loading opening trainer…
        </div>
      }
    >
      <OpeningDetail {...props} />
    </Suspense>
  );
}

async function OpeningDetail({
  params,
  searchParams,
}: OpeningDetailPageProps) {
  const { slug } = await params;
  const { tab } = await searchParams;

  const opening = getOpeningBySlug(slug);

  if (!opening) {
    notFound();
  }

  const starter = starterOpenings.some(item => item.slug === slug);
  const { userId } = await getAuthUser();
  const { limited } = await getAccess(userId);
  if (limited && !starter) redirect("/openings");

  const recommendations = getRecommendationsForOpening(slug).filter(rec =>
    !limited || !rec.recommendedSlug || starterOpenings.some(item => item.slug === rec.recommendedSlug)
  );
  const traps = getTrapsForOpening(slug);

  return (
    <OpeningTrainer
      starter={starter}
      opening={opening}
      recommendations={recommendations}
      traps={traps}
      initialTab={tab}
    />
  );
}
