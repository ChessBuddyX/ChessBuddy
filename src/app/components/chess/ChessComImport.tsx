"use client";

import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { Download, Globe2, LoaderCircle, Search } from "lucide-react";
import type { ChessComList, GameLimit } from "@/types/chess/chesscom";
import ChessComGames from "./ChessComGames";
import GameImportDialog from "./GameImportDialog";

const endpoint = "/api/games/chesscom";
const button = "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-gold px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-gold-soft disabled:cursor-not-allowed disabled:opacity-50";
type ImportResult = { imported: number; skipped: number; failed: string[] };

function message(error: unknown) {
  return axios.isAxiosError(error) && error.response?.data?.message || "Unable to load games. Please try again.";
}

export default function ChessComImport({ onImported }: { onImported: () => Promise<void> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef<AbortController | null>(null);
  const [username, setUsername] = useState("");
  const [list, setList] = useState<ChessComList>();
  const [selected, setSelected] = useState(new Set<string>());
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const busy = loading || importing;

  useEffect(() => () => request.current?.abort(), []);

  function reset() {
    request.current?.abort();
    setLoading(false);
    setUsername("");
    setList(undefined);
    setSelected(new Set());
    setError("");
  }

  async function findGames(limit: GameLimit) {
    if (busy || !username.trim()) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const { data } = await axios.post<ChessComList>(endpoint,
        { action: "search", username: username.trim(), limit }, { signal: controller.signal });
      setList(data);
      setSelected(new Set(data.games.filter((g) => !g.imported && selected.has(g.id)).map((g) => g.id)));
    } catch (err) {
      if (!controller.signal.aborted) setError(message(err));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  async function importSelected() {
    if (!list || !selected.size || busy) return;
    setImporting(true);
    setError("");
    try {
      const { data } = await axios.post<ImportResult>(endpoint,
        { action: "import", username: list.username, limit: list.limit, ids: [...selected] });
      if (data.imported || data.skipped) await onImported();
      setNotice(data.imported + (data.imported === 1 ? " game imported" : " games imported") +
        (data.skipped ? " · " + data.skipped + " already saved" : "") +
        (data.failed.length ? " · " + data.failed.length + " could not be imported." : ""));
      dialog.current?.close();
    } catch (err) {
      setError(message(err));
    } finally {
      setImporting(false);
    }
  }

  return (
    <>
      <GameImportDialog dialog={dialog} title="Import games from Chess.com" mobileTitle="Import Chess.com" icon={Globe2} busy={importing} onClose={reset}>
        <form className="shrink-0 px-4 pb-4 sm:px-6" onSubmit={(event) => {
          event.preventDefault();
          void findGames(list?.limit ?? 20);
        }}>
          <label htmlFor="chesscom-username" className="text-xs font-semibold text-muted">Chess.com username</label>
          <div className="mt-2 flex flex-wrap gap-2">
            <input id="chesscom-username" autoComplete="off" autoCapitalize="none" spellCheck={false}
              placeholder="Enter any username" maxLength={50} value={username} disabled={busy}
              onChange={(event) => {
                setUsername(event.target.value);
                setList(undefined);
                setSelected(new Set());
                setError("");
              }}
              className="min-h-11 min-w-0 flex-1 basis-40 rounded-xl border border-border bg-background px-3 outline-none focus:border-purple" />
            <button type="submit" className={button + " max-[400px]:w-full"} disabled={busy || !username.trim()}>
              {loading ? <LoaderCircle className="animate-spin" size={16} /> : <Search size={16} />}
              {loading ? "Finding games…" : "Find games"}
            </button>
          </div>
          <p className="mt-2 text-[11px] text-muted">ChessBuddy is independent and is not affiliated with Chess.com.</p>
        </form>
        {error && <p role="alert" className="shrink-0 px-4 pb-4 text-sm text-rose-300 sm:px-6">{error}</p>}
        {list && <>
          <ChessComGames list={list} selected={selected} setSelected={setSelected} onLimit={findGames} busy={busy} />
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border p-4 sm:px-6">
            <p className="text-sm font-semibold">{selected.size} selected</p>
            <button type="button" disabled={!selected.size || busy} onClick={() => void importSelected()} className={button}>
              <Download size={15} />{importing ? "Importing…" : "Import " + (selected.size || "selected") + (selected.size === 1 ? " game" : " games")}
            </button>
          </div>
        </>}
      </GameImportDialog>
      {notice && <p role="status" className="order-last col-span-full text-sm text-muted">{notice}</p>}
    </>
  );
}
