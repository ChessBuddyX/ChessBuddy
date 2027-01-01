
import type { OpeningInfo as OpeningInfoType } from "@/backend/lib/openings/identifyOpening";

interface OpeningInfoProps {
  opening: OpeningInfoType | null;
}

export default function OpeningInfo({ opening }: OpeningInfoProps) {
  return (
    <p
      className="truncate text-sm font-semibold text-foreground"
      title={opening?.name ?? "Opening not identified"}
    >
      {opening?.name ?? "Opening not identified"}
    </p>
  );
}
