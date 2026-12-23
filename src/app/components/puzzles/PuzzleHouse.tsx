
"use client";

import {
  Check,
  Lock,
  Star,
} from "lucide-react";

import type { VillagePuzzle } from "@/types/puzzle";

interface PuzzleHouseProps {
  entry: VillagePuzzle;
  active: boolean;
  onClick: () => void;
}

export default function PuzzleHouse({
  entry,
  active,
  onClick,
}: PuzzleHouseProps) {
  const completed = entry.status === "completed";
  const locked = entry.status === "locked";

  const roofColor = completed
    ? "from-emerald-400 to-emerald-700"
    : active
      ? "from-amber-300 to-amber-600"
      : "from-[#c5a6ff] to-[#7650ad]";

  const wallColor = completed
    ? "from-[#28785a] to-[#164735]"
    : active
      ? "from-[#8b6a3c] to-[#49351f]"
      : "from-[#61477f] to-[#30213f]";

  const statusLabel = completed
    ? "Completed"
    : locked
      ? "Locked"
      : "Ready to play";

  return (
    <button
      type="button"
      disabled={locked}
      onClick={onClick}
      aria-label={`House ${entry.position + 1}, ${statusLabel}`}
      className="group relative flex w-36 shrink-0 flex-col items-center disabled:cursor-not-allowed"
    >
      <div
        className={`relative h-32 w-32 transition duration-300 ${
          locked
            ? "opacity-40 grayscale"
            : "group-hover:-translate-y-1 group-hover:scale-105"
        }`}
        style={{ perspective: "700px" }}
      >
        {/* Ground shadow */}
        <div className="absolute bottom-1 left-5 h-6 w-28 rounded-full bg-black/40 blur-md" />

        {/* House base */}
        <div
          className="absolute bottom-5 left-7 z-10 h-5 w-24 bg-[#21182d]"
          style={{
            transform: "skewY(-7deg)",
            boxShadow: "7px 7px 0 rgba(0,0,0,.3)",
          }}
        />

        {/* Left wall */}
        <div
          className={`absolute bottom-7 left-7 z-10 h-17.5 w-12 bg-linear-to-br ${wallColor}`}
          style={{
            clipPath:
              "polygon(0 0, 100% 12%, 100% 100%, 0 85%)",
          }}
        />

        {/* Main wall */}
        <div
          className={`absolute bottom-7 left-19 z-10 h-17.5 w-13 bg-linear-to-br ${wallColor}`}
          style={{
            clipPath:
              "polygon(0 10%, 100% 0, 100% 85%, 0 100%)",
            boxShadow: "5px 5px 0 rgba(0,0,0,.22)",
          }}
        >
          {/* Windows */}
          <div className="absolute left-2 top-5 h-6 w-4 border-2 border-[#e9d6aa]/60 bg-[#facc15]/35 shadow-[0_0_12px_rgba(250,204,21,.2)]" />

          <div className="absolute right-2 top-4 h-6 w-4 border-2 border-[#e9d6aa]/60 bg-[#facc15]/35 shadow-[0_0_12px_rgba(250,204,21,.2)]" />

          {/* Door */}
          <div className="absolute bottom-0 left-4.25 h-9 w-5 rounded-t-md border border-white/20 bg-[#21172d]">
            <div className="absolute right-1 top-4 h-1 w-1 rounded-full bg-amber-300" />
          </div>
        </div>

        {/* Main roof */}
        <div
          className={`absolute left-5 top-5 z-20 h-16 w-17.5 bg-linear-to-br ${roofColor}`}
          style={{
            clipPath: "polygon(50% 0, 100% 100%, 0 100%)",
            transform: "rotate(-2deg)",
            filter:
              "drop-shadow(0 5px 4px rgba(0,0,0,.4))",
          }}
        />

        {/* Roof side */}
        <div
          className={`absolute left-17.5 top-5 z-20 h-16 w-16.25 bg-linear-to-br ${roofColor}`}
          style={{
            clipPath: "polygon(0 0, 100% 100%, 0 100%)",
            filter:
              "brightness(.78) drop-shadow(0 5px 4px rgba(0,0,0,.3))",
          }}
        />

        {/* Chimney */}
        <div className="absolute right-8 top-7 z-10 h-8 w-4 bg-[#46304e] shadow-md">
          <div className="h-1 w-full bg-white/20" />
        </div>

        {/* Status indicator */}
        <div className="absolute right-0 top-0 z-40 flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-[#171020] shadow-lg">
          {locked ? (
            <Lock size={12} className="text-white/50" />
          ) : completed ? (
            <Check size={15} className="text-emerald-400" />
          ) : (
            <Star
              size={13}
              className="fill-amber-300 text-amber-300"
            />
          )}
        </div>

        {/* Active house indicator */}
        {active && (
          <>
            <div className="absolute -inset-3 z-0 rounded-full bg-amber-300/10 blur-xl" />

            <div className="absolute -bottom-2 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-300/40 bg-[#332514] px-2.5 py-1 text-[8px] font-bold uppercase tracking-widest text-amber-300 shadow-lg">
              Current puzzle
            </div>
          </>
        )}
      </div>

      {/* House information */}
      <div className="mt-2 text-center">
        <p className="text-xs font-bold text-[#f7f0e5]">
          House {entry.position + 1}
        </p>

        <p className="mt-0.5 text-[10px] text-white/45">
          {statusLabel}
        </p>

        {entry.rating > 0 && (
          <p className="mt-0.5 text-[10px] font-semibold text-amber-300">
            {entry.rating} rating
          </p>
        )}
      </div>
    </button>
  );
}
