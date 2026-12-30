import { cookies } from "next/headers";
import { getAuthUser } from "@/backend/lib/auth/getAuthUser";
import { guestOpening } from "@/lib/guestOpenings";
import { guestCookie } from "@/lib/guest";
import { notFound } from "next/navigation";
import { Suspense } from "react";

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

export const metadata = { title: "Opening Trainer" };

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

  const guest = (await cookies()).has(guestCookie) || !await getAuthUser().catch(() => null);
  const recommendations = guest ? [] : getRecommendationsForOpening(slug);
  const traps = getTrapsForOpening(slug);

  return (
    <OpeningTrainer
      opening={guest ? guestOpening(opening) : opening}
      recommendations={recommendations}
      traps={traps}
      initialTab={tab}
    />
  );
}
