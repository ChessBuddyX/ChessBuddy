import OriginMenu from "@/app/components/OriginMenu";
import { useMemo, type Dispatch, type SetStateAction } from "react";
import { variationGroups } from "@/lib/guestOpenings";
import { useGuest } from "../guest/GuestProvider";
import { LockKeyhole, Check, ChevronDown, Search, Shuffle } from "lucide-react";
import type { OpeningDetail, OpeningLineSummary } from "@/backend/lib/openings/openingCatalog";
import css from "./OpeningLinesPanel.module.css";

export type LineFilters = { query: string; tag: string; depth: "all" | "short" | "deep" };
type LineStats = { attempts: number; correct: number };

interface Props {
  opening: OpeningDetail;
  selectedId: string;
  mastered: number;
  stats: Record<string, LineStats>;
  filters: LineFilters;
  setFilters: (filters: LineFilters) => void;
  expanded: Record<string, boolean>;
  setExpanded: Dispatch<SetStateAction<Record<string, boolean>>>;
  select: (line: OpeningLineSummary) => void;
  side: "white" | "black";
  randomStats: { tested: number; clean: number; streak: number };
  randomize: (lines: OpeningLineSummary[]) => void;
}

export default function OpeningLinesPanel({
  opening, selectedId, mastered, stats: lineStats, filters, setFilters,
  expanded, setExpanded, select, side, randomStats, randomize,
}: Props) {
  const { query: searchQuery, tag: selectedTag, depth: plyFilter } = filters;
  // --- Variation Tag Grouping ---
  const { guest, prompt } = useGuest();
  const allTagCounts = useMemo(() => variationGroups(opening.lines), [opening.lines]);

  const filteredLines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return opening.lines.filter((line) => {
      if (selectedTag !== "all" && line.variationTag !== selectedTag) {
        return false;
      }
      if (plyFilter === "short" && line.plyCount > 6) return false;
      if (plyFilter === "deep" && line.plyCount <= 6) return false;

      if (!q) return true;

      return (
        line.variationName.toLowerCase().includes(q) ||
        line.variationTag.toLowerCase().includes(q) ||
        line.eco.toLowerCase().includes(q) ||
        line.pgn.toLowerCase().includes(q)
      );
    });
  }, [opening.lines, plyFilter, searchQuery, selectedTag]);

  const groupedLines = useMemo(() => {
    const groups = new Map<
      string,
      { tag: string; lines: OpeningLineSummary[]; masteredCount: number }
    >();

    for (const line of filteredLines) {
      let group = groups.get(line.variationTag);
      if (!group) {
        group = { tag: line.variationTag, lines: [], masteredCount: 0 };
        groups.set(line.variationTag, group);
      }
      group.lines.push(line);
      if (lineStats[line.id]?.attempts > 0) {
        group.masteredCount += 1;
      }
    }

    return Array.from(groups.values()).sort((a, b) => {
      if (a.tag === "Main Line") return -1;
      if (b.tag === "Main Line") return 1;
      if (b.lines.length !== a.lines.length) {
        return b.lines.length - a.lines.length;
      }
      return a.tag.localeCompare(b.tag);
    });
  }, [filteredLines, lineStats]);

  const eligible = filteredLines.filter(line => !line.locked && (side === "white" || line.plyCount >= 2));
  const filtering = Boolean(searchQuery.trim()) || selectedTag !== "all" || plyFilter !== "all";

  return (
    <div className={css.panel}>
      <div className={css.row}>
        <strong>{opening.name}</strong>
        <small>{guest ? opening.lineCount + " lines" : mastered + "/" + opening.lineCount + " mastered"}</small>
      </div>
      {!guest && <div className={css.track}>
        <span style={{ width: mastered * 100 / (opening.lineCount || 1) + "%" }} />
      </div>}
      <label className={css.search}>
        <Search size={16} />
        <input type="search" aria-label="Filter opening lines" placeholder="Name, ECO or moves"
          value={searchQuery} onChange={e => setFilters({ ...filters, query: e.target.value })} />
      </label>
      <div className={css.filters}>
        <OriginMenu label="Variation" value={selectedTag} options={["all", ...allTagCounts.map(item => item.tag)]}
          format={tag => tag === "all" ? "All variations" : `${tag} (${allTagCounts.find(item => item.tag === tag)?.count ?? 0})`}
          onSelect={tag => setFilters({ ...filters, tag })} />
        <OriginMenu<LineFilters["depth"]> label="Line depth" value={plyFilter} options={["all", "short", "deep"]}
          format={depth => ({ all: "All depths", short: "≤ 6 ply", deep: "7+ ply" })[depth]}
          onSelect={depth => setFilters({ ...filters, depth })} />
      </div>
      <div className={css.list}>
        {!groupedLines.length && <button onClick={() => setFilters({ query: "", tag: "all", depth: "all" })}>
          No matches · Reset filters
        </button>}
        {groupedLines.map(group => {
          const open = expanded[group.tag] ?? (guest || filtering || groupedLines.length === 1);
          return <div key={group.tag}>
            <button className={css.group} aria-expanded={open}
              onClick={() => setExpanded(prev => ({ ...prev, [group.tag]: !open }))}>
              <ChevronDown size={15} />{group.tag}
              <small>{guest ? group.lines.length + " lines" : group.masteredCount + "/" + group.lines.length + " mastered"}</small>
            </button>
            {open && <div className={css.branches}>
              {group.lines.map(line => {
                if (line.locked) return <button key={line.id} aria-haspopup="dialog" onClick={() => prompt("lines")}>
                  <span className={css.row}>
                    <span className={css.caption}>
                      <small>{line.eco} · {line.plyCount} ply</small>
                      {line.subVariationName}
                      <small>Log in or sign up to unlock this line</small>
                    </span>
                    <LockKeyhole size={16} className="shrink-0 text-primary" />
                  </span>
                </button>;
                const { attempts, correct } = lineStats[line.id] ?? { attempts: 0, correct: 0 };
                const accuracy = attempts ? Math.round(correct * 100 / attempts) : 0;
                return <button key={line.id} aria-pressed={selectedId === line.id} onClick={() => select(line)}>
                  <span className={css.row}>
                    <span className={css.caption}>
                      <small><b>{line.eco}</b> · {line.plyCount} ply · {attempts ? <>Mastered <Check size={14} /></> : "New"}</small>
                      {line.subVariationName}
                      {!guest && <small>{attempts ? `${correct} correct in ${attempts} ${attempts === 1 ? "attempt" : "attempts"}` : "No attempts yet"}</small>}
                    </span>
                    {!guest && <span className={css.ring} title="Tests completed without mistakes or hints"
                      style={{ background: `conic-gradient(var(--purple) ${accuracy}%, var(--border) 0)` }}>
                      <span>{attempts ? accuracy + "%" : "—"}</span>
                    </span>}
                  </span>
                  <code>{line.pgn}</code>
                </button>;
              })}
            </div>}
          </div>;
        })}
      </div>
      {randomStats.tested > 0 && <small>{randomStats.clean}/{randomStats.tested} clean · {randomStats.streak} streak</small>}
      <button className={css.random} disabled={!eligible.length} onClick={() => randomize(eligible)}>
        <Shuffle size={16} /> Random test · {eligible.length} {eligible.length === 1 ? "line" : "lines"}
      </button>
    </div>
  );
}
