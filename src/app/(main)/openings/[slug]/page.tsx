import { getAccess } from "@/backend/lib/access";
import { getAuthUser } from "@/backend/lib/auth/getAuthUser";
import { redirect, notFound } from "next/navigation";
import { cookies } from "next/headers";
import { guestOpening } from "@/lib/guestOpenings";
import { guestCookie } from "@/lib/guest";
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

  const user = (await cookies()).get(guestCookie)?.value === "1" ? null : await getAuthUser().catch(() => null);
  const guest = !user;
  const starter = starterOpenings.some(item => item.slug === slug);
  const limited = user !== null && (await getAccess(user.userId)).limited;
  if (limited && !starter) redirect("/openings");

  const recommendations = guest ? [] : getRecommendationsForOpening(slug).filter(rec =>
    !limited || !rec.recommendedSlug || starterOpenings.some(item => item.slug === rec.recommendedSlug)
  );
  const traps = getTrapsForOpening(slug);

  return (
    <OpeningTrainer
      starter={starter}
      opening={guest ? guestOpening(opening) : opening}
      recommendations={recommendations}
      traps={traps}
      initialTab={tab}
    />
  );
}
