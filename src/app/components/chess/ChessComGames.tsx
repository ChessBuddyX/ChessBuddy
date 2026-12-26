import { ArrowUpRight, Check, Circle, Clock3, Sun, Timer, Zap } from "lucide-react";
import type { ChessComList, GameLimit } from "@/types/chess/chesscom";
import { GAME_LIMITS } from "@/types/chess/chesscom";

const icons = { rapid: Timer, blitz: Zap, bullet: Clock3, daily: Sun };

function control(raw: string) {
  if (/^1\/\d+$/.test(raw)) return Number(raw.slice(2)) / 86400 + "d";
  if (!/^\d+(\+\d+)?$/.test(raw)) return raw;
  const [seconds, increment] = raw.split("+");
  const base = Number(seconds) % 60 ? seconds + "s" : Number(seconds) / 60 + " min";
  return increment ? base + " + " + increment + "s" : base;
}

const date = new Intl.DateTimeFormat("en", {
  month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
});

type Props = {
  list: ChessComList;
  selected: Set<string>;
  setSelected: (ids: Set<string>) => void;
  onLimit: (limit: GameLimit) => void;
  busy: boolean;
};

export default function ChessComGames({ list, selected, setSelected, onLimit, busy }: Props) {
  const available = list.games.filter((game) => !game.imported);
  const all = available.length > 0 && selected.size === available.length;
  return (
    <>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-y border-border bg-background/50 px-4 py-2 sm:px-6">
        <label className="flex cursor-pointer items-center gap-2 py-2 text-xs font-semibold">
          <input type="checkbox" className="size-4 accent-gold"
            ref={(node) => { if (node) node.indeterminate = !!selected.size && !all; }}
            checked={all} disabled={busy || !available.length}
            onChange={() => setSelected(new Set(all ? [] : available.map((g) => g.id)))} />
          Select all ({available.length})
        </label>
        <select aria-label="Number of recent games to show" disabled={busy}
          value={list.limit} onChange={(e) => onLimit(Number(e.target.value) as GameLimit)}
          className="cursor-pointer rounded-lg border border-border bg-surface-elevated px-2 py-2 text-xs font-semibold">
          {GAME_LIMITS.map((limit) => <option key={limit} value={limit}>Latest {limit} games</option>)}
        </select>
      </div>
      <div key={list.limit} className="min-h-24 flex-auto overflow-y-auto overscroll-contain" aria-label="Recent games">
        {!list.games.length && <p className="p-6 text-center text-sm text-muted">
          No completed standard chess games were found in this public archive.
        </p>}
        {list.games.map((game) => {
          const isWhite = game.side === "white";
          const opponent = isWhite ? game.black : game.white;
          const played = date.format(game.endedAt);
          const checked = selected.has(game.id);
          const Icon = icons[game.format];
          return (
            <div key={game.id} className={`flex items-center gap-1 border-b border-border pr-2 last:border-none sm:pr-4 ${checked ? "bg-purple/10" : "hover:bg-white/3"}`}>
              <label className={`flex min-w-0 flex-1 items-center gap-2.5 py-3 pl-4 sm:gap-4 sm:pl-6 ${game.imported ? "opacity-60" : "cursor-pointer"}`}>
                <input type="checkbox" checked={checked} disabled={busy || game.imported}
                  aria-label={"Select game against " + opponent + " on " + played}
                  onChange={() => {
                    const next = new Set(selected);
                    if (checked) next.delete(game.id);
                    else next.add(game.id);
                    setSelected(next);
                  }}
                  className="size-4 shrink-0 cursor-pointer accent-gold disabled:cursor-default" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-sm font-semibold">
                    <span className="truncate" title={opponent}>vs {opponent}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1 capitalize">
                      <Circle size={10} className={isWhite ? "fill-white text-white" : "fill-black text-muted"} />
                      {game.side}
                    </span>
                    <span className="inline-flex items-center gap-1 capitalize"><Icon size={12} />{game.format} · {control(game.timeControl)}</span>
                    <time className="basis-full sm:hidden">{played}</time>
                  </div>
                </div>
                <time className="hidden text-xs text-muted sm:block">{played}</time>
                <span className={`min-w-12 shrink-0 text-right text-xs font-semibold ${game.imported ? "text-muted" :
                  game.result === "Win" ? "text-green" : game.result === "Loss" ? "text-rose-300" : "text-muted"}`}>
                  {game.imported ? <span className="inline-flex items-center gap-0.5"><Check size={12} />Saved</span> : game.result}
                </span>
              </label>
              <a href={"https://www.chess.com/game/" + game.id} target="_blank" rel="noopener noreferrer"
                aria-label={"Open game against " + opponent + " on Chess.com"}
                className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-gold">
                <ArrowUpRight size={15} />
              </a>
            </div>
          );
        })}
      </div>
    </>
  );
}
