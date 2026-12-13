
import type { OpeningInfo as OpeningInfoType } from "@/backend/lib/openings/identifyOpening";

interface OpeningInfoProps {
  opening: OpeningInfoType | null;
}

export default function OpeningInfo({ opening }: OpeningInfoProps) {
  if (!opening) {
    return (
      <section className="rounded-xl border border-white/10 bg-[#151020] p-4">
        <p className="text-sm font-medium text-white">
          Opening not identified
        </p>
        <p className="mt-1 text-xs text-[#aaa1b5]">
          Play a few more moves to identify the opening.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-[#b99bff]/20 bg-[#151020] p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#aaa1b5]">
          Current opening
        </p>

        <span className="rounded-md bg-[#b99bff]/10 px-2 py-1 text-xs font-semibold text-[#b99bff]">
          {opening.eco}
        </span>
      </div>

      <h3 className="mt-2 text-lg font-semibold text-[#f7f0e5]">
        {opening.name}
      </h3>

      <p className="mt-2 text-xs text-[#aaa1b5]">
        Recognized after {opening.matchedAtPly} half-moves
      </p>

      <div className="mt-3 border-t border-white/10 pt-3">
        <p className="text-xs font-medium text-[#aaa1b5]">
          Opening move sequence
        </p>

        <p className="mt-1 text-sm leading-relaxed text-[#f0e8d9]">
          {opening.pgn}
        </p>
      </div>
    </section>
  );
}
